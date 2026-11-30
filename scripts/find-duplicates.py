#!/usr/bin/env python3
"""
照片墙查重：列出「长得像」的照片对，生成一份可对照的 HTML 报告，由人来拍板。

为什么不自动判定重复：
  实测连拍的两张（鸟的位置差一点、光线整体差一点）dHash 距离约 14，
  而同场景不同姿势的两张（人挥手 vs 走路）dHash 距离可以低到 0。
  单靠哈希/像素差会把「不同姿势」误判成「重复」，所以脚本只给候选 + 并排图。

只看两个指标：
  - pHash  感知哈希（DCT 低频 63 位，比 dHash 稳，对整体明暗变化不敏感）
  - 清晰度  Laplacian 方差（同一瞬间选更清晰的那张留）

用法：
  uv run --with pillow --with numpy python3 scripts/find-duplicates.py
  ... --threshold 12 --limit 20 --html dup-report.html

确认重复后：photos.json 删掉一条，再删 thumb/ 与 large/ 下同名两个文件。
"""

import argparse
import html
import itertools
import json
import os
import sys

try:
    from PIL import Image
    import numpy as np
except ImportError:
    print("需要 pillow 与 numpy：")
    print("  uv run --with pillow --with numpy python3 scripts/find-duplicates.py")
    sys.exit(1)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS_JSON = os.path.join(ROOT, "content", "photos.json")
THUMB_DIR = os.path.join(ROOT, "content", "photos", "thumb")
LARGE_DIR = os.path.join(ROOT, "content", "photos", "large")


def _dct_matrix(n=32):
    m = np.zeros((n, n))
    for k in range(n):
        for i in range(n):
            m[k, i] = np.cos(np.pi * (2 * i + 1) * k / (2 * n))
    m[0, :] *= 1 / np.sqrt(2)
    return m * np.sqrt(2 / n)


DCT = _dct_matrix(32)


def phash(path):
    """感知哈希：32x32 灰度做 DCT，取左上 8x8 低频（去直流）中位数二值化。"""
    g = np.asarray(Image.open(path).convert("L").resize((32, 32), Image.LANCZOS), dtype=np.float32)
    low = (DCT @ g @ DCT.T)[:8, :8].flatten()[1:]
    return (low > np.median(low)).astype(np.int8)


def normalized_diff(path_a, path_b, size=(160, 120)):
    def norm(p):
        g = np.asarray(Image.open(p).convert("L").resize(size), dtype=np.float32)
        return (g - g.mean()) / (g.std() + 1e-6)

    return float(np.abs(norm(path_a) - norm(path_b)).mean())


def sharpness(path):
    g = np.asarray(Image.open(path).convert("L").resize((320, 240)), dtype=np.float32)
    lap = np.abs(4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:])
    return float(lap.var())


def main():
    ap = argparse.ArgumentParser(description="照片墙查重（只报告，不删除）")
    ap.add_argument("--threshold", type=int, default=12, help="pHash 汉明距离上限，默认 12")
    ap.add_argument("--limit", type=int, default=20, help="最多输出多少对，默认 20")
    ap.add_argument("--html", default="dup-report.html", help="HTML 报告路径，默认项目根目录")
    args = ap.parse_args()

    photos = {p["thumb"]: p for p in json.load(open(PHOTOS_JSON, encoding="utf-8"))}
    thumbs = {}
    for name in photos:
        t = os.path.join(THUMB_DIR, name)
        if os.path.exists(t):
            thumbs[name] = phash(t)
        else:
            print(f"  ! 缺缩略图，跳过：{name}")

    print(f"比对 {len(thumbs)} 张照片，扫描候选对 …")
    pairs = []
    for a, b in itertools.combinations(thumbs, 2):
        d = int((thumbs[a] != thumbs[b]).sum())
        if d > args.threshold:
            continue
        pairs.append({"a": a, "b": b, "phash": d})

    pairs.sort(key=lambda x: x["phash"])
    pairs = pairs[: args.limit]
    print(f"候选 {len(pairs)} 对\n")

    rows = []
    for x in pairs:
        a, b = x["a"], x["b"]
        pa, pb = photos[a], photos[b]
        la, lb = os.path.join(LARGE_DIR, a), os.path.join(LARGE_DIR, b)
        sa = sharpness(la) if os.path.exists(la) else 0
        sb = sharpness(lb) if os.path.exists(lb) else 0
        tag = f"{pa['date']} {pa['province']}·{pa['place']}"
        print(f"[pHash {x['phash']:>2}] {tag}")
        print(f"  1) {a}  清晰度 {sa:.0f}" + ("   ← 更清晰" if sa >= sb else ""))
        print(f"  2) {b}  清晰度 {sb:.0f}" + ("   ← 更清晰" if sb > sa else ""))
        rows.append({"a": a, "b": b, "pa": pa, "phash": x["phash"], "sa": sa, "sb": sb})

    if not pairs:
        print("没有发现结构相似的照片。")

    out = os.path.join(ROOT, args.html)
    cards = []
    for i, r in enumerate(rows, 1):
        a, b = r["a"], r["b"]
        pa = r["pa"]
        sa, sb = r["sa"], r["sb"]
        cards.append(
            f"""<section class="card">
  <h2>#{i}  pHash {r['phash']} · {html.escape(pa['date'])} {html.escape(pa['province'])}·{html.escape(pa['place'])}</h2>
  <div class="pair">
    <figure><img src="content/photos/large/{html.escape(a)}" loading="lazy">
      <figcaption>{html.escape(a)}<br><small>清晰度 {sa:.0f}{' · 更清晰' if sa >= sb else ''}</small></figcaption></figure>
    <figure><img src="content/photos/large/{html.escape(b)}" loading="lazy">
      <figcaption>{html.escape(b)}<br><small>清晰度 {sb:.0f}{' · 更清晰' if sb > sa else ''}</small></figcaption></figure>
  </div>
</section>"""
        )

    with open(out, "w", encoding="utf-8") as f:
        f.write(
            f"""<!doctype html><meta charset="utf-8"><title>照片查重报告</title>
<style>
body{{font-family:-apple-system,"PingFang SC",sans-serif;margin:24px;background:#faf8f8;color:#222}}
h1{{font-size:20px}} .card{{background:#fff;border-radius:10px;padding:14px 16px;margin:0 0 16px;box-shadow:0 1px 4px rgba(0,0,0,.08)}}
h2{{font-size:14px;font-weight:600;margin:0 0 10px;color:#444}}
.pair{{display:flex;gap:12px;flex-wrap:wrap}} figure{{margin:0;flex:1 1 320px;min-width:260px}}
img{{width:100%;border-radius:6px;display:block}} figcaption{{font-size:12px;color:#666;margin-top:6px;word-break:break-all}}
</style>
<h1>照片查重候选：{len(rows)} 对（pHash ≤ {args.threshold}，按相似度排序）</h1>
<p style="font-size:13px;color:#666">pHash 只能说明构图接近，连拍与同场景不同姿势都可能命中——请并排看，确认后删 photos.json 里的一条并移除 thumb/large 同名文件。</p>
{''.join(cards) if cards else '<p>没有候选。</p>'}
"""
        )
    print(f"\nHTML 报告：{out}")


if __name__ == "__main__":
    main()
