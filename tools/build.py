#!/usr/bin/env python3
"""Dựng dữ liệu cho app từ các tệp nội dung viết bằng cú pháp gọn (xem README).

    python3 tools/build.py --content noi-dung --out dist            # bản nhiều tệp
    python3 tools/build.py --content noi-dung --out dist --offline  # thêm bản một tệp HTML

Mọi văn bản đều được escape ở đây; trình duyệt chỉ nhận HTML do script này sinh ra.
"""
import argparse, base64, hashlib, html, json, pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PARTS = ["Nền tảng", "Đánh giá trước mổ", "Tim mạch", "Thận – dịch", "Hô hấp", "Thần kinh",
         "Tiêu hóa", "Huyết học – đông máu", "Nhiễm trùng", "Sản khoa",
         "Hậu phẫu theo phẫu thuật", "Vấn đề cụ thể"]
CALL = {"nho": "Mẹo nhớ", "bay": "Cẩn thận", "moc": "Mốc số liệu", "capnhat": "Đối chiếu"}
CALLCLS = {"nho": "nho", "bay": "bay", "moc": "moc", "capnhat": "moi"}
PAGES = re.compile(r"(?:\s*\[\s*\d+(?:\s*[-–]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–]\s*\d+)?)*\s*\])+\s*$")


class Err(Exception):
    pass


def inline(s):
    s = html.escape(s.strip(), quote=False).replace("\\*", "\x01")
    s = re.sub(r"\[([^\]]+)\]\((https://[^)\s]+(?:\([^)\s]*\)[^)\s]*)*)\)",
               lambda m: f'<a href="{m[2].replace(chr(34), "")}" target="_blank" rel="noopener">{m[1]}</a>', s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)([^*]+?)(?<!\s)\*(?!\*)", r"<i>\1</i>", s)
    s = re.sub(r"(?<!\w)\[(\d{1,3})(?:[-–](\d{1,3}))?\]",
               lambda m: f'<button class="pg" data-p="{m[1]}">tr. {m[1]}{"–" + m[2] if m[2] else ""}</button>', s)
    s = s.replace("{{T}}", '<span class="lv t">đã đọc tóm tắt</span>')
    s = s.replace("{{P}}", '<span class="lv p">nguồn thứ cấp</span>')
    if "**" in s:
        raise Err("dấu ** chưa đóng: " + s[:120])
    return s.replace("\x01", "*")


def plain(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s))


def split_pages(title):
    m = PAGES.search(title)
    if not m:
        return title.strip(), []
    runs = []
    for grp in re.findall(r"\[([^\]]+)\]", m[0]):
        for part in grp.split(","):
            a, *b = re.split(r"[-–]", part.strip())
            runs.append([int(a), int(b[0]) if b else int(a)])
    return title[:m.start()].strip(), runs


def pg_html(runs):
    if not runs:
        return ""
    btn = "".join(f'<button class="pg" data-p="{a}">{a}{"–" + str(b) if b != a else ""}</button>' for a, b in runs)
    return f'<span class="pgs">tr. {btn}</span>'


def cells(line):
    line = line.strip()
    if not line.startswith("|") or not line.endswith("|"):
        raise Err("dòng bảng sai: " + line[:100])
    return [c.strip().replace("\x02", "|") for c in line[1:-1].replace("\\|", "\x02").split("|")]


