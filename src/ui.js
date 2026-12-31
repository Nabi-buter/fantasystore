// ============================================================
//  UI — DOM overlay: HUD, dialogue, panels, minigames
// ============================================================
'use strict';
G.ui = (function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = G.U.esc;
  let root, hud, panelLayer, dlg, toasts, hintEl, fadeEl, bannerEl;
  const panels = [];
  let dialogOpen = false, choiceOpen = false, overlayBusy = 0;
  const iconCache = {};

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function iconURL(id) {
    if (iconCache[id]) return iconCache[id];
    let tpl;
    if (G.D.items[id]) tpl = G.D.items[id].icon;
    else if (G.D.recipeById[id] && G.D.recipeById[id].icon) tpl = G.D.recipeById[id].icon;
    else return '';
    const c = G.gfx.icon(tpl[0], tpl[1]);
    iconCache[id] = G.gfx.scaled(c, 2).toDataURL();
    return iconCache[id];
  }
  function icon(id, q = 1, n) {
    const stars = q > 1 ? `<span class="q q${q}">${'★'.repeat(q)}</span>` : '';
    const cnt = n != null ? `<span class="cnt">${n}</span>` : '';
    return `<span class="ic"><img src="${iconURL(id)}" alt="">${stars}${cnt}</span>`;
  }
  const bubURL = {};
  function bubble(kind) { if (!bubURL[kind]) bubURL[kind] = G.gfx.scaled(G.gfx.bubble(kind), 2).toDataURL(); return `<img class="bub" src="${bubURL[kind]}">`; }
  function itemName(id, q = 1) { return G.D.items[id].name + (q > 1 ? ' ' + G.QNAME[q] : ''); }

  // ------------------------------------------------------------
  //  init & layout
  // ------------------------------------------------------------
  function init() {
    root = $('#ui');
    root.innerHTML = `
      <div id="hud" class="hidden">
        <div class="hud-tl panel-s">
          <div class="row"><span id="h-day"></span><span id="h-phase"></span><span id="h-time"></span></div>
          <div class="row"><span class="gold" id="h-gold"></span><span id="h-weather"></span><span id="h-open"></span></div>
        </div>
        <div class="hud-quest" id="h-quest"></div>
        <div class="hud-tr panel-s">
          <div class="bar hp"><i id="h-hp"></i><b id="h-hpt"></b></div>
          <div class="bar st"><i id="h-st"></i><b id="h-stt"></b></div>
          <div class="row rep"><span class="sun">☀ <b id="h-rd"></b></span><span class="moon">☾ <b id="h-rn"></b></span><span class="def" id="h-def"></span></div>
          <div class="rank" id="h-rank"></div>
        </div>
        <div class="hud-loc" id="h-loc"></div>
        <div class="hud-keys">I 가방 · Q 일지 · Y 도감 · L 장부 · B 꾸미기 · R 회복 · Esc 메뉴</div>
      </div>
      <div id="hint" class="hidden"></div>
      <div id="toasts"></div>
      <div id="banner" class="hidden"></div>
      <div id="panels"></div>
      <div id="dialog" class="hidden"><div class="d-port"><img id="d-img"></div><div class="d-body"><div class="d-name" id="d-name"></div><div class="d-text" id="d-text"></div><div class="d-choices" id="d-choices"></div><div class="d-next" id="d-next">▼</div></div></div>
      <div id="fade"></div>
      <div id="touch" class="hidden"><div id="t-stick"><i></i></div><div id="t-btns"><b data-a="action">공격</b><b data-a="interact">E</b><b data-a="dodge">구르기</b><b data-a="bag">가방</b></div><div id="t-top"><b data-a="menu">☰ 메뉴</b><b data-a="quest">일지</b><b data-a="dex">도감</b><b data-a="ledger">장부</b><b data-a="heal">회복</b><b data-a="decor">꾸미기</b></div></div>`;
    hud = $('#hud'); panelLayer = $('#panels'); dlg = $('#dialog'); toasts = $('#toasts'); hintEl = $('#hint'); fadeEl = $('#fade'); bannerEl = $('#banner');
    dlg.addEventListener('click', () => advance());
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', layout);
    layout();
    setupTouch();
  }
  function layout() {
    const cv = $('#game');
    const r = cv.getBoundingClientRect();
    // UI is laid out on a 432px-tall stage; its width follows the (possibly widened) canvas
    const k = r.height / 432;
    Object.assign(root.style, { left: r.left + 'px', top: r.top + 'px', width: r.width / k + 'px', transform: `scale(${k})` });
  }

  function onKey(e) {
    if (e.target && e.target.tagName === 'TEXTAREA') { if (e.code === 'Escape') closeTop(); return; }
    if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter') { const b = $('.panel:last-child .primary'); if (b) b.click(); } return; }
    if (minigame) { if (['Space', 'KeyE', 'Enter', 'KeyJ'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); minigame.stop(); } return; }
    if (dialogOpen) {
      const ch = [...document.querySelectorAll('#d-choices button:not([disabled])')];
      if (choiceOpen && ch.length) {
        const n = parseInt(e.key);
        if (n >= 1 && n <= ch.length) { ch[n - 1].click(); e.stopPropagation(); return; }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') { selIdx = (selIdx + 1) % ch.length; markSel(ch); e.preventDefault(); e.stopPropagation(); return; }
        if (e.code === 'ArrowUp' || e.code === 'KeyW') { selIdx = (selIdx - 1 + ch.length) % ch.length; markSel(ch); e.preventDefault(); e.stopPropagation(); return; }
        if (['Space', 'KeyE', 'Enter'].includes(e.code)) { ch[selIdx] && ch[selIdx].click(); e.preventDefault(); e.stopPropagation(); return; }
        return;
      }
      if (['Space', 'KeyE', 'Enter', 'KeyJ', 'KeyZ'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); advance(); }
      return;
    }
    if (panels.length) {
      if (e.code === 'Escape' || (e.code === 'KeyI' && top().name === 'bag') || (e.code === 'KeyQ' && top().name === 'quest') || (e.code === 'KeyL' && top().name === 'ledger') || (e.code === 'KeyY' && top().name === 'dex') || (e.code === 'Tab' && top().name === 'bag')) {
        e.preventDefault(); e.stopPropagation(); closeTop();
        return;
      }
      // confirm-style panels (summaries): Enter / Space / E presses the OK button
      if (['Enter', 'Space', 'KeyE'].includes(e.code)) {
        const ok = top().querySelector('[data-ok]');
        if (ok && !(e.target && e.target.tagName === 'BUTTON')) { e.preventDefault(); e.stopPropagation(); ok.click(); }
      }
      return;
    }
  }
  let selIdx = 0;
  function markSel(ch) { ch.forEach((b, i) => b.classList.toggle('sel', i === selIdx)); }

  function blocking() { return dialogOpen || panels.length > 0 || overlayBusy > 0 || !!minigame; }

  // ------------------------------------------------------------
  //  HUD
  // ------------------------------------------------------------
  const PHASE = { dawn: '🌅 새벽', day: '☀ 낮', dusk: '🌇 황혼', night: '☾ 밤' };
  function showHUD(v) { hud.classList.toggle('hidden', !v); }
  function updateHUD() {
    const S = G.state;
    if (!S) return;
    $('#h-day').textContent = `${S.day}일차`;
    $('#h-phase').textContent = PHASE[G.time.phase()];
    $('#h-time').textContent = G.U.fmtTime(S.time);
    $('#h-gold').textContent = `${S.gold.toLocaleString()} G`;
    { const ev = G.D.events[S.event]; $('#h-weather').textContent = (S.weather === 'rain' ? '🌧 비 ' : '') + (ev ? ev.icon + ' ' + ev.name : ''); }
    const sh = G.shop.session;
    $('#h-open').innerHTML = sh ? `<span class="open ${sh.faction}">● 영업 중</span>` : '';
    $('#h-hp').style.width = (S.hp / S.maxHp) * 100 + '%';
    $('#h-hpt').textContent = `HP ${Math.ceil(S.hp)}/${S.maxHp}`;
    $('#h-st').style.width = (S.stam / S.maxStam) * 100 + '%';
    $('#h-stt').textContent = `기력 ${Math.floor(S.stam)}`;
    $('#h-rd').textContent = Math.floor(S.rep.day);
    $('#h-rn').textContent = Math.floor(S.rep.night);
    $('#h-def').textContent = G.equip.def() ? `🛡 ${G.equip.def()}` : '';
    $('#h-rank').textContent = G.D.ranks[G.rep.rank()].name;
    $('#h-quest').innerHTML = `<b>${questNew ? '새 목표' : '목표'}</b> ${esc(G.story.objective())}${readyLine()}${G.guide && G.guide.tipHTML ? `<div class="qtip">💡 ${G.guide.tipHTML}</div>` : ''}`;
    $('#h-loc').textContent = G.world && G.world.map ? G.world.map.name : '';
  }
  // who can be handed their order right now — so a finished request is never forgotten in the bag
  function readyLine() {
    const S = G.state, who = [];
    for (const id in G.D.npcs) if (S.met && S.met[id] && G.story.activeRequests(id).some(G.story.canDeliver)) who.push(G.D.npcs[id].name);
    for (const r of S.regulars || []) if (r.req && G.inv.count(r.req.id) >= r.req.n) who.push(r.name);
    return who.length ? `<div class="qready">📜 전달 준비 완료: ${esc(who.slice(0, 4).join(' · '))}${who.length > 4 ? ' 외' : ''}</div>` : '';
  }
  function hint(t) {
    if (!t) { hintEl.classList.add('hidden'); return; }
    hintEl.innerHTML = t; hintEl.classList.remove('hidden');
  }
  function toast(text, kind = 'info') {
    const t = el('div', 'toast ' + kind, esc(text));
    toasts.appendChild(t);
    while (toasts.children.length > 4) toasts.firstChild.remove();
    const life = kind === 'quest' || kind === 'warn' ? 3600 : 2600;
    setTimeout(() => t.classList.add('out'), life);
    setTimeout(() => t.remove(), life + 450);
  }
  const pickAgg = {};
  function pickupToast(id, n, q) {
    const key = id + '#' + q;
    const ex = pickAgg[key];
    if (ex && ex.el.isConnected) { ex.n += n; ex.el.querySelector('.pn').textContent = `+${ex.n}`; clearTimeout(ex.to); ex.to = setTimeout(() => ex.el.remove(), 2600); return; }
    const t = el('div', 'toast pick', `${icon(id, q)}<span>${esc(itemName(id, q))}</span><b class="pn">+${n}</b>`);
    toasts.appendChild(t);
    while (toasts.children.length > 4) toasts.firstChild.remove();
    pickAgg[key] = { el: t, n, to: setTimeout(() => t.remove(), 2200) };
  }
  function banner(title, sub) {
    bannerEl.innerHTML = `<div class="b-t">${esc(title)}</div>${sub ? `<div class="b-s">${esc(sub)}</div>` : ''}`;
    bannerEl.classList.remove('hidden'); bannerEl.classList.remove('out');
    void bannerEl.offsetWidth; bannerEl.classList.add('in');
    clearTimeout(bannerEl._t);
    bannerEl._t = setTimeout(() => { bannerEl.classList.add('out'); setTimeout(() => bannerEl.classList.add('hidden'), 500); }, 2600);
  }
  let questNew = false;
  function questUpdate(text) {
    if (!text) return;
    // the objective strip (top-left) already shows it — flash that instead of
    // dropping another box over the play area
    updateHUD();
    const q = $('#h-quest');
    if (q) { questNew = true; updateHUD(); q.classList.remove('new'); void q.offsetWidth; q.classList.add('new'); clearTimeout(q._t); q._t = setTimeout(() => { questNew = false; q.classList.remove('new'); updateHUD(); }, 3200); }
    G.audio.sfx('blip');
  }

  // ------------------------------------------------------------
  //  Dialogue
  // ------------------------------------------------------------
  let typing = null, sayResolve = null;
  function say(who, text) {
    return new Promise((res) => {
      dialogOpen = true; choiceOpen = false;
      dlg.classList.remove('hidden');
      const port = who && who !== 'narr' && who !== '' ? G.story.portrait(who) : null;
      $('#d-img').src = port || '';
      dlg.classList.toggle('noport', !port);
      dlg.classList.toggle('narr', !who);
      $('#d-name').textContent = G.story.speakerName(who);
      $('#d-choices').innerHTML = '';
      $('#d-next').style.display = 'none';
      const tEl = $('#d-text');
      let i = 0;
      clearInterval(typing && typing.iv);
      typing = { text, done: false, iv: setInterval(() => {
        i += 1;
        tEl.textContent = text.slice(0, i);
        if (i % 3 === 0 && text[i] !== ' ') G.audio.sfx('blip');
        if (i >= text.length) finishType();
      }, 22) };
      sayResolve = res;
    });
  }
  function finishType() {
    if (!typing) return;
    clearInterval(typing.iv);
    $('#d-text').textContent = typing.text;
    typing.done = true;
    $('#d-next').style.display = 'block';
  }
  function advance() {
    if (choiceOpen) return;
    if (typing && !typing.done) { finishType(); return; }
    if (sayResolve) { const r = sayResolve; sayResolve = null; typing = null; r(); }
  }
  function hideDialog() { dlg.classList.add('hidden'); dialogOpen = false; choiceOpen = false; }
  // choice: prompt shown in dialog box; opts [{label, fn, disabled}]
  function choice(prompt, opts, keepOpen) {
    if (typing) { clearInterval(typing.iv); typing = null; }
    sayResolve = null;
    dialogOpen = true; choiceOpen = true; selIdx = 0;
    dlg.classList.remove('hidden');
    if (!keepOpen || !$('#d-name').textContent) { $('#d-img').src = ''; dlg.classList.add('noport'); dlg.classList.remove('narr'); $('#d-name').textContent = ''; }
    $('#d-text').textContent = prompt;
    $('#d-next').style.display = 'none';
    const box = $('#d-choices');
    box.innerHTML = '';
    opts.forEach((o, i) => {
      const b = el('button', 'choice', `<span class="k">${i + 1}</span> ${esc(o.label)}`);
      if (o.disabled) b.disabled = true;
      b.onclick = (ev) => {
        ev && ev.stopPropagation();
        G.audio.sfx('ui');
        choiceOpen = false; box.innerHTML = '';
        if (!keepOpen) hideDialog();
        o.fn && o.fn();
        if (!keepOpen) G.input.clear();
      };
      box.appendChild(b);
    });
    const first = [...box.querySelectorAll('button')].findIndex((b) => !b.disabled);
    selIdx = Math.max(0, first);
    markSel([...box.querySelectorAll('button:not([disabled])')]);
    selIdx = 0;
    markSel([...box.querySelectorAll('button:not([disabled])')]);
  }

  // ------------------------------------------------------------
  //  overlays: fade, titles, letter, credits
  // ------------------------------------------------------------
  function fade(out, dur = 0.6) {
    overlayBusy++;
    fadeEl.style.transition = `opacity ${dur}s`;
    fadeEl.style.opacity = out ? 1 : 0;
    fadeEl.style.pointerEvents = out ? 'auto' : 'none';
    return new Promise((r) => setTimeout(() => { overlayBusy--; r(); }, dur * 1000 + 30));
  }
  function bigTitle(txt, sub) {
    overlayBusy++;
    const o = el('div', 'bigtitle', `<div>${esc(txt)}</div>${sub ? `<small>${esc(sub)}</small>` : ''}`);
    root.appendChild(o);
    return new Promise((r) => setTimeout(() => { o.classList.add('out'); setTimeout(() => { o.remove(); overlayBusy--; r(); }, 800); }, 2400));
  }
  // full-screen overlays: continue by click/tap, Enter/Space/E, gamepad A/B or the touch buttons
  function onConfirm(o, delay, fn) {
    let fired = false, iv = 0, armed = false;
    const done = () => { if (fired) return; fired = true; window.removeEventListener('keydown', kd, true); clearInterval(iv); fn(); };
    const kd = (e) => { if (['Space', 'KeyE', 'Enter'].includes(e.code)) { e.stopPropagation(); e.preventDefault(); done(); } };
    setTimeout(() => {
      o.onclick = done; window.addEventListener('keydown', kd, true);
      // gamepad / touch: wait for a release first so the press that opened it does not close it
      iv = setInterval(() => { const h = G.input.held('interact') || G.input.held('action'); if (!h) armed = true; else if (armed) done(); }, 50);
    }, delay);
  }
  function letter(text) {
    overlayBusy++;
    return new Promise((res) => {
      const o = el('div', 'letter-wrap', `<div class="letter"><pre>${esc(text)}</pre><div class="l-next">클릭하거나 E를 눌러 계속 ▼</div></div>`);
      root.appendChild(o);
      fadeEl.style.opacity = 1;
      onConfirm(o, 600, () => { o.classList.add('out'); setTimeout(() => { o.remove(); overlayBusy--; res(); }, 600); });
    });
  }
  function credits() {
    overlayBusy++;
    return new Promise((res) => {
      const S = G.state;
      const o = el('div', 'credits', `<div class="roll">
        <h1>Fantasy Store</h1><h2>황혼상점</h2><br>
        <p>낮에는 용사에게, 밤에는 마왕의 백성에게.</p><p>그리고 이제는, 황혼 무렵 모두에게.</p><br>
        <h3>— ${esc(S.name)}의 기록 —</h3>
        <p>영업 일수 ${S.day}일</p><p>판매한 물건 ${S.stats.sold}개</p><p>벌어들인 돈 ${S.stats.earned.toLocaleString()} G</p><p>찾아온 손님 ${S.stats.customers}명</p><p>쓰러뜨린 마물 ${S.stats.kills}마리</p><br>
        <h3>함께한 이들</h3><p>모카 · 레아 · 브람 · 엘린</p><p>고르 · 닉스 · 바르그</p><p>그리고 미라 할머니</p><br>
        <h3>Font</h3><p>Galmuri by Lee Minseo (SIL OFL 1.1)</p><br>
        <p class="thx">Thank you for playing!</p><p class="small">게임은 계속됩니다 — 황혼 시장을 열어 보세요.</p></div><div class="l-next">클릭하거나 E를 눌러 계속</div>`);
      root.appendChild(o);
      onConfirm(o, 4000, () => { o.remove(); overlayBusy--; res(); });
    });
  }

  // ------------------------------------------------------------
  //  Panels
  // ------------------------------------------------------------
  function top() { return panels[panels.length - 1]; }
  function openPanel(name, title, html, opts = {}) {
    const p = el('div', 'panel ' + (opts.cls || ''));
    p.innerHTML = `<div class="p-head"><span>${title}</span><button class="x">✕</button></div><div class="p-body">${html}</div>`;
    p.name = name;
    p.onClose = opts.onClose;
    p.querySelector('.x').onclick = () => closePanel(p);
    panelLayer.appendChild(p);
    panels.push(p);
    G.audio.sfx('uiOpen');
    return p;
  }
  function closePanel(p) {
    const i = panels.indexOf(p);
    if (i < 0) return;
    panels.splice(i, 1);
    p.remove();
    G.audio.sfx('uiClose');
    p.onClose && p.onClose();
    G.input.clear();
  }
  function closeTop() { if (panels.length) closePanel(top()); }
  function closeAll() { while (panels.length) closePanel(top()); }
  function refreshPanel(p, html) { p.querySelector('.p-body').innerHTML = html; }

  // ---------- bag ----------
  function openBag() {
    const p = openPanel('bag', '가방', '', { cls: 'wide' });
    let sel = null;
    const render = () => {
      const S = G.state;
      const list = G.inv.list();
      const grid = list.map((e) => `<button class="slot ${sel === e.key ? 'on' : ''}" data-k="${e.key}" title="${esc(itemName(e.id, e.q))}">${icon(e.id, e.q, e.n)}</button>`).join('') || '<div class="empty">가방이 비어 있다.</div>';
      let det = '<div class="empty">아이템을 선택하세요.</div>';
      if (sel && S.inv[sel]) {
        const { id, q } = G.inv.parse(sel); const it = G.D.items[id];
        const use = it.heal || it.stam ? `<button class="btn primary" data-use="${sel}">사용하기 (${[it.heal ? `HP+${it.heal}` : '', it.stam ? `기력+${it.stam}` : ''].filter(Boolean).join(' ')})</button>` : '';
        const wear = it.def ? `<button class="btn primary" data-wear="${sel}">착용하기 (방어 +${it.def + (q >= 3 ? 1 : 0)})</button>` : '';
        det = `<div class="det-head">${icon(id, q)}<div><b>${esc(itemName(id, q))}</b><small>${G.D.catName[it.cat]} · 기본가 ${it.value ? Math.round(it.value * G.QMULT[q]) + 'G' : '-'}${it.def ? ` · 방어 +${it.def + (q >= 3 ? 1 : 0)}` : ''}</small></div></div><p>${esc(it.desc)}</p>${tasteHint(id)}${use}${wear}`;
      }
      const tools = ['axe', 'pick', 'sword'].map((t) => `<div class="tool">${['🪓', '⛏', '🗡'][['axe', 'pick', 'sword'].indexOf(t)]} ${esc(G.D.tools[t][S.tools[t]])}</div>`).join('');
      const ek = G.equip.key(), eo = ek ? G.inv.parse(ek) : null;
      const worn = `<div class="tool">🛡 ${eo ? `${esc(itemName(eo.id, eo.q))} (방어 +${G.equip.def()}) <button class="btn small" data-unwear>벗기</button>` : '<span class="dim">방어구 없음 — 방어구를 골라 착용하자</span>'}</div>`;
      refreshPanel(p, `<div class="bag"><div class="grid">${grid}</div><div class="det">${det}<div class="tools"><b>도구 · 장비</b>${tools}${worn}</div><div class="gold big">${S.gold.toLocaleString()} G</div></div></div>`);
      p.querySelectorAll('.slot').forEach((b) => (b.onclick = () => { sel = b.dataset.k; G.audio.sfx('ui'); render(); }));
      const u = p.querySelector('[data-use]'); if (u) u.onclick = () => { useItem(u.dataset.use); render(); };
      const wb = p.querySelector('[data-wear]'); if (wb) wb.onclick = () => { if (G.equip.wear(wb.dataset.wear)) { G.audio.sfx('buy'); toast(`${itemName(G.inv.parse(wb.dataset.wear).id, G.inv.parse(wb.dataset.wear).q)} 착용! 받는 피해 -${G.equip.def()}`, 'good'); sel = null; render(); updateHUD(); } };
      const ub = p.querySelector('[data-unwear]'); if (ub) ub.onclick = () => { G.equip.remove(); G.audio.sfx('ui'); render(); updateHUD(); };
    };
    render();
  }
  function tasteHint(id) {
    const it = G.D.items[id];
    if (!it.value || it.cat === 'mat') return '';
    const known = G.state.ledger[id];
    if (!known) return '<p class="hint">손님 반응 기록 없음 — 진열해서 반응을 살펴보자.</p>';
    return `<p class="hint">${ledgerLine(id, 'day')}<br>${ledgerLine(id, 'night')}</p>`;
  }
  function ledgerLine(id, f) {
    const L = G.state.ledger[id];
    const arr = L ? L[f] : [];
    const lab = f === 'day' ? '<span class="sun">☀ 낮</span>' : '<span class="moon">☾ 밤</span>';
    if (!arr || !arr.length) return `${lab} 기록 없음`;
    const m = { heart: 'heart', happy: 'happy', meh: 'meh', 'meh-no': 'meh', angry: 'angry' };
    return `${lab} ` + arr.map(([p, r]) => `<span class="lg">${bubble(m[r])}${p}G</span>`).join(' ');
  }
  function useItem(key) {
    const { id } = G.inv.parse(key);
    const it = G.D.items[id];
    const S = G.state;
    if (!it.heal && !it.stam) return false;
    G.inv.takeKey(key);
    S.hp = Math.min(S.maxHp, S.hp + (it.heal || 0));
    S.stam = Math.min(S.maxStam, S.stam + (it.stam || 0));
    G.audio.sfx(it.cat === 'food' ? 'eat' : 'magic');
    toast(`${G.josa(it.name, '을/를')} 사용했다.`, 'good');
    return true;
  }
  function quickHeal() {
    const S = G.state;
    const list = G.inv.list((it) => it.heal || it.stam);
    if (!list.length) { toast('사용할 회복 아이템이 없다.', 'warn'); return; }
    const needHp = S.hp < S.maxHp;
    list.sort((a, b) => (needHp ? (b.it.heal || 0) - (a.it.heal || 0) : (b.it.stam || 0) - (a.it.stam || 0)) || a.it.value - b.it.value);
    useItem(list[0].key);
  }

  // ---------- crafting ----------
  function openCraft(station) {
    const title = station === 'pot' ? '가마솥 — 요리 · 물약' : '작업대 — 제작';
    const p = openPanel('craft', title, '', { cls: 'wide' });
    let tab = 'make', sel = null;
    const render = () => {
      const S = G.state;
      const recs = G.D.recipes.filter((r) => r.station === station && (!r.unlock || S.flags[r.unlock]) && !(r.once && G.inv.count(r.out) > 0) && !(r.tool && S.tools[r.tool[0]] >= r.tool[1]));
      if (!sel || !recs.find((r) => r.id === sel)) sel = recs[0] && recs[0].id;
      const tabs = station === 'bench' ? `<div class="tabs"><button class="${tab === 'make' ? 'on' : ''}" data-tab="make">제작</button><button class="${tab === 'up' ? 'on' : ''}" data-tab="up">상점 개선</button><button class="${tab === 'decor' ? 'on' : ''}" data-tab="decor">꾸미기</button></div>` : '';
      if (tab === 'up') { renderUpgrades(p, tabs); return; }
      if (tab === 'decor') { G.decor.renderTab(p, tabs, (t) => { tab = t; render(); }); return; }
      const list = recs.map((r) => {
        const ok = G.inv.has(r.need);
        const id = r.out || r.id;
        const nm = r.name || G.D.items[r.out].name;
        return `<button class="rec ${sel === r.id ? 'on' : ''} ${ok ? '' : 'no'}" data-r="${r.id}">${icon(id)}<span>${esc(nm)}</span>${r.tool ? '<em>도구</em>' : ''}${r.once ? '<em class="k">중요</em>' : ''}</button>`;
      }).join('') || '<div class="empty">만들 수 있는 것이 없다.</div>';
      let det = '';
      const r = G.D.recipeById[sel];
      if (r) {
        const id = r.out || r.id, nm = r.name || G.D.items[r.out].name, desc = r.desc || G.D.items[r.out].desc;
        const needs = Object.entries(r.need).map(([k, n]) => { const have = G.inv.count(k); const w = have < n ? G.dex.where(k) : ''; return `<div class="need ${have >= n ? 'ok' : 'no'}">${icon(k)}<span>${esc(G.D.items[k].name)}${w ? `<small class="where">${esc(w)}</small>` : ''}</span><b>${have}/${n}</b></div>`; }).join('');
        const ok = G.inv.has(r.need);
        const it = r.out ? G.D.items[r.out] : null;
        const val = it && it.value ? `<small>기본가 ${it.value}G · ${G.D.catName[it.cat]}</small>` : '';
        det = `<div class="det-head">${icon(id)}<div><b>${esc(nm)}</b>${val}</div></div><p>${esc(desc)}</p><div class="needs">${needs}</div><p class="small">제작 시간: ${r.time}분</p>
          <div class="btns"><button class="btn primary" data-craft="1" ${ok ? '' : 'disabled'}>정성껏 만들기 (타이밍 미니게임)</button>${r.out && !r.once ? `<button class="btn" data-quick="1" ${ok ? '' : 'disabled'}>빠르게 만들기 ×${maxCraft(r)}</button>` : ''}</div>`;
      }
      refreshPanel(p, `${tabs}<div class="craft"><div class="recs">${list}</div><div class="det">${det}</div></div>`);
      p.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; render(); }));
      p.querySelectorAll('.rec').forEach((b) => (b.onclick = () => { sel = b.dataset.r; G.audio.sfx('ui'); render(); }));
      const cb = p.querySelector('[data-craft]');
      if (cb) cb.onclick = () => {
        const rr = G.D.recipeById[sel];
        if (rr.tool || rr.once) { doCraft(rr, 1); render(); return; }
        startMinigame(p, (q) => { doCraft(rr, q); render(); });
      };
      const qb = p.querySelector('[data-quick]');
      if (qb) qb.onclick = () => { const rr = G.D.recipeById[sel]; const n = maxCraft(rr); for (let i = 0; i < n; i++) doCraft(rr, 1, true); G.audio.sfx('craft'); toast(`${G.D.items[rr.out].name} ×${n} 완성!`, 'good'); render(); };
    };
    const renderUpgrades = (p, tabs) => {
      const S = G.state;
      const ups = G.D.upgrades.map((u) => {
        const owned = S.upgrades[u.id];
        const locked = (u.req && !S.upgrades[u.req]) || (u.flag && !S.flags[u.flag]);
        const ok = !owned && !locked && G.inv.has(u.need) && S.gold >= u.gold;
        const needs = Object.entries(u.need).map(([k, n]) => `<span class="need-s ${G.inv.count(k) >= n ? 'ok' : 'no'}" title="${esc(G.D.items[k].name)}">${icon(k)}${G.inv.count(k)}/${n}</span>`).join('');
        const miss = owned ? [] : Object.entries(u.need).filter(([k, n]) => G.inv.count(k) < n).map(([k]) => { const w = G.dex.where(k); return w ? `${G.D.items[k].name}: ${w}` : ''; }).filter(Boolean);
        return `<div class="up ${owned ? 'owned' : ''}"><div><b>${esc(u.name)}</b><p>${esc(u.desc)}${locked && u.flag ? ` <small style="color:var(--dim)">(${esc(u.flagName || '')} 건설 가능)</small>` : ''}</p><div class="needs-s">${needs}<span class="need-s ${S.gold >= u.gold ? 'ok' : 'no'}">${u.gold}G</span></div>${miss.length ? `<small class="where">${esc(miss.join(' / '))}</small>` : ''}</div>
          <button class="btn ${ok ? 'primary' : ''}" data-up="${u.id}" ${ok ? '' : 'disabled'}>${owned ? '완료' : locked ? '잠김' : '건설'}</button></div>`;
      }).join('');
      refreshPanel(p, `${tabs}<div class="ups">${ups}</div>`);
      p.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; render(); }));
      p.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => {
        const u = G.D.upgrades.find((x) => x.id === b.dataset.up);
        G.inv.takeAll(u.need); S.gold -= u.gold; S.upgrades[u.id] = true;
        G.audio.sfx('levelup'); banner('상점 개선 완료!', u.name);
        G.game.rebuildShop();
        render();
      }));
    };
    render();
  }
  function maxCraft(r) { let n = 99; for (const k in r.need) n = Math.min(n, Math.floor(G.inv.count(k) / r.need[k])); return Math.max(0, Math.min(n, 10)); }
  function doCraft(r, q, silent) {
    const S = G.state;
    if (!G.inv.has(r.need)) return;
    G.inv.takeAll(r.need);
    G.game.advanceTime((silent ? r.time * 0.6 : r.time) * (S.upgrades.cauldron2 ? 0.6 : 1));
    if (r.tool) {
      S.tools[r.tool[0]] = r.tool[1];
      G.audio.sfx('levelup'); banner('도구 제작!', r.name);
    } else {
      G.inv.add(r.out, r.n || 1, q);
      S.crafted[r.out] = (S.crafted[r.out] || 0) + 1;
      S.stats.crafted++;
      if (!silent) { G.audio.sfx(q === 3 ? 'perfect' : q === 2 ? 'good' : 'craft'); toast(`${itemName(r.out, q)} 완성!`, 'good'); }
    }
    G.bus.emit('crafted', r.out || r.id, q);
  }
  // timing minigame
  let minigame = null;
  function startMinigame(p, cb) {
    const box = el('div', 'mini', `<div class="m-title">타이밍에 맞춰 멈추세요! <small>(Space / 클릭)</small></div><div class="m-bar"><i class="z1"></i><i class="z2"></i><i class="z3"></i><b class="cur"></b></div><div class="m-res"></div>`);
    p.querySelector('.p-body').appendChild(box);
    const bar = box.querySelector('.m-bar'), cur = box.querySelector('.cur');
    const W = 300;
    const center = 0.3 + Math.random() * 0.4;
    const z2w = 0.22, z3w = 0.07;
    box.querySelector('.z2').style.cssText = `left:${(center - z2w / 2) * 100}%;width:${z2w * 100}%`;
    box.querySelector('.z3').style.cssText = `left:${(center - z3w / 2) * 100}%;width:${z3w * 100}%`;
    let t = 0, dir = 1, pos = 0, raf, last = performance.now();
    const speed = 0.9 + Math.random() * 0.3;
    const loop = (now) => {
      const dt = (now - last) / 1000; last = now;
      pos += dir * speed * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
      cur.style.left = pos * 100 + '%';
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    minigame = {
      stop() {
        cancelAnimationFrame(raf);
        const d = Math.abs(pos - center);
        const q = d <= z3w / 2 ? 3 : d <= z2w / 2 ? 2 : 1;
        box.querySelector('.m-res').innerHTML = q === 3 ? '<span class="q3">★★★ 완벽해!</span>' : q === 2 ? '<span class="q2">★★ 좋아!</span>' : '<span>★ 평범하게 완성.</span>';
        minigame = null;
        setTimeout(() => { box.remove(); cb(q); }, 650);
      },
    };
    bar.onclick = () => minigame && minigame.stop();
    box.onclick = () => minigame && minigame.stop();
  }

  // today's market + set hints for the display panel
  function marketNote(id, idx) {
    const it = G.D.items[id]; if (!it) return '';
    const bits = [];
    for (const f of ['day', 'night']) { const n = G.shop.soldToday(id, f); if (n >= 2) { const m = G.shop.satMult(id, f); bits.push(`${f === 'day' ? '☀' : '☾'} 오늘 ${n}개 팔림${m < 1 ? ` · 시세 −${Math.round((1 - m) * 100)}%` : ' · 더 팔면 시세가 내려가요'}`); } }
    const sets = G.shop.SETS.filter((s) => s.a === it.cat || s.b === it.cat).map((s) => `${s.name}(${G.D.catName[s.a]}+${G.D.catName[s.b]})`);
    const now = G.shop.setsAt(idx);
    if (now.length) bits.push(`<b style="color:#ffd890">✦ ${now.join(', ')} 진열 중 — 함께 팔리면 +5%</b>`);
    else if (sets.length) bits.push(`옆 진열대에 두면 함께 팔리는 세트: ${sets.join(' / ')}`);
    return bits.length ? `<div class="hint small">${bits.join('<br>')}</div>` : '';
  }
  // ---------- display / pricing ----------
  function openDisplay(idx) {
    const S = G.state;
    const p = openPanel('display', `진열대 ${idx + 1}`, '', { cls: 'wide' });
    let pick = null, price = 0;
    const faction = () => G.shop.session ? G.shop.session.faction : (G.time.isNightSide() || G.time.abs() >= 18 * 60 ? 'night' : 'day');
    const render = () => {
      const d = S.displays[idx];
      if (d && !pick) {
        const { id, q } = G.inv.parse(d.key);
        refreshPanel(p, `<div class="disp"><div class="det-head">${icon(id, q)}<div><b>${esc(itemName(id, q))}</b><small>현재 가격 ${d.price}G</small></div></div>
          ${priceEditor(id, q, d.price)}${marketNote(id, idx)}
          <div class="btns"><button class="btn primary" data-set>가격 변경</button><button class="btn" data-back>회수하기</button></div></div>`);
        price = d.price;
        bindPrice(p, id, q);
        p.querySelector('[data-set]').onclick = () => { d.price = price; G.audio.sfx('coin'); closePanel(p); };
        p.querySelector('[data-back]').onclick = () => { G.inv.add(id, 1, q); S.displays[idx] = null; G.audio.sfx('ui'); closePanel(p); };
        return;
      }
      if (!pick) {
        const list = G.inv.list((it) => it.cat !== 'quest' && it.value > 0);
        const grid = list.map((e) => `<button class="slot" data-k="${e.key}" title="${esc(itemName(e.id, e.q))}">${icon(e.id, e.q, e.n)}</button>`).join('') || '<div class="empty">진열할 물건이 없다. 재료를 모아 제작해 보자!</div>';
        refreshPanel(p, `<p class="small">진열할 물건을 고르세요. ${faction() === 'night' ? '<span class="moon">☾ 밤 손님</span>' : '<span class="sun">☀ 낮 손님</span>'}의 취향을 생각해 보자.</p><div class="grid">${grid}</div>`);
        p.querySelectorAll('.slot').forEach((b) => (b.onclick = () => {
          pick = b.dataset.k; const { id, q } = G.inv.parse(pick);
          const L = S.ledger[id], f = faction() === 'twilight' ? 'day' : faction();
          const good = L && L[f] && L[f].filter((e) => e[1] === 'happy' || e[1] === 'heart').map((e) => e[0]);
          price = good && good.length ? Math.round(Math.max(...good) * G.QMULT[q]) : G.shop.suggestPrice(id, q);
          G.audio.sfx('ui'); render();
        }));
        return;
      }
      const { id, q } = G.inv.parse(pick);
      refreshPanel(p, `<div class="disp"><div class="det-head">${icon(id, q)}<div><b>${esc(itemName(id, q))}</b><small>보유 ${G.inv.countKey(pick)}개</small></div></div>
        ${priceEditor(id, q, price)}
        <div class="btns"><button class="btn primary" data-place>진열하기</button><button class="btn" data-cancel>다른 물건</button></div></div>`);
      bindPrice(p, id, q);
      p.querySelector('[data-place]').onclick = () => {
        if (!S.inv[pick]) return;
        G.inv.takeKey(pick); S.displays[idx] = { key: pick, price };
        G.audio.sfx('coin'); closePanel(p);
        // auto-open next empty pedestal hint
      };
      p.querySelector('[data-cancel]').onclick = () => { pick = null; render(); };
    };
    function priceEditor(id, q, pr) {
      const it = G.D.items[id];
      return `<div class="price"><button data-d="-10">-10</button><button data-d="-1">-1</button><b class="pv">${pr}G</b><button data-d="1">+1</button><button data-d="10">+10</button></div>
        <p class="small">기본가 ${Math.round(it.value * G.QMULT[q])}G ${q > 1 ? `(품질 ×${G.QMULT[q]})` : ''}</p>
        <div class="hint">${ledgerLine(id, 'day')}<br>${ledgerLine(id, 'night')}</div>${marketNote(id, idx)}`;
    }
    function bindPrice(p) {
      p.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { price = Math.max(1, price + +b.dataset.d); p.querySelector('.pv').textContent = price + 'G'; G.audio.sfx('blip'); }));
    }
    render();
  }

  // ---------- request board ----------
  function openBoard() {
    G.story.refreshBoard();
    const p = openPanel('board', '의뢰 게시판 — 해와 달의 게시판', '', { cls: 'wide' });
    const render = () => {
      const S = G.state;
      const col = (f) => S.board[f].filter((b) => !b.done).map((b) => {
        const have = G.inv.count(b.item);
        const ok = have >= b.n;
        return `<div class="breq ${f}"><div class="bi">${icon(b.item, 1, b.n)}</div><div class="bt"><b>${esc(G.D.items[b.item].name)} ×${b.n}</b><small>${esc(b.from)} · ${b.expires - S.day + 1}일 남음</small><small>보상 ${b.reward}G · 명성 +${b.rep}</small></div><button class="btn ${ok ? 'primary' : ''}" data-b="${b.uid}" ${ok ? '' : 'disabled'}>${ok ? '납품' : `${have}/${b.n}`}</button></div>`;
      }).join('') || '<div class="empty">지금은 의뢰가 없다.</div>';
      refreshPanel(p, `<div class="board"><div><h3 class="sun">☀ 낮의 의뢰</h3>${col('day')}</div><div><h3 class="moon">☾ 밤의 의뢰</h3>${col('night')}</div></div><p class="small center">의뢰는 이틀마다 갱신됩니다. 납품한 물건은 게시판의 마법으로 의뢰인에게 전달된다.</p>`);
      p.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => {
        const f = ['day', 'night'].find((ff) => S.board[ff].some((x) => x.uid === b.dataset.b));
        const q = S.board[f].find((x) => x.uid === b.dataset.b);
        G.inv.take(q.item, q.n); q.done = true; S.gold += q.reward; G.rep.add(f, q.rep);
        S.board.done++;
        G.audio.sfx('buy'); toast(`의뢰 완료! +${q.reward}G`, 'good');
        render();
      }));
    };
    render();
  }

  // how to get something a request asks for: the recipe if it is still locked, else where its materials are
  function sourceHint(id) {
    const S = G.state, it = G.D.items[id]; if (!it) return '';
    const rec = G.D.recipes.find((r) => r.out === id);
    if (rec) {
      if (rec.unlock && !S.flags[rec.unlock]) {
        const scroll = G.D.peddler.scrolls.find((x) => x.flag === rec.unlock);
        return `${it.name}: 제작법 필요${scroll ? ` — 장날 토토의 노점 (${scroll.price}G)` : ''}`;
      }
      return `${it.name}: ${rec.station === 'pot' ? '가마솥' : '작업대'}에서 제작`;
    }
    const w = G.dex.where(id); return w ? `${it.name}: ${w}` : '';
  }
  // ---------- quest log ----------
  function openQuest() {
    const S = G.state;
    const act = G.story.activeRequests().map((r) => {
      const n = G.D.npcs[r.npc];
      const needs = r.special === 'flag' ? `<small>${S.flags[r.needFlag] ? '✔ 완료 — 의뢰인에게 알리자' : '특별 의뢰 — 직접 해결하자'}</small>` : r.special ? '<small>특별 의뢰 — 편지를 전하자</small>' : Object.entries(r.need).map(([k, v]) => `<span class="need-s ${G.inv.count(k) >= v ? 'ok' : 'no'}">${icon(k)}${G.inv.count(k)}/${v}</span>`).join('');
      const hint = r.special ? '' : Object.entries(r.need).filter(([k, v]) => G.inv.count(k) < v).map(([k]) => sourceHint(k)).filter(Boolean).join(' / ');
      return `<div class="qreq"><img class="mini-port" src="${G.story.portrait(r.npc)}"><div><b>${esc(r.title)}</b><small>${esc(n.name)} (${n.faction === 'day' ? '낮에 방문' : n.faction === 'night' ? '밤에 방문' : '장날 갈림길 노점'})</small><div class="needs-s">${needs}</div>${hint ? `<small class="where">${esc(hint)}</small>` : ''}</div></div>`;
    }).join('') || '<div class="empty">진행 중인 의뢰가 없다.</div>';
    const npcs = Object.entries(G.D.npcs).map(([id, n]) => {
      if (!S.met[id]) return `<div class="npc unk"><span class="mini-port q">?</span><div><b>???</b><small>${n.faction === 'day' ? '☀ 낮의 손님' : n.faction === 'night' ? '☾ 밤의 손님' : '⚖ 떠돌이 손님'}</small></div></div>`;
      const a = G.story.aff(id);
      const hearts = '♥'.repeat(Math.ceil(a / 2)) + '♡'.repeat(5 - Math.ceil(a / 2));
      return `<div class="npc"><img class="mini-port" src="${G.story.portrait(id)}"><div><b>${esc(n.name)}</b> <small>${esc(n.title)}</small><span class="hearts">${hearts}</span></div></div>`;
    }).join('');
    const qp = openPanel('quest', '일지', `<div class="quest"><div><h3>메인 목표</h3><p class="mainq">${esc(G.story.objective())}</p><h3>진행 중인 의뢰</h3>${act}</div><div><h3>인연</h3><div class="npcs">${npcs}</div>
      <h3>상점</h3><p>등급: <b>${G.D.ranks[G.rep.rank()].name}</b></p><p><span class="sun">☀ 낮의 명성 ${Math.floor(S.rep.day)}</span> · <span class="moon">☾ 밤의 명성 ${Math.floor(S.rep.night)}</span></p><p class="small">오늘의 소식: ${esc(G.D.trends[S.trend].text)}</p>${G.D.events[S.event] ? `<p class="small">${G.D.events[S.event].icon} 오늘의 행사: <b>${esc(G.D.events[S.event].name)}</b> — ${esc(G.D.events[S.event].desc)}</p>` : ''}
      <h3>도감</h3><p>발견 <b>${G.dex.progress().got}</b> / ${G.dex.progress().total} <button class="btn small" data-dexopen>도감 열기 (Y)</button></p><h3>단골 손님</h3><p>${(S.regulars || []).length ? S.regulars.map((r) => `${r.f === 'day' ? '☀' : '☾'} ${esc(r.n)} <small style="color:#ff9ac0">${G.regTales.hearts(r)}</small>${r.fav && G.D.items[r.fav] ? ` <small style="color:var(--dim)">(${esc(G.D.items[r.fav].name)})</small>` : ''}${r.req && G.D.items[r.req.id] ? ` <b style="color:var(--edge)">— 부탁: ${esc(G.D.items[r.req.id].name)} ×${r.req.n} (${r.req.due}일까지, ${r.req.reward}G)</b>` : ''}`).join(' · ') : '<small style="color:var(--dim)">아직 없다. 손님을 기쁘게 하면 단골이 생긴다.</small>'}</p>${S.flags.ending_done ? `<h3>황혼 시장의 만남</h3><p><b>${G.meet.specialCount()}</b> / ${G.meet.PAIRS.length} — ${G.meet.PAIRS.map((m) => (S.meets || {})[m.id] ? esc(m.title) : '<small style="color:var(--dim)">???</small>').join(' · ')}</p>` : ''}<h3>업적</h3><p>달성 <b>${G.ach.progress().got}</b> / ${G.ach.progress().total} <button class="btn small" data-achopen>업적 보기</button></p></div></div>`, { cls: 'wide' });
    const db = qp.querySelector('[data-dexopen]'); if (db) db.onclick = () => G.dex.open();
    const ab = qp.querySelector('[data-achopen]'); if (ab) ab.onclick = () => G.ach.open();
  }

  // ---------- ledger ----------
  function openLedger() {
    const S = G.state;
    const ids = Object.keys(G.D.items).filter((id) => G.D.items[id].cat !== 'mat' && G.D.items[id].cat !== 'quest' && (S.ledger[id] || S.crafted[id]));
    const rows = ids.map((id) => `<div class="lrow">${icon(id)}<div><b>${esc(G.D.items[id].name)}</b> <small>기본가 ${G.D.items[id].value}G</small><div class="hint">${ledgerLine(id, 'day')}<br>${ledgerLine(id, 'night')}</div></div></div>`).join('') || '<div class="empty">아직 기록이 없다. 물건을 진열하면 손님 반응이 자동으로 기록된다.</div>';
    openPanel('ledger', '상점 장부 — 손님 반응 기록', `<p class="small">${bubble('heart')}너무 싸다 ${bubble('happy')}적당하다 ${bubble('meh')}조금 비싸다 ${bubble('angry')}바가지! (가격은 ★1 기준)</p><div class="ledger">${rows}</div>`, { cls: 'wide' });
  }

  // ---------- NPC dialogue (inside dialog box) ----------
  // each named character answers in their own voice (Elin is polite, Bram and Varg are old-fashioned, …)
  const VOICE = {
    lea: { again: '또 할 얘기 있어?', accept: '고마워! 기다리고 있을게!', love: '이건...! 내가 제일 좋아하는 거야! 정말 고마워!', like: '오, 이거 좋아해. 고마워!', meh: '선물? 헤헤, 마음만은 고맙게 받을게.' },
    bram: { again: '더 할 말이 있나?', accept: '고맙네. 기다리고 있겠네.', love: '허…! 내가 아끼는 것을 어찌 알았나. 고맙네.', like: '좋은 물건이군. 잘 받겠네.', meh: '…선물인가. 마음은 고맙게 받지.' },
    elin: { again: '또 하실 말씀이 있으세요?', accept: '감사합니다! 기다리고 있을게요.', love: '어머, 이건…! 제가 정말 좋아하는 거예요! 감사해요!', like: '와, 좋아하는 거예요. 감사합니다!', meh: '저한테요? 마음만은 감사히 받을게요.' },
    gor: { again: '또 할 얘기 있어? 으하하.', accept: '고마워! 기다리고 있을게, 으하하!', love: '우와아! 이거 내가 제일 좋아하는 거야! 고마워!', like: '오, 이거 좋아! 고마워!', meh: '선물? 으하하, 마음만은 듬뿍 받을게!' },
    nyx: { again: '…또 할 얘기 있어?', accept: '…응. 기다릴게.', love: '…! 이거, 제일 좋아하는 거야. …고마워.', like: '…좋아. 고마워.', meh: '…선물? …고마워.' },
    varg: { again: '더 할 말이 있나.', accept: '고맙다. 기다리겠다.', love: '…이건. 내가 가장 아끼는 것이군. 고맙다.', like: '좋은 것이군. 받아 두지.', meh: '…마음은 받겠다.' },
    toto: { again: '또 볼일 있어? 헤헤.', accept: '고마워! 기다리고 있을게, 헤헤.', love: '우와, 이거 내가 제일 좋아하는 거! 장사꾼 마음을 아는구나!', like: '오, 좋은 물건이네. 고마워!', meh: '선물? 헤헤, 장사꾼은 마음도 장부에 적어 둔다고.' },
  };
  const voice = (id, k) => (VOICE[id] || VOICE.lea)[k];
  async function npcDialog(id, onClose) {
    const S = G.state, n = G.D.npcs[id];
    G.cutscene.active = true;
    if (!S.met[id] || S.flags['visit_' + id]) {
      if (!S.met[id]) await G.story.meet(id);
      S.flags['visit_' + id] = false;
    }
    let first = true;
    for (;;) {
      if (await G.hearts.check(id)) { first = false; continue; }
      const tier = G.story.aff(id) >= 8 ? 2 : G.story.aff(id) >= 4 ? 1 : 0;
      const talkLines = n.talkLate && tier >= 1 && S.flags.raid_done ? n.talkLate : n.talk[tier];
      const greet = first ? talkLines[Math.floor(Math.random() * talkLines.length)] : voice(id, 'again');
      first = false;
      const avail = G.story.availableRequest(id);
      const deliverable = G.story.activeRequests(id).filter(G.story.canDeliver);
      const opts = [];
      if (n.faction === 'peddler') opts.push({ k: 'trade', label: '🛒 거래하기' });
      opts.push({ k: 'talk', label: S.talked && S.talked[id] === S.day ? '대화하기' : '대화하기 (호감도↑)' });
      opts.push({ k: 'gift', label: S.gifted && S.gifted[id] === S.day ? '선물하기 (오늘은 이미 줬다)' : '선물하기', disabled: S.gifted && S.gifted[id] === S.day });
      if (id === 'bram' && G.inv.count('letter_varg')) opts.push({ k: 'letter', label: '✉ 바르그의 편지를 전한다' });
      if (id === 'varg' && G.inv.count('letter_bram')) opts.push({ k: 'letter', label: '✉ 브람의 답장을 전한다' });
      for (const r of deliverable) opts.push({ k: 'deliver', r, label: `✔ 의뢰 전달: ${r.title}` });
      if (avail) opts.push({ k: 'offer', r: avail, label: `❗ 새 의뢰: ${avail.title}` });
      opts.push({ k: 'bye', label: '작별 인사' });
      await G.ui.say(id, G.story.fmt(greet));
      const pickI = await new Promise((res) => choice(`${n.name} (${n.title}) — 호감도 ${'♥'.repeat(Math.ceil(G.story.aff(id) / 2))}`, opts.map((o, i) => ({ label: o.label, disabled: o.disabled, fn: () => res(i) })), true));
      const o = opts[pickI];
      if (o.k === 'bye') break;
      if (o.k === 'talk') {
        const lines = talkLines;
        await G.ui.say(id, G.story.fmt(lines[Math.floor(Math.random() * lines.length)]));
        S.talked = S.talked || {};
        if (S.talked[id] !== S.day) { S.talked[id] = S.day; G.story.addAff(id, 1); G.audio.sfx('heart'); toast(`${n.name}의 호감도가 올랐다.`, 'good'); }
      } else if (o.k === 'gift') {
        hideDialog();
        const key = await pickItem(`${n.name}에게 줄 선물`, (it) => it.cat !== 'quest');
        if (key) {
          const { id: gid } = G.inv.parse(key);
          G.inv.takeKey(key);
          S.gifted = S.gifted || {}; S.gifted[id] = S.day;
          const lv = n.gifts.love.includes(gid) ? 3 : n.gifts.like.includes(gid) ? 2 : 1;
          G.story.addAff(id, lv);
          G.audio.sfx('heart');
          await G.ui.say(id, voice(id, lv === 3 ? 'love' : lv === 2 ? 'like' : 'meh'));
        }
      } else if (o.k === 'trade') {
        hideDialog();
        await G.ext.openTrade();
      } else if (o.k === 'letter') {
        await G.story.letterScene(id);
      } else if (o.k === 'deliver') {
        await G.story.deliver(o.r);
      } else if (o.k === 'offer') {
        for (const t of o.r.offer) await G.ui.say(id, G.story.fmt(t));
        const ok = await new Promise((res) => choice(`의뢰: 「${o.r.title}」 ${o.r.special ? '' : '— ' + Object.entries(o.r.need).map(([k, v]) => `${G.D.items[k].name}×${v}`).join(', ')}${o.r.reward.gold ? ` · 보상 ${o.r.reward.gold}G` : ''}`, [{ label: '맡겨 주세요!', fn: () => res(true) }, { label: '조금 생각해 볼게요', fn: () => res(false) }], true));
        if (ok) {
          G.story.accept(o.r); await G.ui.say(id, voice(id, 'accept'));
          // a request for something we cannot make yet: say where the recipe is
          if (!o.r.special) for (const k of Object.keys(o.r.need)) { const h = sourceHint(k); if (h.includes('제작법 필요')) toast(h, 'info'); }
        }
      }
    }
    hideDialog();
    G.cutscene.active = false;
    G.input.clear();
    onClose && onClose();
  }
  function pickItem(title, filter) {
    return new Promise((res) => {
      let done = false;
      const p = openPanel('pick', title, '', { cls: 'wide', onClose: () => { if (!done) res(null); } });
      const list = G.inv.list(filter);
      refreshPanel(p, `<div class="grid">${list.map((e) => `<button class="slot" data-k="${e.key}" title="${esc(itemName(e.id, e.q))}">${icon(e.id, e.q, e.n)}</button>`).join('') || '<div class="empty">줄 수 있는 것이 없다.</div>'}</div>`);
      p.querySelectorAll('.slot').forEach((b) => (b.onclick = () => { done = true; closePanel(p); res(b.dataset.k); }));
    });
  }

  // ---------- floor select ----------
  function floorSelect(kind, onPick) {
    const S = G.state;
    const deep = S.deepest[kind];
    const cps = kind === 'mine' ? [1, 3, 5] : S.flags.ending_done ? [1, 3, 6, 8, 11, 16] : [1, 3, 6, 8]; // checkpoints so the way to the heart is not one long march
    const opts = cps.filter((f) => f === 1 || deep >= f).map((f) => ({ label: `${f}층부터 시작`, fn: () => onPick(f) }));
    opts.push({ label: '그만둔다', fn: () => {} });
    choice(kind === 'mine' ? `수정 광산 (최고 도달: ${deep}층) — 어디로 내려갈까?` : `균열 유적 (최고 도달: ${deep}층) — 어디로 내려갈까?`, opts);
  }

  // ---------- summaries ----------
  function shopSummary(s, reason) {
    const p = openPanel('summary', '영업 종료', `<div class="sum">${reason ? `<p>${esc(reason)}</p>` : ''}<div class="sum-row"><span>판매</span><b>${s.sold}개</b></div><div class="sum-row"><span>매출</span><b class="gold">${s.earned.toLocaleString()} G</b></div><div class="sum-row"><span>명성</span><b>${s.rep >= 0 ? '+' : ''}${s.rep.toFixed(1)}</b></div><button class="btn primary" data-ok>확인</button></div>`);
    p.querySelector('[data-ok]').onclick = () => closePanel(p);
  }
  function daySummary(d) {
    return new Promise((res) => {
      const S = G.state;
      const tr = G.D.trends[S.trend];
      const p = openPanel('sleep', `${d.day}일차 결산`, `<div class="sum"><div class="sum-row"><span>오늘의 매출</span><b class="gold">${d.earned.toLocaleString()} G</b></div><div class="sum-row"><span>판매한 물건</span><b>${d.sold}개</b></div><div class="sum-row"><span>명성 변화</span><b>${d.rep >= 0 ? '+' : ''}${d.rep.toFixed(1)}</b></div>
        <hr><p class="news"><b>📰 내일의 소식</b><br>${esc(tr.text)}</p>${S.weather === 'rain' ? '<p class="small">🌧 내일은 비 예보. 손님이 조금 줄어든다.</p>' : ''}${G.D.events[S.event] ? `<p class="small">${G.D.events[S.event].icon} <b>${esc(G.D.events[S.event].name)}</b> — ${esc(G.D.events[S.event].desc)}</p>` : ''}<button class="btn primary" data-ok>다음 날로 <small>(Enter)</small></button></div>`, { onClose: () => { panelLayer.classList.remove('over'); res(); } });
      panelLayer.classList.add('over'); // above the sleep fade
      p.querySelector('[data-ok]').onclick = () => closePanel(p);
    });
  }

  // ---------- pause / settings ----------
  function pauseMenu() {
    const p = openPanel('menu', '메뉴', `<div class="menu">
      <button class="btn primary" data-a="resume">계속하기</button>
      <button class="btn" data-a="save">저장하기</button>
      <button class="btn" data-a="export">세이브 내보내기 / 가져오기</button>
      <button class="btn" data-a="settings">설정</button>
      <button class="btn" data-a="help">조작법 · 도움말</button>
      <button class="btn" data-a="title">타이틀로</button></div>`);
    p.querySelector('[data-a=resume]').onclick = () => closePanel(p);
    p.querySelector('[data-a=save]').onclick = () => { if (G.saveGame()) toast(`슬롯 ${G.slot}에 저장했습니다. (불러오면 가게에서 시작합니다)`, 'good'); closePanel(p); };
    p.querySelector('[data-a=export]').onclick = () => { G.saveGame(); exportPanel(); };
    p.querySelector('[data-a=settings]').onclick = () => settings();
    p.querySelector('[data-a=help]').onclick = () => help();
    p.querySelector('[data-a=title]').onclick = () => { closeAll(); G.game.toTitle(); };
  }
  // ---------- full screen ----------
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function goFullscreen() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req || fsEl()) return Promise.resolve(!!fsEl());
    let r;
    try { r = req.call(el, { navigationUI: 'hide' }); } catch (e) { return Promise.resolve(false); }
    return Promise.resolve(r).then(() => {
      try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ }
      return true;
    }).catch(() => false);
  }
  function exitFullscreen() { const ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex && fsEl()) try { ex.call(document); } catch (e) { /* ignore */ } }
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const fsHint = () => (isIOS() ? '아이폰은 Safari 공유 버튼 → 「홈 화면에 추가」로 열면 전체 화면으로 플레이할 수 있어요.' : '이 브라우저에서는 전체 화면을 쓸 수 없어요. 홈 화면에 추가해 보세요.');
  function settings() {
    const p = openPanel('settings', '설정', `<div class="settings"><label>배경음악 <input type="range" min="0" max="1" step="0.05" value="${G.audio.vol.music}" data-v="music"></label><label>효과음 <input type="range" min="0" max="1" step="0.05" value="${G.audio.vol.sfx}" data-v="sfx"></label><label><input type="checkbox" data-full> 전체 화면</label><label><input type="checkbox" data-o="shake"> 화면 흔들림 · 타격 멈춤</label><label><input type="checkbox" data-o="aim"> 공격 자동 조준 (가까운 적 쪽으로)</label><label><input type="checkbox" data-o="tellSound"> 적 공격 예고음</label><label><input type="checkbox" data-o="guide"> 목표 안내 화살표 · 조작 도움말</label><label><input type="checkbox" data-o="bigText"> 큰 글씨</label></div>`);
    p.querySelectorAll('[data-o]').forEach((c) => { c.checked = !!G.opts[c.dataset.o]; c.onchange = () => { G.opts[c.dataset.o] = c.checked; G.opts.save(); G.opts.apply(); }; });
    p.querySelectorAll('[data-v]').forEach((i) => (i.oninput = () => { G.audio.setVol(i.dataset.v, +i.value); if (i.dataset.v === 'sfx') G.audio.sfx('coin'); }));
    const f = p.querySelector('[data-full]'); f.checked = !!fsEl() || standalone();
    f.onchange = () => { if (f.checked) goFullscreen().then((ok) => { if (!ok && !standalone()) { f.checked = false; toast(fsHint(), 'warn'); } }); else exitFullscreen(); };
  }
  function help() {
    openPanel('help', '조작법 · 도움말', `<div class="help"><div><h3>조작</h3><p>이동 <kbd>WASD</kbd>/<kbd>방향키</kbd></p><p>채집 · 공격 <kbd>Space</kbd>/<kbd>J</kbd></p><p>상호작용 · 대화 <kbd>E</kbd></p><p>구르기 (무적 · 공격 후딜레이 취소) <kbd>Shift</kbd>/<kbd>K</kbd></p><p>공격 연타 → 3연속 베기. 적 머리 위 <b style="color:#ffd040">!</b>와 붉은 범위는 곧 공격한다는 신호 — 굴러서 피하자.</p><p>가방 <kbd>I</kbd> · 일지 <kbd>Q</kbd> · 도감 <kbd>Y</kbd> · 장부 <kbd>L</kbd></p><p>회복 아이템 사용 <kbd>R</kbd> · 메뉴 <kbd>Esc</kbd></p><p>가게 꾸미기 (가게 안, 영업 외) <kbd>B</kbd></p><p>게임패드 지원 (A 행동 · B 구르기 · X 상호작용)</p></div>
      <div><h3>상점 운영</h3><p>• 진열대에 물건과 가격을 정해 올려 두고, 계산대에서 장사를 연다.</p><p>• <span class="sun">낮(08~18시)</span>엔 인간, <span class="moon">밤(20~02시)</span>엔 마족 손님이 온다. 같은 물건도 취향에 따라 값어치가 다르다!</p><p>• 손님 머리 위 반응으로 가격이 적절한지 알 수 있다. 장부(L)에 기록된다.</p><p>• 계산대에 줄 선 손님은 E로 계산해 주자. 너무 기다리게 하면 화를 낸다.</p><p>• 밤엔 임프 도둑이 나타난다. 붙잡자!</p><p>• 새벽 2시 전에 침대에서 자야 한다.</p><p>• 낚싯대가 생기면 물가를 바라보고 <kbd>E</kbd>로 낚시. 누르고 있으면 초록 구간이 오른쪽으로 움직인다.</p><p>• 장날엔 떠돌이 행상인 토토가 노점에 온다. 기사단 원정일 · 붉은 달 · 유성우 같은 행사도 놓치지 말자.</p><p>• 작업대 「꾸미기」 탭에서 가구를 만들고 <kbd>B</kbd>로 배치하자. 낮 취향 · 밤 취향 · 황혼 가구의 균형이 손님의 기분을 바꾼다.</p></div></div>`, { cls: 'wide' });
  }

  // ---------- title & new game ----------
  function fmtPlay(sec) { const m = Math.floor((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; }
  function title() {
    showHUD(false);
    closeAll(); hideDialog();
    toasts.innerHTML = ''; hint(null);
    const has = G.hasSave();
    const o = el('div', 'title-screen', `<div class="logo"><div class="l1">Fantasy Store</div><div class="l2">황 혼 상 점</div><div class="l3">낮에는 용사에게, 밤에는 마왕의 백성에게</div></div>
      <div class="t-menu">${has ? '<button class="btn primary" data-a="cont">이어하기</button>' : ''}<button class="btn ${has ? '' : 'primary'}" data-a="new">새로운 이야기</button><button class="btn" data-a="imp">세이브 가져오기</button><button class="btn" data-a="set">설정</button></div><div class="t-foot">v2.5 · 마우스/키보드/게임패드/터치</div>`);
    root.appendChild(o);
    overlayBusy++;
    const leave = () => { o.remove(); overlayBusy--; };
    o.querySelector('[data-a=new]').onclick = () => {
      G.audio.init();
      slotPicker('new', (slot) => nameInput((name) => { leave(); G.game.newGame(name, slot); }));
    };
    const c = o.querySelector('[data-a=cont]');
    if (c) c.onclick = () => { G.audio.init(); slotPicker('load', (slot) => { leave(); G.game.continueGame(slot); }); };
    o.querySelector('[data-a=imp]').onclick = () => { G.audio.init(); importPanel((st) => slotPicker('import', (slot) => { leave(); G.slot = slot; G.state = st; G.saveGame(); G.game.continueGame(slot); })); };
    o.querySelector('[data-a=set]').onclick = () => { G.audio.init(); settings(); };
  }
  // mode: new | load | import
  function slotPicker(mode, onPick) {
    const head = { new: '어느 슬롯에서 새로 시작할까요?', load: '어느 이야기를 이어 갈까요?', import: '가져온 세이브를 어느 슬롯에 둘까요?' }[mode];
    const p = openPanel('slots', '세이브 슬롯', '', { cls: 'wide' });
    let armed = null; // slot waiting for overwrite / delete confirmation
    const render = () => {
      let html = `<p class="slothead">${head}</p><div class="svslots">`;
      for (let i = 1; i <= G.SLOTS; i++) {
        const inf = G.slotInfo(i);
        const desc = !inf ? '<span class="dim">빈 슬롯</span>' : inf.broken ? '<span class="bad">읽을 수 없는 세이브</span>'
          : `<b>${esc(inf.name)}</b> · ${inf.day}일차 · ${inf.gold.toLocaleString()} G<br><small>${inf.ending ? '엔딩 이후 · ' : ''}플레이 ${fmtPlay(inf.playTime)}</small>`;
        const canPick = mode === 'load' ? inf && !inf.broken : true;
        const needConfirm = mode !== 'load' && inf;
        const label = armed === 'pick' + i ? '덮어쓰기 확인' : mode === 'load' ? '불러오기' : inf ? '덮어쓰기' : '선택';
        html += `<div class="svslot"><span class="sn">${i}</span><div class="si">${desc}</div>
          <button class="btn ${armed === 'pick' + i ? 'danger' : 'primary'}" data-pick="${i}" ${canPick ? '' : 'disabled'} data-confirm="${needConfirm ? 1 : 0}">${label}</button>
          ${inf ? `<button class="btn small ${armed === 'del' + i ? 'danger' : ''}" data-del="${i}">${armed === 'del' + i ? '정말 지울까요?' : '지우기'}</button>` : ''}</div>`;
      }
      html += '</div>';
      refreshPanel(p, html);
      p.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => {
        const i = +b.dataset.pick;
        if (b.dataset.confirm === '1' && armed !== 'pick' + i) { armed = 'pick' + i; G.audio.sfx('ui'); render(); return; }
        closePanel(p); onPick(i);
      }));
      p.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
        const i = +b.dataset.del;
        if (armed !== 'del' + i) { armed = 'del' + i; G.audio.sfx('ui'); render(); return; }
        G.deleteSlot(i); armed = null; G.audio.sfx('break'); toast(`슬롯 ${i}을 지웠습니다.`, 'info');
        if (mode === 'load' && !G.hasSave()) { closePanel(p); G.game.toTitle(); return; }
        render();
      }));
    };
    render();
  }
  function importPanel(onOk) {
    const p = openPanel('import', '세이브 가져오기', '', { cls: 'wide' });
    refreshPanel(p, `<div class="ioside"><p>다른 기기에서 「세이브 내보내기」로 받은 코드(FS1:로 시작)를 붙여 넣으세요.</p>
      <textarea id="imp" rows="5" spellcheck="false" placeholder="FS1:..."></textarea><div class="iorow"><button class="btn primary" data-ok>가져오기</button><span class="iomsg"></span></div></div>`);
    p.querySelector('[data-ok]').onclick = () => {
      const st = G.importSave(p.querySelector('#imp').value);
      if (!st) { p.querySelector('.iomsg').textContent = '코드를 읽을 수 없어요. 처음부터 끝까지 빠짐없이 복사했는지 확인해 주세요.'; G.audio.sfx('fail'); return; }
      closePanel(p); onOk(st);
    };
  }
  function exportPanel() {
    let code = '';
    try { code = G.exportSave(); } catch (e) { code = ''; }
    const p = openPanel('export', '세이브 내보내기', '', { cls: 'wide' });
    refreshPanel(p, `<div class="ioside"><p>아래 코드를 복사해 두면 다른 브라우저나 기기에서 「세이브 가져오기」로 이어 할 수 있어요.</p>
      <textarea id="exp" rows="5" readonly spellcheck="false"></textarea><div class="iorow"><button class="btn primary" data-copy>복사하기</button><button class="btn" data-imp>다른 세이브 가져오기</button><span class="iomsg"></span></div></div>`);
    const ta = p.querySelector('#exp'); ta.value = code;
    ta.onclick = () => ta.select();
    p.querySelector('[data-copy]').onclick = async () => {
      ta.select();
      let ok = false;
      try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } }
      p.querySelector('.iomsg').textContent = ok ? '복사했어요!' : '자동 복사가 막혀 있어요. 선택된 코드를 직접 복사해 주세요 (Ctrl+C).';
    };
    p.querySelector('[data-imp]').onclick = () => importPanel((st) => {
      closeAll();
      G.state = st; G.saveGame(); G.game.continueGame(G.slot, st);
      toast('세이브를 가져왔습니다.', 'good');
    });
  }
  function nameInput(cb) {
    const p = openPanel('name', '상점 주인의 이름', `<div class="namein"><p>할머니의 가게를 물려받을 당신의 이름은?</p><input type="text" maxlength="8" value="리오" id="nm" autocomplete="off"><button class="btn primary">시작하기</button><small class="dim">최대 8자 · 기호 &lt; &gt; " ' 등은 쓸 수 없어요</small></div>`);
    const inp = p.querySelector('#nm'); inp.focus(); inp.select();
    const go = () => { const v = G.cleanName(inp.value); closePanel(p); cb(v); };
    p.querySelector('.primary').onclick = go;
  }
  // ---------- touch controls ----------
  function setupTouch() {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isTouch) return;
    const t = $('#touch');
    t.classList.remove('hidden');
    document.body.classList.add('touch');
    G.game && G.game.resize && G.game.resize();
    // phones: go full screen (and lock landscape) on the first tap; iPhone Safari can't, so explain once
    const firstTap = () => {
      document.removeEventListener('touchend', firstTap, true);
      if (standalone()) return;
      goFullscreen().then((ok) => { if (!ok && isIOS()) setTimeout(() => toast(fsHint(), 'quest'), 800); });
    };
    document.addEventListener('touchend', firstTap, true);
    const stick = $('#t-stick'), knob = stick.querySelector('i');
    let sid = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(sid); mv(e); });
    const mv = (e) => {
      if (e.pointerId !== sid) return;
      const dx = e.clientX - cx, dy = e.clientY - cy; const V = G.input.virtual;
      V.left = dx < -12; V.right = dx > 12; V.up = dy < -12; V.down = dy > 12;
      knob.style.transform = `translate(${G.U.clamp(dx, -30, 30)}px, ${G.U.clamp(dy, -30, 30)}px)`;
    };
    stick.addEventListener('pointermove', mv);
    const end = () => { sid = null; const V = G.input.virtual; V.left = V.right = V.up = V.down = false; knob.style.transform = ''; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    t.querySelectorAll('[data-a]').forEach((b) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); G.audio.init(); const a = b.dataset.a; G.input.virtualPressed[a] = true; if (dialogOpen && (a === 'action' || a === 'interact')) advance(); });
    });
  }

  return {
    init, layout, blocking, showHUD, updateHUD, hint, toast, pickupToast, banner, questUpdate, say, hideDialog, choice, fade, bigTitle, letter, credits,
    openPanel, closePanel, closeTop, closeAll, openBag, openCraft, openDisplay, openBoard, openQuest, openLedger, npcDialog, floorSelect, shopSummary, daySummary,
    pauseMenu, title, quickHeal, icon, iconURL, refreshPanel, get panelCount() { return panels.length; }, get dialogOpen() { return dialogOpen; },
  };
})();
