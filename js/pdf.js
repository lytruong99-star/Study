/* Mở PDF của chính người đọc, ngay trong trình duyệt. Tệp giữ trong IndexedDB của máy. */
{
  const $ = id => document.getElementById(id), CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  let doc = null, page = 1, zoom = 1, task = null, tried = false;

  const idb = (mode, f) => new Promise((ok, no) => {
    const o = indexedDB.open('yhcp', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('f');
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const r = f(o.result.transaction('f', mode).objectStore('f')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); };
  });
  const say = t => { $('p-msg').textContent = t; };
  const script = (src, text) => new Promise((ok, no) => {
    const e = document.createElement('script');
    if (text) { e.textContent = text; document.head.append(e); return ok(); }
    e.src = src; e.onload = ok; e.onerror = () => no(Error('Không tải được bộ đọc PDF. Kiểm tra mạng rồi thử lại.')); document.head.append(e);
  });
  async function lib() {
    if (window.pdfjsLib) return;
    const un = id => new TextDecoder().decode(Uint8Array.from(atob($(id).textContent), c => c.charCodeAt(0)));
    if ($('d-pdf')) { await script('', un('d-pdfw')); await script('', un('d-pdf')); }
    else { await script(CDN + 'pdf.worker.min.js'); await script(CDN + 'pdf.min.js'); }
  }
  async function load(file) {
    say('Đang mở tệp…');
    await lib();
    // đọc từng đoạn, không nạp cả tệp vào bộ nhớ
    const tr = new pdfjsLib.PDFDataRangeTransport(file.size, new Uint8Array(await file.slice(0, 65536).arrayBuffer()));
    tr.requestDataRange = (a, b) => file.slice(a, b).arrayBuffer().then(x => tr.onDataRange(a, new Uint8Array(x)));
    doc = await pdfjsLib.getDocument({ range: tr, length: file.size, disableAutoFetch: true, disableStream: true }).promise;
    $('p-ask').hidden = true; $('p-cv').hidden = false; $('p-tot').textContent = '/ ' + doc.numPages;
    say('');
  }
  async function draw() {
    if (!doc) return;
    page = Math.min(Math.max(1, page), doc.numPages);
    $('p-num').value = page;
    const want = page, p = await doc.getPage(page);
    if (want !== page) return;
    const box = document.querySelector('.pbody'), cv = $('p-cv');
    const w = box.clientWidth * zoom, v0 = p.getViewport({ scale: 1 }), dpr = Math.min(devicePixelRatio || 1, 2);
    const vp = p.getViewport({ scale: w / v0.width * dpr });
    task?.cancel();
    cv.width = vp.width; cv.height = vp.height; cv.style.width = w + 'px';
    task = p.render({ canvasContext: cv.getContext('2d'), viewport: vp });
    try { await task.promise; box.scrollTop = 0; } catch (e) { if (e?.name !== 'RenderingCancelledException') say('Không vẽ được trang này.'); }
  }
  const go = n => { page = n; draw(); };

  window.Pdf = {
    async open(n) {
      page = n || page; $('pdf').hidden = false; document.body.classList.add('split'); $('p-num').value = page;
      if (!doc && !tried) {
        tried = true;
        try { const f = await idb('readonly', st => st.get('pdf')); if (f) await load(f); } catch { say(''); }
      }
      draw();
    },
    close() { $('pdf').hidden = true; document.body.classList.remove('split'); },
  };
  $('p-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      await load(f); await draw();
      idb('readwrite', st => st.put(f, 'pdf')).catch(() => say('Trình duyệt không cho giữ tệp; lần sau bạn cần chọn lại.'));
    } catch (err) { say(err.message?.startsWith('Không') ? err.message : 'Tệp này không mở được. Hãy chọn đúng tệp PDF của sách.'); }
  });
  $('p-prev').onclick = () => go(page - 1);
  $('p-next').onclick = () => go(page + 1);
  $('p-in').onclick = () => { zoom = Math.min(3, zoom + .25); draw(); };
  $('p-out').onclick = () => { zoom = Math.max(.5, zoom - .25); draw(); };
  $('p-x').onclick = () => Pdf.close();
  $('p-num').addEventListener('change', e => { const n = parseInt(e.target.value, 10); if (n) go(n); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('pdf').hidden) Pdf.close(); });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!$('pdf').hidden) draw(); }, 200); });
}
