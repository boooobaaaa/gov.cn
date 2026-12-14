/* Custom dropdowns, country helpers and motion */
(function () {
  const UI = {};
  const esc = (s) => U.esc(s);
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Countries ---------- */
  const list = window.COUNTRIES || [];
  const byCode = new Map(list.map((c) => [c.c, c]));
  const byNum = new Map(list.map((c) => [c.n, c]));
  const byName = new Map();
  list.forEach((c) => [c.name, ...(c.a || [])].forEach((n) => byName.set(String(n).toLowerCase(), c.c)));
  // Map features that belong to a member state
  const PARENT = { '304': 'dk', '260': 'fr', '540': 'fr', '630': 'us' };

  const Countries = {
    list,
    get: (code) => byCode.get(String(code || '').toLowerCase()) || null,
    name: (code) => (byCode.get(String(code || '').toLowerCase()) || {}).name || String(code || ''),
    byNum: (num) => byNum.get(num) || (PARENT[num] ? byCode.get(PARENT[num]) : null),
    resolve(v) {
      if (!v) return '';
      const s = String(v).trim().toLowerCase();
      if (byCode.has(s)) return s;
      return byName.get(s) || '';
    }
  };
  window.Countries = Countries;

  UI.flag = (code, cls = '') => {
    const c = Countries.resolve(code);
    return c ? `<img class="flag ${cls}" src="https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${c}.svg" alt="" loading="lazy">` : `<span class="flag flag-none ${cls}"></span>`;
  };

  // <option> markup for a country picker
  UI.countryOptions = (selected = [], { empty = true } = {}) => {
    const sel = new Set([].concat(selected).map((x) => Countries.resolve(x)));
    const opt = (c) => `<option value="${c.c}" data-flag="${c.c}" data-k="${esc([c.c, ...(c.a || [])].join(' ').toLowerCase())}" ${sel.has(c.c) ? 'selected' : ''}>${esc(c.name)}</option>`;
    return (empty ? '<option value="">None</option>' : '') +
      `<optgroup label="Member States">${list.filter((c) => c.g === 'm').map(opt).join('')}</optgroup>` +
      `<optgroup label="Observer States">${list.filter((c) => c.g === 'o').map(opt).join('')}</optgroup>`;
  };

  /* ---------- Dropdown ---------- */
  let openDD = null;
  const chevron = '<svg class="dd-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  const tick = '<svg class="dd-tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
  const flagFor = (o) => (o && o.dataset && o.dataset.flag ? UI.flag(o.dataset.flag) : '');

  function closeOpen() { if (openDD) openDD.close(); }
  document.addEventListener('mousedown', (e) => {
    if (openDD && !openDD.wrap.contains(e.target) && !openDD.panel.contains(e.target)) closeOpen();
  });
  window.addEventListener('resize', () => openDD && openDD.place());
  window.addEventListener('scroll', (e) => { if (openDD && !openDD.panel.contains(e.target)) openDD.place(); }, true);
  window.addEventListener('hashchange', closeOpen);

  function makePanel() {
    const p = document.createElement('div');
    p.className = 'dd-panel';
    p.setAttribute('role', 'listbox');
    return p;
  }

  function place(anchor, panel) {
    const r = anchor.getBoundingClientRect();
    const vh = window.innerHeight;
    const below = vh - r.bottom, above = r.top;
    const maxH = Math.min(320, Math.max(below, above) - 16);
    panel.style.width = Math.max(r.width, 220) + 'px';
    panel.style.left = Math.min(r.left, window.innerWidth - Math.max(r.width, 220) - 8) + 'px';
    panel.style.maxHeight = maxH + 'px';
    if (below < 240 && above > below) { panel.style.top = ''; panel.style.bottom = vh - r.top + 6 + 'px'; panel.classList.add('up'); }
    else { panel.style.bottom = ''; panel.style.top = r.bottom + 6 + 'px'; panel.classList.remove('up'); }
  }

  function enhanceSelect(sel) {
    if (sel.dataset.enhanced) return;
    sel.dataset.enhanced = '1';
    const multi = sel.multiple;
    const wrap = document.createElement('div');
    wrap.className = 'dd' + (multi ? ' dd-multi' : '');
    if (sel.style.width) wrap.style.width = sel.style.width;
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('dd-native');
    sel.tabIndex = -1;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dd-btn';
    if (sel.id) { btn.id = sel.id + '__btn'; const lab = document.querySelector(`label[for="${CSS.escape(sel.id)}"]`); if (lab) lab.htmlFor = btn.id; }
    btn.setAttribute('aria-haspopup', 'listbox');
    wrap.appendChild(btn);
    const panel = makePanel();
    let active = -1, items = [], query = '';
    const creatable = sel.dataset.creatable !== undefined;
    const searchable = !creatable && (sel.dataset.search !== undefined || sel.options.length > 10);

    function label() {
      if (multi) {
        const picked = [...sel.selectedOptions];
        btn.innerHTML = (picked.length ? `<span class="dd-chips">${picked.map((o) => `<span class="dd-chip" data-v="${esc(o.value)}">${flagFor(o)}${esc(o.text)}<i data-x>×</i></span>`).join('')}</span>` : `<span class="dd-ph">${creatable ? 'No Categories' : 'Select…'}</span>`) + chevron;
      } else {
        const o = sel.options[sel.selectedIndex];
        const txt = o ? o.text : '';
        btn.innerHTML = `<span class="dd-val">${o && o.value !== '' ? flagFor(o) : ''}<span class="${!o || o.value === '' ? 'dd-ph' : ''}">${esc(txt || 'Select…')}</span></span>${chevron}`;
      }
    }

    function build() {
      const q = query.trim().toLowerCase();
      let html = searchable ? `<div class="dd-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="text" placeholder="Search" value="${esc(query)}" autocomplete="off" spellcheck="false"></div>` : '';
      html += '<div class="dd-list">';
      items = [];
      const add = (o) => {
        if (q && !o.text.toLowerCase().includes(q) && !(o.dataset.k || '').split(' ').some((w) => w.startsWith(q)) && !(o.dataset.k || '').includes(' ' + q)) return;
        const i = items.length;
        items.push(o);
        html += `<div class="dd-opt${o.selected ? ' sel' : ''}" role="option" data-i="${i}" aria-selected="${o.selected}">${flagFor(o)}<span>${esc(o.text)}</span>${o.selected ? tick : ''}</div>`;
      };
      [...sel.children].forEach((ch) => {
        if (ch.tagName === 'OPTGROUP') {
          const before = items.length; const mark = html.length;
          html += `<div class="dd-grp">${esc(ch.label)}</div>`;
          [...ch.children].forEach(add);
          if (items.length === before) html = html.slice(0, mark);
        } else add(ch);
      });
      if (!items.length) html += `<div class="dd-empty">${creatable ? 'No Categories Yet' : 'No Results'}</div>`;
      html += '</div>';
      if (creatable) html += `<div class="dd-create"><input type="text" placeholder="${esc(sel.dataset.createPh || 'Add New')}" autocomplete="off"><button type="button" class="btn btn-red btn-sm">${U.icon('plus')} Add</button></div>`;
      panel.innerHTML = html;
      const ci = panel.querySelector('.dd-create input');
      if (ci) {
        const addNew = () => {
          const v = ci.value.trim(); if (!v) return ci.focus();
          let o = [...sel.options].find((x) => x.value.toLowerCase() === v.toLowerCase());
          if (!o) { o = new Option(v, v); sel.add(o); }
          o.selected = true;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          label(); build(); api.place();
          const n = panel.querySelector('.dd-create input'); if (n) n.focus();
          const l = panel.querySelector('.dd-list'); if (l) l.scrollTop = l.scrollHeight;
        };
        panel.querySelector('.dd-create button').onclick = addNew;
        ci.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addNew(); } else if (e.key === 'Escape') api.close(true); };
      }
      const inp = panel.querySelector('.dd-search input');
      if (inp) {
        inp.oninput = () => { query = inp.value; const pos = inp.selectionStart; build(); const n = panel.querySelector('.dd-search input'); n.focus(); n.setSelectionRange(pos, pos); setActive(0); };
        inp.onkeydown = keys;
      }
    }

    function setActive(i) {
      active = Math.max(0, Math.min(items.length - 1, i));
      panel.querySelectorAll('.dd-opt').forEach((el) => el.classList.toggle('act', +el.dataset.i === active));
      const el = panel.querySelector(`.dd-opt[data-i="${active}"]`);
      if (el) el.scrollIntoView({ block: 'nearest' });
    }

    function choose(i) {
      const o = items[i]; if (!o) return;
      if (multi) { o.selected = !o.selected; }
      else { sel.value = o.value; }
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      label();
      if (multi) { const st = panel.querySelector('.dd-list').scrollTop; build(); panel.querySelector('.dd-list').scrollTop = st; setActive(i); }
      else api.close(true);
    }

    function keys(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
      else if (e.key === 'Escape' || e.key === 'Tab') { api.close(e.key === 'Escape'); }
    }

    const api = {
      wrap, panel,
      open() {
        if (openDD && openDD !== api) openDD.close();
        query = ''; build();
        document.body.appendChild(panel);
        api.place();
        wrap.classList.add('open');
        requestAnimationFrame(() => panel.classList.add('show'));
        openDD = api;
        const s = items.findIndex((o) => o.selected);
        setActive(s < 0 ? 0 : s);
        const inp = panel.querySelector('.dd-search input');
        if (inp) inp.focus();
      },
      close(refocus) {
        panel.classList.remove('show');
        wrap.classList.remove('open');
        setTimeout(() => { if (!panel.classList.contains('show')) panel.remove(); }, 160);
        if (openDD === api) openDD = null;
        if (refocus) btn.focus();
      },
      place() { place(btn, panel); },
      refresh: label
    };
    btn.onclick = (e) => {
      const x = e.target.closest('[data-x]');
      if (x) {
        const v = x.parentElement.dataset.v;
        [...sel.options].forEach((o) => { if (o.value === v) o.selected = false; });
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        label(); if (openDD === api) build();
        return;
      }
      openDD === api ? api.close() : api.open();
    };
    btn.onkeydown = (e) => {
      if (openDD === api) return keys(e);
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); api.open(); }
    };
    panel.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
    panel.addEventListener('click', (e) => { const o = e.target.closest('.dd-opt'); if (o) choose(+o.dataset.i); });
    panel.addEventListener('mousemove', (e) => { const o = e.target.closest('.dd-opt'); if (o && +o.dataset.i !== active) setActive(+o.dataset.i); });
    sel.addEventListener('change', label);
    sel._dd = api;
    label();
  }

  // Free-text input with suggestions (replaces <datalist>)
  function enhanceCombo(inp) {
    if (inp.dataset.enhanced) return;
    inp.dataset.enhanced = '1';
    const listId = inp.getAttribute('list');
    inp.removeAttribute('list');
    inp.setAttribute('autocomplete', 'off');
    const wrap = document.createElement('div');
    wrap.className = 'dd dd-combo';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    const panel = makePanel();
    let items = [], active = -1;

    const source = () => {
      const dl = document.getElementById(listId);
      return dl ? [...dl.querySelectorAll('option')].map((o) => ({ v: o.value, flag: o.dataset.flag })) : [];
    };
    function build() {
      const q = inp.value.trim().toLowerCase();
      items = source().filter((o) => !q || o.v.toLowerCase().includes(q)).slice(0, 60);
      if (!items.length) { api.close(); return false; }
      panel.innerHTML = '<div class="dd-list">' + items.map((o, i) => `<div class="dd-opt" data-i="${i}">${o.flag ? UI.flag(o.flag) : ''}<span>${esc(o.v)}</span></div>`).join('') + '</div>';
      return true;
    }
    function setActive(i) {
      active = Math.max(0, Math.min(items.length - 1, i));
      panel.querySelectorAll('.dd-opt').forEach((el) => el.classList.toggle('act', +el.dataset.i === active));
      const el = panel.querySelector(`.dd-opt[data-i="${active}"]`); if (el) el.scrollIntoView({ block: 'nearest' });
    }
    function choose(i) {
      const o = items[i]; if (!o) return;
      inp.value = o.v;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      api.close();
    }
    const api = {
      wrap, panel,
      open() {
        if (!build()) return;
        if (openDD && openDD !== api) openDD.close();
        if (!panel.isConnected) document.body.appendChild(panel);
        api.place();
        requestAnimationFrame(() => panel.classList.add('show'));
        openDD = api; active = -1;
      },
      close() {
        panel.classList.remove('show');
        setTimeout(() => { if (!panel.classList.contains('show')) panel.remove(); }, 160);
        if (openDD === api) openDD = null;
      },
      place() { place(inp, panel); }
    };
    inp.addEventListener('focus', api.open);
    inp.addEventListener('input', (e) => { if (e.isTrusted) { openDD === api ? (build() && api.place()) : api.open(); } });
    inp.addEventListener('keydown', (e) => {
      if (openDD !== api) { if (e.key === 'ArrowDown') api.open(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active); }
      else if (e.key === 'Escape' || e.key === 'Tab') api.close();
    });
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('click', (e) => { const o = e.target.closest('.dd-opt'); if (o) choose(+o.dataset.i); });
    panel.addEventListener('mousemove', (e) => { const o = e.target.closest('.dd-opt'); if (o) setActive(+o.dataset.i); });
  }

  UI.enhance = (root = document) => {
    root.querySelectorAll('select:not([data-enhanced])').forEach(enhanceSelect);
    root.querySelectorAll('input[list]:not([data-enhanced])').forEach(enhanceCombo);
  };

  /* ---------- Motion ---------- */
  const last = {};
  // Sliding indicator under the active item of a nav/tab strip
  UI.slide = (container, key, { vertical = false } = {}) => {
    if (!container) return;
    const act = container.querySelector('.on');
    let ind = container.querySelector(':scope > .ind');
    if (!ind) { ind = document.createElement('span'); ind.className = 'ind'; container.appendChild(ind); }
    if (!act) { ind.style.opacity = 0; delete last[key]; return; }
    const pos = vertical ? { a: act.offsetTop, b: act.offsetHeight } : { a: act.offsetLeft, b: act.offsetWidth };
    const set = (p) => { if (vertical) { ind.style.transform = `translateY(${p.a}px)`; ind.style.height = p.b + 'px'; } else { ind.style.transform = `translateX(${p.a}px)`; ind.style.width = p.b + 'px'; } };
    const from = last[key];
    ind.style.transition = 'none';
    set(from || pos);
    ind.style.opacity = 1;
    container.classList.add('has-ind');
    if (from && !reduce()) {
      ind.getBoundingClientRect();
      ind.style.transition = '';
      requestAnimationFrame(() => set(pos));
    } else set(pos);
    last[key] = pos;
  };
  UI.remember = (container, key, el, vertical) => {
    if (!container || !el) return;
    last[key] = vertical ? { a: el.offsetTop, b: el.offsetHeight } : { a: el.offsetLeft, b: el.offsetWidth };
  };

  // Fade/rise elements in as they scroll into view
  let io = null;
  UI.reveal = (root = document) => {
    if (reduce() || !('IntersectionObserver' in window)) return;
    if (!io) io = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -40px 0px' });
    const groups = root.querySelectorAll('.grid-3, .grid-4, .grid-2, .leaders, .stages, .news-list, .portals .grid');
    groups.forEach((g) => [...g.children].forEach((c, i) => { c.classList.add('rv'); c.style.setProperty('--d', Math.min(i, 8) * 45 + 'ms'); io.observe(c); }));
    root.querySelectorAll('.sec-head, .table, .mapwrap, .mofa-teaser, .news-feature, .form, .empty').forEach((el) => { if (!el.classList.contains('rv')) { el.classList.add('rv'); io.observe(el); } });
  };

  // Count numbers up
  UI.countUp = (root = document) => {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const end = parseFloat(el.dataset.count);
      if (isNaN(end) || reduce()) return;
      const t0 = performance.now(), dur = 900;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(end * e).toLocaleString();
        if (k < 1) requestAnimationFrame(step);
      };
      el.textContent = '0';
      requestAnimationFrame(step);
    });
  };

  /* ---------- Slider ---------- */
  UI.slider = (el) => {
    if (!el || el._sl) return;
    const track = el.querySelector('.sl-track');
    const slides = [...track.children];
    const n = slides.length;
    let i = 0, timer = null;
    const dots = el.querySelector('.sl-dots');
    if (dots) dots.innerHTML = slides.map((_, j) => `<button type="button" aria-label="Slide ${j + 1}"></button>`).join('');
    const go = (j, user) => {
      i = (j + n) % n;
      track.style.transform = `translateX(${-i * 100}%)`;
      slides.forEach((s2, k) => s2.classList.toggle('on', k === i));
      if (dots) [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
      if (user) restart();
    };
    const auto = +el.dataset.autoplay || 0;
    const restart = () => { clearInterval(timer); if (auto && n > 1 && !reduce()) timer = setInterval(() => { if (el.isConnected) go(i + 1); else clearInterval(timer); }, auto); };
    if (n < 2) el.classList.add('single');
    el.querySelector('.sl-prev')?.addEventListener('click', () => go(i - 1, true));
    el.querySelector('.sl-next')?.addEventListener('click', () => go(i + 1, true));
    if (dots) dots.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go([...dots.children].indexOf(b), true); });
    el.addEventListener('mouseenter', () => clearInterval(timer));
    el.addEventListener('mouseleave', restart);
    el.tabIndex = 0;
    el.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') go(i - 1, true); if (e.key === 'ArrowRight') go(i + 1, true); });
    // swipe
    let x0 = null, dx = 0;
    track.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; x0 = e.clientX; dx = 0; track.style.transition = 'none'; track.setPointerCapture(e.pointerId); });
    track.addEventListener('pointermove', (e) => { if (x0 == null) return; dx = e.clientX - x0; track.style.transform = `translateX(calc(${-i * 100}% + ${dx}px))`; });
    const end = () => { if (x0 == null) return; track.style.transition = ''; x0 = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1), true); else go(i); };
    track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
    el._sl = { go };
    go(0); restart();
  };

  /* ---------- Confirm dialog ---------- */
  // Resolves true when confirmed, false otherwise.
  UI.confirm = (message, { title = 'Are You Sure?', ok = 'Confirm', cancel = 'Cancel', danger = false } = {}) => new Promise((resolve) => {
    const prev = document.activeElement;
    const m = document.createElement('div');
    m.className = 'modal';
    m.setAttribute('role', 'alertdialog');
    m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="modal-card confirm-card"><div class="confirm-body">
        <div class="confirm-ic${danger ? ' danger' : ''}">${U.icon(danger ? 'trash' : 'flag')}</div>
        <div><h3>${esc(title)}</h3><p>${esc(message)}</p></div></div>
      <div class="modal-foot"><span style="flex:1"></span><button type="button" class="btn btn-line btn-sm" data-no>${esc(cancel)}</button>
        <button type="button" class="btn ${danger ? 'btn-red' : 'btn-dark'} btn-sm" data-yes>${esc(ok)}</button></div></div>`;
    document.body.appendChild(m);
    requestAnimationFrame(() => m.classList.add('show'));
    const yes = m.querySelector('[data-yes]');
    yes.focus();
    const close = (v) => {
      m.classList.remove('show'); document.removeEventListener('keydown', key, true);
      setTimeout(() => m.remove(), 200);
      if (prev && prev.focus) prev.focus();
      resolve(v);
    };
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
      else if (e.key === 'Enter') { e.preventDefault(); close(document.activeElement !== m.querySelector('[data-no]')); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === yes ? m.querySelector('[data-no]') : yes).focus(); }
    };
    document.addEventListener('keydown', key, true);
    yes.onclick = () => close(true);
    m.querySelector('[data-no]').onclick = () => close(false);
    m.addEventListener('mousedown', (e) => { if (e.target === m) close(false); });
  });

  /* ---------- Image cropper ---------- */
  // Opens a modal; resolves { blob, dataURL, crop } or null when cancelled.
  UI.crop = ({ src, ratio = 3, outW = 1600, type = 'image/jpeg', init = null, title = 'Adjust Image' }) => new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => { U.toast('This image could not be loaded for cropping. Upload it again.', 'err'); resolve(null); };
    img.onload = () => {
      const m = document.createElement('div');
      m.className = 'modal';
      m.innerHTML = `<div class="modal-card crop-card"><div class="modal-head"><h3>${esc(title)}</h3><button type="button" class="x" data-c aria-label="Close">${U.icon('close')}</button></div>
        <div class="crop-stage"><div class="crop-frame"><img alt="" draggable="false"></div></div>
        <div class="crop-ctrl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M8 11h6"/></svg>
          <input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6"/></svg></div>
        <div class="modal-foot"><button type="button" class="btn btn-line btn-sm" data-r>Reset</button><span style="flex:1"></span>
          <button type="button" class="btn btn-line btn-sm" data-c>Cancel</button><button type="button" class="btn btn-red btn-sm" data-save>Save</button></div></div>`;
      document.body.appendChild(m);
      requestAnimationFrame(() => m.classList.add('show'));
      const frame = m.querySelector('.crop-frame'), im = frame.querySelector('img'), range = m.querySelector('input[type=range]');
      im.src = img.src;
      const W = img.naturalWidth, H = img.naturalHeight;
      let fw, fh, base, z = 1, x = 0, y = 0; // x,y: image offset in frame px
      const layout = () => {
        const maxW = Math.min(760, window.innerWidth - 64), maxH = Math.min(460, window.innerHeight - 260);
        fw = Math.min(maxW, maxH * ratio); fh = fw / ratio;
        frame.style.width = fw + 'px'; frame.style.height = fh + 'px';
        base = Math.max(fw / W, fh / H);
      };
      const clamp = () => { const s2 = base * z; x = Math.min(0, Math.max(fw - W * s2, x)); y = Math.min(0, Math.max(fh - H * s2, y)); };
      const draw = () => { clamp(); const s2 = base * z; im.style.width = W * s2 + 'px'; im.style.height = H * s2 + 'px'; im.style.transform = `translate(${x}px,${y}px)`; };
      const center = () => { z = 1; range.value = 1; const s2 = base; x = (fw - W * s2) / 2; y = (fh - H * s2) / 2; draw(); };
      layout();
      if (init && init.z) { z = init.z; range.value = z; const s2 = base * z; x = -init.x * W * s2; y = -init.y * H * s2; draw(); } else center();
      const zoomAt = (nz, cx = fw / 2, cy = fh / 2) => {
        nz = Math.max(1, Math.min(4, nz));
        const s1 = base * z, s2 = base * nz;
        const ix = (cx - x) / s1, iy = (cy - y) / s1;
        z = nz; x = cx - ix * s2; y = cy - iy * s2; range.value = z; draw();
      };
      range.oninput = () => zoomAt(+range.value);
      frame.addEventListener('wheel', (e) => { e.preventDefault(); const r = frame.getBoundingClientRect(); zoomAt(z * (e.deltaY < 0 ? 1.08 : 0.92), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
      let drag = null;
      frame.addEventListener('pointerdown', (e) => { drag = { px: e.clientX, py: e.clientY, x, y }; frame.setPointerCapture(e.pointerId); frame.classList.add('grab'); });
      frame.addEventListener('pointermove', (e) => { if (!drag) return; x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; draw(); });
      const up = () => { drag = null; frame.classList.remove('grab'); };
      frame.addEventListener('pointerup', up); frame.addEventListener('pointercancel', up);
      const close = (val) => { m.classList.remove('show'); setTimeout(() => m.remove(), 200); document.removeEventListener('keydown', onKey); resolve(val); };
      const onKey = (e) => { if (e.key === 'Escape') close(null); };
      document.addEventListener('keydown', onKey);
      m.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => close(null)));
      m.addEventListener('mousedown', (e) => { if (e.target === m) close(null); });
      m.querySelector('[data-r]').onclick = center;
      m.querySelector("[data-save]").onclick = () => {
        const s2 = base * z;
        const sx = -x / s2, sy = -y / s2, sw = fw / s2, sh = fh / s2;
        const ow = Math.round(Math.min(outW, sw * 2)), oh = Math.round(ow / ratio);
        const c = document.createElement('canvas'); c.width = ow; c.height = oh;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ow, oh); }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, ow, oh);
        try {
          const dataURL = c.toDataURL(type, 0.86);
          c.toBlob((blob) => close({ blob, dataURL, crop: { x: sx / W, y: sy / H, z } }), type, 0.86);
        } catch (err) { U.toast('This image is hosted elsewhere and cannot be cropped. Upload it instead.', 'err'); close(null); }
      };
    };
    img.src = src;
  });

  window.UI = UI;
})();
