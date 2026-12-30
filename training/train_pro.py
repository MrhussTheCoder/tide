"""Fine-tune Tide Pro on a CPU with LoRA. Safe to stop and start again.

usage: python train_pro.py --base <model> --data <sft.jsonl> --out <folder> [--minutes 60]
       python train_pro.py --base <model> --bench
       python train_pro.py --base <model> --out <folder> --merge <folder>

Each data row is {"messages": [...], "kind": "..."}; only assistant text is learned.
"""
import argparse
import json
import math
import os
import shutil
import random
import sys
import time

import torch
import torch.nn.functional as F
from peft import LoraConfig, PeftModel, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

TARGETS = ["q_proj", "k_proj", "v_proj", "o_proj", "input_linear", "output_linear"]


def load_model(path):
    return AutoModelForCausalLM.from_pretrained(path, dtype=torch.float32, attn_implementation="sdpa")


def add_lora(model, rank, skip=0):
    """Adapters go on the upper layers only; frozen lower layers need no backward pass."""
    layers = list(range(skip, model.config.num_hidden_layers))
    model = get_peft_model(model, LoraConfig(r=rank, layers_to_transform=layers, layers_pattern="layers", lora_alpha=rank * 2, lora_dropout=0.0, target_modules=TARGETS, task_type="CAUSAL_LM"))
    return model


def encode(tok, messages, limit):
    """Token ids plus a mask that is 1 only on assistant text and its end mark."""
    ids, mask = [], []
    for m in messages:
        head = tok.encode(f"<|start_of_role|>{m['role']}<|end_of_role|>", add_special_tokens=False)
        body = tok.encode(m["content"] + "<|end_of_text|>", add_special_tokens=False)
        tail = tok.encode("\n", add_special_tokens=False)
        # Earlier replies in a conversation are there to be read, not learned.
        learn = 1 if m["role"] == "assistant" and m.get("learn", True) else 0
        ids += head + body + tail
        mask += [0] * len(head) + [learn] * len(body) + [0] * len(tail)
    return (ids, mask) if len(ids) <= limit else None


def loss_of(model, batch, pad):
    """Loss over learned positions only, so the large output layer runs on fewer tokens."""
    width = max(len(ids) for ids, _ in batch)
    ids = torch.full((len(batch), width), pad)
    attention = torch.zeros((len(batch), width), dtype=torch.long)
    learn = torch.zeros((len(batch), width), dtype=torch.bool)
    for i, (x, m) in enumerate(batch):
        ids[i, :len(x)] = torch.tensor(x)
        attention[i, :len(x)] = 1
        learn[i, :len(x)] = torch.tensor(m, dtype=torch.bool)
    core = model.get_base_model() if isinstance(model, PeftModel) else model
    hidden = core.model(input_ids=ids, attention_mask=attention, use_cache=False).last_hidden_state
    pick = learn[:, 1:]
    logits = core.lm_head(hidden[:, :-1][pick]) / core.config.logits_scaling
    return F.cross_entropy(logits, ids[:, 1:][pick]), int(attention.sum())


def batches(rows, budget):
    rows = sorted(rows, key=lambda r: len(r[0]) + random.random() * 60)
    out, cur = [], []
    for r in rows:
        if cur and max(len(r[0]), len(cur[0][0])) * (len(cur) + 1) > budget:
            out.append(cur)
            cur = []
        cur.append(r)
    if cur:
        out.append(cur)
    random.shuffle(out)
    return out


def bench(args):
    tok = AutoTokenizer.from_pretrained(args.base)
    model = add_lora(load_model(args.base), args.rank, args.skip_layers)
    row = (torch.randint(1000, 90000, (768,)).tolist(), [0] * 200 + [1] * 568)
    for threads in (6, 8, 12):
        torch.set_num_threads(threads)
        times = []
        for _ in range(3):
            t = time.time()
            loss, n = loss_of(model, [row], tok.pad_token_id)
            loss.backward()
            times.append(time.time() - t)
        print(f"threads={threads}: {n / min(times):.0f} tokens/s ({min(times):.1f} s for {n} tokens)", flush=True)


