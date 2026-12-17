/* ============================================================
 * db.js — 基于 IndexedDB 的本地存储层
 * 所有图文 / 视频以 Blob 形式保存在浏览器本地，不上云。
 * 对外暴露 window.DB：
 *   init(), getAll(section), add(record), remove(id),
 *   clearAll(), estimate(), countBySection()
 * ============================================================ */
(function () {
  'use strict';

  const DB_NAME = 'store-academy';
  const DB_VERSION = 1;
  const STORE = 'items';

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const os = db.createObjectStore(STORE, { keyPath: 'id' });
          os.createIndex('section', 'section', { unique: false });
          os.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  const DB = {
    async init() {
      await openDB();
    },

    /** 取某个版块全部内容，按创建时间倒序 */
    async getAll(section) {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const out = [];
        const tx = db.transaction(STORE, 'readonly');
        const os = tx.objectStore(STORE);
        const idx = os.index('createdAt');
        const req = idx.openCursor(null, 'prev');
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) {
            if (!section || cur.value.section === section) out.push(cur.value);
            cur.continue();
          }
        };
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => resolve(out);
      });
    },

    /** 新增一条内容；record 需含 id/section/kind/title/desc/media[]/createdAt */
    async add(record) {
      const db = await openDB();
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(record);
      await txDone(tx);
      return record;
    },

    async remove(id) {
      const db = await openDB();
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      await txDone(tx);
    },

    async clearAll() {
      const db = await openDB();
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      await txDone(tx);
    },

    /** 返回 {usage, quota, pct}，部分浏览器不支持时返回 null */
    async estimate() {
      if (!navigator.storage || !navigator.storage.estimate) return null;
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      return {
        usage,
        quota,
        pct: quota > 0 ? Math.min(100, Math.round((usage / quota) * 100)) : 0
      };
    },

    async countBySection() {
      const all = await this.getAll();
      return all.reduce((m, r) => { m[r.section] = (m[r.section] || 0) + 1; return m; }, {});
    }
  };

  window.DB = DB;
})();
