"""Filter the raw datasets into small, clean JSON-lines files.

usage: python -I prepare_data.py <download folder> <output folder>

Writes chat.jsonl, python.jsonl, code.jsonl and web_requests.jsonl. Nothing from the
CodeAlpaca family is used: CodeFeedback rows are kept only when their source is
"magicoder" (written from real open-source code).
"""
import json
import os
import re
import sys

import pyarrow.parquet as pq

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
FENCE = re.compile(r"```(\w*)[^\n]*\n(.*?)```", re.S)
OTHER_AI = re.compile(r"\b(ChatGPT|OpenAI|Claude|Anthropic|Gemini|Llama|Qwen|as an AI language model)\b", re.I)


def write(name, rows):
    with open(os.path.join(dst, name), "w", encoding="utf-8", newline="\n") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    sizes = sorted(len(r.get("a") or "".join(m["content"] for m in r["m"])) for r in rows)
    pick = lambda q: sizes[int(q * (len(sizes) - 1))] if sizes else 0
    print(f"{name}: {len(rows)} rows, answer characters p10={pick(.1)} median={pick(.5)} p90={pick(.9)}")


def chat():
    rows = []
    for r in pq.read_table(f"{src}/chat/everyday.parquet").to_pylist():
        messages = [{"role": m["role"], "content": m["content"].strip()} for m in r["messages"]]
        if len(messages) >= 2 and not any(OTHER_AI.search(m["content"]) for m in messages):
            rows.append({"m": messages, "topic": r["topic"]})
    write("chat.jsonl", rows)


def python():
    rows, seen, broken = [], set(), 0
    columns = ["input", "output", "llm_judgement", "average_test_score"]
    for batch in pq.ParquetFile(f"{src}/oci/part0.parquet").iter_batches(batch_size=4000, columns=columns):
        for r in batch.to_pylist():
            if float(r["average_test_score"] or 0) < 1 or len(r["input"]) > 700 or len(r["output"]) > 1500:
                continue
            code = FENCE.search(r["output"])
            key = r["input"][:90].lower()
            if not code or key in seen or OTHER_AI.search(r["input"]):
                continue
            try:
                scores = [v["score"] for v in json.loads(r["llm_judgement"]).values()]
                compile(code.group(2), "x", "exec")
            except (ValueError, SyntaxError, KeyError, TypeError):
                broken += 1
                continue
            if min(scores) < 5:
                continue
            seen.add(key)
            rows.append({"q": r["input"].strip(), "a": r["output"].strip(), "lang": "python"})
    print("python rows dropped because they do not parse:", broken)
    write("python.jsonl", rows)


def code():
    rows = []
    keep = {"javascript", "typescript", "html", "css", "python", "jsx"}
    with open(f"{src}/codefeedback/magicoder.jsonl", encoding="utf-8", errors="ignore") as f:
        next(f)  # the byte range starts in the middle of a row
        for line in f:
            try:
                r = json.loads(line)
            except ValueError:
                continue
            if r.get("resource") != "magicoder" or r.get("lang") not in keep:
                continue
            q, a = r["query"].strip(), r["answer"].strip()
            if len(q) > 1600 or not 120 < len(a) < 2200 or not FENCE.search(a) or OTHER_AI.search(q + a):
                continue
            rows.append({"q": q, "a": a, "lang": r["lang"]})
    write("code.jsonl", rows)


def web():
    # Every page in this set loads Tailwind from the internet, so the pages would break
    # offline. Only the requests and the design reasoning are used.
    rows = []
    for r in pq.read_table(f"{src}/uigen/responses.parquet", columns=["Question", "Pre_Reasoning"]).to_pylist():
        q, think = r["Question"].strip(), (r["Pre_Reasoning"] or "").strip()
        if 10 < len(q) < 500 and not OTHER_AI.search(q):
            rows.append({"q": q, "a": think, "lang": "html"})
    write("web_requests.jsonl", rows)


chat()
python()
code()
web()
