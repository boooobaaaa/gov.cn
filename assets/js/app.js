/* Public site */
(function () {
  const { esc, md, fmtDate, icon } = U;
  let C = null;
  const app = document.getElementById('app');

  /* ---------- data ---------- */
  async function load() {
    const prev = sessionStorage.getItem('previewContent');
    if (prev) { try { return JSON.parse(prev); } catch (e) { sessionStorage.removeItem('previewContent'); } }
    const r = await fetch('data/content.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('content.json not found');
    return r.json();
  }
  const isPreview = () => !!sessionStorage.getItem('previewContent');

  const S = () => C.site || {};
  const rels = () => (C.mofa && C.mofa.relations) || [];
  const flagOfNation = (n) => { const r = rels().find((x) => x.nation === n); return r ? Countries.resolve(r.country) : ''; };
  const zhGlyph = (d) => (d.nameZh || d.name || '?').replace(/^(中华人民共和国|中国人民|中国|国家|国务院)/, '').replace(/^国(?=防)/, '').slice(0, 1);
  const logoOf = (d) => d.logo || (C.site && C.site.defaultMinistryLogo) || '';
  const activeRels = () => rels().filter((r) => r.status !== 'Relations Suspended');
  const statVal = (s) => {
    if (String(s.value).trim().toLowerCase() !== 'auto') return s.value;
    const l = s.label.toLowerCase();
    if (l.includes('partner') || l.includes('relation')) return activeRels().length;
    if (l.includes('embass')) return rels().filter((r) => r.ourEmbassy).length;
    if (l.includes('law') || l.includes('document')) return (C.documents || []).filter((d) => (d.status || 'In Force') === 'In Force').length;
    if (l.includes('news') || l.includes('release')) return (C.news || []).length;
    if (l.includes('department') || l.includes('ministr')) return (C.departments || []).length;
    return s.value;
  };

  /* ---------- chrome ---------- */
  const NAV = [
    ['', 'Home'], ['government', 'Government'], ['ministries', 'Ministries'], ['military', 'Armed Forces'], ['news', 'News'],
    ['documents', 'Laws'], ['mofa', 'Foreign Affairs'], ['immigration', 'Immigration'], ['petitions', 'Letters & Visits']
  ];

  function flagMini() {
    return `<svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#DE2910"/><g transform="scale(1)">${U.stars('#FFDE00')}</g></svg>`;
  }

  function shell(body, active) {
    const s = S();
    return `
      ${isPreview() ? `<div class="preview-bar">Preview — unpublished changes <button id="exitPreview">Exit preview</button></div>` : ''}
      <div class="strip"><div class="wrap">
        <span class="flagdot">${flagMini()}<span class="hide-sm">${esc(s.disclaimer || '')}</span></span>
        <nav>
          ${s.discordInvite ? `<a href="${esc(U.safeUrl(s.discordInvite))}" target="_blank" rel="noopener">Discord</a>` : ''}
          ${s.gameLink ? `<a class="hide-sm" href="${esc(U.safeUrl(s.gameLink))}" target="_blank" rel="noopener">Play</a>` : ''}
        </nav>
      </div></div>
      <header class="header"><div class="wrap">
        <a class="brand" href="#/">${U.emblem(42)}<span class="brand-t"><span class="zh">${esc(s.portalNameZh || s.nationNameZh)}</span><span class="en">${esc(s.portalName || s.nationName)}</span></span></a>
        <nav class="mainnav" id="mainnav">${NAV.map(([k, l]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}">${l}</a>`).join('')}</nav>
        <button class="menu-btn" id="menuBtn" aria-label="Menu">${icon('menu')}</button>
      </div></header>
      <div class="fret thin"></div>
      ${s.noticeEnabled && s.noticeText ? `<div class="notice"><div class="wrap"><b>Notice</b><span>${esc(s.noticeText)}</span></div></div>` : ''}
      <main>${body}</main>
      ${footer()}`;
  }

  function footer() {
    const s = S();
    return `<footer class="site"><div class="fret thin"></div><div class="wrap">
      <div class="top">
        <div>
          <div class="fbrand">${U.emblem(40)}<div><div class="zh">${esc(s.nationNameZh)}</div><div style="font-size:12.5px">${esc(s.nationName)}</div></div></div>
          <p style="font-size:13.5px;max-width:320px;margin:0">${esc(s.disclaimer)}</p>
        </div>
        <div><h5>Government</h5><ul>
          <li><a href="#/government">State Organs</a></li><li><a href="#/ministries">Ministries</a></li><li><a href="#/military">Armed Forces</a></li>
          <li><a href="#/documents">Laws & Documents</a></li><li><a href="#/news">Press Releases</a></li></ul></div>
        <div><h5>Services</h5><ul>
          <li><a href="#/immigration">Immigration</a></li><li><a href="#/immigration/status">Application Status</a></li>
          <li><a href="#/mofa">Foreign Affairs</a></li><li><a href="#/petitions">Letters & Visits</a></li></ul></div>
        <div><h5>Community</h5><ul>
          ${s.discordInvite ? `<li><a href="${esc(U.safeUrl(s.discordInvite))}" target="_blank" rel="noopener">Discord</a></li>` : ''}
          ${s.robloxGroup ? `<li><a href="${esc(U.safeUrl(s.robloxGroup))}" target="_blank" rel="noopener">Roblox Group</a></li>` : ''}
          ${s.gameLink ? `<li><a href="${esc(U.safeUrl(s.gameLink))}" target="_blank" rel="noopener">Play on Roblox</a></li>` : ''}
          <li><a href="#/admin">Staff Login</a></li></ul></div>
      </div>
      <div class="bottom"><span>© ${new Date().getFullYear()} ${esc(s.nationName)} · ${esc(s.footerNote || '')}</span><span>${esc(s.capital ? 'Capital: ' + s.capital : '')}</span></div>
    </div></footer>`;
  }

  function pageHero(title, zh, crumbs = [], o = {}) {
    const c = [['', 'Home'], ...crumbs].map(([h, l], i, a) => i < a.length - 1 || !crumbs.length ? `<a href="#/${h}">${esc(l)}</a>` : esc(l)).join(' &nbsp;/&nbsp; ');
    const bg = o.bg ? U.src(o.bg) : '';
    return `<div class="page-hero${bg ? ' has-bg' : ''}" ${bg ? `style="background-image:url('${esc(bg)}')"` : o.color ? `style="background:linear-gradient(135deg, ${esc(o.color)}, #0d0f14)"` : ''}>${bg ? '' : `<svg class="stars-bg" viewBox="0 0 15 10">${U.stars('#FFDE00')}</svg>`}<div class="wrap">
      <div class="crumbs">${c}</div>${o.logo ? `<img class="hero-logo" src="${esc(U.src(o.logo))}" alt="">` : ''}<h1>${esc(title)}</h1>${zh ? `<div class="zh-sub">${esc(zh)}</div>` : ''}${o.sub ? `<div style="margin-top:12px;color:rgba(255,255,255,.75);max-width:620px">${esc(o.sub)}</div>` : ''}</div></div><div class="fret thin"></div>`;
  }

  const secHead = (eyebrow, zh, title, link) => `<div class="sec-head"><div>
      <div class="eyebrow">${esc(eyebrow)}${zh ? `<span class="zh">${esc(zh)}</span>` : ''}</div><h2>${esc(U.title(title))}</h2></div>
      ${link ? `<a class="link" href="${link[0]}">${esc(U.title(link[1]))} ${icon('arrow')}</a>` : ''}</div>`;

  const avatar = (img) => img ? `<img src="${esc(U.src(img))}" alt="" loading="lazy">` : `<svg viewBox="0 0 15 10">${U.stars('#9E0B22')}</svg>`;

  /* ---------- pages ---------- */
  function home() {
    const s = S();
    const news = sortedNews().slice(0, 4);
    const leaders = (C.leadership || []).slice(0, 5);
    const embassies = rels().filter((r) => r.ourEmbassy).length;
    const html = `
      <section class="hero"><div class="wrap">
        <div>
          <div class="kicker">${esc(s.portalName)}</div>
          <h1 class="zh">${esc(s.nationNameZh)}</h1>
          <div class="en-title">${esc(s.nationName)}</div>
          <p class="lead">${esc(s.tagline)}</p>
          <div class="cta">
            <a class="btn btn-red" href="#/immigration">${icon('passport')} Immigration Services</a>
            <a class="btn btn-ghost" href="#/mofa">${icon('globe')} Foreign Affairs</a>
          </div>
          <div class="stats">${(C.stats || []).map((x) => { const v = statVal(x); return `<div><b${/^\d+$/.test(String(v)) ? ` data-count="${v}"` : ''}>${esc(v)}</b><span>${esc(x.label)}</span></div>`; }).join('')}</div>
        </div>
        <div class="hero-art">
          <svg viewBox="-10 -10 120 120">
            <circle class="ring" cx="50" cy="50" r="48" stroke-width=".4"/>
            <circle class="ring" cx="50" cy="50" r="38" stroke-width=".3" stroke-dasharray="1 2"/>
            <circle class="ring" cx="50" cy="50" r="58" stroke-width=".25"/>
            <g class="big" transform="translate(12.5,25) scale(5)">${U.stars('#FFDE00')}</g>
          </svg>
        </div>
      </div></section>

      <div class="portals"><div class="wrap"><div class="grid">
        ${(C.portals || []).slice(0, 6).map((p) => `<a href="${esc(U.safeUrl(p.link) || '#/')}" ${/^https?:/.test(p.link || '') ? 'target="_blank" rel="noopener"' : ''}><span class="zh">${esc(p.nameZh)}</span><span class="en">${esc(p.name)}</span></a>`).join('')}
      </div></div></div>

      <section class="sec"><div class="wrap">
        ${secHead('Services', '政务服务', 'Government services')}
        <div class="grid-3">
          ${svc('#/immigration', 'passport', 'Immigration & Visas', 'Visas, residence permits and naturalization.')}
          ${svc('#/mofa', 'globe', 'Foreign Affairs', 'Diplomatic relations, embassies and treaties.')}
          ${svc('#/documents', 'scale', 'Laws & Documents', 'The Constitution, laws and official decisions.')}
          ${svc('#/ministries', 'building', 'Ministries', 'Ministries and commissions of the State Council.')}
          ${svc('#/immigration/status', 'clock', 'Application Status', 'Track an immigration application.')}
          ${svc('#/petitions', 'mail', 'Letters & Visits', 'Complaints, proposals and requests.')}
        </div>
      </div></section>

      ${leaders.length ? `<section class="sec alt"><div class="wrap">
        ${secHead('Leadership', '国家领导人', 'State leaders', ['#/government', 'All state organs'])}
        <div class="leaders">${leaders.map(leaderCard).join('')}</div>
      </div></section>` : ''}

      <section class="sec"><div class="wrap">
        ${secHead('Press Releases', '新闻发布', 'Latest news', ['#/news', 'All press releases'])}
        ${news.length ? `<div class="news-grid${news.length === 1 ? ' solo' : ''}">
          ${newsFeature(news[0])}
          ${news.length > 1 ? `<div class="news-list">${news.slice(1).map(newsItem).join('')}</div>` : ''}
        </div>` : '<div class="empty">No press releases yet.</div>'}
      </div></section>

      <section class="sec" style="padding-top:0"><div class="wrap">
        <div class="mofa-teaser">
          <div class="bd">
            <div class="tag dark" style="align-self:flex-start">外交部 · Ministry of Foreign Affairs</div>
            <h2>Our Strategic Diplomacies</h2>
            <p>${activeRels().length} Diplomatic Partner${activeRels().length === 1 ? '' : 's'} · ${embassies} Embass${embassies === 1 ? 'y' : 'ies'} Abroad</p>
            <a class="btn btn-red" href="#/mofa" style="align-self:flex-start">${icon('globe')} Open the Diplomatic Map</a>
          </div>
          <div class="mapbox" id="miniMap"></div>
        </div>
      </div></section>

      <section class="sec alt"><div class="wrap"><div class="cta-panel">
        <div class="card"><div class="ico">${icon('discord')}</div><h3>Need Assistance?</h3><p>Officers and staff are available on our Discord server.</p>
          ${s.discordInvite ? `<a class="btn btn-dark" href="${esc(U.safeUrl(s.discordInvite))}" target="_blank" rel="noopener">Join the Discord ${icon('external')}</a>` : ''}</div>
        <div class="card"><div class="ico">${icon('mail')}</div><h3>Letters & Visits</h3><p>Submit a complaint, proposal or request to the National Public Complaints and Proposals Administration.</p>
          <a class="btn btn-red" href="#/petitions">Lodge a Letter ${icon('arrow')}</a></div>
      </div></div></section>`;
    return {
      html, after() {
        const el = document.getElementById('miniMap');
        if (el && window.WorldMap) WorldMap.render(el, { relations: rels(), home: C.mofa?.homeCountries, dark: true, panel: false, zoom: false, height: 340 });
      }
    };
  }
  const svc = (href, ic, t, d) => `<a class="card" href="${href}"><div class="ico">${icon(ic)}</div><h3>${esc(U.title(t))}</h3><p>${esc(d)}</p></a>`;
  const leaderCard = (l) => `<div class="leader"><div class="ph">${avatar(l.image)}</div><div class="bd">
      <div class="t">${esc(l.title)}</div>${l.titleZh ? `<div class="tz">${esc(l.titleZh)}</div>` : ''}
      <div class="n">${esc(l.name || 'Vacant')}</div>${U.handles(l.roblox, l.discord)}</div></div>`;

  const sortedNews = () => [...(C.news || [])].sort((a, b) => (b.pinned - a.pinned) || String(b.date).localeCompare(String(a.date)));
  const newsFeature = (n) => `<a class="news-feature" href="#/news/${esc(n.id)}">
      <div class="img" style="${n.image ? `background-image:url('${esc(U.src(n.image))}')` : ''}"></div>
      <div class="bd"><div class="meta"><span class="tag dark">${esc(n.category || 'News')}</span>${fmtDate(n.date)}</div>
      <h3>${esc(n.title)}</h3><p>${esc(n.summary)}</p></div></a>`;
  const newsItem = (n) => `<a class="news-item" href="#/news/${esc(n.id)}"><div class="meta"><span class="tag">${esc(n.category || 'News')}</span>${fmtDate(n.date)}</div>
      <h4>${esc(n.title)}</h4><p>${esc(n.summary)}</p></a>`;

  function government() {
    return {
      html: pageHero('State Organs', '国家机构', [['government', 'Government']]) + `
      <section class="sec"><div class="wrap">
        ${secHead('Leadership', '国家领导人', 'State leaders')}
        <div class="leaders">${(C.leadership || []).map(leaderCard).join('') || '<div class="empty">No leaders listed.</div>'}</div>
      </div></section>
      <section class="sec alt"><div class="wrap">
        ${secHead('Constitutional Structure', '国家机构', 'Central state organs')}
        <div class="grid-3">${(C.institutions || []).map((i) => {
        const inner = `<div class="meta" style="margin-bottom:10px">${i.abbr ? `<span class="tag">${esc(i.abbr)}</span>` : ''}<span class="zh">${esc(i.nameZh)}</span></div>
            <h3>${esc(i.name)}</h3><p>${esc(i.role)}</p>${i.head ? `<p style="margin-top:12px;color:var(--ink)"><b>${esc(i.head)}</b></p>` : ''}${U.handles(i.headRoblox, i.headDiscord)}`;
        return i.link ? `<a class="card" href="${esc(U.safeUrl(i.link))}">${inner}</a>` : `<div class="card">${inner}</div>`;
      }).join('')}</div>
      </div></section>`
    };
  }

  function departments() {
    const groups = {};
    (C.departments || []).forEach((d) => (groups[d.group || 'Other'] = groups[d.group || 'Other'] || []).push(d));
    return {
      html: pageHero('Ministries', '国务院组成部门', [['ministries', 'Ministries']]) + `
      <section class="sec"><div class="wrap">
        <div class="toolbar"><div class="search">${icon('search')}<input type="text" id="dq" placeholder="Search Ministries"></div></div>
        <div id="dlist">${Object.entries(groups).map(([g, ds]) => `<div class="dept-group" data-g><h3>${esc(U.title(g))}</h3><div class="grid-3">
          ${ds.map((d) => `<a class="card dept" data-s="${esc((d.name + ' ' + d.nameZh + ' ' + d.abbr).toLowerCase())}" href="#/ministries/${esc(d.id)}">
            <div class="ab${logoOf(d) ? ' has-logo' : ''}">${logoOf(d) ? `<img src="${esc(U.src(logoOf(d)))}" alt="">` : esc(zhGlyph(d))}</div>
            <div><div class="nm">${esc(d.name)}</div><div class="zh">${esc(d.nameZh)}${d.abbr ? ` · ${esc(d.abbr)}` : ''}</div></div></a>`).join('')}
        </div></div>`).join('')}</div>
      </div></section>`,
      after() {
        const q = document.getElementById('dq');
        q.oninput = () => {
          const v = q.value.trim().toLowerCase();
          document.querySelectorAll('#dlist [data-s]').forEach((e) => e.classList.toggle('hidden', !!v && !e.dataset.s.includes(v)));
          document.querySelectorAll('#dlist [data-g]').forEach((g) => g.classList.toggle('hidden', !g.querySelector('[data-s]:not(.hidden)')));
        };
      }
    };
  }

  function department(id) {
    const d = (C.departments || []).find((x) => x.id === id);
    if (!d) return notFound();
    return {
      html: pageHero(d.name, d.nameZh, [['ministries', 'Ministries'], ['', d.abbr || d.name]], { bg: d.banner, logo: logoOf(d) }) + `
      <div class="wrap"><div class="article">
        <div class="prose">${d.summary ? `<p style="font-size:19px;color:var(--ink)">${esc(d.summary)}</p>` : ''}${md(d.body)}
          ${d.link ? `<p><a class="btn btn-red" style="text-decoration:none;color:#fff" href="${esc(U.safeUrl(d.link))}">Visit ${esc(d.abbr || 'Ministry')} ${icon('arrow')}</a></p>` : ''}</div>
        <aside class="aside"><div class="card"><dl>
          <div><dt>Department</dt><dd>${esc(d.name)}</dd></div>
          <div><dt>Chinese Name</dt><dd class="zh">${esc(d.nameZh)}</dd></div>
          ${d.abbr ? `<div><dt>Abbreviation</dt><dd>${esc(d.abbr)}</dd></div>` : ''}
          <div><dt>Category</dt><dd>${esc(d.group)}</dd></div>
          <div><dt>${esc(d.headTitle || 'Head')}</dt><dd>${esc(d.head || 'Vacant')}${U.handles(d.headRoblox, d.headDiscord)}</dd></div>
          ${d.discord ? `<div><dt>Discord server</dt><dd><a class="link" href="${esc(U.safeUrl(d.discord))}" target="_blank" rel="noopener">Open ${icon('external')}</a></dd></div>` : ''}
        </dl></div></aside>
      </div></div>`
    };
  }

  function news(cat) {
    const all = sortedNews();
    const cats = [...new Set(all.map((n) => n.category || 'News'))];
    return {
      html: pageHero('Press Releases', '新闻发布', [['news', 'News']]) + `
      <section class="sec"><div class="wrap">
        <div class="toolbar"><div class="search">${icon('search')}<input type="text" id="nq" placeholder="Search Press Releases"></div>
          <div class="chips" id="nc"><button class="chip on" data-c="">All</button>${cats.map((c) => `<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
        <div class="grid-2" id="nl">${all.map((n) => `<a class="card" data-c="${esc(n.category || 'News')}" data-s="${esc((n.title + ' ' + n.summary).toLowerCase())}" href="#/news/${esc(n.id)}">
          <div class="meta" style="margin-bottom:10px"><span class="tag">${esc(n.category || 'News')}</span>${fmtDate(n.date)}${n.pinned ? '<span class="tag gold">Pinned</span>' : ''}</div>
          <h3>${esc(n.title)}</h3><p>${esc(n.summary)}</p></a>`).join('') || '<div class="empty">No press releases yet.</div>'}</div>
      </div></section>`,
      after() { filterize('nq', 'nc', 'nl'); }
    };
  }

  function filterize(qId, chipsId, listId) {
    const q = document.getElementById(qId), chips = document.getElementById(chipsId);
    let cat = '';
    const run = () => {
      const v = (q?.value || '').trim().toLowerCase();
      document.querySelectorAll(`#${listId} [data-s]`).forEach((e) => e.classList.toggle('hidden', (!!v && !e.dataset.s.includes(v)) || (!!cat && e.dataset.c !== cat)));
    };
    if (q) q.oninput = run;
    if (chips) chips.onclick = (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b));
      cat = b.dataset.c; run();
    };
  }

  function article(n) {
    if (!n) return notFound();
    return {
      html: pageHero(n.title, '', [['news', 'News'], ['', n.category || 'News']]) + `
      <div class="wrap"><div class="article">
        <div class="prose">${n.image ? `<img src="${esc(U.src(n.image))}" alt=""" style="border-radius:14px;margin-bottom:28px">` : ''}
          ${n.summary ? `<p style="font-size:19px;color:var(--ink)">${esc(n.summary)}</p>` : ''}${md(n.body)}</div>
        <aside class="aside"><div class="card"><dl>
          <div><dt>Published</dt><dd>${fmtDate(n.date)}</dd></div>
          <div><dt>Category</dt><dd>${esc(n.category || 'News')}</dd></div>
          ${n.source ? `<div><dt>Issued By</dt><dd>${esc(n.source)}</dd></div>` : ''}
        </dl><a class="link" style="margin-top:20px" href="#/news">All Press Releases ${icon('arrow')}</a></div></aside>
      </div></div>`
    };
  }

  function documents() {
    const docs = [...(C.documents || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const types = [...new Set(docs.map((d) => d.type || 'Document'))];
    return {
      html: pageHero('Laws & Documents', '国家法律法规数据库', [['documents', 'Documents']]) + `
      <section class="sec"><div class="wrap">
        <div class="toolbar"><div class="search">${icon('search')}<input type="text" id="lq" placeholder="Search by Title or Code"></div>
          <div class="chips" id="lc"><button class="chip on" data-c="">All</button>${types.map((t) => `<button class="chip" data-c="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
        ${docs.length ? `<table class="table"><thead><tr><th>Title</th><th class="hide-sm">Code</th><th class="hide-sm">Type</th><th>Date</th><th class="hide-sm">Status</th></tr></thead>
        <tbody id="ll">${docs.map((d) => `<tr class="clickable" data-href="#/documents/${esc(d.id)}" data-c="${esc(d.type || 'Document')}" data-s="${esc((d.title + ' ' + d.code).toLowerCase())}">
          <td><b>${esc(d.title)}</b></td><td class="hide-sm"><span class="code">${esc(d.code)}</span></td><td class="hide-sm">${esc(d.type)}</td><td style="white-space:nowrap">${fmtDate(d.date)}</td>
          <td class="hide-sm"><span class="tag ${d.status === 'Repealed' ? 'gray' : ''}">${esc(d.status || 'In Force')}</span></td></tr>`).join('')}</tbody></table>` : '<div class="empty">No documents published yet.</div>'}
      </div></section>`,
      after() { filterize('lq', 'lc', 'll'); rowLinks(); }
    };
  }
  const rowLinks = () => document.querySelectorAll('tr[data-href]').forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.href)));

  function documentPage(id) {
    const d = (C.documents || []).find((x) => x.id === id);
    if (!d) return notFound();
    return {
      html: pageHero(d.title, '', [['documents', 'Documents'], ['', d.code || d.type]]) + `
      <div class="wrap"><div class="article"><div class="prose">${md(d.body)}</div>
        <aside class="aside"><div class="card"><dl>
          <div><dt>Code</dt><dd><span class="code">${esc(d.code)}</span></dd></div>
          <div><dt>Type</dt><dd>${esc(d.type)}</dd></div><div><dt>Date</dt><dd>${fmtDate(d.date)}</dd></div>
          <div><dt>Status</dt><dd>${esc(d.status || 'In Force')}</dd></div>
          ${d.link ? `<div><dt>Original</dt><dd><a class="link" href="${esc(U.safeUrl(d.link))}" target="_blank" rel="noopener">Open ${icon('external')}</a></dd></div>` : ''}
        </dl></div></aside></div></div>`
    };
  }


  /* ---------- Armed Forces ---------- */
  const PLA = "People's Liberation Army";
  const MIL = () => C.military || (window.DEFAULTS && DEFAULTS.military) || { command: [], branches: [] };
  const TYPE_ORDER = ['Service', 'Arm', 'Armed Police', 'Other'];
  const TYPE_HEAD = { Service: ['Services', '军种', 'Four Services'], Arm: ['Arms', '兵种', 'Four Arms'], 'Armed Police': ['Armed Police', '武警', 'People’s Armed Police'], Other: ['Other Forces', '其他', 'Other Forces'] };
  const glyph = (b) => esc((b.nameZh || '').replace(/^中国人民(解放军)?/, '').replace(/^军事/, '').slice(0, 1) || (b.abbr || '?').slice(0, 1));
  const sliderHtml = (slides, auto = 6000, cls = '') => `<div class="slider ${cls}" data-autoplay="${auto}"><div class="sl-track">${slides}</div>
      <button type="button" class="sl-prev" aria-label="Previous">${icon('chevL')}</button><button type="button" class="sl-next" aria-label="Next">${icon('chevR')}</button><div class="sl-dots"></div></div>`;
  const orgNode = (p, extra = '', style = '') => `<div class="org-node ${extra}" style="${style}"><div class="av">${p.image ? `<img src="${esc(U.src(p.image))}" alt="">` : `<svg viewBox="0 0 15 10">${U.stars('#9E0B22')}</svg>`}</div>
      <div class="t">${esc(p.title)}</div>${p.titleZh ? `<div class="tz">${esc(p.titleZh)}</div>` : ''}<div class="n">${esc(p.name || 'Vacant')}</div>${U.handles(p.roblox, p.discord)}${p._branch || ''}</div>`;
  const tiersHtml = (groups) => `<div class="org">${groups.filter((g) => g.length).map((g) => `<div class="org-tier${g.length > 1 ? ' multi' : ''}">${g.join('')}</div>`).join('')}</div>`;

  function military() {
    const m = MIL();
    const br = m.branches || [];
    const levels = {};
    (m.command || []).forEach((p) => (levels[p.level || '1'] = levels[p.level || '1'] || []).push(orgNode(p)));
    const tiers = Object.keys(levels).sort().map((k) => levels[k]);
    const heads = br.filter((b) => (b.leaders || [])[0]).map((b) => orgNode({ ...b.leaders[0], _branch: `<div class="bl">${esc(b.abbr || b.name)}</div>` }, 'branch-node', `--bc:${esc(b.color || '#C8102E')}`));
    const grouped = TYPE_ORDER.map((t) => [t, br.filter((b) => (b.type || 'Other') === t)]).filter(([, l]) => l.length);
    return {
      html: pageHero(PLA, '中国人民解放军', [['military', PLA]], { sub: m.intro }) + `
      ${br.length ? `<section class="sec" style="padding-bottom:0"><div class="wrap">${sliderHtml(br.map((b) => `<div class="sl-slide">
          <div class="bg" style="background-color:${esc(b.color || '#3A050D')};${b.banner ? `background-image:url('${esc(U.src(b.banner))}')` : `background-image:linear-gradient(135deg, ${esc(b.color || '#3A050D')}, #0b0c10)`}"></div>
          <div class="cap"><div class="zh">${esc(b.nameZh)}</div><h3>${esc(b.name)}</h3>${b.motto || b.summary ? `<p>${esc(b.motto || b.summary)}</p>` : '<p></p>'}
          <a class="btn btn-red" href="#/military/${esc(b.id)}">View Branch ${icon('arrow')}</a></div></div>`).join(''))}</div></section>` : ''}

      <section class="sec"><div class="wrap">
        ${secHead('Chain of Command', '指挥体系', 'Central Military Commission')}
        ${tiersHtml(tiers)}
        ${heads.length ? `<div class="org" style="padding-top:0"><div class="org-tier" style="padding-top:34px"></div></div>
          <div class="eyebrow" style="text-align:center;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);font-weight:600;margin:4px 0 18px">Commanders of Services & Arms</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px;justify-items:center" class="org-heads">${heads.join('')}</div>` : ''}
      </div></section>

      ${grouped.map(([t, list], gi) => `<section class="sec ${gi % 2 === 0 ? 'alt' : ''}"><div class="wrap">
        ${secHead(TYPE_HEAD[t][0], TYPE_HEAD[t][1], list.length === 4 ? TYPE_HEAD[t][2] : TYPE_HEAD[t][0])}
        <div class="grid-${list.length % 2 === 0 && list.length <= 4 ? 2 : 3}">${list.map(branchCard).join('')}</div>
      </div></section>`).join('')}

      ${m.enlistLink ? `<section class="sec"><div class="wrap"><div class="mofa-teaser"><div class="bd"><div class="tag dark" style="align-self:flex-start">征兵 · Recruitment</div>
        <h2>Serve the Republic</h2><a class="btn btn-red" style="align-self:flex-start" href="${esc(U.safeUrl(m.enlistLink))}" target="_blank" rel="noopener">${icon('shield')} Enlist Now</a></div>
        <div class="mapbox" style="display:grid;place-items:center"><svg viewBox="0 0 15 10" style="width:46%;opacity:.9">${U.stars('#FFDE00')}</svg></div></div></div></section>` : ''}`
    };
  }

  const branchCard = (b) => `<a class="card dept" href="#/military/${esc(b.id)}">
      <div class="ab${b.emblem ? ' has-logo' : ''}" style="${b.emblem ? '' : `background:linear-gradient(140deg, ${esc(b.color || '#C8102E')}, #0d0f14)`}">${b.emblem ? `<img src="${esc(U.src(b.emblem))}" alt="">` : glyph(b)}</div>
      <div><div class="nm">${esc(b.name)}</div><div class="zh">${esc(b.nameZh)}${b.abbr ? ` · ${esc(b.abbr)}` : ''}</div></div></a>`;

  function branchPage(id) {
    const m = MIL();
    const b = (m.branches || []).find((x) => x.id === id);
    if (!b) return notFound();
    const L = b.leaders || [];
    const gal = (b.gallery || []).filter((g) => g.image);
    const others = (m.branches || []).filter((x) => x.id !== id);
    const enlist = b.enlistLink || m.enlistLink;
    const units = (m.units || []).filter((u) => u.branch === b.id);
    const topUnits = units.filter((u) => !u.parent || !units.some((x) => x.id === u.parent && x.id !== u.id));
    return {
      html: pageHero(b.name, b.nameZh, [['military', PLA], ['', b.abbr || b.name]], { bg: b.banner, logo: b.emblem, color: b.color, sub: b.motto }) + `
      ${gal.length ? `<section class="sec" style="padding-bottom:0"><div class="wrap">${sliderHtml(gal.map((g) => `<div class="sl-slide photo"><div class="bg" style="background-image:url('${esc(U.src(g.image))}')"></div>${g.caption ? `<div class="cap"><p>${esc(g.caption)}</p></div>` : ''}</div>`).join(''), 5000)}</div></section>` : ''}
      <div class="wrap"><div class="article">
        <div class="prose">${b.summary ? `<p style="font-size:19px;color:var(--ink)">${esc(b.summary)}</p>` : ''}${md(b.body)}</div>
        <aside class="aside"><div class="card"><dl>
          <div><dt>Type</dt><dd>${esc(U.title(b.type || 'Other'))}</dd></div>
          ${b.abbr ? `<div><dt>Abbreviation</dt><dd>${esc(b.abbr)}</dd></div>` : ''}
          ${b.founded ? `<div><dt>Founded</dt><dd>${fmtDate(b.founded)}</dd></div>` : ''}
          ${L[0] ? `<div><dt>${esc(L[0].title)}</dt><dd>${esc(L[0].name || 'Vacant')}${U.handles(L[0].roblox, L[0].discord)}</dd></div>` : ''}
          ${b.discord ? `<div><dt>Discord Server</dt><dd><a class="link" href="${esc(U.safeUrl(b.discord))}" target="_blank" rel="noopener">Open ${icon('external')}</a></dd></div>` : ''}
          ${b.robloxGroup ? `<div><dt>Roblox Group</dt><dd><a class="link" href="${esc(U.safeUrl(b.robloxGroup))}" target="_blank" rel="noopener">Open ${icon('external')}</a></dd></div>` : ''}
        </dl>${enlist ? `<a class="btn btn-red" style="margin-top:20px;width:100%;justify-content:center" href="${esc(U.safeUrl(enlist))}" target="_blank" rel="noopener">${icon('shield')} Enlist</a>` : ''}</div></aside>
      </div></div>
      ${topUnits.length ? `<section class="sec"><div class="wrap">${secHead('Order of Battle', '编制序列', 'Divisions & Units')}
        <div class="grid-3">${topUnits.map((u) => unitCard(u, b)).join('')}</div></div></section>` : ''}
      ${L.length ? `<section class="sec alt"><div class="wrap">${secHead('Leadership', '领导', 'Branch Command')}${tiersHtml([L.slice(0, 1).map((p) => orgNode(p)), L.slice(1).map((p) => orgNode(p))])}</div></section>` : ''}
      ${others.length ? `<section class="sec"><div class="wrap">${secHead(PLA, '中国人民解放军', 'Other Branches', ['#/military', 'All Branches'])}
        <div class="grid-3">${others.slice(0, 6).map(branchCard).join('')}</div></div></section>` : ''}`
    };
  }


  const unitCard = (u, b) => {
    // Badge: short designation > unit number > Chinese character > initials
    const zh = (u.nameZh || '').replace(/^中国人民(解放军|武装警察部队)?/, '');
    const num = ((u.name || '').match(/^\d+/) || zh.match(/^第?(\d+)/) || [])[1] || ((u.name || '').match(/^\d+/) || [])[0];
    const g = esc((u.abbr && u.abbr.length <= 4 ? u.abbr : '') || num || zh.replace(/^第/, '').slice(0, 1) ||
      (u.name || '?').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(of|the|and)$/i.test(w)).map((w) => w[0].toUpperCase()).join('').slice(0, 2) || '?');
    return `<a class="card dept" href="#/military/${esc(b.id)}/${esc(u.id)}">
      <div class="ab${u.emblem ? ' has-logo' : ''}" style="${u.emblem ? '' : `background:linear-gradient(140deg, ${esc(b.color || '#C8102E')}, #0d0f14)`}">${u.emblem ? `<img src="${esc(U.src(u.emblem))}" alt="">` : `<span style="${/^[\x00-\x7F]+$/.test(g) ? 'font-family:var(--sans);font-size:14px' : ''}">${g}</span>`}</div>
      <div><div class="nm">${esc(u.name)}</div><div class="zh">${[u.nameZh ? esc(u.nameZh) : '', esc(U.title(u.type || 'Unit')), u.abbr ? esc(u.abbr) : ''].filter(Boolean).join(' · ')}</div></div></a>`;
  };

  function unitPage(bid, uid) {
    const m = MIL();
    const b = (m.branches || []).find((x) => x.id === bid);
    const all = m.units || [];
    const u = all.find((x) => x.id === uid && x.branch === bid);
    if (!b || !u) return notFound();
    // parent chain for breadcrumbs
    const chain = []; const seen = new Set([u.id]);
    let p = all.find((x) => x.id === u.parent);
    while (p && !seen.has(p.id)) { chain.unshift(p); seen.add(p.id); p = all.find((x) => x.id === p.parent); }
    const subs = all.filter((x) => x.parent === u.id && x.id !== u.id);
    const L = u.leaders || [];
    const gal = (u.gallery || []).filter((g) => g.image);
    const enlist = u.enlistLink || b.enlistLink || m.enlistLink;
    const parent = chain[chain.length - 1];
    return {
      html: pageHero(u.name, u.nameZh, [['military', PLA], [`military/${b.id}`, b.abbr || b.name], ...chain.map((c) => [`military/${b.id}/${c.id}`, c.abbr || c.name]), ['', u.abbr || u.name]], { bg: u.banner, logo: u.emblem, color: b.color, sub: u.motto }) + `
      ${gal.length ? `<section class="sec" style="padding-bottom:0"><div class="wrap">${sliderHtml(gal.map((g) => `<div class="sl-slide photo"><div class="bg" style="background-image:url('${esc(U.src(g.image))}')"></div>${g.caption ? `<div class="cap"><p>${esc(g.caption)}</p></div>` : ''}</div>`).join(''), 5000)}</div></section>` : ''}
      <div class="wrap"><div class="article">
        <div class="prose">${u.summary ? `<p style="font-size:19px;color:var(--ink)">${esc(u.summary)}</p>` : ''}${md(u.body)}</div>
        <aside class="aside"><div class="card"><dl>
          <div><dt>Type</dt><dd>${esc(U.title(u.type || 'Unit'))}</dd></div>
          ${u.abbr ? `<div><dt>Designation</dt><dd>${esc(u.abbr)}</dd></div>` : ''}
          <div><dt>Branch</dt><dd><a class="link" href="#/military/${esc(b.id)}">${esc(b.name)}</a></dd></div>
          ${parent ? `<div><dt>Part Of</dt><dd><a class="link" href="#/military/${esc(b.id)}/${esc(parent.id)}">${esc(parent.name)}</a></dd></div>` : ''}
          ${u.founded ? `<div><dt>Founded</dt><dd>${fmtDate(u.founded)}</dd></div>` : ''}
          ${L[0] ? `<div><dt>${esc(L[0].title)}</dt><dd>${esc(L[0].name || 'Vacant')}${U.handles(L[0].roblox, L[0].discord)}</dd></div>` : ''}
          ${u.discord ? `<div><dt>Discord Server</dt><dd><a class="link" href="${esc(U.safeUrl(u.discord))}" target="_blank" rel="noopener">Open ${icon('external')}</a></dd></div>` : ''}
          ${u.robloxGroup ? `<div><dt>Roblox Group</dt><dd><a class="link" href="${esc(U.safeUrl(u.robloxGroup))}" target="_blank" rel="noopener">Open ${icon('external')}</a></dd></div>` : ''}
        </dl>${enlist ? `<a class="btn btn-red" style="margin-top:20px;width:100%;justify-content:center" href="${esc(U.safeUrl(enlist))}" target="_blank" rel="noopener">${icon('shield')} Enlist</a>` : ''}</div></aside>
      </div></div>
      ${subs.length ? `<section class="sec"><div class="wrap">${secHead('Subordinate Units', '下属单位', 'Units Under Command')}<div class="grid-3">${subs.map((x) => unitCard(x, b)).join('')}</div></div></section>` : ''}
      ${L.length ? `<section class="sec alt"><div class="wrap">${secHead('Leadership', '领导', 'Unit Command')}${tiersHtml([L.slice(0, 1).map((p2) => orgNode(p2)), L.slice(1).map((p2) => orgNode(p2))])}</div></section>` : ''}`
    };
  }

  /* ---------- MOFA ---------- */
  function relPanel(r) {
    const yn = (b) => (b ? '<span class="yes">Yes</span>' : '<span class="no">No</span>');
    return `<span class="tag" style="background:${WorldMap.colorOf(r.status)}22;color:${WorldMap.colorOf(r.status)}">${esc(r.status)}</span>
      <h3>${esc(r.nation)}</h3><div class="muted nation" style="font-size:13px;gap:8px">${UI.flag(r.country)}${esc(Countries.name(Countries.resolve(r.country)) || r.country)}</div>
      <div class="facts">
        ${r.since ? `<div><span>Established</span><b>${fmtDate(r.since)}</b></div>` : ''}
        <div><span>Our Embassy There</span>${yn(r.ourEmbassy)}</div>
        <div><span>Their Embassy Here</span>${yn(r.theirEmbassy)}</div>
        <div><span>Consulate</span>${yn(r.consulate)}</div>
        ${r.ambassador ? `<div><span>Ambassador</span><b style="text-align:right">${esc(r.ambassador)}${U.handles(r.ambassadorRoblox, r.ambassadorDiscord)}</b></div>` : ''}
        <div><span>Entry</span><b>${esc(entryText(r))}</b></div>
      </div>
      ${r.notes ? `<p style="font-size:14px;color:var(--ink-2)">${esc(r.notes)}</p>` : ''}
      ${r.discord ? `<a class="btn btn-dark btn-sm" href="${esc(U.safeUrl(r.discord))}" target="_blank" rel="noopener">${icon('discord')} Their Discord</a>` : ''}`;
  }
  const entryText = (r) => U.title(r.entryRule || 'Visa required') + (/^visa-free$/i.test(r.entryRule || '') && r.entryDays ? ` (${r.entryDays} Days)` : '');

  function mofa(tab = '') {
    const m = C.mofa || {};
    const R = rels();
    const tabs = [['', 'Diplomatic Map'], ['embassies', 'Embassies'], ['archive', 'Diplomatic Archive']];
    let body = '';
    let after = null;

    if (!tab) {
      const counts = {};
      R.forEach((r) => (counts[r.status] = (counts[r.status] || 0) + 1));
      body = `
        <div class="toolbar"><div class="chips" id="sc"><button class="chip on" data-s="">All <span class="n">${R.length}</span></button>
          ${WorldMap.STATUSES.filter((s) => counts[s.name]).map((s) => `<button class="chip" data-s="${esc(s.name)}"><i class="sw" style="background:${s.color}"></i>${esc(s.name)} <span class="n">${counts[s.name]}</span></button>`).join('')}</div></div>
        <div class="mapwrap" id="bigMap" style="min-height:560px"></div>
        <div style="margin-top:36px">${secHead('Bilateral Relations', '双边关系', 'Countries & regions')}
          <div class="toolbar"><div class="search">${icon('search')}<input type="text" id="rq" placeholder="Search Nations"></div></div>
          ${R.length ? `<table class="table"><thead><tr><th>Nation</th><th>Status</th><th class="hide-sm">Since</th><th class="hide-sm">Embassy</th><th class="hide-sm">Entry</th></tr></thead>
          <tbody id="rl">${R.map((r) => `<tr class="clickable" data-id="${esc(r.id)}" data-s="${esc((r.nation + ' ' + r.country).toLowerCase())}" data-c="${esc(r.status)}">
            <td><div class="nation">${UI.flag(r.country, 'lg')}<div><b>${esc(r.nation)}</b><div class="muted" style="font-size:12.5px">${esc(Countries.name(Countries.resolve(r.country)) || r.country)}</div></div></div></td>
            <td><span class="chip" style="pointer-events:none;padding:3px 10px"><i class="sw" style="background:${WorldMap.colorOf(r.status)}"></i>${esc(r.status)}</span></td>
            <td class="hide-sm">${fmtDate(r.since)}</td><td class="hide-sm">${r.ourEmbassy ? '<span class="yes">Yes</span>' : '<span class="no">—</span>'}</td>
            <td class="hide-sm">${esc(entryText(r))}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No diplomatic relations recorded yet.</div>'}
        </div>`;
      after = async () => {
        let filterS = '';
        let ctl = null;
        const draw = async () => {
          ctl = await WorldMap.render(document.getElementById('bigMap'), { relations: R, home: m.homeCountries, filter: filterS ? (r) => r.status === filterS : null, renderPanel: relPanel });
        };
        await draw();
        if (!document.getElementById('sc')) return;
        document.getElementById('sc').onclick = (e) => {
          const b = e.target.closest('.chip'); if (!b) return;
          document.querySelectorAll('#sc .chip').forEach((x) => x.classList.toggle('on', x === b));
          filterS = b.dataset.s; draw();
          document.querySelectorAll('#rl tr').forEach((tr) => tr.classList.toggle('hidden', !!filterS && tr.dataset.c !== filterS));
        };
        const rq = document.getElementById('rq');
        if (rq) rq.oninput = () => { const v = rq.value.trim().toLowerCase(); document.querySelectorAll('#rl tr').forEach((tr) => tr.classList.toggle('hidden', !!v && !tr.dataset.s.includes(v))); };
        document.querySelectorAll('#rl tr').forEach((tr) => (tr.onclick = () => {
          const r = R.find((x) => x.id === tr.dataset.id);
          document.getElementById('bigMap').scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (ctl && r) ctl.select(r);
        }));
      };
    } else if (tab === 'embassies') {
      const ours = R.filter((r) => r.ourEmbassy || r.consulate), theirs = R.filter((r) => r.theirEmbassy);
      const tbl = (list, ourSide) => list.length ? `<table class="table"><thead><tr><th>${ourSide ? 'Host Nation' : 'Sending Nation'}</th><th>Mission</th><th class="hide-sm">Head of Mission</th><th></th></tr></thead><tbody>
        ${list.map((r) => `<tr><td><span class="nation">${UI.flag(r.country)}<b>${esc(r.nation)}</b></span></td><td>${ourSide ? (r.ourEmbassy ? `Embassy of the ${esc(S().nationName)} in ${esc(r.nation)}` : `Consulate in ${esc(r.nation)}`) : `Embassy of ${esc(r.nation)}`}</td>
          <td class="hide-sm">${ourSide ? `${esc(r.ambassador || '—')}${U.handles(r.ambassadorRoblox, r.ambassadorDiscord)}` : '—'}</td><td style="text-align:right">${r.discord ? `<a class="link" href="${esc(U.safeUrl(r.discord))}" target="_blank" rel="noopener">Discord ${icon('external')}</a>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">None recorded.</div>';
      body = `${secHead('Missions Abroad', '驻外使领馆', 'Our embassies & consulates')}${tbl(ours, true)}
        <div style="height:48px"></div>${secHead('Diplomatic Corps', '外国驻华使馆', 'Foreign embassies in the Republic')}${tbl(theirs, false)}`;
    } else if (tab === 'archive') {
      const A = [...(m.archive || [])];
      const cats = ['Joint Communiqué', 'Joint Statement', 'Treaty', 'Memorandum of Understanding', 'Diplomatic Note', 'Spokesperson’s Remarks', 'Gazette'];
      const allCats = [...new Set([...cats, ...A.map((a) => a.category)])].filter(Boolean);
      const cnt = (c) => A.filter((a) => a.category === c).length;
      const targets = [...new Set(A.map((a) => a.target).filter(Boolean))].sort();
      body = `
        <div class="toolbar"><div class="search">${icon('search')}<input type="text" id="aq" placeholder="Search Documents"></div>
          <select id="at"><option value="">All Nations</option>${targets.map((t) => `<option data-flag="${esc(flagOfNation(t))}">${esc(t)}</option>`).join('')}</select>
          <select id="as"><option value="new">Newest First</option><option value="old">Oldest First</option><option value="code">Code (A–Z)</option></select></div>
        <div class="chips" id="ac" style="margin-bottom:22px"><button class="chip on" data-c="">All <span class="n">${A.length}</span></button>
          ${allCats.map((c) => `<button class="chip" data-c="${esc(c)}">${esc(c)} <span class="n">${cnt(c)}</span></button>`).join('')}</div>
        <div class="muted" id="acount" style="font-size:13px;margin-bottom:12px"></div>
        <div id="al"></div>`;
      after = () => {
        let cat = '';
        const run = () => {
          const v = document.getElementById('aq').value.trim().toLowerCase();
          const t = document.getElementById('at').value, s = document.getElementById('as').value;
          let list = A.filter((a) => (!cat || a.category === cat) && (!t || a.target === t) && (!v || (a.title + ' ' + a.code + ' ' + a.target).toLowerCase().includes(v)));
          list.sort((a, b) => s === 'code' ? String(a.code).localeCompare(String(b.code)) : s === 'old' ? String(a.date).localeCompare(String(b.date)) : String(b.date).localeCompare(String(a.date)));
          document.getElementById('acount').textContent = `Showing ${list.length} of ${A.length} documents`;
          document.getElementById('al').className = ''; void document.getElementById('al').offsetWidth; document.getElementById('al').className = 'filter-fade';
          document.getElementById('al').innerHTML = list.length ? `<table class="table"><thead><tr><th>Code</th><th>Title</th><th class="hide-sm">Nation</th><th class="hide-sm">Type</th><th>Date</th></tr></thead><tbody>
            ${list.map((a) => `<tr class="clickable" data-href="#/mofa/archive/${esc(a.id)}"><td><span class="code">${esc(a.code)}</span></td><td><b>${esc(a.title)}</b></td><td class="hide-sm"><span class="nation">${a.target ? UI.flag(flagOfNation(a.target)) : ''}${esc(a.target)}</span></td><td class="hide-sm">${esc(a.category)}</td><td style="white-space:nowrap">${fmtDate(a.date)}</td></tr>`).join('')}
            </tbody></table>` : '<div class="empty">No documents match.</div>';
          rowLinks();
        };
        ['aq', 'at', 'as'].forEach((id) => (document.getElementById(id)[id === 'aq' ? 'oninput' : 'onchange'] = run));
        document.getElementById('ac').onclick = (e) => {
          const b = e.target.closest('.chip'); if (!b) return;
          document.querySelectorAll('#ac .chip').forEach((x) => x.classList.toggle('on', x === b)); cat = b.dataset.c; run();
        };
        run();
      };
    }

    return {
      html: pageHero('Ministry of Foreign Affairs', '中华人民共和国外交部', [['mofa', 'Foreign Affairs']]) + `
      <section class="sec" style="padding-top:40px"><div class="wrap">
        <div class="grid-4" style="margin-bottom:36px">
          ${miniStat('Minister', m.minister || 'Vacant', U.handles(m.ministerRoblox, m.ministerDiscord))}${miniStat('Spokesperson', m.spokesperson || 'Vacant', U.handles(m.spokespersonRoblox, m.spokespersonDiscord))}
          ${miniStat('Diplomatic Partners', activeRels().length)}${miniStat('Embassies Abroad', R.filter((r) => r.ourEmbassy).length)}
        </div>
        <div class="tabs">${tabs.map(([k, l]) => `<a href="#/mofa${k ? '/' + k : ''}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</div>
        ${body}
      </div></section>`,
      after
    };
  }
  const miniStat = (l, v, extra = '') => `<div class="card" style="padding:18px 20px"><div class="muted" style="font-size:12px;letter-spacing:.08em;text-transform:uppercase">${esc(l)}</div><div style="font-family:var(--serif);font-size:22px;font-weight:700;margin-top:4px">${esc(v)}</div>${extra}</div>`;

  function archiveDoc(id) {
    const a = (C.mofa?.archive || []).find((x) => x.id === id);
    if (!a) return notFound();
    return {
      html: pageHero(a.title, '', [['mofa', 'Foreign Affairs'], ['mofa/archive', 'Archive'], ['', a.code]]) + `
      <div class="wrap"><div class="article"><div class="prose">${md(a.body)}</div>
        <aside class="aside"><div class="card"><dl>
          <div><dt>Code</dt><dd><span class="code">${esc(a.code)}</span></dd></div><div><dt>Type</dt><dd>${esc(a.category)}</dd></div>
          <div><dt>Nation</dt><dd>${esc(a.target || '—')}</dd></div><div><dt>Date</dt><dd>${fmtDate(a.date)}</dd></div>
          ${a.link ? `<div><dt>Original</dt><dd><a class="link" href="${esc(U.safeUrl(a.link))}" target="_blank" rel="noopener">Open ${icon('external')}</a></dd></div>` : ''}
        </dl></div></aside></div></div>`
    };
  }

  /* ---------- Immigration ---------- */
  const IM = () => C.immigration || {};
  const myApps = () => { try { return JSON.parse(localStorage.getItem('nia_apps') || '[]'); } catch (e) { return []; } };

  function immigration() {
    const im = IM();
    const mine = myApps();
    const nations = rels().map((r) => r.nation).sort();
    return {
      html: pageHero('National Immigration Administration', '国家移民管理局', [['immigration', 'Immigration']]) + `
      <section class="sec"><div class="wrap">
        ${secHead('Start an Application', '在线申请', 'Visas, residence & nationality')}
        <div class="stages">${(im.stages || []).map((s) => `<div class="stage">
          <div class="st">${esc(s.step)}</div><h3>${esc(s.name)}</h3><div class="zh">${esc(s.nameZh)}</div><p>${esc(s.summary)}</p>
          <dl><div><dt>Requirements</dt><dd>${esc(s.requirements)}</dd></div><div><dt>Processing</dt><dd>${esc(s.time)}</dd></div><div><dt>Fee</dt><dd>${esc(s.fee)}</dd></div></dl>
          <a class="btn btn-red" href="#/immigration/apply/${esc(s.key)}">Apply ${icon('arrow')}</a></div>`).join('')}</div>
      </div></section>

      <section class="sec alt"><div class="wrap">
        ${secHead('Your Applications', '我的申请', 'Track & manage')}
        <div class="grid-3">
          <a class="card" href="#/immigration/status"><div class="ico">${icon('clock')}</div><h3>Check Status</h3><p>Look up an application by reference number.</p></a>
          ${im.interviewLink ? `<a class="card" href="${esc(U.safeUrl(im.interviewLink))}" target="_blank" rel="noopener"><div class="ico">${icon('users')}</div><h3>Book an Interview</h3><p>For naturalization applicants cleared by an officer.</p></a>`
          : `<div class="card"><div class="ico">${icon('users')}</div><h3>Book an Interview</h3><p>For naturalization applicants cleared by an officer.</p></div>`}
          <div class="card"><div class="ico">${icon('passport')}</div><h3>On This Device</h3>
            ${mine.length ? `<div style="display:grid;gap:6px;margin-top:6px">${mine.slice(-4).reverse().map((a) => `<a class="link" href="#/immigration/status/${esc(a.ref)}"><span class="code">${esc(a.ref)}</span></a>`).join('')}</div>` : '<p>No applications submitted from this browser.</p>'}</div>
        </div>
      </div></section>

      <section class="sec"><div class="wrap">
        ${secHead('Visa Categories', '签证种类', 'Ordinary & official visas')}
        <table class="table"><thead><tr><th>Code</th><th>Visa</th><th class="hide-sm">Purpose</th><th>Stay</th></tr></thead><tbody>
          ${(im.visaTypes || []).map((v) => `<tr><td><span class="code">${esc(v.code)}</span></td><td><b>${esc(v.name)}</b><div class="muted zh" style="font-size:13px">${esc(v.nameZh)}</div></td><td class="hide-sm">${esc(v.purpose)}</td><td>${esc(v.duration)}</td></tr>`).join('')}
        </tbody></table>
      </div></section>

      <section class="sec alt"><div class="wrap">
        <div class="grid-2" style="align-items:start">
          <div>${secHead('Entry Rules', '入境政策', 'Check entry requirements')}
            <div class="card"><div class="field"><label for="er">Nation of Origin</label>
              <select id="er" data-search><option value="">Select…</option>${nations.map((n) => `<option data-flag="${esc(flagOfNation(n))}">${esc(n)}</option>`).join('')}<option value="__other">Other</option></select></div>
              <div id="erOut" style="margin-top:16px"></div></div></div>
          <div>${secHead('Before You Apply', '申请须知', 'Rules & guidance')}
            <div style="display:grid;gap:12px">${(im.rules || []).map((r) => `<div class="card" style="padding:20px"><h3 style="font-size:16px">${esc(r.title)}</h3><p style="margin-top:6px">${esc(r.body)}</p></div>`).join('')}</div></div>
        </div>
      </div></section>

      <section class="sec"><div class="wrap"><div class="cta-panel">
        <div class="card"><div class="ico">${icon('discord')}</div><h3>Help & Support</h3><p>Immigration officers are available on Discord. Refused applications may be resubmitted.</p>
          ${im.supportLink ? `<a class="btn btn-dark" href="${esc(U.safeUrl(im.supportLink))}" target="_blank" rel="noopener">Contact an Officer ${icon('external')}</a>` : ''}</div>
        <div class="card"><div class="ico">${icon('users')}</div><h3>Find a Guarantor</h3><p>Meet citizens in the community who can act as your guarantor for naturalization.</p>
          ${im.sponsorLink ? `<a class="btn btn-red" href="${esc(U.safeUrl(im.sponsorLink))}" target="_blank" rel="noopener">Find a Guarantor ${icon('external')}</a>` : ''}</div>
      </div></div></section>`,
      after() {
        const sel = document.getElementById('er'), out = document.getElementById('erOut');
        sel.onchange = () => {
          if (!sel.value) { out.innerHTML = ''; return; }
          const r = rels().find((x) => x.nation === sel.value);
          const rule = r ? r.entryRule || 'Visa required' : 'Visa required';
          const cls = { 'visa-free': 'ok', 'visa on arrival': 'ok', 'visa required': 'info', 'entry banned': '' }[rule.toLowerCase()] ?? 'info';
          out.innerHTML = `<div class="alert ${cls} filter-fade"><b>${esc(U.title(rule))}${r && /^visa-free$/i.test(rule) && r.entryDays ? ` · Up to ${esc(r.entryDays)} Days` : ''}</b>
            ${/^entry banned$/i.test(rule) ? '' : /^visa required$/i.test(rule) ? `<div style="margin-top:6px"><a class="link" href="#/immigration/apply/visa">Apply for a Visa ${icon('arrow')}</a></div>` : ''}</div>`;
        };
      }
    };
  }

  // Form field builder
  const fld = (f) => {
    const id = 'f_' + f.k;
    const req = f.req ? ' required' : '';
    const lab = `<label for="${id}">${esc(U.title(f.l))}${f.req ? ' <span class="req">*</span>' : ''}</label>`;
    let input;
    if (f.t === 'select') input = `<select id="${id}" name="${f.k}"${req}><option value="">Select…</option>${f.o.map((o) => `<option>${esc(o)}</option>`).join('')}</select>`;
    else if (f.t === 'textarea') input = `<textarea id="${id}" name="${f.k}"${req}></textarea>`;
    else input = `<input id="${id}" name="${f.k}" type="${f.t || 'text'}"${req}${f.max ? ` maxlength="${f.max}"` : ''}${f.list ? ` list="${f.list}"` : ''}>`;
    return `<div class="field${f.full ? ' full' : ''}">${lab}${input}</div>`;
  };

  function applyForm(type) {
    const im = IM();
    const stage = (im.stages || []).find((s) => s.key === type);
    if (!stage) return notFound();
    const nations = rels().map((r) => r.nation);
    const applicant = [
      { k: 'robloxUsername', l: 'Roblox username', req: 1 }, { k: 'robloxUserId', l: 'Roblox user ID' },
      { k: 'discordUsername', l: 'Discord username', req: 1 }, { k: 'discordId', l: 'Discord user ID' },
      { k: 'nationality', l: 'Nationality', req: 1, list: 'natList', full: 1 }
    ];
    const steps = [{ n: 'Applicant', f: applicant }];
    if (type === 'visa') {
      steps.push({ n: 'Visit details', f: [
        { k: 'visaType', l: 'Visa category', t: 'select', o: (im.visaTypes || []).map((v) => `${v.code} — ${v.name}`), req: 1 },
        { k: 'arrival', l: 'Intended arrival', t: 'date', req: 1 },
        { k: 'stay', l: 'Length of stay', t: 'select', o: ['1 day', '3 days', '7 days', '14 days', '30 days', '60 days', '90 days'], req: 1 },
        { k: 'host', l: 'Host or inviting party' },
        { k: 'purpose', l: 'Purpose of visit', t: 'textarea', req: 1, full: 1 }] });
    } else if (type === 'residence') {
      steps.push({ n: 'Residence details', f: [
        { k: 'permitType', l: 'Permit category', t: 'select', o: im.permitTypes || [], req: 1 },
        { k: 'visaRef', l: 'Visa reference number' },
        { k: 'occupation', l: 'Occupation or role' },
        { k: 'fastTrack', l: 'Fast-Track Code', max: 8 },
        { k: 'reason', l: 'Reason for residence', t: 'textarea', req: 1, full: 1 }] });
      steps.push({ n: 'Knowledge Test', quiz: true });
    } else if (type === 'naturalization') {
      steps.push({ n: 'Residence', f: [
        { k: 'permitRef', l: 'Residence permit reference', req: 1 },
        { k: 'residentSince', l: 'Resident since', t: 'date' },
        { k: 'reason', l: 'Why do you wish to become a citizen?', t: 'textarea', req: 1, full: 1 }] });
      steps.push({ n: 'Guarantor', f: [
        { k: 'guarantorRoblox', l: 'Guarantor Roblox username', req: 1 },
        { k: 'guarantorDiscord', l: 'Guarantor Discord username', req: 1 },
        { k: 'guarantorRelation', l: 'How do you know your guarantor?', t: 'textarea', full: 1 }] });
    }
    steps.push({ n: 'Declaration', decl: true });

    const quiz = im.quiz || [];
    const pane = (s, i) => `<div class="pane${i ? ' hidden' : ''}" data-i="${i}"><h2>${esc(U.title(s.n))}</h2>
      ${s.f ? `<div class="fields">${s.f.map(fld).join('')}</div>` : ''}
      ${s.quiz ? `<div id="quizBox">${quiz.map((q, qi) => `<div class="quiz-q"><div class="q">${qi + 1}. ${esc(q.q)}</div>
          ${q.options.map((o, oi) => `<label><input type="radio" name="quiz${qi}" value="${oi}"> ${esc(o)}</label>`).join('')}</div>`).join('')}</div>
          <div id="quizSkip" class="alert ok hidden">Fast-Track Code provided — the Knowledge Test is not required.</div>` : ''}
      ${s.decl ? `<div style="display:grid;gap:14px">
          <label class="check"><input type="checkbox" required name="declTrue"> I declare that the information in this application is true and complete.</label>
          <label class="check"><input type="checkbox" required name="declLaw"> I will abide by the Constitution and laws of the ${esc(S().nationName)}.</label>
          <label class="check"><input type="checkbox" required name="declContact"> I agree to be contacted on Discord about this application.</label></div>
          <div id="submitErr" class="alert hidden" style="margin-top:18px"></div>` : ''}
      <div class="form-actions">${i ? '<button type="button" class="btn btn-line" data-prev>Back</button>' : '<span></span>'}
        ${i < steps.length - 1 ? '<button type="button" class="btn btn-red" data-next>Continue</button>' : '<button type="submit" class="btn btn-red" id="submitBtn">Submit Application</button>'}</div></div>`;

    return {
      html: pageHero(stage.name, stage.nameZh, [['immigration', 'Immigration'], ['', 'Apply']]) + `
      <div class="wrap"><div class="form-shell">
        <ol class="steps" id="steps">${steps.map((s, i) => `<li class="${i ? '' : 'on'}"><b>${i + 1}</b>${esc(U.title(s.n))}</li>`).join('')}</ol>
        <form class="form" id="appForm" novalidate>${steps.map(pane).join('')}</form>
        <datalist id="natList">${nations.map((n) => `<option value="${esc(n)}" data-flag="${esc(flagOfNation(n))}">`).join('')}</datalist>
      </div></div>`,
      after() {
        const form = document.getElementById('appForm');
        const panes = [...form.querySelectorAll('.pane')];
        const lis = [...document.querySelectorAll('#steps li')];
        let cur = 0;
        const show = (i) => {
          const dir = i >= cur ? 'fwd' : 'back';
          panes.forEach((p, j) => { p.classList.toggle('hidden', j !== i); p.classList.remove('fwd', 'back'); if (j === i && i !== cur) { void p.offsetWidth; p.classList.add(dir); } });
          lis.forEach((l, j) => { l.classList.toggle('on', j === i); l.classList.toggle('done', j < i); });
          cur = i;
          const ft = form.querySelector('[name=fastTrack]');
          const qb = document.getElementById('quizBox');
          if (qb) { const skip = !!(ft && ft.value.trim()); qb.classList.toggle('hidden', skip); document.getElementById('quizSkip').classList.toggle('hidden', !skip); }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        const valid = (p) => {
          for (const el of p.querySelectorAll('[required]')) {
            if (el.type === 'checkbox' ? !el.checked : !el.value.trim()) { el.focus(); U.toast('Please complete all required fields.', 'err'); return false; }
          }
          if (p.querySelector('#quizBox') && !p.querySelector('#quizBox').classList.contains('hidden')) {
            if (quiz.some((q, qi) => !p.querySelector(`[name=quiz${qi}]:checked`))) { U.toast('Please answer every question.', 'err'); return false; }
          }
          return true;
        };
        form.addEventListener('click', (e) => {
          if (e.target.closest('[data-next]')) { if (valid(panes[cur])) show(cur + 1); }
          if (e.target.closest('[data-prev]')) show(cur - 1);
        });
        form.onsubmit = async (e) => {
          e.preventDefault();
          if (!valid(panes[cur])) return;
          const data = {};
          new FormData(form).forEach((v, k) => { if (!k.startsWith('quiz') && !k.startsWith('decl')) data[k] = String(v).trim(); });
          let quizScore = null;
          if (type === 'residence' && !data.fastTrack) {
            quizScore = quiz.filter((q, qi) => +(form.querySelector(`[name=quiz${qi}]:checked`)?.value) === +q.answer).length;
            if (quizScore < (+im.quizPassMark || quiz.length)) {
              const err = document.getElementById('submitErr');
              err.innerHTML = `You scored ${quizScore} of ${quiz.length} on the Knowledge Test. A score of ${im.quizPassMark || quiz.length} is required. <a href="#" id="retake" style="text-decoration:underline">Retake the test</a>`;
              err.classList.remove('hidden');
              document.getElementById('retake').onclick = (ev) => { ev.preventDefault(); show(steps.findIndex((s) => s.quiz)); };
              return;
            }
          }
          const prefix = { visa: 'VSA', residence: 'RSP', naturalization: 'NAT' }[type];
          const payload = { kind: 'immigration_application', version: 1, type, reference: U.ref(prefix), submittedAt: new Date().toISOString(), applicant: data, quizScore, quizTotal: type === 'residence' ? quiz.length : null, fastTrack: !!data.fastTrack };
          const btn = document.getElementById('submitBtn');
          btn.disabled = true; btn.textContent = 'Submitting…';
          try {
            const ref = await submit(payload, stage.name);
            const list = myApps(); list.push({ ref, type, submittedAt: payload.submittedAt }); localStorage.setItem('nia_apps', JSON.stringify(list));
            form.innerHTML = `<div class="result"><div class="seal">${icon('check')}</div><h2>Application Submitted</h2>
              <p class="muted">Your Reference Number</p><div class="refno">${esc(ref)}</div>
              <p class="muted" style="max-width:440px;margin:0 auto 22px">Keep this number. An immigration officer will contact you on Discord.</p>
              <a class="btn btn-red" href="#/immigration/status/${esc(ref)}">Track This Application</a></div>`;
            lis.forEach((l) => { l.classList.remove('on'); l.classList.add('done'); });
          } catch (err) {
            const box = document.getElementById('submitErr');
            box.textContent = err.message; box.classList.remove('hidden');
            btn.disabled = false; btn.textContent = 'Submit Application';
          }
        };
      }
    };
  }

  // Delivery to Discord webhook or a bot API
  async function submit(payload, label) {
    const im = IM();
    const mode = im.endpointMode || 'none';
    if (mode === 'api' && im.apiBase) {
      const path = payload.kind === 'petition' ? '/petitions' : '/applications';
      const r = await fetch(im.apiBase.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('The service could not accept your submission. Please try again later.');
      const j = await r.json().catch(() => ({}));
      return j.reference || payload.reference;
    }
    const hook = payload.kind === 'petition' ? (C.petitions?.webhookUrl || im.webhookUrl) : im.webhookUrl;
    if ((mode === 'discord_webhook' || payload.kind === 'petition') && hook) {
      const fields = Object.entries(payload.applicant || payload.data || {}).filter(([, v]) => v).slice(0, 20)
        .map(([k, v]) => ({ name: k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), value: String(v).slice(0, 1000), inline: String(v).length < 40 }));
      if (payload.quizScore != null) fields.push({ name: 'Knowledge Test', value: `${payload.quizScore}/${payload.quizTotal}`, inline: true });
      const body = {
        username: payload.kind === 'petition' ? 'Letters & Visits' : 'National Immigration Administration',
        embeds: [{
          title: `${label} — ${payload.reference}`, color: 0xC8102E, fields, timestamp: payload.submittedAt,
          description: '```json\n' + JSON.stringify(payload).slice(0, 3800) + '\n```',
          footer: { text: payload.reference }
        }]
      };
      const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error('Submission failed. Please contact an officer on Discord.');
      return payload.reference;
    }
    throw new Error('Online submissions are not open yet. Please contact an officer on Discord.');
  }

  function status(ref = '') {
    const mine = myApps();
    return {
      html: pageHero('Application Status', '申请进度查询', [['immigration', 'Immigration'], ['', 'Status']]) + `
      <section class="sec"><div class="wrap" style="max-width:760px">
        <form class="card" id="stForm" style="display:flex;gap:10px;padding:16px"><input type="text" id="stRef" placeholder="Reference Number, e.g. VSA-2026-ABC123" value="${esc(ref)}" style="text-transform:uppercase"><button class="btn btn-red">Check</button></form>
        <div id="stOut" style="margin-top:20px"></div>
        ${mine.length ? `<h3 style="font-size:16px;margin:36px 0 12px">Submitted From This Browser</h3>
          <table class="table"><tbody>${mine.slice().reverse().map((a) => `<tr class="clickable" data-href="#/immigration/status/${esc(a.ref)}"><td><span class="code">${esc(a.ref)}</span></td><td>${esc((IM().stages || []).find((s) => s.key === a.type)?.name || a.type)}</td><td>${fmtDate(a.submittedAt.slice(0, 10))}</td></tr>`).join('')}</tbody></table>` : ''}
      </div></section>`,
      after() {
        rowLinks();
        const f = document.getElementById('stForm');
        f.onsubmit = (e) => { e.preventDefault(); const v = document.getElementById('stRef').value.trim().toUpperCase(); if (v) location.hash = '#/immigration/status/' + v; };
        if (ref) lookup(ref.toUpperCase());
      }
    };
  }

  async function lookup(ref) {
    const out = document.getElementById('stOut');
    const im = IM();
    const local = myApps().find((a) => a.ref === ref);
    if (im.endpointMode === 'api' && im.apiBase) {
      out.innerHTML = '<div class="alert info">Checking…</div>';
      try {
        const r = await fetch(im.apiBase.replace(/\/$/, '') + '/applications/' + encodeURIComponent(ref));
        if (r.status === 404) { out.innerHTML = '<div class="alert">No application found with that reference number.</div>'; return; }
        if (!r.ok) throw 0;
        const a = await r.json();
        out.innerHTML = `<div class="card"><div class="meta"><span class="code">${esc(ref)}</span><span class="tag ${a.status === 'Approved' ? 'gold' : ''}">${esc(a.status || 'Pending')}</span></div>
          <h3 style="margin-top:12px">${esc(a.typeName || a.type || 'Application')}</h3>
          ${(a.history || []).length ? `<ul class="status-tl">${a.history.map((h) => `<li><b>${esc(h.status)}</b> · <span class="muted">${esc(h.at ? new Date(h.at).toLocaleString() : '')}</span>${h.note ? `<div>${esc(h.note)}</div>` : ''}</li>`).join('')}</ul>` : ''}
          ${a.canWithdraw ? '<button class="btn btn-line btn-sm" id="wd" style="margin-top:12px">Withdraw Application</button>' : ''}</div>`;
        const wd = document.getElementById('wd');
        if (wd) wd.onclick = async () => {
          if (!(await UI.confirm('Your application will be withdrawn and closed.', { title: 'Withdraw Application?', ok: 'Withdraw', danger: true }))) return;
          const w = await fetch(im.apiBase.replace(/\/$/, '') + '/applications/' + encodeURIComponent(ref) + '/withdraw', { method: 'POST' });
          U.toast(w.ok ? 'Application withdrawn.' : 'Could not withdraw.', w.ok ? 'ok' : 'err');
          if (w.ok) lookup(ref);
        };
      } catch (e) { out.innerHTML = '<div class="alert">The status service is unavailable. Please try again later.</div>'; }
      return;
    }
    out.innerHTML = local
      ? `<div class="card"><div class="meta"><span class="code">${esc(ref)}</span><span class="tag">Submitted</span></div><h3 style="margin-top:12px">${esc((im.stages || []).find((s) => s.key === local.type)?.name || 'Application')}</h3>
         <ul class="status-tl"><li><b>Received</b> · <span class="muted">${new Date(local.submittedAt).toLocaleString()}</span><div>Under review by the National Immigration Administration. Updates are sent on Discord.</div></li></ul></div>`
      : `<div class="alert info">Live status tracking is coming soon. Updates on <span class="code">${esc(ref)}</span> are sent to you on Discord.</div>`;
  }

  /* ---------- Petitions ---------- */
  function petitions() {
    const p = C.petitions || {};
    return {
      html: pageHero('Letters & Visits', '国家信访局', [['petitions', 'Letters & Visits']]) + `
      <div class="wrap"><div class="form-shell">
        <div><div class="card"><div class="ico">${icon('mail')}</div><h3>National Public Complaints and Proposals Administration</h3>
          <p style="margin-top:8px">Letters are reviewed by the relevant department. You will be contacted on Discord.</p></div></div>
        <form class="form" id="petForm">
          <h2>Submit a Letter</h2>
          ${p.enabled === false ? '<div class="alert info">Submissions are currently closed.</div>' : `
          <div class="fields">
            ${fld({ k: 'robloxUsername', l: 'Roblox username', req: 1 })}${fld({ k: 'discordUsername', l: 'Discord username', req: 1 })}
            ${fld({ k: 'category', l: 'Category', t: 'select', o: p.categories || [], req: 1 })}
            ${fld({ k: 'department', l: 'Department concerned', t: 'select', o: (C.departments || []).map((d) => d.name) })}
            ${fld({ k: 'subject', l: 'Subject', req: 1, full: 1 })}
            ${fld({ k: 'details', l: 'Details', t: 'textarea', req: 1, full: 1 })}
          </div>
          <div id="submitErr" class="alert hidden" style="margin-top:18px"></div>
          <div class="form-actions"><span></span><button class="btn btn-red" id="submitBtn">Submit Letter</button></div>`}
        </form>
      </div></div>`,
      after() {
        const f = document.getElementById('petForm');
        if (!f.querySelector('#submitBtn')) return;
        f.onsubmit = async (e) => {
          e.preventDefault();
          for (const el of f.querySelectorAll('[required]')) if (!el.value.trim()) { el.focus(); U.toast('Please complete all required fields.', 'err'); return; }
          const data = {}; new FormData(f).forEach((v, k) => (data[k] = String(v).trim()));
          const payload = { kind: 'petition', version: 1, reference: U.ref('LTR'), submittedAt: new Date().toISOString(), data };
          const btn = document.getElementById('submitBtn'); btn.disabled = true;
          try {
            const ref = await submit(payload, 'Letter');
            f.innerHTML = `<div class="result"><div class="seal">${icon('check')}</div><h2>Letter Received</h2><div class="refno">${esc(ref)}</div><p class="muted">You will be contacted on Discord.</p></div>`;
          } catch (err) { const b = document.getElementById('submitErr'); b.textContent = err.message; b.classList.remove('hidden'); btn.disabled = false; }
        };
      }
    };
  }

  function notFound() {
    return { html: pageHero('Page Not Found', '', [['', '404']]) + `<section class="sec"><div class="wrap"><div class="empty">The page you requested does not exist. <a class="link" href="#/">Return Home ${icon('arrow')}</a></div></div></section>` };
  }

  /* ---------- router ---------- */
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const [a, b, c] = parts;
    if (a === 'admin') { if (window.Admin) return window.Admin.mount(app, C); }
    let r, active = a || '';
    switch (a) {
      case undefined: r = home(); break;
      case 'government': r = government(); break;
      case 'departments': case 'ministries': active = 'ministries'; r = b ? department(b) : departments(); break;
      case 'military': r = c ? unitPage(b, c) : b ? branchPage(b) : military(); break;
      case 'news': r = b ? article((C.news || []).find((n) => n.id === b)) : news(); break;
      case 'documents': r = b ? documentPage(b) : documents(); break;
      case 'mofa': r = b === 'archive' && c ? archiveDoc(c) : mofa(b || ''); break;
      case 'immigration':
        r = b === 'apply' ? applyForm(c) : b === 'status' ? status(c || '') : immigration(); break;
      case 'petitions': r = petitions(); break;
      default: r = notFound();
    }
    document.title = `${(C.site && C.site.portalName) || 'Government Portal'}`;
    app.innerHTML = shell(r.html, active);
    document.getElementById('menuBtn').onclick = () => document.getElementById('mainnav').classList.toggle('open');
    const ex = document.getElementById('exitPreview');
    if (ex) ex.onclick = () => { sessionStorage.removeItem('previewContent'); location.hash = '#/admin'; location.reload(); };
    window.scrollTo(0, 0);
    const main = app.querySelector('main');
    if (main) main.classList.add('enter');
    fitHeader();
    UI.slide(document.getElementById('mainnav'), 'nav');
    UI.slide(app.querySelector('.tabs'), 'tabs');
    if (r.after) r.after();
    UI.enhance(app);
    UI.reveal(app);
    UI.countUp(app);
    app.querySelectorAll('.slider').forEach(UI.slider);
  }

  // Collapse the menu into the button only when the title and menu cannot both fit
  function fitHeader() {
    const h = app.querySelector('.header'); if (!h) return;
    const w = h.querySelector('.wrap'), nav = h.querySelector('.mainnav');
    h.classList.remove('collapse'); nav.classList.remove('open');
    if (w.scrollWidth > w.clientWidth + 1) h.classList.add('collapse');
  }
  let fitT;
  window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { fitHeader(); UI.slide(document.getElementById('mainnav'), 'nav'); }, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fitHeader(); UI.slide(document.getElementById('mainnav'), 'nav'); });

  async function start() {
    try { C = await load(); } catch (e) {
      app.innerHTML = `<div class="boot"><div style="text-align:center;max-width:420px;padding:20px"><h2>Unable to Load Site Content</h2><p class="muted">data/content.json could not be loaded. If you opened index.html directly from disk, serve the folder with a local web server or view it on GitHub Pages.</p></div></div>`;
      return;
    }
    window.APP_CONTENT = C;
    window.addEventListener('hashchange', route);
    route();
  }

  window.App = {
    setContent(c) { C = c; window.APP_CONTENT = c; },
    getContent: () => C,
    route
  };
  start();
})();
