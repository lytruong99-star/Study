/* Tiến độ học: luôn ghi localStorage; nếu trang chạy trên claude.ai và có quyền db
   thì đồng bộ thêm theo tài khoản. Mỗi mục mang mốc thời gian, mục mới hơn thắng. */
{
  const KEY = 'yhcp1', BLANK = { cards: {}, read: {}, star: {}, set: {}, last: {} };
  let s = structuredClone(BLANK), ls = true;
  try { s = Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { ls = false; }
  const subs = [], dirty = new Set();
  let docs = null, timer = 0, busy = false;

  const local = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { ls = false; } };
  // giá trị lưu dạng [giá trị, mốc thời gian]
  const merge = (k, theirs) => {
    let changed = false, ahead = false;
    for (const [id, v] of Object.entries(theirs)) if (Array.isArray(v) && (!s[k][id] || s[k][id][1] < v[1])) { s[k][id] = v; changed = true; }
    for (const [id, v] of Object.entries(s[k])) if (!theirs[id] || theirs[id][1] < v[1]) ahead = true;
    return { changed, ahead };
  };
  const parse = snap => { try { return JSON.parse(snap.data().v) || {}; } catch { return {}; } };
  async function flush() {
    if (!docs || busy) return;
    busy = true;
    try {
      for (const k of [...dirty]) {
        dirty.delete(k);
        try { await docs[k].set({ v: JSON.stringify(s[k]) }); } catch (e) { dirty.add(k); throw e; }
      }
      if (dirty.size) later();
    } catch { /* bản trên máy vẫn còn; lần ghi sau sẽ gửi lại */ }
    busy = false;
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(flush, 1500); };

  window.Store = {
    get: (k, id) => s[k][id]?.[0],
    all: k => s[k],
    set(k, id, v) { s[k][id] = [v, Date.now()]; local(); dirty.add(k); later(); },
    onSync: f => subs.push(f),
    where: () => docs ? 'Tiến độ được lưu theo tài khoản Claude của bạn.' : ls ? 'Tiến độ được lưu trên trình duyệt này.' : 'Trình duyệt chặn lưu trữ: tiến độ sẽ mất khi đóng trang.',
  };

  (async () => {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    const d = {};
    for (const k of Object.keys(BLANK)) d[k] = db.doc(`data/users/${id}/${k}`);
    for (const k of Object.keys(BLANK)) d[k].onSnapshot(snap => {
      if (snap.metadata?.fromCache) return;
      docs = d;
      const { changed, ahead } = merge(k, snap.exists ? parse(snap) : {});
      if (ahead) { dirty.add(k); later(); }
      if (changed) local();
      subs.forEach(f => f(changed));
    }, () => {});
  })().catch(() => {});
}