def table(lines):
    head = cells(lines[0])
    if len(lines) < 2 or not re.fullmatch(r"\|[\s:|-]+\|", lines[1].strip()):
        raise Err("bảng thiếu dòng kẻ: " + lines[0][:100])
    rows = [cells(l) for l in lines[2:]]
    for r in rows:
        if len(r) != len(head):
            raise Err(f"lệch số cột ({len(r)}/{len(head)}): {' | '.join(r)[:140]}")
    longest = max([len(plain(inline(c))) for r in rows + [head] for c in r[1:]] or [0])
    named = [h for h in head[1:] if h]
    simple = len(head) <= 2 or (longest <= 16 and len(head) <= 6)
    stackable = len(named) == len(head) - 1 and len(set(named)) == len(named)
    cls = "" if simple else "stack" if stackable else "wide"
    if len(head) == 2 and max([len(plain(inline(r[0]))) for r in rows] or [0]) > 70:
        cls = "half"
    hd = "" if not any(head) else "<thead><tr>" + "".join(f"<th>{inline(h)}</th>" for h in head) + "</tr></thead>"
    body, name = [], ""
    for r in rows:
        # ô đầu để trống = cùng nhóm với hàng trên: lặp lại tên để không hàng nào mất tên thuốc
        rep = not r[0] and name and len(head) > 2
        name = r[0] or name
        tds = [f'<th scope="row"{" class=rep" if rep else ""}>{inline(name if rep else r[0])}</th>']
        for h, c in zip(head[1:], r[1:]):
            lab = f' data-l="{html.escape(plain(inline(h)), quote=True)}"' if cls == "stack" else ""
            tds.append(f"<td{lab}>{inline(c)}</td>")
        body.append("<tr>" + "".join(tds) + "</tr>")
    # khoảng số như 14–17 không được ngắt dòng ở giữa
    hd, body = (re.sub(r"(?<=\d)–(?=\d)", "\u2060–\u2060", x) for x in (hd, "".join(body)))
    return f'<div class="tb {cls}"><table class="k{len(head)}">{hd}<tbody>{body}</tbody></table></div>'


def flow(title, lines):
    name, runs = split_pages(title)
    out = []
    for l in lines:
        parts = [p.strip() for p in l.split(" :: ")]
        q, branches = parts[0], parts[1:]
        h = f'<p class="q">{inline(q)}</p>'
        if branches:
            bs = []
            for b in branches:
                a, sep, c = b.partition("→")
                bs.append(f"<li><b>{inline(a)}</b><span>{inline(c)}</span></li>" if sep and a.strip()
                          else f"<li><span>{inline(c if sep else b)}</span></li>")
            h += f'<ul class="br">{"".join(bs)}</ul>'
        out.append(f"<li>{h}</li>")
    return f'<figure class="flow hl"><figcaption>{inline(name)} {pg_html(runs)}</figcaption><ol>{"".join(out)}</ol></figure>'


def blocks(lines, ctx):
    """Phân tích một dãy dòng (không có heading ##) thành HTML."""
    out, i, n = [], 0, len(lines)
    while i < n:
        l = lines[i]
        s = l.strip()
        if not s:
            i += 1
        elif s.startswith("### "):
            t, runs = split_pages(s[4:])
            out.append(f"<h3>{inline(t)} {pg_html(runs)}</h3>")
            i += 1
        elif s.startswith("@flow ") or s.startswith("@lieu "):
            kind, title = s[1:5], s[6:]
            j = i + 1
            while j < n and lines[j].strip() != "@end":
                if lines[j].startswith(("@", "## ")):
                    raise Err(f"@{kind} thiếu @end: {title}")
                j += 1
            if j == n:
                raise Err(f"@{kind} thiếu @end: {title}")
            inner = [x for x in lines[i + 1:j] if x.strip()]
            if not inner:
                raise Err(f"@{kind} rỗng: {title}")
            if kind == "flow":
                out.append(flow(title, inner))
            else:
                name, runs = split_pages(title)
                ctx["dose"] += 1
                did = f'c{ctx["n"]}-l{ctx["dose"]}'
                body = blocks(inner, ctx)
                out.append(f'<figure class="dose hl" id="{did}"><figcaption>{inline(name)} {pg_html(runs)}</figcaption>{body}</figure>')
                ctx["doses"].append({"id": did, "t": plain(inline(name)), "h": body, "p": runs[0][0] if runs else None})
            i = j + 1
        elif s.startswith("|"):
            j = i
            while j < n and lines[j].strip().startswith("|"):
                # hai bảng viết liền nhau: dòng kẻ thứ hai báo bảng mới
                if j > i and j + 1 < n and re.fullmatch(r"\|[\s:|-]+\|", lines[j + 1].strip()):
                    break
                j += 1
            out.append(table(lines[i:j]))
            i = j
        elif s.startswith(">"):
            m = re.match(r">\s*\[!(\w+)\]\s*(.*)", s)
            if m:
                if m[1] not in CALL:
                    raise Err("callout lạ: " + m[1])
                buf, j = [m[2]] if m[2] else [], i + 1
            else:
                buf, j = [s[1:].strip()], i + 1
            while j < n and lines[j].strip().startswith(">") and not re.match(r">\s*\[!", lines[j].strip()):
                buf.append(lines[j].strip()[1:].strip())
                j += 1
            inner = blocks(buf, ctx)
            if m:
                kind = m[1]
                out.append(f'<aside class="{CALLCLS[kind]}{"" if kind == "capnhat" else " hl"}"><span class="tag">{CALL[kind]}</span>{inner}</aside>')
                if kind == "bay":
                    ctx["traps"].append(inner)
            else:
                out.append(f'<div class="formula hl">{inner}</div>')
            i = j
        elif re.match(r"\s*(-|\d+\.)\s", l):
            ordered = bool(re.match(r"\s*\d+\.\s", l))
            items, j = [], i
            while j < n:
                m = re.match(r"(\s*)(-|\d+\.)\s+(.*)", lines[j])
                if not m:
                    break
                if len(m[1]) >= 2 and items:
                    items[-1][1].append(m[3])
                elif bool(re.match(r"\d", m[2])) != ordered:
                    break
                else:
                    items.append([m[3], []])
                j += 1
            tag = "ol" if ordered else "ul"
            out.append(f"<{tag}>" + "".join(
                "<li>" + inline(t) + ("<ul>" + "".join(f"<li>{inline(x)}</li>" for x in sub) + "</ul>" if sub else "") + "</li>"
                for t, sub in items) + f"</{tag}>")
            i = j
        elif s.startswith("@"):
            raise Err("chỉ thị lạ: " + s[:80])
        else:
            out.append(f"<p>{inline(s)}</p>")
            i += 1
    return "".join(out)


