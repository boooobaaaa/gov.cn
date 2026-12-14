/* Interactive diplomatic map (d3 + world-atlas) */
(function () {
  const ATLAS = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

  const STATUSES = [
    { name: 'Comprehensive Strategic Partnership', color: '#7A0A1C' },
    { name: 'Strategic Partnership', color: '#D7263D' },
    { name: 'Friendly Cooperative Relations', color: '#F08A8A' },
    { name: 'Diplomatic Relations', color: '#E3B448' },
    { name: 'Under Negotiation', color: '#A7ABB4' },
    { name: 'Relations Suspended', color: '#4B4F58' }
  ];
  const HOME = '#C8102E';
  const colorOf = (s) => (STATUSES.find((x) => x.name === s) || { color: '#A7ABB4' }).color;

  let atlasP = null;
  const waitFor = (test, ms = 8000) => new Promise((res, rej) => {
    const t0 = Date.now();
    (function tick() { if (test()) return res(); if (Date.now() - t0 > ms) return rej(new Error('Map libraries failed to load')); setTimeout(tick, 50); })();
  });
  function loadAtlas() {
    if (!atlasP) {
      atlasP = waitFor(() => window.d3 && window.topojson)
        .then(() => fetch(ATLAS))
        .then((r) => r.json())
        .then((topo) => topojson.feature(topo, topo.objects.countries).features.filter((f) => f.properties.name !== 'Antarctica'));
    }
    return atlasP;
  }
  async function countryNames() {
    const fs = await loadAtlas();
    return fs.map((f) => f.properties.name).sort();
  }

  async function render(el, opts) {
    const o = Object.assign({ relations: [], home: ['China'], dark: false, arcs: true, panel: true, zoom: true, filter: null, renderPanel: null, height: null }, opts);
    el.innerHTML = '<div class="map-loading" style="display:grid;place-items:center;height:100%;min-height:300px;color:#8A8E98;font-size:13px">Loading map…</div>';
    let features;
    try { features = await loadAtlas(); } catch (e) { el.innerHTML = '<div class="empty">The map could not be loaded.</div>'; return; }

    const homeSet = new Set((o.home || []).map((s) => Countries.resolve(s)).filter(Boolean));
    const rels = (o.relations || []).filter((r) => !o.filter || o.filter(r));
    const byCountry = new Map();
    rels.forEach((r) => { const c = Countries.resolve(r.country); if (c) byCountry.set(c, r); });
    const codeOf = (f) => { const c = Countries.byNum(f.id); return c ? c.c : ''; };
    features.forEach((f) => (f.code = codeOf(f)));

    const W = el.clientWidth || 900;
    const H = o.height || el.clientHeight || 560;
    el.innerHTML = '';
    el.classList.toggle('map-dark', !!o.dark);

    const svg = d3.select(el).append('svg').attr('class', 'map').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'xMidYMid meet').style('height', H + 'px');
    const proj = d3.geoNaturalEarth1().fitExtent([[10, 10], [W - 10, H - 10]], { type: 'Sphere' });
    const path = d3.geoPath(proj);
    const g = svg.append('g');
    g.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
    g.append('path').attr('class', 'graticule').attr('d', path(d3.geoGraticule10()));

    const baseFill = o.dark ? '#2A2D35' : '#E7E3DD';
    const tip = document.createElement('div');
    tip.className = 'map-tip';
    el.appendChild(tip);

    const featByCode = new Map();
    features.forEach((f) => { if (f.code && !featByCode.has(f.code)) featByCode.set(f.code, f); });
    // Prefer the mainland feature for countries split into several features
    ['dk', 'fr', 'us'].forEach((c) => { const f = features.find((x) => x.code === c && Countries.get(c).n === x.id); if (f) featByCode.set(c, f); });
    const homeFeats = [...homeSet].map((c) => featByCode.get(c)).filter(Boolean);
    const capOf = (code) => { const c = Countries.get(code); return c && c.p ? [c.p[1], c.p[0]] : null; };
    const homeCode = [...homeSet][0];
    const homePt = capOf(homeCode) || (homeFeats.length ? d3.geoCentroid(homeFeats[0]) : [116.4, 39.9]);

    const relPoint = (r) => {
      if (r.lat !== '' && r.lng !== '' && r.lat != null && r.lng != null && !isNaN(+r.lat) && !isNaN(+r.lng)) return [+r.lng, +r.lat];
      const code = Countries.resolve(r.country);
      const cap = capOf(code);
      if (cap) return cap;
      const f = featByCode.get(code);
      return f ? d3.geoCentroid(f) : null;
    };

    let selected = null;
    const countries = g.append('g').selectAll('path').data(features).join('path')
      .attr('class', (f) => {
        const n = f.code;
        return 'country' + (n && (byCountry.has(n) || homeSet.has(n)) ? ' has' : '');
      })
      .attr('d', path)
      .attr('fill', (f) => {
        const n = f.code;
        if (homeSet.has(n)) return HOME;
        const r = byCountry.get(n);
        return r ? colorOf(r.status) : baseFill;
      })
      .on('mousemove', function (ev, f) {
        const n = f.code;
        const r = n && byCountry.get(n);
        if (!r && !homeSet.has(n)) { tip.style.opacity = 0; return; }
        const [x, y] = d3.pointer(ev, el);
        tip.innerHTML = homeSet.has(n) ? `<b>${UI.flag(n)} ${U.esc(window.APP_CONTENT?.site?.nationName || 'Home')}</b><span>Home</span>` : `<b>${UI.flag(r.country)} ${U.esc(r.nation)}</b><span>${U.esc(r.status)}</span>`;
        tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.style.opacity = 1;
      })
      .on('mouseleave', () => (tip.style.opacity = 0))
      .on('click', (ev, f) => {
        const r = f.code && byCountry.get(f.code);
        if (r) select(r);
      });

    // Arcs
    const arcG = g.append('g');
    if (o.arcs) {
      rels.forEach((r) => {
        if (r.status === 'Relations Suspended' || r.status === 'Under Negotiation') return;
        const p = relPoint(r);
        if (!p) return;
        arcG.append('path').attr('class', 'arc').attr('d', path({ type: 'LineString', coordinates: [homePt, p] }));
      });
    }

    // Pins: embassies & partners not on the base map
    const pinG = g.append('g');
    const pins = [];
    rels.forEach((r) => {
      const p = relPoint(r);
      if (!p) return;
      const xy = proj(p);
      if (!xy) return;
      const emb = r.ourEmbassy || r.theirEmbassy;
      const grp = pinG.append('g').attr('class', 'pin').attr('transform', `translate(${xy[0]},${xy[1]})`);
      grp.append('circle').attr('r', emb ? 5.5 : 4.2).attr('fill', emb ? '#FFDE00' : colorOf(r.status)).attr('stroke', o.dark ? '#16181E' : '#fff').attr('stroke-width', 1.6);
      if (emb) grp.append('circle').attr('r', 2).attr('fill', '#7A0A1C');
      grp.on('click', (ev) => { ev.stopPropagation(); select(r); })
        .on('mousemove', (ev) => {
          const [x, y] = d3.pointer(ev, el);
          const cc = Countries.get(Countries.resolve(r.country));
          tip.innerHTML = `<b>${UI.flag(r.country)} ${U.esc(r.nation)}</b><span>${emb ? 'Embassy' : U.esc(r.status)}${cc && cc.cap && (r.lat === '' || r.lat == null) ? ` · ${U.esc(cc.cap)}` : ''}</span>`;
          tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.style.opacity = 1;
        })
        .on('mouseleave', () => (tip.style.opacity = 0));
      pins.push(grp);
    });

    // Home star
    if (homeFeats.length) {
      const hp = proj(homePt);
      pinG.append('polygon').attr('class', 'home-star').attr('points', U.starPts(0, 0, 9)).attr('fill', '#FFDE00').attr('stroke', '#7A0A1C').attr('stroke-width', .8).attr('transform', `translate(${hp[0]},${hp[1]})`);
    }

    // Zoom
    let k = 1;
    const zoom = d3.zoom().scaleExtent([1, 10]).translateExtent([[0, 0], [W, H]]).on('zoom', (ev) => {
      k = ev.transform.k;
      g.attr('transform', ev.transform);
      pins.forEach((p) => p.selectAll('circle').attr('transform', `scale(${1 / k})`));
      pinG.select('.home-star').attr('transform', function () { const hp = proj(homePt); return `translate(${hp[0]},${hp[1]}) scale(${1 / k})`; });
    });
    if (o.zoom) {
      svg.call(zoom).on('wheel.zoom', null);
      svg.on('wheel', (ev) => { if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); svg.call(zoom.scaleBy, ev.deltaY < 0 ? 1.25 : 0.8); } }, { passive: false });
      const ctrl = document.createElement('div');
      ctrl.className = 'map-ctrl';
      ctrl.innerHTML = '<button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Reset" style="font-size:13px">⟲</button>';
      const [bi, bo, br] = ctrl.querySelectorAll('button');
      bi.onclick = () => svg.transition().duration(250).call(zoom.scaleBy, 1.6);
      bo.onclick = () => svg.transition().duration(250).call(zoom.scaleBy, 0.625);
      br.onclick = () => svg.transition().duration(350).call(zoom.transform, d3.zoomIdentity);
      el.appendChild(ctrl);
    }

    // Legend
    const used = new Set(rels.map((r) => r.status));
    const leg = document.createElement('div');
    leg.className = 'map-legend';
    leg.innerHTML = `<div><i style="background:${HOME}"></i>${U.esc(window.APP_CONTENT?.site?.shortName || 'Home')}</div>` +
      STATUSES.filter((s) => used.has(s.name)).map((s) => `<div><i style="background:${s.color}"></i>${U.esc(s.name)}</div>`).join('') +
      (rels.some((r) => r.ourEmbassy || r.theirEmbassy) ? '<div><i style="background:#FFDE00;border-radius:50%;box-shadow:inset 0 0 0 3px #FFDE00, inset 0 0 0 5px #7A0A1C"></i>Embassy</div>' : '');
    if (o.panel) el.appendChild(leg);

    // Panel
    let panel = null;
    if (o.panel) {
      panel = document.createElement('div');
      panel.className = 'map-panel';
      el.appendChild(panel);
    }
    function select(r) {
      selected = r;
      const rc = Countries.resolve(r.country);
      countries.classed('sel', (f) => !!rc && f.code === rc);
      if (o.onSelect) o.onSelect(r);
      if (!panel) return;
      panel.innerHTML = `<button class="x" aria-label="Close">${U.icon('close')}</button>` + (o.renderPanel ? o.renderPanel(r) : `<h3>${U.esc(r.nation)}</h3>`);
      panel.querySelector('.x').onclick = () => { panel.classList.remove('open'); countries.classed('sel', false); };
      panel.classList.add('open');
      const p = relPoint(r);
      if (p && o.zoom) {
        const [x, y] = proj(p);
        const kk = Math.max(k, 2.2);
        svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity.translate(W / 2 - 150 - x * kk, H / 2 - y * kk).scale(kk));
      }
    }
    return { select, colorOf };
  }

  window.WorldMap = { render, countryNames, STATUSES, colorOf, HOME };
})();
