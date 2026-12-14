/* Admin console: password login → decrypts a GitHub token → commits data/content.json */
(function () {
  const { esc, icon } = U;
  const AUTH_PATH = 'data/auth.json';
  const CONTENT_PATH = 'data/content.json';
  const SESSION_KEY = 'gov_admin_session';
  const DRAFT_KEY = 'gov_admin_draft';
  let draft = null;
  let base = null; // published content
  let root = null;

  /* ---------- crypto ---------- */
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function keyFrom(pw, salt) {
    const k = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(obj, pw) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pw, salt), te.encode(JSON.stringify(obj)));
    return { salt: b64(salt), iv: b64(iv), data: b64(ct) };
  }
  async function unseal(box, pw) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, await keyFrom(pw, unb64(box.salt)), unb64(box.data));
    return JSON.parse(td.decode(pt));
  }

  /* ---------- GitHub ---------- */
  const sess = () => { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch (e) { return null; } };
  async function gh(s, method, path, body) {
    const r = await fetch(`https://api.github.com/repos/${s.owner}/${s.repo}${path}`, {
      method, headers: { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    if (r.status === 404 && method === 'GET') return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || `GitHub error ${r.status}`);
    return j;
  }
  async function putFile(s, path, contentB64, message) {
    const cur = await gh(s, 'GET', `/contents/${path}?ref=${encodeURIComponent(s.branch)}`);
    return gh(s, 'PUT', `/contents/${path}`, { message, content: contentB64, branch: s.branch, ...(cur && cur.sha ? { sha: cur.sha } : {}) });
  }
  const strB64 = (str) => b64(te.encode(str));

  /* ---------- schema ---------- */
  const F = (k, l, t = 'text', x = {}) => ({ k, l: U.title(l), t, ...x });
  const STAT = () => WorldMap.STATUSES.map((s) => s.name);
  const SECTIONS = [
    { id: 'site', grp: 'General', label: 'Site & Branding', path: 'site', kind: 'object', fields: [
      F('nationName', 'Nation name'), F('nationNameZh', 'Nation name (Chinese)'), F('shortName', 'Short name'), F('capital', 'Capital'),
      F('portalName', 'Portal name'), F('portalNameZh', 'Portal name (Chinese)'), F('tagline', 'Tagline', 'textarea', { full: 1 }),
      F('disclaimer', 'Disclaimer', 'textarea', { full: 1 }), F('discordInvite', 'Discord invite', 'url'), F('robloxGroup', 'Roblox group', 'url'),
      F('gameLink', 'Roblox game', 'url'), F('founded', 'Founded'), F('noticeEnabled', 'Show site notice', 'checkbox'), F('noticeText', 'Notice text'),
      F('footerNote', 'Footer note', 'text', { full: 1 })] },
    { id: 'stats', label: 'Homepage Stats', path: 'stats', kind: 'list', title: (i) => i.label, fields: [F('label', 'Label'), F('value', 'Value', 'text', { ph: 'Auto' })], blank: { label: '', value: '' } },
    { id: 'portals', label: 'Quick Links', path: 'portals', kind: 'list', title: (i) => i.name, fields: [F('name', 'Name'), F('nameZh', 'Name (Chinese)'), F('link', 'Link', 'text', { full: 1, ph: '#/mofa or https://…' })], blank: { name: '', nameZh: '', link: '' } },
    { id: 'leadership', grp: 'Government', label: 'Leadership', path: 'leadership', kind: 'list', title: (i) => i.title, sub: (i) => i.name, fields: [
      F('title', 'Title'), F('titleZh', 'Title (Chinese)'), F('name', 'Name', 'text', { full: 1 }), F('roblox', 'Roblox username'), F('discord', 'Discord username'), F('image', 'Portrait', 'image', { full: 1, crop: { r: 4 / 3, w: 1000 } })], blank: { title: '', titleZh: '', name: 'Vacant', roblox: '', discord: '', image: '' } },
    { id: 'institutions', label: 'State Organs', path: 'institutions', kind: 'list', title: (i) => i.name, sub: (i) => i.nameZh, fields: [
      F('name', 'Name'), F('nameZh', 'Name (Chinese)'), F('abbr', 'Abbreviation'), F('head', 'Head'), F('headRoblox', 'Head Roblox username'), F('headDiscord', 'Head Discord username'), F('role', 'Role', 'textarea', { full: 1 }), F('link', 'Link', 'text', { full: 1 })], blank: { name: '', nameZh: '', abbr: '', role: '', head: '', headRoblox: '', headDiscord: '', link: '' } },
    { id: 'minset', label: 'Ministry Settings', path: 'site', kind: 'object', fields: [
      F('defaultMinistryLogo', 'Default ministry logo', 'image', { full: 1, crop: { r: 1, w: 400, png: 1 } })] },
    { id: 'departments', label: 'Ministries', path: 'departments', kind: 'list', title: (i) => i.name, sub: (i) => i.group, fields: [
      F('group', 'Category', 'select', { o: ['Constituent Department', 'Directly Under the State Council', 'National Administration', 'Other'] }), F('abbr', 'Abbreviation'),
      F('name', 'Name'), F('nameZh', 'Name (Chinese)'), F('headTitle', 'Head title'), F('head', 'Head'), F('headRoblox', 'Head Roblox username'), F('headDiscord', 'Head Discord username'),
      F('banner', 'Banner', 'image', { full: 1, crop: { r: 3, w: 1800 } }), F('logo', 'Logo', 'image', { full: 1, crop: { r: 1, w: 400, png: 1 } }),
      F('summary', 'Summary', 'textarea', { full: 1 }), F('body', 'Page content', 'markdown', { full: 1 }), F('discord', 'Discord server', 'url'), F('link', 'Link')],
      blank: { group: 'Constituent Department', name: '', nameZh: '', abbr: '', head: '', headTitle: 'Minister', headRoblox: '', headDiscord: '', summary: '', body: '', discord: '', link: '' } },
    { id: 'military', grp: 'Armed Forces', label: 'Armed Forces', path: 'military', kind: 'object', fields: [
      F('intro', 'Introduction', 'textarea', { full: 1 }), F('enlistLink', 'Enlistment link', 'url', { full: 1 })] },
    { id: 'command', label: 'Chain of Command', path: 'military.command', kind: 'list', title: (i) => i.title, sub: (i) => `Tier ${i.level || 1} · ${i.name || 'Vacant'}`, fields: [
      F('level', 'Tier', 'select', { o: [['1', 'Tier 1'], ['2', 'Tier 2'], ['3', 'Tier 3'], ['4', 'Tier 4']] }), F('name', 'Name'),
      F('title', 'Title'), F('titleZh', 'Title (Chinese)'), F('roblox', 'Roblox username'), F('discord', 'Discord username'),
      F('image', 'Portrait', 'image', { full: 1, crop: { r: 1, w: 500 } })],
      blank: { level: '3', title: '', titleZh: '', name: 'Vacant', roblox: '', discord: '', image: '' } },
    { id: 'branches', label: 'Branches', path: 'military.branches', kind: 'list', title: (i) => i.name, sub: (i) => i.type, fields: [
      F('type', 'Type', 'select', { o: [['Service', 'Service'], ['Arm', 'Arm'], ['Armed Police', 'Armed Police'], ['Other', 'Other']] }), F('abbr', 'Abbreviation'),
      F('name', 'Name'), F('nameZh', 'Name (Chinese)'), F('motto', 'Motto'), F('founded', 'Founded', 'date'), F('color', 'Branch color', 'color'),
      F('summary', 'Summary', 'textarea', { full: 1 }), F('body', 'Page content', 'markdown', { full: 1 }),
      F('banner', 'Banner', 'image', { full: 1, crop: { r: 3, w: 1800 } }), F('emblem', 'Emblem', 'image', { full: 1, crop: { r: 1, w: 400, png: 1 } }),
      F('discord', 'Discord server', 'url'), F('robloxGroup', 'Roblox group', 'url'), F('enlistLink', 'Enlistment link', 'url', { full: 1 }),
      F('leaders', 'Leadership', 'sublist', { item: 'Leader', fields: [F('title', 'Title'), F('titleZh', 'Title (Chinese)'), F('name', 'Name', 'text', { full: 1 }), F('roblox', 'Roblox username'), F('discord', 'Discord username'), F('image', 'Portrait', 'image', { full: 1, crop: { r: 1, w: 500 } })],
        blank: { title: '', titleZh: '', name: 'Vacant', roblox: '', discord: '', image: '' } }),
      F('gallery', 'Gallery', 'sublist', { item: 'Photo', fields: [F('image', 'Photo', 'image', { full: 1, crop: { r: 16 / 9, w: 1600 } }), F('caption', 'Caption', 'text', { full: 1 })], blank: { image: '', caption: '' } })],
      blank: () => ({ type: 'Service', name: 'New branch', nameZh: '', abbr: '', color: '#3B5B3F', motto: '', founded: '', summary: '', body: '', banner: '', emblem: '', discord: '', robloxGroup: '', enlistLink: '', leaders: [], gallery: [] }) },
    { id: 'units', label: 'Divisions & Units', path: 'military.units', kind: 'list', title: (i) => i.name, sub: (i) => { const b = (draft.military?.branches || []).find((x) => x.id === i.branch); return `${b ? b.abbr || b.name : 'No Branch'} · ${U.title(i.type || 'Unit')}`; }, fields: [
      F('branch', 'Branch', 'select', { o: () => (draft.military?.branches || []).map((b) => [b.id, b.abbr ? `${b.abbr} — ${b.name}` : b.name]) }),
      F('parent', 'Part of', 'select', { o: () => [['', 'None (Directly Under Branch)'], ...(draft.military?.units || []).map((u) => [u.id, u.name || 'Untitled'])] }),
      F('type', 'Type', 'select', { o: ['Group Army', 'Fleet', 'Base', 'Division', 'Brigade', 'Regiment', 'Battalion', 'Company', 'Wing', 'Squadron', 'Detachment', 'Academy', 'Unit', 'Other'] }),
      F('abbr', 'Designation'), F('name', 'Name'), F('nameZh', 'Name (Chinese)'), F('motto', 'Motto'), F('founded', 'Founded', 'date'),
      F('summary', 'Summary', 'textarea', { full: 1 }), F('body', 'Page content', 'markdown', { full: 1 }),
      F('banner', 'Banner', 'image', { full: 1, crop: { r: 3, w: 1800 } }), F('emblem', 'Emblem', 'image', { full: 1, crop: { r: 1, w: 400, png: 1 } }),
      F('discord', 'Discord server', 'url'), F('robloxGroup', 'Roblox group', 'url'), F('enlistLink', 'Enlistment link', 'url', { full: 1 }),
      F('leaders', 'Leadership', 'sublist', { item: 'Leader', fields: [F('title', 'Title'), F('titleZh', 'Title (Chinese)'), F('name', 'Name', 'text', { full: 1 }), F('roblox', 'Roblox username'), F('discord', 'Discord username'), F('image', 'Portrait', 'image', { full: 1, crop: { r: 1, w: 500 } })],
        blank: { title: 'Commander', titleZh: '司令员', name: 'Vacant', roblox: '', discord: '', image: '' } }),
      F('gallery', 'Gallery', 'sublist', { item: 'Photo', fields: [F('image', 'Photo', 'image', { full: 1, crop: { r: 16 / 9, w: 1600 } }), F('caption', 'Caption', 'text', { full: 1 })], blank: { image: '', caption: '' } })],
      blank: () => ({ branch: (draft.military?.branches || [])[0]?.id || '', parent: '', type: 'Brigade', abbr: '', name: 'New unit', nameZh: '', motto: '', founded: '', summary: '', body: '', banner: '', emblem: '', discord: '', robloxGroup: '', enlistLink: '', leaders: [], gallery: [] }) },
    { id: 'news', grp: 'Publications', label: 'Press Releases', path: 'news', kind: 'list', title: (i) => i.title, sub: (i) => i.date, fields: [
      F('title', 'Title', 'text', { full: 1 }), F('date', 'Date', 'date'), F('category', 'Category', 'text', { list: 'newsCats' }), F('source', 'Issued by'), F('pinned', 'Pinned', 'checkbox'),
      F('summary', 'Summary', 'textarea', { full: 1 }), F('body', 'Body', 'markdown', { full: 1 }), F('image', 'Cover image', 'image', { full: 1, crop: { r: 16 / 9, w: 1600 } })],
      blank: () => ({ title: 'New press release', date: today(), category: 'Announcement', source: '', summary: '', body: '', image: '', pinned: false }), prepend: true },
    { id: 'documents', label: 'Laws & Documents', path: 'documents', kind: 'list', title: (i) => i.title, sub: (i) => i.code, fields: [
      F('title', 'Title', 'text', { full: 1 }), F('code', 'Code'), F('type', 'Type', 'select', { o: ['Constitution', 'Law', 'Administrative Regulation', 'Decision', 'Order', 'Judicial Interpretation', 'Judgment', 'Notice', 'Other'] }),
      F('date', 'Date', 'date'), F('status', 'Status', 'select', { o: ['In Force', 'Amended', 'Repealed', 'Draft'] }), F('body', 'Text', 'markdown', { full: 1 }), F('link', 'External link', 'url', { full: 1 })],
      blank: () => ({ title: 'New document', code: '', type: 'Law', date: today(), status: 'In Force', body: '', link: '' }), prepend: true },
    { id: 'mofa', grp: 'Foreign Affairs', label: 'MOFA Settings', path: 'mofa', kind: 'object', fields: [
      F('minister', 'Minister of Foreign Affairs', 'text', { full: 1 }), F('ministerRoblox', 'Minister Roblox username'), F('ministerDiscord', 'Minister Discord username'),
      F('spokesperson', 'Spokesperson', 'text', { full: 1 }), F('spokespersonRoblox', 'Spokesperson Roblox username'), F('spokespersonDiscord', 'Spokesperson Discord username'),
      F('homeCountries', 'Home territory on map', 'countries', { full: 1 })] },
    { id: 'relations', label: 'Diplomatic Relations', path: 'mofa.relations', kind: 'list', title: (i) => i.nation, sub: (i) => i.status, fields: [
      F('nation', 'Nation (Roblox)'), F('country', 'Map country', 'country'), F('status', 'Status', 'select', { o: STAT }), F('since', 'Established', 'date'),
      F('ourEmbassy', 'Our embassy in their nation', 'checkbox'), F('theirEmbassy', 'Their embassy in our nation', 'checkbox'), F('consulate', 'Consulate', 'checkbox'), F('ambassador', 'Our ambassador'),
      F('ambassadorRoblox', 'Ambassador Roblox username'), F('ambassadorDiscord', 'Ambassador Discord username'),
      F('entryRule', 'Entry rule for their citizens', 'select', { o: ['Visa-free', 'Visa on arrival', 'Visa required', 'Entry banned'].map((v) => [v, U.title(v)]) }), F('entryDays', 'Visa-free days', 'number'),
      F('discord', 'Their Discord', 'url'), F('lat', 'Pin latitude'), F('lng', 'Pin longitude'), F('notes', 'Notes', 'textarea', { full: 1 })],
      blank: () => ({ nation: 'New nation', country: '', status: 'Diplomatic Relations', since: today(), ourEmbassy: false, theirEmbassy: false, consulate: false, ambassador: '', ambassadorRoblox: '', ambassadorDiscord: '', discord: '', entryRule: 'Visa required', entryDays: '', lat: '', lng: '', notes: '' }) },
    { id: 'archive', label: 'Diplomatic Archive', path: 'mofa.archive', kind: 'list', title: (i) => i.title, sub: (i) => i.code, fields: [
      F('code', 'Code'), F('category', 'Type', 'select', { o: ['Joint Communiqué', 'Joint Statement', 'Treaty', 'Memorandum of Understanding', 'Diplomatic Note', 'Spokesperson’s Remarks', 'Gazette'] }),
      F('title', 'Title', 'text', { full: 1 }), F('target', 'Nation', 'text', { list: 'nationList' }), F('date', 'Date', 'date'), F('body', 'Text', 'markdown', { full: 1 }), F('link', 'External link', 'url', { full: 1 })],
      blank: () => ({ code: 'MFA-' + new Date().getFullYear() + '-', title: 'New document', category: 'Diplomatic Note', target: '', date: today(), body: '', link: '' }), prepend: true },
    { id: 'immigration', grp: 'Immigration', label: 'Submissions', path: 'immigration', kind: 'object', fields: [
      F('endpointMode', 'Send applications to', 'select', { o: [['none', 'Nowhere (Closed)'], ['discord_webhook', 'Discord Webhook'], ['api', 'Bot API']] }),
      F('webhookUrl', 'Discord webhook URL', 'url', { full: 1 }), F('apiBase', 'Bot API base URL', 'url', { full: 1 }),
      F('interviewLink', 'Interview booking link', 'url'), F('supportLink', 'Support link', 'url'), F('sponsorLink', 'Find a guarantor link', 'url'),
      F('quizPassMark', 'Knowledge Test pass mark', 'number'), F('permitTypes', 'Residence permit categories', 'tags', { full: 1, ph: 'New Category' })] },
    { id: 'stages', label: 'Application Stages', path: 'immigration.stages', kind: 'list', fixed: true, title: (i) => i.name, sub: (i) => i.step, fields: [
      F('step', 'Step label'), F('name', 'Name'), F('nameZh', 'Name (Chinese)'), F('fee', 'Fee'), F('summary', 'Summary', 'textarea', { full: 1 }),
      F('requirements', 'Requirements', 'text', { full: 1 }), F('time', 'Processing time', 'text', { full: 1 })] },
    { id: 'visaTypes', label: 'Visa Categories', path: 'immigration.visaTypes', kind: 'list', title: (i) => `${i.code} — ${i.name}`, fields: [
      F('code', 'Code'), F('name', 'Name'), F('nameZh', 'Name (Chinese)'), F('duration', 'Stay'), F('purpose', 'Purpose', 'text', { full: 1 })], blank: { code: '', name: '', nameZh: '', purpose: '', duration: '' } },
    { id: 'rules', label: 'Guidance', path: 'immigration.rules', kind: 'list', title: (i) => i.title, fields: [F('title', 'Title', 'text', { full: 1 }), F('body', 'Text', 'textarea', { full: 1 })], blank: { title: '', body: '' } },
    { id: 'quiz', label: 'Knowledge Test', path: 'immigration.quiz', kind: 'list', title: (i) => i.q, fields: [F('q', 'Question', 'text', { full: 1 }), F('options', 'Answers (one per line)', 'lines', { full: 1 }), F('answer', 'Correct answer number', 'answer')], blank: { q: '', options: ['', '', '', ''], answer: 0 } },
    { id: 'petitions', grp: 'Letters & Visits', label: 'Letters & Visits', path: 'petitions', kind: 'object', fields: [
      F('enabled', 'Accept letters', 'checkbox'), F('webhookUrl', 'Discord webhook URL', 'url', { full: 1 }), F('categories', 'Categories', 'tags', { full: 1, ph: 'New Category' })] },
    { id: 'raw', grp: 'Advanced', label: 'Raw JSON', kind: 'raw' },
    { id: 'security', label: 'Password & GitHub', kind: 'security' }
  ];
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- state ---------- */
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const saveDraft = () => { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); markDirty(); };
  const isDirty = () => JSON.stringify(draft) !== JSON.stringify(base);
  function markDirty() { const d = document.getElementById('dirty'); if (d) d.classList.toggle('hidden', !isDirty()); }

  /* ---------- screens ---------- */
  async function mount(app, content) {
    root = app;
    base = base || clone(content);
    if (!draft) { try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)) || clone(content); } catch (e) { draft = clone(content); } }
    if (!draft.military && window.DEFAULTS) draft.military = clone(DEFAULTS.military);
    if (draft.military && !Array.isArray(draft.military.units)) draft.military.units = [];
    document.title = 'Admin Console';
    if (!sess()) return loginScreen();
    editor();
  }

  function loginShell(inner) {
    root.innerHTML = `<div class="login"><div class="login-card">${U.emblem(48)}${inner}</div></div>`;
  }

  async function loginScreen() {
    let auth = null;
    try { const r = await fetch(AUTH_PATH + '?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) auth = await r.json(); } catch (e) { }
    if (!auth || !auth.data) return setupScreen();
    loginShell(`<h1>Staff Login</h1><div class="sub">${esc(base.site?.portalName || '')}</div>
      <form id="lf"><input type="password" id="pw" placeholder="Password" autocomplete="current-password" autofocus>
      <button class="btn btn-red">${icon('lock')} Sign In</button></form>
      <div class="foot"><a href="#/">Return to Site</a></div>`);
    document.getElementById('lf').onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Signing In…';
      try {
        const secret = await unseal(auth, document.getElementById('pw').value);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: secret.token, owner: auth.owner, repo: auth.repo, branch: auth.branch || 'main' }));
        editor();
      } catch (err) {
        U.toast('Incorrect password.', 'err');
        btn.disabled = false; btn.innerHTML = `${icon('lock')} Sign In`;
      }
    };
  }

  function guessRepo() {
    const h = location.hostname, seg = location.pathname.split('/').filter(Boolean)[0];
    if (h.endsWith('.github.io')) { const owner = h.split('.')[0]; return { owner, repo: seg && !/\.html?$/.test(seg) && !seg.startsWith('#') ? seg : `${owner}.github.io` }; }
    return { owner: '', repo: '' };
  }

  function setupScreen() {
    const g = guessRepo();
    loginShell(`<h1>First-Time Setup</h1><div class="sub">Connect the admin console to your GitHub repository.</div>
      <form id="sf">
        <input type="text" id="so" placeholder="GitHub Owner" value="${esc(g.owner)}" required>
        <input type="text" id="sr" placeholder="Repository" value="${esc(g.repo)}" required>
        <input type="text" id="sb" placeholder="Branch" value="main" required>
        <input type="password" id="st" placeholder="Fine-Grained Access Token" required>
        <input type="password" id="sp" placeholder="Choose an Admin Password" required minlength="10">
        <input type="password" id="sp2" placeholder="Confirm Password" required>
        <button class="btn btn-red">Save & Sign In</button>
      </form>
      <div class="foot"><a href="#" id="offline">Edit Without GitHub</a> · <a href="#/">Return to Site</a></div>`);
    document.getElementById('offline').onclick = (e) => { e.preventDefault(); sessionStorage.setItem(SESSION_KEY, JSON.stringify({ offline: true })); editor(); };
    document.getElementById('sf').onsubmit = async (e) => {
      e.preventDefault();
      const v = (id) => document.getElementById(id).value.trim();
      if (v('sp') !== v('sp2')) return U.toast('Passwords do not match.', 'err');
      if (v('sp').length < 10) return U.toast('Use at least 10 characters.', 'err');
      // Accept pasted URLs like github.com/owner/repo or owner.github.io/repo
      let owner = v('so').replace(/^https?:\/\//, '').replace(/^github\.com\//, '').split('/')[0];
      let repo = v('sr').replace(/^https?:\/\//, '').replace(/\/+$/, '');
      let m;
      if ((m = repo.match(/^github\.com\/([^/]+)\/([^/]+)/))) { owner = owner || m[1]; repo = m[2]; }
      else if ((m = repo.match(/^([^/.]+)\.github\.io\/([^/]+)/))) { owner = owner || m[1]; repo = m[2]; }
      else if (repo.includes('/')) repo = repo.split('/').pop();
      repo = repo.replace(/\.git$/, '');
      const s = { owner, repo, branch: v('sb') || 'main', token: v('st') };
      const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Connecting…';
      try {
        const repo = await gh(s, 'GET', '');
        if (!repo) throw new Error('Repository not found, or the token cannot access it.');
        if (repo.permissions && !repo.permissions.push) throw new Error('This token cannot write to the repository.');
        const box = await seal({ token: s.token }, v('sp'));
        const auth = { version: 1, owner: s.owner, repo: s.repo, branch: s.branch, ...box };
        await putFile(s, AUTH_PATH, strB64(JSON.stringify(auth, null, 2)), 'Configure admin console');
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
        U.toast('Connected. Admin console ready.', 'ok');
        editor();
      } catch (err) { U.toast(err.message, 'err'); btn.disabled = false; btn.textContent = 'Save & Sign In'; }
    };
  }

  /* ---------- images ---------- */
  async function saveImage(path, res, file, fileUrl) {
    const s = sess() || {};
    const slug = (file ? file.name : (U.get(draft, path) || 'image').split('/').pop()).toLowerCase().replace(/\.[^.]+$/, '').replace(/-?original$/, '').replace(/^\d+-/, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'image';
    const stamp = Date.now();
    const ext = res.blob && res.blob.type === 'image/png' ? 'png' : 'jpg';
    if (s.offline) {
      U.set(draft, path, res.dataURL);
      U.set(draft, path + 'Crop', res.crop);
      saveDraft(); return;
    }
    try {
      U.toast('Uploading image…');
      if (file) {
        const oext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
        const orig = `assets/uploads/${stamp}-${slug}-original.${oext}`;
        await putFile(s, orig, b64(await file.arrayBuffer()), `Upload ${file.name}`);
        window.__imgCache[orig] = fileUrl;
        U.set(draft, path + 'Src', orig);
      }
      const out = `assets/uploads/${stamp}-${slug}.${ext}`;
      await putFile(s, out, b64(await res.blob.arrayBuffer()), `Crop ${slug}`);
      window.__imgCache[out] = res.dataURL;
      U.set(draft, path, out);
      U.set(draft, path + 'Crop', res.crop);
      saveDraft();
      U.toast('Image saved. Publish to show it on the site.', 'ok');
    } catch (err) { U.toast(err.message, 'err'); }
  }

  /* ---------- editor ---------- */
  function currentSection() {
    const id = location.hash.split('/')[2] || 'site';
    return SECTIONS.find((s) => s.id === id) || SECTIONS[0];
  }

  function editor() {
    const s = sess() || {};
    const sec = currentSection();
    let lastGrp = null;
    root.innerHTML = `<div class="admin">
      <aside class="admin-side">
        <a class="brand" href="#/">${U.emblem(36)}<span class="brand-t"><span class="zh" style="font-size:15px">管理控制台</span><span class="en" style="color:#8A8E98">Admin Console</span></span></a>
        <nav>${SECTIONS.map((x) => {
          const g = x.grp && x.grp !== lastGrp ? `<div class="grp">${esc(x.grp)}</div>` : '';
          if (x.grp) lastGrp = x.grp;
          return g + `<a href="#/admin/${x.id}" class="${x.id === sec.id ? 'on' : ''}">${esc(x.label)}${x.kind === 'list' ? `<span style="opacity:.5">${(U.get(draft, x.path) || []).length}</span>` : ''}</a>`;
        }).join('')}</nav>
      </aside>
      <main class="admin-main">
        <div class="admin-top">
          <h1>${esc(sec.label)}</h1>
          <div class="acts">
            <span id="dirty" class="muted hidden" style="font-size:13px"><span class="dirty-dot"></span>Unpublished Changes</span>
            <button class="btn btn-line btn-sm" id="aPrev">Preview</button>
            <button class="btn btn-line btn-sm" id="aDisc">Discard</button>
            <button class="btn btn-line btn-sm" id="aDl">Download JSON</button>
            ${s.offline ? '' : '<button class="btn btn-red btn-sm" id="aPub">Publish</button>'}
            <button class="btn btn-dark btn-sm" id="aOut">Log Out</button>
          </div>
        </div>
        ${s.offline ? '<div class="alert info" style="margin-bottom:20px">Offline mode — download the JSON and replace data/content.json in your repository to publish.</div>' : ''}
        <div id="ed"></div>
      </main></div>
      <datalist id="nationList">${(draft.mofa?.relations || []).map((r) => `<option value="${esc(r.nation)}" data-flag="${esc(Countries.resolve(r.country))}">`).join('')}</datalist>
      <datalist id="newsCats">${['Announcement', 'Press Release', 'Decree', 'Statement', 'Spokesperson', 'Event'].map((c) => `<option value="${c}">`).join('')}</datalist>`;
    markDirty();
    renderSection(sec);
    UI.slide(root.querySelector('.admin-side nav'), 'admin-nav', { vertical: true });

    document.getElementById('aOut').onclick = () => { sessionStorage.removeItem(SESSION_KEY); location.hash = '#/'; };
    document.getElementById('aDisc').onclick = async () => { if (!isDirty() || await UI.confirm('All edits that have not been published will be lost.', { title: 'Discard Changes?', ok: 'Discard', danger: true })) { draft = clone(base); localStorage.removeItem(DRAFT_KEY); editor(); } };
    document.getElementById('aDl').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' }));
      a.download = 'content.json'; a.click();
    };
    document.getElementById('aPrev').onclick = () => {
      sessionStorage.setItem('previewContent', JSON.stringify(draft));
      App.setContent(clone(draft)); location.hash = '#/';
    };
    const pub = document.getElementById('aPub');
    if (pub) pub.onclick = async () => {
      pub.disabled = true; pub.textContent = 'Publishing…';
      try {
        await putFile(sess(), CONTENT_PATH, strB64(JSON.stringify(draft, null, 2) + '\n'), 'Update site content via admin console');
        base = clone(draft); localStorage.removeItem(DRAFT_KEY);
        sessionStorage.removeItem('previewContent');
        App.setContent(clone(draft));
        markDirty();
        U.toast('Published. The live site updates in about a minute.', 'ok');
      } catch (err) { U.toast(err.message, 'err'); }
      pub.disabled = false; pub.textContent = 'Publish';
    };
  }

  const SUBS = {};
  function fieldHtml(f, path, val) {
    if (f.t === 'sublist') SUBS[path.replace(/\.\d+\./g, '.#.')] = f;
    const id = 'e_' + path.replace(/\./g, '_');
    const attrs = `id="${id}" data-p="${esc(path)}" data-t="${f.t}"${f.list ? ` list="${f.list}"` : ''}${f.ph ? ` placeholder="${esc(f.ph)}"` : ''}`;
    let input;
    switch (f.t) {
      case 'textarea': input = `<textarea ${attrs}>${esc(val)}</textarea>`; break;
      case 'markdown': input = `<textarea ${attrs} style="min-height:200px;font-family:ui-monospace,Menlo,monospace;font-size:13.5px">${esc(val)}</textarea>`; break;
      case 'checkbox': return `<div class="field${f.full ? ' full' : ''}" style="justify-content:flex-end"><label class="check" style="font-weight:500"><input type="checkbox" ${attrs} ${val ? 'checked' : ''}> ${esc(f.l)}</label></div>`;
      case 'select': {
        const opts = typeof f.o === 'function' ? f.o() : f.o;
        input = `<select ${attrs}>${opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`; break;
      }
      case 'country': input = `<select ${attrs} data-search>${UI.countryOptions(val)}</select>`; break;
      case 'tags': input = `<select multiple ${attrs} data-creatable${f.ph ? ` data-create-ph="${esc(f.ph)}"` : ''}>${(val || []).map((v) => `<option selected>${esc(v)}</option>`).join('')}</select>`; break;
      case 'countries': input = `<select multiple ${attrs} data-search>${UI.countryOptions(val || [], { empty: false })}</select>`; break;
      case 'csv': input = `<input type="text" ${attrs} value="${esc((val || []).join(', '))}">`; break;
      case 'lines': input = `<textarea ${attrs} style="min-height:110px">${esc((val || []).join('\n'))}</textarea>`; break;
      case 'answer': input = `<input type="number" min="1" ${attrs} value="${(+val || 0) + 1}">`; break;
      case 'image': {
        const cfg = esc(JSON.stringify(f.crop || { r: 16 / 9, w: 1600 }));
        const shown = val && /^data:/.test(val) ? '' : val;
        input = `<div class="img-field"><div class="img-prev${(f.crop?.r || 1) > 1.6 ? ' wide' : ''}" style="${val ? `background-image:url('${esc(U.src(val))}')` : ''}"></div><input type="text" ${attrs} value="${esc(shown)}" placeholder="${val && !shown ? 'Uploaded Image' : 'https://… or assets/uploads/…'}">
          <button type="button" class="btn btn-line btn-sm" data-img-up="${esc(path)}" data-cfg="${cfg}">${icon('upload')} Upload</button>
          ${val ? `<button type="button" class="btn btn-line btn-sm" data-img-adj="${esc(path)}" data-cfg="${cfg}">Adjust</button><button type="button" class="btn btn-line btn-sm" data-img-clear="${esc(path)}" title="Remove">${icon('trash')}</button>` : ''}</div>`; break;
      }
      case 'color': input = `<input type="color" ${attrs} value="${esc(val || '#C8102E')}" style="height:43px;padding:4px 6px;cursor:pointer">`; break;
      case 'sublist': {
        const items = Array.isArray(val) ? val : [];
        return `<div class="sub"><div class="sub-head"><b>${esc(f.l)}</b><button type="button" class="btn btn-line btn-sm" data-sub-add="${esc(path)}">${icon('plus')} Add ${esc(U.title(f.item || 'Item'))}</button></div>
          ${items.map((it, j) => `<div class="sub-item"><div class="sub-tools"><span>${esc(U.title(f.item || 'Item'))} ${j + 1}</span><span class="t">
            ${j > 0 ? `<button type="button" data-sub-mv="-1" data-sub-path="${esc(path)}" data-j="${j}" title="Move Up">${icon('up')}</button>` : ''}
            ${j < items.length - 1 ? `<button type="button" data-sub-mv="1" data-sub-path="${esc(path)}" data-j="${j}" title="Move Down">${icon('down')}</button>` : ''}
            <button type="button" data-sub-del data-sub-path="${esc(path)}" data-j="${j}" title="Delete">${icon('trash')}</button></span></div>
            <div class="fields">${f.fields.map((sf) => fieldHtml(sf, `${path}.${j}.${sf.k}`, it[sf.k])).join('')}</div></div>`).join('') || ''}
        </div>`;
      }
      default: input = `<input type="${['url', 'date', 'number'].includes(f.t) ? f.t : 'text'}" ${attrs} value="${esc(val)}">`;
    }
    return `<div class="field${f.full ? ' full' : ''}"><label for="${id}">${esc(f.l)}</label>${input}</div>`;
  }

  function renderSection(sec) {
    const ed = document.getElementById('ed');
    if (sec.kind === 'object') {
      const obj = U.get(draft, sec.path) || {};
      ed.innerHTML = `<div class="ed-obj"><div class="fields">${sec.fields.map((f) => fieldHtml(f, `${sec.path}.${f.k}`, obj[f.k])).join('')}</div></div>`;
    } else if (sec.kind === 'list') {
      let list = U.get(draft, sec.path);
      if (!Array.isArray(list)) { list = []; U.set(draft, sec.path, list); }
      ed.innerHTML = `${sec.fixed ? '' : `<div class="toolbar"><button class="btn btn-red btn-sm" id="addItem">${icon('plus')} Add New</button>
          <div class="search">${icon('search')}<input type="text" id="edq" placeholder="Filter"></div></div>`}
        <div id="items">${list.map((it, i) => `<details class="ed-item" data-i="${i}" data-s="${esc(JSON.stringify(it).replace(/data:[^"]+/g, '').slice(0, 1500).toLowerCase())}">
          <summary>${sec.id === 'relations' ? UI.flag(it.country) : ''}<span class="lbl">${esc(sec.title(it) || 'Untitled')} ${sec.sub ? `<span class="sub">· ${esc(sec.sub(it) || '')}</span>` : ''}</span>
            <span class="tools">${i > 0 ? `<button type="button" data-mv="-1" title="Move up">${icon('up')}</button>` : ''}${i < list.length - 1 ? `<button type="button" data-mv="1" title="Move down">${icon('down')}</button>` : ''}
            ${sec.fixed ? '' : `<button type="button" data-del title="Delete">${icon('trash')}</button>`}</span></summary>
          <div class="ed-body"><div class="fields">${sec.fields.map((f) => fieldHtml(f, `${sec.path}.${i}.${f.k}`, it[f.k])).join('')}</div></div>
        </details>`).join('') || '<div class="empty">Nothing here yet.</div>'}</div>`;
      const count = () => { const c = document.querySelector(`.admin-side a[href="#/admin/${sec.id}"] span`); if (c) c.textContent = list.length; };
      const add = document.getElementById('addItem');
      if (add) add.onclick = () => {
        const item = { id: U.uid(sec.id.slice(0, 2)), ...clone(typeof sec.blank === 'function' ? sec.blank() : sec.blank || {}) };
        if (sec.prepend) list.unshift(item); else list.push(item);
        saveDraft(); renderSection(sec); count();
        const el = document.querySelector(`.ed-item[data-i="${sec.prepend ? 0 : list.length - 1}"]`);
        if (el) { el.open = true; el.scrollIntoView({ block: 'center' }); }
      };
      const q = document.getElementById('edq');
      if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(); document.querySelectorAll('.ed-item').forEach((d) => d.classList.toggle('hidden', !!v && !d.dataset.s.includes(v))); };
      ed.querySelectorAll('.ed-item').forEach((d) => {
        const i = +d.dataset.i;
        d.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = (e) => {
          e.preventDefault(); const j = i + +b.dataset.mv;[list[i], list[j]] = [list[j], list[i]]; saveDraft(); renderSection(sec);
          const el = document.querySelector(`.ed-item[data-i="${j}"]`); if (el) el.open = true;
        }));
        const del = d.querySelector('[data-del]');
        if (del) del.onclick = async (e) => { e.preventDefault(); e.stopPropagation(); if (await UI.confirm(`"${sec.title(list[i]) || 'This item'}" will be removed. You can undo this with Discard until you publish.`, { title: 'Delete Item?', ok: 'Delete', danger: true })) { list.splice(i, 1); saveDraft(); renderSection(sec); count(); } };
      });
    } else if (sec.kind === 'raw') {
      ed.innerHTML = `<div class="ed-obj"><textarea id="raw" style="min-height:60vh;font-family:ui-monospace,Menlo,monospace;font-size:12.5px">${esc(JSON.stringify(draft, null, 2))}</textarea>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-red btn-sm" id="rawApply">Apply JSON</button>
        <label class="btn btn-line btn-sm">${icon('upload')} Import File<input type="file" accept=".json,application/json" id="rawFile" hidden></label></div></div>`;
      document.getElementById('rawApply').onclick = () => {
        try { draft = JSON.parse(document.getElementById('raw').value); saveDraft(); U.toast('JSON applied.', 'ok'); editor(); } catch (e) { U.toast('Invalid JSON: ' + e.message, 'err'); }
      };
      document.getElementById('rawFile').onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        document.getElementById('raw').value = await f.text();
      };
    } else if (sec.kind === 'security') {
      const s = sess() || {};
      ed.innerHTML = s.offline ? `<div class="ed-obj"><p>You are in offline mode. Sign out and complete first-time setup to connect GitHub.</p></div>` : `
        <div class="ed-obj" style="margin-bottom:16px"><h3 style="font-size:17px;margin-bottom:14px">Repository</h3>
          <div class="fields"><div class="field"><label>Repository</label><input type="text" value="${esc(s.owner + '/' + s.repo)}" disabled></div>
          <div class="field"><label>Branch</label><input type="text" value="${esc(s.branch)}" disabled></div></div></div>
        <form class="ed-obj" id="pwf"><h3 style="font-size:17px;margin-bottom:14px">Change Password</h3>
          <div class="fields"><div class="field"><label>New Password</label><input type="password" id="np" minlength="10" required></div>
          <div class="field"><label>Confirm</label><input type="password" id="np2" required></div>
          <div class="field full"><label>New Access Token</label><input type="password" id="nt" placeholder="Leave Blank to Keep the Current Token"></div></div>
          <div style="margin-top:16px"><button class="btn btn-red btn-sm">Update</button></div></form>`;
      const pwf = document.getElementById('pwf');
      if (pwf) pwf.onsubmit = async (e) => {
        e.preventDefault();
        const np = document.getElementById('np').value, np2 = document.getElementById('np2').value, nt = document.getElementById('nt').value.trim();
        if (np !== np2) return U.toast('Passwords do not match.', 'err');
        if (np.length < 10) return U.toast('Use at least 10 characters.', 'err');
        try {
          const s2 = { ...s, token: nt || s.token };
          if (nt) { const r = await gh(s2, 'GET', ''); if (!r) throw new Error('The new token cannot access the repository.'); }
          const box = await seal({ token: s2.token }, np);
          await putFile(s2, AUTH_PATH, strB64(JSON.stringify({ version: 1, owner: s.owner, repo: s.repo, branch: s.branch, ...box }, null, 2)), 'Update admin credentials');
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(s2));
          U.toast('Credentials updated.', 'ok'); pwf.reset();
        } catch (err) { U.toast(err.message, 'err'); }
      };
    }

    UI.enhance(ed);
    UI.reveal(ed);

    // Bind inputs
    ed.oninput = ed.onchange = (e) => {
      const el = e.target; if (!el.dataset || !el.dataset.p) return;
      const t = el.dataset.t;
      let v = el.value;
      if (t === 'checkbox') v = el.checked;
      else if (t === 'countries' || t === 'tags') v = [...el.selectedOptions].map((o) => o.value);
      else if (t === 'csv') v = el.value.split(',').map((x) => x.trim()).filter(Boolean);
      else if (t === 'lines') v = el.value.split('\n').map((x) => x.trim()).filter(Boolean);
      else if (t === 'answer') v = Math.max(0, (parseInt(el.value, 10) || 1) - 1);
      U.set(draft, el.dataset.p, v);
      if (t === 'image') { const p = el.parentElement.querySelector('.img-prev'); if (p) p.style.backgroundImage = v ? `url('${U.src(v)}')` : ''; }
      const item = el.closest('.ed-item');
      if (item && e.type === 'change') {
        const list = U.get(draft, sec.path), it = list[+item.dataset.i];
        item.querySelector('.lbl').innerHTML = `${esc(sec.title(it) || 'Untitled')} ${sec.sub ? `<span class="sub">· ${esc(sec.sub(it) || '')}</span>` : ''}`;
      }
      saveDraft();
    };
    ed.onclick = async (e) => {
      const t = e.target;
      const rerender = () => {
        const open = [...ed.querySelectorAll('.ed-item[open]')].map((d) => d.dataset.i);
        const y = window.scrollY;
        renderSection(sec);
        open.forEach((i) => { const d = ed.querySelector(`.ed-item[data-i="${i}"]`); if (d) d.open = true; });
        window.scrollTo(0, y);
      };
      let b;
      if ((b = t.closest('[data-sub-add]'))) {
        const path = b.dataset.subAdd;
        const f = SUBS[path.replace(/\.\d+\./g, '.#.')];
        let list = U.get(draft, path); if (!Array.isArray(list)) { list = []; U.set(draft, path, list); }
        list.push(clone(f.blank || {})); saveDraft(); rerender(); return;
      }
      if ((b = t.closest('[data-sub-mv]'))) {
        const list = U.get(draft, b.dataset.subPath), j = +b.dataset.j, k = j + +b.dataset.subMv;
        [list[j], list[k]] = [list[k], list[j]]; saveDraft(); rerender(); return;
      }
      if ((b = t.closest('[data-sub-del]'))) {
        if (!(await UI.confirm('This entry will be removed.', { title: 'Remove Entry?', ok: 'Remove', danger: true }))) return;
        U.get(draft, b.dataset.subPath).splice(+b.dataset.j, 1); saveDraft(); rerender(); return;
      }
      if ((b = t.closest('[data-img-clear]'))) {
        const p = b.dataset.imgClear; U.set(draft, p, ''); U.set(draft, p + 'Src', ''); U.set(draft, p + 'Crop', null); saveDraft(); rerender(); return;
      }
      if ((b = t.closest('[data-img-up]'))) {
        const path = b.dataset.imgUp, cfg = JSON.parse(b.dataset.cfg);
        const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*';
        fi.onchange = async () => {
          const file = fi.files[0]; if (!file) return;
          if (file.size > 8e6) return U.toast('Images must be under 8 MB.', 'err');
          const url = URL.createObjectURL(file);
          const res = await UI.crop({ src: url, ratio: cfg.r, outW: cfg.w, type: cfg.png ? 'image/png' : 'image/jpeg', title: 'Crop Image' });
          if (!res) return;
          await saveImage(path, res, file, url);
          rerender();
        };
        fi.click(); return;
      }
      if ((b = t.closest('[data-img-adj]'))) {
        const path = b.dataset.imgAdj, cfg = JSON.parse(b.dataset.cfg);
        const orig = U.get(draft, path + 'Src');
        const src = U.src(orig || U.get(draft, path));
        const res = await UI.crop({ src, ratio: cfg.r, outW: cfg.w, type: cfg.png ? 'image/png' : 'image/jpeg', init: orig ? U.get(draft, path + 'Crop') : null, title: 'Adjust Image' });
        if (!res) return;
        await saveImage(path, res, null, null);
        rerender();
      }
    };
  }

  window.Admin = { mount };
})();
