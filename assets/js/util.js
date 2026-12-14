/* Shared helpers */
(function () {
  const U = {};

  U.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  U.safeUrl = (u) => {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^(https?:|#|mailto:|assets\/|\.\/|\/)/i.test(u)) return u;
    return '';
  };

  // Minimal, safe markdown: headings, bold, italic, links, lists, paragraphs, quotes
  U.md = (src) => {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let out = '', list = null, para = [];
    const inline = (t) => U.esc(t)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t2, url) => {
        const s = U.safeUrl(url.replace(/&amp;/g, '&'));
        return s ? `<a href="${U.esc(s)}" ${/^https?:/.test(s) ? 'target="_blank" rel="noopener"' : ''}>${t2}</a>` : t2;
      });
    const flushP = () => { if (para.length) { out += `<p>${inline(para.join(' '))}</p>`; para = []; } };
    const flushL = () => { if (list) { out += `</${list}>`; list = null; } };
    for (const raw of lines) {
      const l = raw.trimEnd();
      let m;
      if (!l.trim()) { flushP(); flushL(); continue; }
      if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { flushP(); flushL(); const n = Math.min(m[1].length + 1, 5); out += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
      if ((m = l.match(/^\s*[-*]\s+(.*)$/))) { flushP(); if (list !== 'ul') { flushL(); out += '<ul>'; list = 'ul'; } out += `<li>${inline(m[1])}</li>`; continue; }
      if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { flushP(); if (list !== 'ol') { flushL(); out += '<ol>'; list = 'ol'; } out += `<li>${inline(m[1])}</li>`; continue; }
      if ((m = l.match(/^>\s?(.*)$/))) { flushP(); flushL(); out += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
      flushL(); para.push(l.trim());
    }
    flushP(); flushL();
    return out;
  };

  U.fmtDate = (d) => {
    if (!d) return '';
    const dt = new Date(d + (String(d).length === 10 ? 'T12:00:00' : ''));
    if (isNaN(dt)) return U.esc(d);
    return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  // Title Case for interface labels (minor words stay lowercase unless first)
  const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'per', 'the', 'to', 'via', 'vs', 'with']);
  U.title = (str) => {
    const src = String(str ?? '');
    const re = /[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F']*/g;
    const ms = [...src.matchAll(re)];
    const lastI = ms.length ? ms[ms.length - 1].index : -1;
    return src.replace(re, (w, i) => {
      if (w === w.toUpperCase() || /[A-Z]/.test(w.slice(1))) return w;
      const lw = w.toLowerCase();
      if (i > 0 && i !== lastI && SMALL.has(lw)) return lw;
      return w[0].toUpperCase() + w.slice(1);
    });
  };

  U.uid = (p = 'x') => p + Math.random().toString(36).slice(2, 9);

  // Five-pointed star polygon points
  U.starPts = (cx, cy, r, rotDeg = 0) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.382 : r;
      const a = ((-90 + rotDeg + i * 36) * Math.PI) / 180;
      pts.push((cx + rr * Math.cos(a)).toFixed(3) + ',' + (cy + rr * Math.sin(a)).toFixed(3));
    }
    return pts.join(' ');
  };

  // Five-star motif (flag canton arrangement), drawn on a 15x10 grid
  U.stars = (fill = '#FFDE00') => {
    const big = `<polygon points="${U.starPts(5, 5, 3)}" fill="${fill}"/>`;
    const small = [[10, 2], [12, 4], [12, 7], [10, 9]].map(([x, y]) => {
      const ang = (Math.atan2(5 - y, 5 - x) * 180) / Math.PI + 90;
      return `<polygon points="${U.starPts(x, y, 1, ang)}" fill="${fill}"/>`;
    }).join('');
    return big + small;
  };

  U.emblem = (size = 40) => `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 15 15" aria-hidden="true">
      <rect width="15" height="15" rx="3" fill="#C8102E"/>
      <g transform="translate(0.6,2.4) scale(0.92)">${U.stars('#FFDE00')}</g></svg>`;

  U.icon = (name) => {
    const p = {
      arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
      menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
      close: '<path d="M6 6l12 12M18 6 6 18"/>',
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
      passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/>',
      doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
      building: '<path d="M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M2 10l10-6 10 6z"/>',
      news: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h6M7 13h10M7 16h8"/>',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
      users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 6 5"/>',
      shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
      lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
      check: '<path d="m5 12 5 5 9-10"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
      flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
      scale: '<path d="M12 4v16M5 20h14M6 8l-3 6a3 3 0 0 0 6 0zM18 8l-3 6a3 3 0 0 0 6 0zM6 8h12"/>',
      discord: '<path d="M8 8.5c2.6-.8 5.4-.8 8 0M8 15.5c2.6.8 5.4.8 8 0M7.5 7l-2 1.2C4 11 3.6 14 4 17c1.3 1 2.6 1.6 4 2l1-1.8M16.5 7l2 1.2c1.5 2.8 1.9 5.8 1.5 8.8-1.3 1-2.6 1.6-4 2l-1-1.8"/><circle cx="9.5" cy="12.5" r="1"/><circle cx="14.5" cy="12.5" r="1"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      up: '<path d="m6 15 6-6 6 6"/>',
      down: '<path d="m6 9 6 6 6-6"/>',
      trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
      upload: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
      chevL: '<path d="m15 6-6 6 6 6"/>',
      chevR: '<path d="m9 6 6 6-6 6"/>',
      star: '<path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
      roblox: '<path d="M6.6 2.8 21.2 6.6 17.4 21.2 2.8 17.4z"/><path d="m10.6 9.4 4 1-1 4-4-1z"/>'
    }[name] || '';
    return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  };

  // Roblox + Discord handles for a person
  U.handles = (roblox, discord) => {
    if (!roblox && !discord) return '';
    return `<div class="handles">${roblox ? `<a href="https://www.roblox.com/search/users?keyword=${encodeURIComponent(roblox)}" target="_blank" rel="noopener" title="Roblox">${U.icon('roblox')}${U.esc(roblox)}</a>` : ''}${discord ? `<span title="Discord">${U.icon('discord')}${U.esc(discord)}</span>` : ''}</div>`;
  };

  // Image source: in-memory previews (fresh uploads), data: images, or safe URLs
  window.__imgCache = window.__imgCache || {};
  U.src = (u) => {
    u = String(u || '').trim();
    if (!u) return '';
    if (window.__imgCache[u]) return window.__imgCache[u];
    if (/^data:image\//i.test(u)) return u;
    return U.safeUrl(u);
  };

  U.get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  U.set = (obj, path, val) => {
    const ks = path.split('.');
    let o = obj;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = isNaN(ks[i + 1]) ? {} : []; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = val;
  };

  U.toast = (msg, kind = '') => {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.className = 'show ' + kind;
    t.textContent = msg;
    clearTimeout(U._tt);
    U._tt = setTimeout(() => (t.className = ''), 3200);
  };

  U.ref = (prefix) => {
    const y = new Date().getFullYear();
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    const arr = crypto.getRandomValues(new Uint8Array(6));
    for (const b of arr) s += chars[b % chars.length];
    return `${prefix}-${y}-${s}`;
  };

  window.U = U;
})();
