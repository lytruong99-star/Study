/* Nội dung chương (book.json) là HTML do tools/build.py sinh ra và đã escape ở đó.
   Mọi chuỗi khác (ô tìm kiếm, viết tắt) đi qua esc() hoặc textContent. */
{
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const main = $('#main');
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const txt = h => { const d = new DOMParser().parseFromString(h.replace(/<\/(p|li|td|th|h3|figcaption|span)>/g, ' $&'), 'text/html'); return d.body.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim(); };
  const fold = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[₀-₉]/g, c => c.charCodeAt(0) - 8320).toLowerCase();
  const HUE = { 'Nền tảng': '#d5dadd', 'Đánh giá trước mổ': '#ffe04d', 'Tim mạch': '#ff9187', 'Thận – dịch': '#ffb454', 'Hô hấp': '#86cdff',
    'Thần kinh': '#cbb0f5', 'Tiêu hóa': '#c3dc92', 'Huyết học – đông máu': '#ffa9c1', 'Nhiễm trùng': '#9be3c6', 'Sản khoa': '#ffc6a5',
    'Hậu phẫu theo phẫu thuật': '#a5dbe2', 'Vấn đề cụ thể': '#e3c89d' };
  const STEP = [0, 1, 3, 7, 16, 35, 70], NEW_PER_DAY = 20;
  // hộp kế tiếp khi trả lời "Nhớ": thẻ mới thuộc ngay thì bỏ qua mốc 1 ngày
  const up = v => v ? Math.min(v[0] + 1, STEP.length - 1) : 2;
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
  let book = [], gloss = [], by = {}, cards = [], index = null, query = '', scope = 'all', dose = '';

  const chLabel = c => `Chương ${c.n}`, hue = c => `--pc:${HUE[c.part]}`;
  const say = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 2200); };
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';
  const pages = ps => ps.length ? `<span class="pgs">tr. ${ps.map(([a, b]) => `<button class="pg" data-p="${a}">${a}${b > a ? '–' + b : ''}</button>`).join('')}</span>` : '';

  /* ---- thẻ nhớ: hộp Leitner, [hộp, ngày đến hạn] ---- */
  const inScope = c => scope === 'all' || (scope[0] === 'p' ? c.ch.part === scope.slice(2) : c.ch.n === +scope.slice(2));
  const stat = list => {
    const t = today(); let due = 0, fresh = 0, known = 0;
    for (const c of list) { const v = Store.get('cards', c.id); if (!v) fresh++; else { if (v[1] <= t) due++; if (v[0] >= 4) known++; } }
    return { due, fresh, known, n: list.length };
  };
  const newLeft = () => { const v = Store.get('set', 'new'); return Math.max(0, NEW_PER_DAY - (v && v[0] === today() ? v[1] : 0)); };

  /* ---- trang đầu ---- */
  const wave = (w, h, kind) => {
    const beat = 92, n = Math.ceil(w / beat) + 1, y = h * .62; let d = `M0 ${y}`;
    for (let i = 0; i < n; i++) {
      const x = i * beat, P = (a, b) => `${(x + a).toFixed(1)} ${(y - b * h).toFixed(1)}`;
      if (kind === 'g') d += `L${P(10, 0)}Q${P(17, .13)} ${P(24, 0)}L${P(33, 0)}L${P(36, -.07)}L${P(41, .55)}L${P(46, -.2)}L${P(50, 0)}L${P(58, 0)}Q${P(68, .2)} ${P(78, 0)}L${P(92, 0)}`;
      if (kind === 'c') d += `C${P(8, -.02)} ${P(12, .42)} ${P(24, .42)}C${P(34, .42)} ${P(36, .16)} ${P(44, .18)}C${P(56, .2)} ${P(66, -.16)} ${P(92, -.16)}`.replace(/^/, i ? '' : `L${P(0, -.16)}`);
      if (kind === 'r') d += `${i ? '' : `L${P(0, -.2)}`}C${P(6, -.2)} ${P(10, .48)} ${P(18, .48)}C${P(28, .48)} ${P(32, .12)} ${P(38, .08)}L${P(42, .16)}C${P(56, .1)} ${P(74, -.16)} ${P(92, -.2)}`;
    }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
  };
  function home() {
    const st = stat(cards), read = book.filter(c => Store.get('read', c.n)).length, last = Store.get('last', 'h');
    const todo = st.due + Math.min(st.fresh, newLeft()), lastCh = last && by[last.n];
    const line = (k, v, t) => `<div class="ch ${k}"><div class="wv">${wave(innerWidth < 640 ? 300 : 1000, 84, k)}</div><div class="v"><b>${v}</b><span>${t}</span></div></div>`;
    const parts = Object.keys(HUE).map(p => [p, book.filter(c => c.part === p)]).filter(x => x[1].length);
    const stars = Object.entries(Store.all('star')).filter(([, v]) => v[0]).map(([id]) => id.match(/^c(\d+)-m(\d+)$/)).filter(m => m && by[m[1]]?.sec[m[2] - 1]);
    main.innerHTML = `
    <section class="mon"><div class="wrap">
      <h1>Y học chu phẫu</h1>
      <p class="sub">Bản chắt lọc cho bác sĩ gây mê hồi sức, từ sách Perioperative Medicine: Managing for Outcome, ấn bản 2 (Newman, Fleisher, Ko, Mythen; Elsevier 2022).</p>
      <div class="lead">
        ${line('g', todo, 'thẻ cần ôn<br>hôm nay')}
        ${line('c', Math.round(read / book.length * 100) + '%', `đã đọc<br>${read}/${book.length} chương`)}
        ${line('r', st.known, `thẻ đã thuộc<br>trên ${st.n}`)}
      </div>
      <div class="row">
        <a class="btn pri" href="#the">${todo ? 'Ôn thẻ hôm nay' : 'Mở thẻ nhớ'}</a>
        <a class="btn" href="#${lastCh ? last.h : 'c' + book[0].n}">${lastCh ? `Đọc tiếp chương ${lastCh.n}: ${esc(lastCh.title)}` : 'Bắt đầu từ chương ' + book[0].n}</a>
      </div>
    </div></section>
    ${stars.length ? `<section class="wrap saved"><h2>Mục đã lưu</h2>${stars.map(m => `<a class="hit" href="#${m[0]}"><b>${esc(by[m[1]].sec[m[2] - 1].t)}</b><small>${chLabel(by[m[1]])}: ${esc(by[m[1]].title)}</small></a>`).join('')}</section>` : ''}
    <section class="wrap parts">${parts.map(([p, cs]) => `<div class="part" style="--pc:${HUE[p]}"><h2>${p}</h2><ol>${cs.map(c => `
      <li><a href="#c${c.n}"><span class="no">${c.n}</span><span class="t">${esc(c.title)}</span>${Store.get('read', c.n) ? '<span class="ok" aria-label="đã đọc">✓</span>' : ''}</a></li>`).join('')}</ol></div>`).join('')}</section>
    <section class="wrap"><p class="note">Số trong ô vuông là số chương của sách. ${missing()} Đây là tài liệu học, không thay cho phác đồ của bệnh viện, nhãn thuốc và hướng dẫn hiện hành. <a href="#gioi-thieu">Cách bản này được soạn và những gì chưa kiểm chứng</a>. <span id="where">${Store.where()}</span></p></section>`;
  }
  const missing = () => { const all = book.at(-1).n, gone = [...Array(all).keys()].map(i => i + 1).filter(n => !by[n]); return gone.length && book.length > 5 ? `Tệp PDF được cung cấp không có chương ${gone.join(' và ')} (<a href="#gioi-thieu">vì sao</a>).` : ''; };

  /* ---- chương ---- */
  function chapter(n, sec) {
    const c = by[n], i = book.indexOf(c), quick = Store.get('set', 'quick'), hide = Store.get('set', 'hide');
    const prev = book[i - 1], next = book[i + 1];
    const items = c.sec.map((s, k) => [`c${n}-m${k + 1}`, s.t]).concat(c.moi.length ? [[`c${n}-moi`, 'Đối chiếu bằng chứng sau sách']] : []);
    main.innerHTML = `<div style="${hue(c)}">
    <header class="band"><div class="wrap"><p class="m">${c.part} · ${chLabel(c)} · ${pages([c.pdf])} trong PDF</p><h1>${esc(c.title)}</h1><p class="why">${c.why}</p></div></header>
    <div class="wrap tools row">
      <div class="seg" role="group" aria-label="Chế độ đọc"><button data-act="full" aria-pressed="${!quick}">Đầy đủ</button><button data-act="quick" aria-pressed="${!!quick}">Ôn nhanh</button></div>
      <button class="btn" data-act="hide" aria-pressed="${!!hide}">Che từ khóa</button>
      <button class="btn" data-act="read" aria-pressed="${!!Store.get('read', n)}">${Store.get('read', n) ? 'Đã đọc' : 'Đánh dấu đã đọc'}</button>
      <button class="btn" data-act="deck">Ôn ${c.cards.length} thẻ của chương</button>
      <div class="seg" role="group" aria-label="Cỡ chữ"><button data-act="small" aria-label="Chữ nhỏ hơn">A−</button><button data-act="big" aria-label="Chữ lớn hơn">A+</button></div>
    </div>
    <div class="wrap cols">
      <nav class="toc" aria-label="Trong chương">${items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav>
      <article class="doc">
        <details class="mtoc"><summary>Trong chương này: ${items.length} mục</summary>${items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</details>
        <section class="key"><h2>Cốt lõi cần nhớ</h2>${c.key}</section>
        ${c.sec.map((s, k) => { const id = `c${n}-m${k + 1}`; return `<section class="sec" id="${id}"><h2>${esc(s.t)} ${pages(s.p)}<button class="star" data-star="${id}" aria-pressed="${!!Store.get('star', id)}" aria-label="Lưu mục này">${STAR}</button></h2><div class="b">${s.h}</div></section>`; }).join('')}
        ${c.moi.length ? `<section id="c${n}-moi"><h2>Đối chiếu bằng chứng sau sách</h2><p class="dim">Phần này không có trong sách. "Đã đọc tóm tắt": số liệu lấy từ tóm tắt bài báo trên PubMed. "Nguồn thứ cấp": lấy từ trang của hội hoặc bài tóm lược, chưa đọc toàn văn, cần mở bản gốc trước khi áp dụng.</p>${c.moi.map(m => `<aside class="moi">${m}</aside>`).join('')}</section>` : ''}
        <div class="nav2">${prev ? `<a class="btn" href="#c${prev.n}">Chương ${prev.n}: ${esc(prev.title)}</a>` : ''}${next ? `<a class="btn" href="#c${next.n}">Chương ${next.n}: ${esc(next.title)}</a>` : ''}</div>
      </article>
    </div></div>`;
    // ôn nhanh chỉ giữ bảng, lưu đồ, mẹo nhớ, mốc số liệu, cảnh báo
    for (const s of $$('.sec')) {
      let any = false, h3 = null;
      for (const e of $('.b', s).children) {
        const keep = e.matches('.hl,.tb');
        if (e.tagName === 'H3') { h3 = e; e.classList.add('lo'); continue; }
        if (keep) { any = true; h3?.classList.remove('lo'); } else e.classList.add('lo');
      }
      s.classList.toggle('nohl', !any);
      if (!any) $$(`.toc a[href="#${s.id}"],.mtoc a[href="#${s.id}"]`).forEach(a => a.classList.add('x'));
    }
    modes();
    const h = `c${n}${sec ? '-' + sec : ''}`;
    Store.set('last', 'h', { n, h });
    const el = sec && document.getElementById(h);
    if (el) { el.scrollIntoView(); find(el); } else scrollTo(0, 0);
    spy();
  }
  function modes() {
    main.classList.toggle('quick', !!Store.get('set', 'quick') && !!$('.doc'));
    main.classList.toggle('hide', !!Store.get('set', 'hide') && !!$('.doc'));
    const z = Store.get('set', 'size') || 0; document.documentElement.style.setProperty('--fs', z ? `${17 + z}px` : '');
  }
  let ob;
  function spy() {
    ob?.disconnect(); const links = new Map($$('.toc a').map(a => [a.hash.slice(1), a]));
    ob = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.removeAttribute('aria-current')); links.get(e.target.id)?.setAttribute('aria-current', 'true'); } }), { rootMargin: '-15% 0px -75% 0px' });
    $$('.doc>section[id]').forEach(s => ob.observe(s));
  }
  // tô chữ vừa tìm trong mục mở ra từ kết quả tìm kiếm
  function find(el) {
    if (!query || !window.Highlight) return;
    const words = fold(query).split(/\s+/).filter(w => w.length > 1), rs = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let nd; (nd = tw.nextNode());) {
      const f = [...nd.data].map(fold).join('') === fold(nd.data) && fold(nd.data).length === nd.data.length ? fold(nd.data) : '';
      for (const w of words) for (let i = f.indexOf(w); i >= 0; i = f.indexOf(w, i + 1)) { const r = new Range(); r.setStart(nd, i); r.setEnd(nd, i + w.length); rs.push(r); }
    }
    CSS.highlights.set('find', new Highlight(...rs));
  }

  /* ---- tìm kiếm ---- */
  const build = () => index ||= book.flatMap(c => [
    { h: `c${c.n}`, c, t: 'Cốt lõi cần nhớ', b: txt(c.why + ' ' + c.key) },
    ...c.sec.map((s, k) => ({ h: `c${c.n}-m${k + 1}`, c, t: s.t, b: txt(s.h) })),
    ...(c.moi.length ? [{ h: `c${c.n}-moi`, c, t: 'Đối chiếu bằng chứng sau sách', b: txt(c.moi.join(' ')) }] : []),
  ].map(x => ({ ...x, ft: fold(x.t + ' ' + c.title), fb: fold(x.b) })));
  // "nhồi máu cơ tim" cũng tìm "NMCT" và ngược lại
  const variants = q => {
    const f = fold(q).trim(), out = [f];
    for (const g of gloss) { const k = fold(g.k), v = fold(g.vi); if (v.length > 5 && f.includes(v)) out.push(f.replace(v, k)); else if (f.split(/\s+/).includes(k) && v.split(' ').length < 6) out.push(f.split(/\s+/).map(w => w === k ? v : w).join(' ')); }
    return out.slice(0, 4);
  };
  function search(q) {
    const hits = new Map();
    for (const v of variants(q)) {
      const ws = v.split(/\s+/).filter(Boolean); if (!ws.length) continue;
      const rx = ws.map(w => new RegExp((w.length < 4 ? '(?<![a-z0-9])' : '') + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (w.length < 4 ? '(?![a-z0-9])' : ''), 'g'));
      for (const x of build()) {
        let sc = 0, at = -1;
        for (const [i, r] of rx.entries()) { const inT = x.ft.search(r) >= 0, m = [...x.fb.matchAll(r)]; if (!inT && !m.length) { sc = 0; break; } sc += (inT ? 6 : 0) + Math.min(m.length, 5); if (m.length && (at < 0 || !i)) at = m[0].index; }
        if (!sc) continue;
        const ph = x.fb.indexOf(v); if (ph >= 0) { sc += 8; at = ph; } if (x.ft.includes(v)) sc += 10;
        const old = hits.get(x.h); if (!old || old.sc < sc) hits.set(x.h, { x, sc, at: Math.max(0, at), ws });
      }
    }
    return [...hits.values()].sort((a, b) => b.sc - a.sc);
  }
  const snippet = ({ x, at, ws }) => {
    if (x.b.length !== x.fb.length) return esc(x.b.slice(Math.max(0, at - 70), at + 170));
    const a = Math.max(0, x.b.lastIndexOf(' ', at - 60) + 1), b = Math.min(x.b.length, a + 230), f = x.fb.slice(a, b); let o = '', i = 0;
    while (i < f.length) { const w = ws.find(w => f.startsWith(w, i)); if (w) { o += `<mark>${esc(x.b.slice(a + i, a + i + w.length))}</mark>`; i += w.length; } else o += esc(x.b[a + i++]); }
    return (a ? '… ' : '') + o + (b < x.b.length ? ' …' : '');
  };
  function find_view() {
    main.innerHTML = `<div class="wrap"><header class="pagehd"><h1>Tìm trong toàn bộ nội dung</h1></header>
      <div class="sticky"><input id="q" type="search" placeholder="Ví dụ: ngung apixaban, tut huyet ap, MEP" aria-label="Từ cần tìm" autocomplete="off" enterkeyhint="search"></div><p class="dim" id="qn" role="status"></p><div class="list" id="hits"></div></div>`;
    const q = $('#q'); q.value = query;
    const run = () => {
      query = q.value.trim(); window.CSS?.highlights?.clear();
      if (query.length < 2) { $('#qn').textContent = 'Gõ có dấu hay không dấu đều được. Viết tắt và viết đầy đủ được tìm cùng lúc.'; $('#hits').innerHTML = ''; return; }
      const r = search(query);
      $('#qn').textContent = r.length ? `${r.length} mục${r.length > 50 ? ', hiện 50 mục khớp nhất' : ''}` : 'Không thấy mục nào. Thử ít từ hơn hoặc tên thuốc gốc.';
      $('#hits').innerHTML = r.slice(0, 50).map(h => `<a class="hit" href="#${h.x.h}"><b>${esc(h.x.t)}</b><small>${chLabel(h.x.c)}: ${esc(h.x.c.title)}</small><span>${snippet(h)}</span></a>`).join('');
    };
    let t; q.oninput = () => { clearTimeout(t); t = setTimeout(run, 120); }; run();
    if (matchMedia('(pointer:fine)').matches) q.focus();
  }

  /* ---- tra liều ---- */
  function doses() {
    main.innerHTML = `<div class="wrap"><header class="pagehd"><h1>Tra liều và ngưỡng</h1><p>Các bảng liều, mốc thời gian và ngưỡng trong bản chắt lọc, gom về một chỗ. Đối chiếu nhãn thuốc và phác đồ tại nơi làm việc trước khi dùng.</p></header>
      <div class="sticky two"><input id="dq" type="search" placeholder="Lọc: noradrenalin, heparin, natri…" aria-label="Lọc bảng" autocomplete="off"><select id="dp" aria-label="Chọn phần"><option value="">Tất cả các phần</option>${Object.keys(HUE).filter(p => book.some(c => c.part === p && c.doses.length)).map(p => `<option>${p}</option>`).join('')}</select></div>
      <div class="list" id="dl"></div></div>`;
    const all = book.flatMap(c => c.doses.map(d => ({ c, d, f: fold(d.t + ' ' + txt(d.h)) }))), q = $('#dq'), p = $('#dp'); q.value = dose;
    const run = () => {
      dose = q.value.trim(); const ws = fold(dose).split(/\s+/).filter(Boolean);
      const r = all.filter(x => (!p.value || x.c.part === p.value) && ws.every(w => x.f.includes(w))), open = ws.length && r.length <= 12;
      let last = 0;
      $('#dl').innerHTML = r.map(({ c, d }) => `${c.n !== last && (last = c.n) ? `<h2 style="${hue(c)}"><span class="no">${c.n}</span>${esc(c.title)}</h2>` : ''}<details${open ? ' open' : ''}><summary>${esc(d.t)}</summary>${d.h}<p><a href="#c${c.n}">Đọc trong chương ${c.n}</a> ${d.p ? pages([[d.p, d.p]]) : ''}</p></details>`).join('') || '<p class="dim">Không có bảng nào khớp.</p>';
    };
    let t; q.oninput = () => { clearTimeout(t); t = setTimeout(run, 120); }; p.onchange = run; run();
  }

  /* ---- thẻ nhớ ---- */
  let deck = null;
  function start() {
    const t = today(), list = cards.filter(inScope), v = c => Store.get('cards', c.id);
    const due = list.filter(c => v(c)?.[1] <= t).sort((a, b) => v(a)[1] - v(b)[1]);
    const fresh = list.filter(c => !v(c)).slice(0, scope[0] === 'c' ? 99 : newLeft());
    deck = { q: [...due, ...fresh], done: 0, open: false, scope }; deck.n = deck.q.length;
  }
  function cardsView() {
    if (!deck || deck.scope !== scope) start();
    const list = cards.filter(inScope), st = stat(list), c = deck.q[0], v = c && Store.get('cards', c.id);
    const opt = (val, t) => `<option value="${val}"${val === scope ? ' selected' : ''}>${esc(t)}</option>`, day = n => n >= 30 ? `${Math.round(n / 30)} tháng` : `${n} ngày`;
    main.innerHTML = `<div class="wrap deck"${c ? ` style="${hue(c.ch)}"` : ''}>
      <select id="sc" aria-label="Phạm vi ôn">${opt('all', 'Tất cả các chương')}${Object.keys(HUE).filter(p => book.some(c => c.part === p)).map(p => opt('p:' + p, 'Phần: ' + p)).join('')}${book.map(c => opt('c:' + c.n, `Chương ${c.n}: ${c.title}`)).join('')}</select>
      <div class="st"><span><b>${st.due}</b>đến hạn</span><span><b>${st.fresh}</b>chưa học</span><span><b>${st.known}</b>đã thuộc</span></div>
      <div class="bar" role="img" aria-label="Đã ôn ${deck.done} trên ${deck.n} thẻ"><i style="width:${deck.n ? deck.done / deck.n * 100 : 100}%"></i></div>
      ${c ? `<div class="card" id="card" tabindex="-1"><a class="from" href="#c${c.ch.n}">${chLabel(c.ch)}: ${esc(c.ch.title)}</a><p class="q">${c.q}</p>${deck.open ? `<p class="a">${c.a}</p>` : ''}</div>
      ${deck.open ? `<div class="ans"><button class="btn" data-ans="0">Quên<small>hỏi lại ngay</small></button><button class="btn" data-ans="1">Khó<small>1 ngày</small></button><button class="btn pri" data-ans="2">Nhớ<small>${day(STEP[up(v)])}</small></button></div>` : '<button class="btn pri" data-ans="show" style="width:100%">Xem đáp án</button>'}
      <p class="dim" style="margin-top:14px">Tự trả lời thành lời rồi mới mở đáp án. Phím tắt: cách để mở, 1 quên, 2 khó, 3 nhớ.</p>`
      : `<div class="card" style="--pc:#d5dadd"><p class="q">${deck.done ? 'Xong lượt này.' : 'Chưa có thẻ nào đến hạn ở phạm vi này.'}</p><p>Mỗi ngày app đưa thêm tối đa ${NEW_PER_DAY} thẻ mới. Muốn học thêm, chọn một chương cụ thể ở ô trên.</p></div><a class="btn" href="#muc-luc">Về mục lục</a>`}</div>`;
    $('#sc').onchange = e => { scope = e.target.value; deck = null; cardsView(); };
  }
  function answer(a) {
    const c = deck.q[0]; if (!c) return;
    if (a === 'show') { deck.open = true; return cardsView(); }
    if (!deck.open) return;
    const v = Store.get('cards', c.id), t = today(), box = v ? v[0] : 0; deck.q.shift(); deck.open = false;
    if (!v) { const s = Store.get('set', 'new'); Store.set('set', 'new', [t, (s && s[0] === t ? s[1] : 0) + 1]); }
    if (a === 0) { Store.set('cards', c.id, [0, t]); deck.q.splice(Math.min(3, deck.q.length), 0, c); }
    else { Store.set('cards', c.id, a === 1 ? [Math.max(1, box), t + 1] : [up(v), t + STEP[up(v)]]); deck.done++; }
    cardsView();
  }

  /* ---- trang phụ ---- */
  const page = (h, p, body) => { main.innerHTML = `<div class="wrap"><header class="pagehd"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</header>${body}</div>`; };
  const group = (key, f) => `<div class="list doc">${book.filter(c => c[key].length).map(c => `<h2 style="${hue(c)}"><span class="no">${c.n}</span><a href="#c${c.n}" style="color:inherit">${esc(c.title)}</a></h2>${c[key].map(f).join('')}`).join('')}</div>`;
  const views = {
    'muc-luc': home, the: cardsView, lieu: doses, tim: find_view,
    them: () => page('Thêm', '', `<div class="list more">${[['moi', 'Đối chiếu bằng chứng sau sách', 'Thử nghiệm và hướng dẫn mới hơn sách, xếp theo chương, có đường dẫn tới bài gốc.'], ['bay', 'Chỗ cần cẩn thận trong bản dịch', 'Lỗi dịch, sai đơn vị, số liệu mâu thuẫn trong tệp PDF.'], ['viet-tat', 'Viết tắt', `${gloss.length} chữ viết tắt dùng trong app.`], ['pdf', 'Mở PDF gốc', 'Đọc trang sách bên cạnh bản chắt lọc.'], ['gioi-thieu', 'Cách bản này được soạn', 'Nguồn, phạm vi, những gì chưa kiểm chứng.']].map(([h, t, d]) => `<a class="hit" href="#${h}"><b>${t}</b><span>${d}</span></a>`).join('')}</div>`),
    moi: () => page('Đối chiếu bằng chứng sau sách', 'Sách in năm 2022. Các mục dưới đây được đối chiếu thêm với PubMed và trang của các hội chuyên môn tới tháng 12/2026. "Đã đọc tóm tắt" nghĩa là số liệu lấy từ tóm tắt bài báo, "nguồn thứ cấp" nghĩa là chưa đọc bản gốc.', group('moi', m => `<aside class="moi">${m}</aside>`)),
    bay: () => page('Chỗ cần cẩn thận trong bản dịch', 'Những chỗ bản dịch hoặc bảng in có vẻ sai so với bản tiếng Anh, sinh lý hoặc nhãn thuốc. Nhiều nhận định là suy luận của người soạn. Khi còn nghi ngờ, mở trang PDF và tra bản gốc.', group('traps', t => `<aside class="bay">${t}</aside>`)),
    'viet-tat': () => {
      page('Viết tắt', '', `<div class="sticky"><input id="gq" type="search" placeholder="Lọc viết tắt hoặc nghĩa" aria-label="Lọc" autocomplete="off"></div><div class="list"><dl id="gl"></dl></div>`);
      const run = () => { const f = fold($('#gq').value.trim()); $('#gl').innerHTML = gloss.filter(g => fold(g.k + ' ' + g.vi + ' ' + g.en).includes(f)).map(g => `<div class="gl"><dt>${esc(g.k)}</dt><dd>${esc(g.vi)}${g.en ? `<small lang="en">${esc(g.en)}</small>` : ''}</dd></div>`).join(''); };
      $('#gq').oninput = run; run();
    },
    'gioi-thieu': () => page('Cách bản này được soạn', '', `<div class="list doc">
      <h2>Nguồn</h2><p>Bản tiếng Việt của <i>Perioperative Medicine: Managing for Outcome</i>, ấn bản 2 (Newman, Fleisher, Ko, Mythen; Elsevier 2022), từ tệp PDF do người dùng cung cấp. Nội dung ở đây được viết lại, sắp xếp lại và rút gọn; không phải bản sao của sách. Số trang là <b>số trang của tệp PDF</b>, không phải số in trên trang sách.</p>
      <h2>Phạm vi</h2><p>Có ${book.length} chương: ${book.length > 5 ? '1–34 và 37–42.</p><p><b>Thiếu chương 35 (ghép tạng) và 36 (đa chấn thương)</b> vì tệp PDF mất các trang đó: trang PDF 547 là trang in 529, trang PDF 548 đã là trang in 552. Mục lục của sách vẫn ghi hai chương ở trang 530 và 543.</p><p>Danh sách tác giả còn nhắc chương 43–47 (chăm sóc giảm nhẹ, kinh tế y tế, đo lường chất lượng, chăm sóc theo giá trị, chuyển tiếp về nhà). Bản dịch này không có, mục lục của nó dừng ở chương 42.' : book.map(c => c.n).join(', ') + '.'}</p>
      <h2>Đã kiểm tra đến đâu</h2><ul><li>Phần chắt lọc dựa trên chữ trích từ PDF; một số hình và bảng được xem lại bằng ảnh trang. Chưa có bác sĩ thứ hai rà lại.</li><li>Khoảng 3.500 con số đã được dò bằng máy với chữ của đúng chương trong PDF. Những số không khớp đã được xem lại từng cái. Cách này bắt được số chép sai, nhưng <b>không bắt được</b> số đúng đặt nhầm thuốc hay nhầm đối tượng.</li><li>Đã dò thêm chiều ngược lại, từ PDF sang bản chắt lọc: số có đơn vị, tên thuốc và các trang chưa được dẫn tới, rồi bổ sung chỗ thiếu. Ý không có số hay tên thuốc thì phép dò này <b>không bắt được</b>.</li><li>Phần đối chiếu: đa số chỉ đọc <b>tóm tắt</b> bài báo trên PubMed. Toàn văn các hướng dẫn ASRA 2025, AHA/ACC 2024, SSC 2026 và AHA 2025 chưa đọc được.</li><li>Ghi chú về lỗi dịch có phần là suy luận, vì không có bản tiếng Anh để so.</li></ul>
      <h2>Sách không nói tới</h2><p>Bản chắt lọc bám theo sách, nên chủ đề sách bỏ qua thì ở đây cũng không có. Ví dụ: tăng thân nhiệt ác tính chỉ được nhắc một lần trong danh sách nguyên nhân nhịp nhanh, không có liều dantrolen. Các tình huống cấp cứu gây mê như vậy cần tra nguồn khác.</p>
      <h2>Dùng an toàn</h2><p>Kiểm tra lại liều, đơn vị, đường dùng, chức năng thận – gan và chống chỉ định trước khi áp dụng cho bệnh nhân. Phác đồ bệnh viện và nhãn thuốc hiện hành luôn được ưu tiên.</p>
      <h2>Lưu tiến độ</h2><p>${Store.where()} Tệp PDF bạn mở chỉ nằm trên máy này.</p></div>`),
    pdf: () => { them(); Pdf.open(); },
  };
  const them = () => views.them();
  const TAB = { moi: 'them', bay: 'them', 'viet-tat': 'them', 'gioi-thieu': 'them', pdf: 'them' };

  function route() {
    const h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^c(\d+)(?:-(\w+))?$/);
    window.CSS?.highlights?.clear();
    if (m && by[m[1]]) {
      const el = main.dataset.ch === m[1] && m[2] && document.getElementById(h);
      if (el) { el.scrollIntoView(); Store.set('last', 'h', { n: +m[1], h }); find(el); return; }
      main.dataset.ch = m[1]; chapter(+m[1], m[2]);
    } else { if (h === 'main') return; main.dataset.ch = ''; (views[h] || home)(); modes(); scrollTo(0, 0); }
    const tab = m ? 'muc-luc' : TAB[h] || (views[h] ? h : 'muc-luc');
    $$('#nav a').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('button,b'); if (!t) return;
    if (t.dataset.p) return Pdf.open(+t.dataset.p);
    if (t.dataset.ans) return answer(t.dataset.ans === 'show' ? 'show' : +t.dataset.ans);
    if (t.dataset.star) { const on = !Store.get('star', t.dataset.star); Store.set('star', t.dataset.star, on); t.setAttribute('aria-pressed', on); return say(on ? 'Đã lưu. Xem lại ở trang mục lục.' : 'Đã bỏ lưu.'); }
    if (t.tagName === 'B' && main.classList.contains('hide') && t.closest('.doc')) return t.classList.toggle('on');
    const n = +main.dataset.ch, press = (b, v) => b.setAttribute('aria-pressed', v);
    switch (t.dataset.act) {
      case 'full': case 'quick': Store.set('set', 'quick', t.dataset.act === 'quick'); $$('.seg [data-act=full],.seg [data-act=quick]').forEach(b => press(b, b === t)); modes(); break;
      case 'hide': { const v = !Store.get('set', 'hide'); Store.set('set', 'hide', v); press(t, v); modes(); $$('.doc b.on').forEach(b => b.classList.remove('on')); if (v) say('Chạm vào ô đen để mở từng từ.'); break; }
      case 'read': { const v = !Store.get('read', n); Store.set('read', n, v); press(t, v); t.textContent = v ? 'Đã đọc' : 'Đánh dấu đã đọc'; break; }
      case 'deck': scope = 'c:' + n; deck = null; location.hash = '#the'; break;
      case 'small': case 'big': { const z = Math.max(-2, Math.min(5, (Store.get('set', 'size') || 0) + (t.dataset.act === 'big' ? 1 : -1))); Store.set('set', 'size', z); modes(); break; }
    }
  });
  addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) return;
    if (location.hash === '#the' && deck?.q.length) {
      if (e.key === ' ' && !deck.open) { e.preventDefault(); answer('show'); }
      if ('123'.includes(e.key) && deck.open) answer(+e.key - 1);
    } else if (e.key === '/') { e.preventDefault(); location.hash = '#tim'; }
  });

  async function get(name, id, note) {
    const el = document.getElementById(id); if (el) return JSON.parse(el.textContent);
    const r = await fetch('data/' + name); if (!r.ok) throw Error(r.status);
    if (!note || !r.body) return r.json();
    const rd = r.body.getReader(), buf = []; let n = 0;
    for (let x; !(x = await rd.read()).done;) { buf.push(x.value); n += x.value.length; $('#wait').textContent = `Đang tải nội dung… ${Math.round(n / 1024)} KB`; }
    return JSON.parse(await new Blob(buf).text());
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ query, dose, scope }));
  if (hot?.data) ({ query = '', dose = '', scope = 'all' } = hot.data);
  (async () => {
    try { [book, gloss] = await Promise.all([get('book.json', 'd-book', true), get('viet-tat.json', 'd-gloss')]); }
    catch { $('#wait').textContent = 'Không tải được nội dung. Tải lại trang để thử lần nữa.'; return; }
    by = Object.fromEntries(book.map(c => [c.n, c])); cards = book.flatMap(c => c.cards.map(x => ({ ...x, ch: c })));
    addEventListener('hashchange', route); route();
    Store.onSync(changed => { const h = location.hash.slice(1); if (changed && (!h || h === 'muc-luc')) home(); else { const w = $('#where'); if (w) w.textContent = Store.where(); } });
  })();
}