def train(args):
    random.seed(11)
    torch.manual_seed(11)
    torch.set_num_threads(args.threads)
    tok = AutoTokenizer.from_pretrained(args.base)
    rows, dropped = [], 0
    for line in open(args.data, encoding="utf-8"):
        r = json.loads(line)
        e = encode(tok, r["messages"], args.max_tokens)
        if e:
            rows.append((e, r["kind"]))
        else:
            dropped += 1
    random.shuffle(rows)
    held, seen = [], {}
    for r in rows:  # hold out a few of every kind
        if seen.setdefault(r[1], 0) < 5:
            seen[r[1]] += 1
            held.append(r)
    train_rows = [e for e, _ in rows[0:] if not any(e is h[0] for h in held)]
    tokens = sum(len(e[0]) for e in train_rows)
    print(f"train={len(train_rows)} held-out={len(held)} too long={dropped} tokens={tokens / 1e3:.0f}k", flush=True)

    os.makedirs(args.out, exist_ok=True)
    state_file = os.path.join(args.out, "state.pt")
    adapter = os.path.join(args.out, "adapter")
    model = load_model(args.base)
    model.config.use_cache = False
    if os.path.exists(state_file):
        model = PeftModel.from_pretrained(model, adapter, is_trainable=True)
        state = torch.load(state_file, weights_only=True)
    else:
        model = add_lora(model, args.rank, args.skip_layers)
        state = None
    params = [p for p in model.parameters() if p.requires_grad]
    opt = torch.optim.AdamW(params, lr=args.lr, weight_decay=0.01, betas=(0.9, 0.98))
    plan = []
    for epoch in range(args.epochs):
        random.seed(100 + epoch)
        plan += batches(train_rows, args.batch_tokens)
    at = 0
    if state:
        opt.load_state_dict(state["opt"])
        at = state["at"]
        print(f"resuming at batch {at} of {len(plan)}", flush=True)
    warm = max(4, len(plan) // 25)

    @torch.no_grad()
    def check():
        model.eval()
        by = {}
        for e, kind in held:
            by.setdefault(kind, []).append(float(loss_of(model, [e], tok.pad_token_id)[0]))
        model.train()
        return " ".join(f"{k}={sum(v) / len(v):.3f}" for k, v in sorted(by.items()))

    def save():
        model.save_pretrained(adapter)
        torch.save({"opt": opt.state_dict(), "at": at}, state_file + ".new")
        os.replace(state_file + ".new", state_file)

    print(f"batches={len(plan)} held-out loss at start: {check()}", flush=True)
    start, seen_tokens, running, last_save = time.time(), 0, None, time.time()
    while at < len(plan) and (time.time() - start) / 60 < args.minutes:
        rate = args.lr * min(1, (at + 1) / warm) * (0.1 + 0.9 * 0.5 * (1 + math.cos(math.pi * at / len(plan))))
        for g in opt.param_groups:
            g["lr"] = rate
        loss, n = loss_of(model, plan[at], tok.pad_token_id)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(params, 1.0)
        opt.step()
        opt.zero_grad(set_to_none=True)
        at += 1
        seen_tokens += n
        running = float(loss) if running is None else 0.95 * running + 0.05 * float(loss)
        if at % 20 == 0:
            speed = seen_tokens / (time.time() - start)
            left = (len(plan) - at) * (seen_tokens / max(1, at - (state["at"] if state else 0))) / speed / 60
            print(f"batch {at}/{len(plan)} loss={running:.3f} {speed:.0f} tokens/s, about {left:.0f} min left", flush=True)
        if time.time() - last_save > 600:
            save()
            print(f"saved. held-out loss: {check()}", flush=True)
            last_save = time.time()
    save()
    print(f"{'finished' if at >= len(plan) else 'paused'} at batch {at}/{len(plan)}. held-out loss: {check()}", flush=True)


def merge(args):
    model = PeftModel.from_pretrained(load_model(args.base), os.path.join(args.out, "adapter")).merge_and_unload()
    model.config.use_cache = True
    model.save_pretrained(args.merge)
    # Only the weights changed. Keep the original settings files, because newer library
    # versions rename fields in them and the GGUF converter then misreads the layers.
    for name in ("config.json", "generation_config.json", "tokenizer.json", "tokenizer_config.json", "special_tokens_map.json", "vocab.json", "merges.txt", "chat_template.jinja"):
        if os.path.exists(os.path.join(args.base, name)):
            shutil.copy(os.path.join(args.base, name), args.merge)
    print("merged into", args.merge)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--base", required=True)
    p.add_argument("--data")
    p.add_argument("--out")
    p.add_argument("--merge")
    p.add_argument("--bench", action="store_true")
    p.add_argument("--minutes", type=float, default=600)
    p.add_argument("--epochs", type=int, default=2)
    p.add_argument("--rank", type=int, default=24)
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--skip-layers", type=int, default=0)
    p.add_argument("--threads", type=int, default=8)
    p.add_argument("--max-tokens", type=int, default=2300)
    p.add_argument("--batch-tokens", type=int, default=2400)
    a = p.parse_args()
    sys.exit(bench(a) if a.bench else merge(a) if a.merge else train(a))