def chapter(path):
    raw = path.read_text(encoding="utf8").replace("\r", "")
    m = re.match(r"---\n(.*?)\n---\n(.*)\Z", raw, re.S)
    if not m:
        raise Err("thiếu phần đầu ---")
    meta = dict(re.match(r"(\w+):\s*(.*)", l).groups() for l in m[1].split("\n"))
    if meta["part"] not in PARTS:
        raise Err("part lạ: " + meta["part"])
    a, b = map(int, meta["pdf"].split("-"))
    ch = {"n": int(meta["n"]), "title": meta["title"], "part": meta["part"], "pdf": [a, b],
          "why": "", "key": "", "sec": [], "moi": [], "cards": []}
    ctx = {"n": ch["n"], "dose": 0, "doses": [], "traps": []}
    head, *secs = re.split(r"(?m)^(?=## |@cards$)", m[2])
    hl = head.strip().split("\n")
    if not hl[0].startswith("@why "):
        raise Err("thiếu @why")
    ch["why"] = inline(hl[0][5:])
    if hl[1].strip() != "@key":
        raise Err("thiếu @key")
    ch["key"] = blocks(hl[2:], ctx)
    for sec in secs:
        ls = sec.rstrip("\n").split("\n")
        if ls[0] == "@cards":
            q = None
            for l in ls[1:]:
                if l.startswith("Q: "):
                    if q:
                        raise Err("Q thiếu A: " + q)
                    q = l[3:].strip()
                elif l.startswith("A: ") and q:
                    ch["cards"].append({"id": f'{ch["n"]}-' + hashlib.sha1(q.encode()).hexdigest()[:8],
                                        "q": inline(q), "a": inline(l[3:])})
                    q = None
                elif l.strip():
                    raise Err("dòng thẻ lạ: " + l[:80])
            if q:
                raise Err("Q thiếu A: " + q)
            continue
        t, runs = split_pages(ls[0][3:])
        for x, y in runs:
            if not (a <= x <= y <= b):
                raise Err(f"trang {x}-{y} ngoài chương ({a}-{b}): {t}")
        body = blocks(ls[1:], ctx)
        if t == "Đối chiếu bằng chứng sau sách":
            ch["moi"] = re.findall(r'<aside class="moi"><span class="tag">[^<]*</span>(.*?)</aside>', body)
            continue
        ch["sec"].append({"t": plain(inline(t)), "p": runs, "h": body})
    ch["doses"], ch["traps"] = ctx["doses"], ctx["traps"]
    if not ch["cards"] or not ch["sec"]:
        raise Err("thiếu thẻ hoặc mục")
    if len({c["id"] for c in ch["cards"]}) != len(ch["cards"]):
        raise Err("trùng thẻ")
    return ch


