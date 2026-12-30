import sys, os, shutil, torch
from safetensors import safe_open
from safetensors.torch import save_file
a, b, out, w = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
os.makedirs(out, exist_ok=True)
for f in os.listdir(b):
    if not f.endswith(".safetensors"): shutil.copy(os.path.join(b, f), out)
with safe_open(os.path.join(a, "model.safetensors"), "pt") as x, safe_open(os.path.join(b, "model.safetensors"), "pt") as y:
    t = {k: ((1 - w) * x.get_tensor(k).float() + w * y.get_tensor(k).float()).to(y.get_tensor(k).dtype).contiguous() for k in y.keys()}
    save_file(t, os.path.join(out, "model.safetensors"), metadata=y.metadata())
print("blended", len(t))
