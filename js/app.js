/* ============================================================
 * app.js — 门店学堂主逻辑
 * ============================================================ */
(function () {
  'use strict';

  const SECTIONS = {
    cases:    { title: '好案例',  desc: '分享优秀实战案例，沉淀可复制的方法', icon: '#i-cases' },
    persona:  { title: '强人设',  desc: '打造个人 IP 与账号人设，定位 · 话术 · 形象', icon: '#i-persona' },
    shooting: { title: '拍摄教程', desc: '手机拍摄、脚本分镜、布光构图，拍出好素材', icon: '#i-shooting' },
    editing:  { title: '剪辑教程', desc: '剪辑思路与实操技巧，把素材变成好作品', icon: '#i-editing' },
    live:     { title: '直播陪跑', desc: '直播话术、流程 SOP 与复盘，陪你一起开播', icon: '#i-live' }
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const state = {
    section: 'cases',
    all: [],
    query: '',
    kind: 'article',
    selected: [],          // [{file, url}]
    currentRecord: null,
    detailUrls: [],
    deferredPrompt: null
  };

  let feedUrls = [];       // feed 中创建的 objectURL
  let toastTimer = null;

  /* ---------- 工具 ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);

  function fmtTime(ts) {
    const diff = Date.now() - ts;
    if (diff < 60e3) return '刚刚';
    if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
    if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
    if (diff < 604800e3) return Math.floor(diff / 86400e3) + ' 天前';
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function fmtBytes(b) {
    if (!b) return '0 B';
    const u = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(u.length - 1, Math.floor(Math.log(b) / Math.log(1024)));
    return (b / Math.pow(1024, i)).toFixed(i ? 1 : 0) + ' ' + u[i];
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function revokeFeedUrls() { feedUrls.forEach(URL.revokeObjectURL); feedUrls = []; }
  function revokeDetailUrls() { state.detailUrls.forEach(URL.revokeObjectURL); state.detailUrls = []; }

  /* ---------- 版块切换 ---------- */
  function setSection(key) {
    if (!SECTIONS[key]) return;
    state.section = key;
    state.query = '';
    $('#searchInput').value = '';
    document.body.dataset.section = key;
    $('#sectionIconUse').setAttribute('href', SECTIONS[key].icon);
    $('#sectionTitle').textContent = SECTIONS[key].title;
    $('#sectionDesc').textContent = SECTIONS[key].desc;
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.section === key));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    loadFeed();
  }

  async function loadFeed() {
    try {
      state.all = await DB.getAll(state.section);
    } catch (e) {
      toast('读取本地内容失败');
      state.all = [];
    }
    renderFeed();
  }

  /* ---------- 渲染内容流 ---------- */
  function renderFeed() {
    revokeFeedUrls();
    const feed = $('#feed');
    const q = state.query.trim().toLowerCase();
    const items = q
      ? state.all.filter((r) => (r.title + ' ' + (r.desc || '')).toLowerCase().includes(q))
      : state.all;

    if (!items.length) {
      feed.innerHTML = `
        <div class="empty">
          <div class="big-icon"><svg class="icon"><use href="#i-upload"/></svg></div>
          <h3>${q ? '没有找到相关内容' : '这里还没有内容'}</h3>
          <p>${q ? '换个关键词试试吧' : '点击右上角「上传」，分享第一条' + SECTIONS[state.section].title + '内容'}</p>
        </div>`;
      return;
    }

    feed.innerHTML = items.map((r) => {
      const cover = r.media && r.media[0];
      let coverHtml = '';
      if (cover) {
        const url = URL.createObjectURL(cover.blob);
        feedUrls.push(url);
        if (cover.type.startsWith('video')) {
          coverHtml = `<video src="${url}#t=0.1" preload="metadata" muted playsinline></video>
                       <div class="play-badge"><svg class="icon"><use href="#i-play"/></svg></div>`;
        } else {
          coverHtml = `<img src="${url}" alt="" loading="lazy">`;
        }
      }
      const isVideo = r.kind === 'video';
      const count = (r.media || []).length;
      return `
        <article class="card" data-id="${esc(r.id)}">
          <div class="card-cover">
            ${coverHtml}
            <span class="kind-tag"><svg class="icon"><use href="#${isVideo ? 'i-video' : 'i-image'}"/></svg>${isVideo ? '视频' : '图文'}</span>
            ${(!isVideo && count > 1) ? `<span class="img-count">${count} 张</span>` : ''}
          </div>
          <div class="card-body">
            <h3 class="card-title">${esc(r.title)}</h3>
            ${r.desc ? `<p class="card-desc">${esc(r.desc)}</p>` : ''}
            <div class="card-meta">
              <span class="card-time">${fmtTime(r.createdAt)}</span>
              <span class="card-open">查看详情 ›</span>
            </div>
          </div>
        </article>`;
    }).join('');

    $$('#feed .card').forEach((card) => {
      card.addEventListener('click', () => openDetail(card.dataset.id));
    });
  }

  /* ---------- 上传弹窗 ---------- */
  function clearSelected() {
    state.selected.forEach((s) => URL.revokeObjectURL(s.url));
    state.selected = [];
    $('#fFiles').value = '';
    $('#preview').innerHTML = '';
  }

  function openUpload() {
    $('#uploadForm').reset();
    clearSelected();
    switchKind('article');
    $('#uploadModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function switchKind(kind) {
    state.kind = kind;
    $$('.kind-tab').forEach((b) => b.classList.toggle('active', b.dataset.kind === kind));
    const input = $('#fFiles');
    if (kind === 'video') {
      input.accept = 'video/*';
      input.multiple = false;
      $('#fileLabel').textContent = '添加视频（1 个）';
      $('#fileHint').textContent = '支持 MP4 / MOV / WEBM';
    } else {
      input.accept = 'image/*';
      input.multiple = true;
      $('#fileLabel').textContent = '添加图片（可多选，最多 9 张）';
      $('#fileHint').textContent = '支持 JPG / PNG / WEBP';
    }
    clearSelected();
  }

  function renderPreview() {
    const grid = $('#preview');
    grid.innerHTML = state.selected.map((s, i) => {
      const tag = s.file.type.startsWith('video')
        ? `<video src="${s.url}" muted playsinline></video>`
        : `<img src="${s.url}" alt="">`;
      return `<div class="preview-item">${tag}
        <button class="preview-remove" type="button" data-i="${i}" aria-label="移除">
          <svg class="icon"><use href="#i-close"/></svg></button></div>`;
    }).join('');
    $$('.preview-remove', grid).forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault();
      const i = Number(b.dataset.i);
      URL.revokeObjectURL(state.selected[i].url);
      state.selected.splice(i, 1);
      renderPreview();
    }));
  }

  function onFilesChosen(e) {
    const files = Array.from(e.target.files || []);
    if (state.kind === 'video') {
      if (files[0]) {
        clearSelected();
        state.selected.push({ file: files[0], url: URL.createObjectURL(files[0]) });
      }
    } else {
      const room = 9 - state.selected.length;
      files.slice(0, room).forEach((f) => {
        if (!f.type.startsWith('image')) return;
        state.selected.push({ file: f, url: URL.createObjectURL(f) });
      });
    }
    renderPreview();
  }

  async function submitUpload(e) {
    e.preventDefault();
    const title = $('#fTitle').value.trim();
    if (!title) { toast('请填写标题'); return; }
    if (!state.selected.length) { toast(state.kind === 'video' ? '请选择视频' : '请至少选择一张图片'); return; }

    const btn = $('#submitBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span><span>发布中…</span>';

    try {
      const record = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        section: state.section,
        kind: state.kind,
        title,
        desc: $('#fDesc').value.trim(),
        media: state.selected.map((s) => ({ blob: s.file, type: s.file.type || 'application/octet-stream' })),
        createdAt: Date.now()
      };
      await DB.add(record);
      closeModal('#uploadModal');
      toast('已发布到「' + SECTIONS[state.section].title + '」');
      await loadFeed();
    } catch (err) {
      toast('发布失败，可能是存储空间不足');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<svg class="icon"><use href="#i-check"/></svg><span>发布到本版块</span>';
    }
  }

  /* ---------- 详情弹窗 ---------- */
  function openDetail(id) {
    const r = state.all.find((x) => x.id === id);
    if (!r) return;
    state.currentRecord = r;
    revokeDetailUrls();
    $('#detailTitle').textContent = SECTIONS[r.section].title;

    const media = r.media || [];
    let mediaHtml = '';
    if (r.kind === 'video' && media[0]) {
      const url = URL.createObjectURL(media[0].blob);
      state.detailUrls.push(url);
      mediaHtml = `<div class="detail-media"><video src="${url}" controls playsinline preload="metadata"></video></div>`;
    } else if (media.length) {
      const urls = media.map((m) => { const u = URL.createObjectURL(m.blob); state.detailUrls.push(u); return u; });
      mediaHtml = `
        <div class="detail-media"><img id="detailMainImg" src="${urls[0]}" alt=""></div>
        ${urls.length > 1 ? `<div class="detail-thumbs">${urls.map((u, i) =>
          `<img src="${u}" class="${i === 0 ? 'active' : ''}" data-i="${i}" alt="">`).join('')}</div>` : ''}`;
    }

    $('#detailBody').innerHTML = `
      ${mediaHtml}
      <h3>${esc(r.title)}</h3>
      ${r.desc ? `<p class="detail-desc">${esc(r.desc)}</p>` : ''}
      <p class="detail-time">发布于 ${fmtTime(r.createdAt)}</p>`;

    $$('#detailBody .detail-thumbs img').forEach((img) => img.addEventListener('click', () => {
      const idx = Number(img.dataset.i);
      $('#detailMainImg').src = state.detailUrls[idx];
      $$('#detailBody .detail-thumbs img').forEach((x) => x.classList.toggle('active', x === img));
    }));

    $('#detailModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  async function deleteCurrent() {
    const r = state.currentRecord;
    if (!r) return;
    if (!confirm('确定删除「' + r.title + '」吗？此操作不可恢复。')) return;
    try {
      await DB.remove(r.id);
      closeModal('#detailModal');
      toast('已删除');
      await loadFeed();
    } catch (e) {
      toast('删除失败');
    }
  }

  /* ---------- 存储用量 ---------- */
  async function openStorage() {
    $('#storageModal').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#storagePct').textContent = '…';
    $('.ring').style.setProperty('--deg', '0deg');
    $('#storageInfo').textContent = '正在统计…';
    try {
      const est = await DB.estimate();
      if (!est) { $('#storageInfo').textContent = '当前浏览器不支持容量统计'; return; }
      $('.ring').style.setProperty('--deg', (est.pct * 3.6) + 'deg');
      $('#storagePct').textContent = est.pct + '%';
      $('#storageInfo').innerHTML = `已使用 <strong>${fmtBytes(est.usage)}</strong> / 可用约 ${fmtBytes(est.quota)}`;
    } catch (e) {
      $('#storageInfo').textContent = '统计失败';
    }
  }

  /* ---------- 弹窗通用 ---------- */
  function closeModal(sel) {
    $(sel).hidden = true;
    document.body.style.overflow = '';
    if (sel === '#detailModal') { revokeDetailUrls(); state.currentRecord = null; }
    if (sel === '#uploadModal') clearSelected();
  }

  /* ---------- PWA 安装 ---------- */
  function setupInstall() {
    const btn = $('#installBtn');
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (standalone) return;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredPrompt = e;
      btn.hidden = false;
    });

    btn.addEventListener('click', async () => {
      if (state.deferredPrompt) {
        state.deferredPrompt.prompt();
        const { outcome } = await state.deferredPrompt.userChoice;
        if (outcome === 'accepted') { toast('正在安装到桌面'); btn.hidden = true; }
        state.deferredPrompt = null;
      } else {
        const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
        if (isIOS) {
          alert('安装方法：点击底部「分享」按钮 → 选择「添加到主屏幕」');
        } else {
          alert('安装方法：浏览器菜单 → 选择「添加到主屏幕 / 安装应用」');
        }
      }
    });
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    $('#tabbar').addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (tab) setSection(tab.dataset.section);
    });
    $('#uploadBtn').addEventListener('click', openUpload);
    $('#searchInput').addEventListener('input', (e) => { state.query = e.target.value; renderFeed(); });
    $('#storageBtn').addEventListener('click', openStorage);
    $('#deleteBtn').addEventListener('click', deleteCurrent);
    $('#uploadForm').addEventListener('submit', submitUpload);
    $('#fFiles').addEventListener('change', onFilesChosen);

    $$('.kind-tab').forEach((b) => b.addEventListener('click', () => switchKind(b.dataset.kind)));

    $$('.modal').forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) closeModal('#' + modal.id);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') $$('.modal').forEach((m) => { if (!m.hidden) closeModal('#' + m.id); });
    });
  }

  /* ---------- 启动 ---------- */
  async function init() {
    bindEvents();
    setupInstall();
    try { await DB.init(); } catch (e) { toast('本地数据库初始化失败'); }
    await loadFeed();
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