def glossary(path, chapters):
    if not path.exists():
        return []
    text = {c["n"]: " ".join([c["title"], plain(c["why"] + c["key"])] + [s["t"] + " " + plain(s["h"]) for s in c["sec"]]
                             + [plain(x) for x in c["moi"]] + [plain(x["q"] + " " + x["a"]) for x in c["cards"]]) for c in chapters}
    out = []
    for l in path.read_text(encoding="utf8").splitlines():
        if not l.strip() or l.startswith("#"):
            continue
        k, vi, *en = [x.strip() for x in l.split("|")]
        rx = re.compile(r"(?<![\w])" + re.escape(k) + r"(?![\w])")
        used = [n for n, t in text.items() if rx.search(t)]
        if used:
            out.append({"k": k, "vi": vi, "en": en[0] if en else "", "c": used})
        else:
            print("  (viết tắt không dùng, bỏ qua)", k)
    return sorted(out, key=lambda x: x["k"].lower())


def dump_lines(items):
    return "[\n" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in items) + "\n]\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--content", default=str(ROOT / "noi-dung-mau"))
    ap.add_argument("--out", default=str(ROOT / "dist"))
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--vendor", help="thư mục chứa pdf.min.js, pdf.worker.min.js và fonts.css cho bản offline")
    a = ap.parse_args()
    src, out = pathlib.Path(a.content), pathlib.Path(a.out)
    chapters, bad = [], 0
    for p in sorted(src.glob("[0-9]*.md")):
        try:
            chapters.append(chapter(p))
        except Err as e:
            bad += 1
            print(f"LỖI {p.name}: {e}")
    if bad:
        sys.exit(f"{bad} tệp lỗi")
    gl = glossary(src / "viet-tat.txt", chapters)
    out.mkdir(parents=True, exist_ok=True)
    for d in ("css", "js"):
        shutil.copytree(ROOT / d, out / d, dirs_exist_ok=True)
    (out / "data").mkdir(exist_ok=True)
    book, gloss = dump_lines(chapters), dump_lines(gl)
    (out / "data/book.json").write_text(book, encoding="utf8")
    (out / "data/viet-tat.json").write_text(gloss, encoding="utf8")
    page = (ROOT / "index.html").read_text(encoding="utf8")
    (out / "index.html").write_text(page, encoding="utf8")
    st = {k: sum(len(c[k]) for c in chapters) for k in ("sec", "cards", "doses", "traps", "moi")}
    print(f"{len(chapters)} chương · {st} · {len(gl)} viết tắt · book.json {len(book.encode()) // 1024} KB")
    if a.offline:
        js_safe = lambda s: s.replace("</script", "<\\/script").replace("<!--", "<\\!--")
        one = page
        css = (ROOT / "css/app.css").read_text(encoding="utf8")
        vend = pathlib.Path(a.vendor) if a.vendor else None
        if vend and (vend / "fonts.css").exists():
            css = (vend / "fonts.css").read_text(encoding="utf8") + css
        one = re.sub(r'<link rel="(?:preconnect|stylesheet)"[^>]*googleapis[^>]*>\n?|<link rel="preconnect"[^>]*>\n?', "", one)
        one = one.replace('<link rel="stylesheet" href="css/app.css">', "<style>\n" + css + "</style>")
        data = f'<script type="application/json" id="d-book">{book.replace("<", chr(92) + "u003c")}</script>\n' \
               f'<script type="application/json" id="d-gloss">{gloss.replace("<", chr(92) + "u003c")}</script>\n'
        if vend and (vend / "pdf.min.js").exists():
            for i, f in (("d-pdf", "pdf.min.js"), ("d-pdfw", "pdf.worker.min.js")):
                data += f'<script type="text/plain" id="{i}">{base64.b64encode((vend / f).read_bytes()).decode()}</script>\n'
        def ins(m):
            return "<script>\n" + js_safe((ROOT / m[1]).read_text(encoding="utf8")) + "</script>"
        one = re.sub(r'<script src="(js/[\w.-]+)"></script>', ins, one)
        one = one.replace("<!--data-->", data)
        (out / "y-hoc-chu-phau-offline.html").write_text(one, encoding="utf8")
        print("offline", (out / "y-hoc-chu-phau-offline.html").stat().st_size // 1024, "KB")



if __name__ == "__main__":
    main()
