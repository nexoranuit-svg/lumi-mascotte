/* =====================================================================
   Lumi — logique du site de démonstration
   Langues, thème, navigation, démonstrations reliées au VRAI moteur de Lumi.
   Aucune requête réseau, aucune donnée de formulaire conservée.
   ===================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const DICT = window.LUMI_SITE_I18N;
  const LANGS = ['fr', 'en', 'ar'];
  const sysReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const L = () => window.Lumi;
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignoré */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* ignoré */ } },
  };
  const lang = () => (LANGS.includes(root.lang) ? root.lang : 'fr');
  const t = (k, p) => {
    let s = DICT[lang()][k] ?? DICT.fr[k] ?? k;
    if (p) for (const [a, b] of Object.entries(p)) s = s.replace(`{${a}}`, b);
    return s;
  };
  const noMotion = () => sysReduce.matches || root.classList.contains('no-motion');
  const smooth = () => (noMotion() ? 'auto' : 'smooth');

  /* ================================================================ */
  /*  Langues                                                         */
  /* ================================================================ */
  const renderers = []; // fonctions à rappeler à chaque changement de langue
  function applyLang(l, persist) {
    if (!LANGS.includes(l)) l = 'fr';
    root.lang = l; root.dir = l === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
    $$('[data-i18n-attr]').forEach((el) => el.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':'); el.setAttribute(attr.trim(), t(key.trim()));
    }));
    document.title = t('meta.title');
    $('meta[name="description"]').setAttribute('content', t('meta.desc'));
    $$('.langs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    if (persist) {
      store.set('lumi-site-lang', l);
      const u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null, '', u);
    }
    renderers.forEach((fn) => fn());
  }
  $$('.langs button').forEach((b) => b.addEventListener('click', () => applyLang(b.dataset.lang, true)));

  /* ================================================================ */
  /*  Thème                                                           */
  /* ================================================================ */
  const syncTheme = () => {
    L()?.setAttribute('theme', root.dataset.theme);
    $('meta[name="theme-color"]').content = root.dataset.theme === 'light' ? '#f6f4ef' : '#0a0b1d';
  };
  $('#theme').addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    store.set('lumi-site-theme', root.dataset.theme);
    syncTheme(); renderStore();
  });

  /* ================================================================ */
  /*  Navigation                                                      */
  /* ================================================================ */
  const nav = $('#nav'), links = $('#links'), burger = $('#burger');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 16);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const setBurger = (open) => {
    links.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', t(open ? 'nav.menuClose' : 'nav.menuOpen'));
  };
  burger.addEventListener('click', () => { const o = !links.classList.contains('open'); setBurger(o); if (o) links.querySelector('a').focus(); });
  links.addEventListener('click', (e) => { if (e.target.closest('a')) setBurger(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && links.classList.contains('open')) { setBurger(false); burger.focus(); } });
  document.addEventListener('click', (e) => { if (!e.target.closest('.nav-inner')) setBurger(false); });
  const spy = new IntersectionObserver((es) => es.forEach((en) => {
    if (en.isIntersecting) $$('.links a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach((s) => spy.observe(s));

  /* Apparition au défilement */
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: .1, rootMargin: '0px 0px -30px 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  /* Onglets accessibles (flèches, Début, Fin) — sens inversé en RTL */
  function tabs(list, onSelect) {
    const items = $$('[role="tab"]', list);
    const select = (tab, focus) => {
      items.forEach((x) => { const on = x === tab; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
      if (focus) tab.focus();
      onSelect(tab);
    };
    items.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (e) => {
        const rtl = root.dir === 'rtl';
        const map = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
        if (map[e.key]) { e.preventDefault(); select(items[(i + map[e.key] + items.length) % items.length], true); }
        if (e.key === 'Home') { e.preventDefault(); select(items[0], true); }
        if (e.key === 'End') { e.preventDefault(); select(items[items.length - 1], true); }
      });
    });
    return select;
  }

  /* ================================================================ */
  /*  HERO : état réel de Lumi + exemples de messages                 */
  /* ================================================================ */
  function renderStatus() {
    const lumi = L(); if (!lumi) return;
    const hidden = lumi.masked;
    $('#status').classList.toggle('off', hidden);
    $('#statusText').innerHTML = hidden ? t('hero.statusHidden') : `${t('hero.status')} <b>${t('mode.' + lumi.mode)}</b>`;
    $('#statusBtn').textContent = hidden ? t('hero.show') : t('hero.change');
  }
  $('#statusBtn').addEventListener('click', () => { const lumi = L(); if (lumi.masked) lumi.show(); else lumi.openSettings(); });
  renderers.push(renderStatus);

  const EXAMPLES = [{ k: 'ex1', mood: 'worried' }, { k: 'ex2', mood: 'helping' }, { k: 'ex3', mood: 'thinking', typing: true }, { k: 'ex4', mood: 'confused' }];
  const hero = $('#heroLumi'), bubble = $('#demoBubble'), dots = $('#demoDots');
  let exI = 0, exTimer, exPaused = false, heroVisible = true;
  EXAMPLES.forEach((_, i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.addEventListener('click', () => { showExample(i); restartCycle(); });
    dots.appendChild(b);
  });
  function showExample(i, instant) {
    exI = i;
    const ex = EXAMPLES[i];
    const paint = () => {
      $('#demoTag').textContent = t(ex.k + '.tag');
      $('#demoText').innerHTML = ex.typing ? '<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>' : t(ex.k + '.text');
      $('#demoWhy').textContent = t(ex.k + '.why');
      hero.setAttribute('mood', ex.mood);
      bubble.classList.remove('swap');
    };
    $$('button', dots).forEach((b, j) => { b.setAttribute('aria-current', String(j === i)); b.setAttribute('aria-label', `${t('hero.demoLabel')} ${j + 1}/${EXAMPLES.length}`); });
    if (instant || noMotion()) return paint();
    bubble.classList.add('swap'); setTimeout(paint, 280);
  }
  function restartCycle() {
    clearInterval(exTimer);
    if (noMotion()) return;
    exTimer = setInterval(() => { if (!exPaused && heroVisible && !document.hidden) showExample((exI + 1) % EXAMPLES.length); }, 5200);
  }
  $('.demo').addEventListener('pointerenter', () => (exPaused = true));
  $('.demo').addEventListener('pointerleave', () => (exPaused = false));
  $('.demo').addEventListener('focusin', () => (exPaused = true));
  $('.demo').addEventListener('focusout', () => (exPaused = false));
  new IntersectionObserver(([en]) => (heroVisible = en.isIntersecting)).observe($('.hero'));
  renderers.push(() => showExample(exI, true));
  hero.addEventListener('click', () => { hero.setAttribute('mood', 'happy'); hero.party?.(); });

  $('#startTour').addEventListener('click', () => L()?.startTour());
  $('#ctaTry').addEventListener('click', () => setTimeout(() => $('#prenom').focus({ preventScroll: true }), noMotion() ? 0 : 700));

  /* ================================================================ */
  /*  01 Découvrir : expressions                                      */
  /* ================================================================ */
  const moodLumi = $('#moodLumi');
  let currentMood = 'happy';
  function renderMood(m, fromUser) {
    currentMood = m;
    moodLumi.setAttribute('mood', m);
    $('#moodCaption').textContent = t(`mood.${m}.name`);
    const panel = $('#moodPanel');
    panel.setAttribute('aria-labelledby', 'mt-' + m);
    $('#moodName').textContent = t(`mood.${m}.name`);
    $('#moodWhen').textContent = t(`mood.${m}.when`);
    $('#moodDesc').textContent = t(`mood.${m}.desc`);
    panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
    if (fromUser) { L()?.mood(m, 3500); if (m === 'happy') moodLumi.party?.(); }
  }
  tabs($('#moodTabs'), (tab) => renderMood(tab.dataset.mood, true));
  renderers.push(() => renderMood(currentMood));

  /* ================================================================ */
  /*  02 + 03 : les 9 situations (tableau explicatif + console)       */
  /* ================================================================ */
  const SITS = [
    { k: 'sit1', force: 'rage' }, { k: 'sit2', force: 'hesit' }, { k: 'sit3', force: 'error' },
    { k: 'sit4', force: 'struggle' }, { k: 'sit5', force: 'perdu' }, { k: 'sit6', force: 'offline' },
    { k: 'sit7', force: 'retour' }, { k: 'sit8', force: 'dodo' }, { k: 'sit9', force: 'guide' },
    { k: 'sit10', force: 'talk' },
  ];
  const SIT_ICONS = ['click', 'hourglass', 'alert', 'form', 'compass', 'wifi', 'return', 'moon', 'bulb', 'mic'];
  const ico = (n) => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  function renderSits() {
    $('#sits').innerHTML = SITS.map((s, i) => `<article class="sit card glass">
      <div class="sit-top"><span class="ic-tile">${ico(SIT_ICONS[i])}</span><span class="num">${String(i + 1).padStart(2, '0')}</span></div>
      <h3>${t(s.k + '.t')}</h3>
      <dl><div><dt>${t('how.colSignal')}</dt><dd>${t(s.k + '.s')}</dd></div><div><dt>${t('how.colReact')}</dt><dd>${t(s.k + '.r')}</dd></div></dl>
      <button class="btn btn-glass btn-sm" data-force="${s.force}" aria-label="${t('how.test')} : ${t(s.k + '.t')}">${t('how.test')}<svg class="ico arr" aria-hidden="true"><use href="#i-arrow"/></svg></button>
    </article>`).join('');
    $('#scnList').innerHTML = SITS.map((s, i) => `<li><span class="num">${String(i + 1).padStart(2, '0')}</span>
      <span class="name">${t(s.k + '.t')}</span>
      <button class="btn btn-glass btn-sm" data-force="${s.force}" aria-label="${t('c.launch')} : ${t(s.k + '.t')}">${t('c.launch')}</button></li>`).join('');
  }
  function renderCompare() {
    const head = $('#compare .cmp-head').outerHTML;
    $('#compare').innerHTML = head + [1, 2, 3, 4, 5, 6, 7].map((i) => `<div class="cmp-row" role="row">
      <div role="cell"><span class="cmp-x" aria-hidden="true">${ico('x')}</span><span>${t(`cmp.r${i}o`)}</span></div>
      <div role="cell"><span class="cmp-v" aria-hidden="true">${ico('check')}</span><span>${t(`cmp.r${i}n`)}</span></div></div>`).join('');
    $$('#compare .cmp-head [data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  }
  function renderFaq() {
    const open = $$('#faqList details').map((d) => d.open);
    $('#faqList').innerHTML = [1, 2, 3, 4, 5, 6].map((i, j) => `<details class="glass"${open[j] ? ' open' : ''}>
      <summary><span>${t(`faq.q${i}`)}</span><span class="pm" aria-hidden="true">${ico('plus')}</span></summary><p>${t(`faq.a${i}`)}</p></details>`).join('');
  }
  renderers.push(renderCompare, renderFaq);
  renderers.push(renderSits);

  /* Console : onglets */
  const panels = { 'ct-scn': $('#cp-scn'), 'ct-ctrl': $('#cp-ctrl'), 'ct-log': $('#cp-log') };
  const selectConsoleTab = tabs($('#cTabs'), (tab) => {
    Object.entries(panels).forEach(([id, p]) => (p.hidden = id !== tab.id));
    if (tab.id === 'ct-log') { unseen = 0; renderLogBadge(); }
  });

  /* Scénarios : chaque bouton passe par le vrai moteur de Lumi */
  const deadZone = $('#deadZone');
  deadZone.addEventListener('pointerdown', () => { deadZone.classList.remove('pulse'); void deadZone.offsetWidth; deadZone.classList.add('pulse'); });
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-force]'); if (!b) return;
    const lumi = L(); if (!lumi) return;
    const f = b.dataset.force;
    if (lumi.tourState) lumi.endTour();
    lumi.closeAll();
    lumi.lastSpoke = 0; lumi.lastInput = 0; lumi.session.clear();
    const goField = (el, then) => { el.scrollIntoView({ block: 'center', behavior: smooth() }); setTimeout(then, noMotion() ? 50 : 500); };

    if (f === 'rage') {
      selectConsoleTab($('#ct-scn'));
      deadZone.scrollIntoView({ block: 'center', behavior: smooth() });
      setTimeout(() => {
        const r = deadZone.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        for (let i = 0; i < 4; i++) setTimeout(() => deadZone.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, clientX: x + i, clientY: y })), i * 90);
      }, noMotion() ? 50 : 500);
    }
    if (f === 'hesit') {
      const cp = $('#cp'), prev = lumi.getAttribute('hesitation');
      if (document.activeElement === cp) cp.blur();
      lumi.setAttribute('hesitation', '2000');
      goField(cp, () => { cp.focus({ preventScroll: true }); setTimeout(() => (prev ? lumi.setAttribute('hesitation', prev) : lumi.removeAttribute('hesitation')), 2600); });
    }
    if (f === 'error') {
      const em = $('#email');
      goField(em, () => { em.focus({ preventScroll: true }); setVal(em, 'marie.dupont'); setTimeout(() => em.blur(), 250); });
    }
    if (f === 'struggle') {
      const cp = $('#cp');
      goField(cp, () => {
        cp.focus({ preventScroll: true }); setVal(cp, '620'); setTimeout(() => cp.blur(), 200);
        setTimeout(() => { cp.focus({ preventScroll: true }); setVal(cp, '6200'); setTimeout(() => cp.blur(), 200); }, 1300);
      });
    }
    if (f === 'perdu') lumi.suggestLost('high');
    if (f === 'offline') window.dispatchEvent(new Event('offline'));
    if (f === 'retour') { lumi.leftAt = Date.now() - 120000; lumi.lastFormField = lumi.lastFormField || $('#email'); document.dispatchEvent(new Event('visibilitychange')); }
    if (f === 'dodo') { lumi.sleepGrace = Date.now() + 2500; lumi.mood('sleepy', 0); }
    if (f === 'guide') lumi.helpHere();
    if (f === 'talk') { lumi.openTalk(); setTimeout(() => lumi.ask(t('sit10.demo')), 500); }
  });

  function openTalkBtn() { const lumi = L(); if (!lumi) return; if (lumi.masked) lumi.show(); lumi.openTalk(); }
  /* Contrôle : synchronisé dans les deux sens avec les réglages de Lumi */
  function renderControls() {
    const lumi = L(); if (!lumi) return;
    $$('#modeSeg [role="radio"]').forEach((r) => { const on = r.dataset.mode === lumi.mode; r.setAttribute('aria-checked', String(on)); r.tabIndex = on ? 0 : -1; });
    $('#modeHint').textContent = t('c.modeHint.' + lumi.mode);
    $('#animSwitch').setAttribute('aria-checked', String(lumi.anim));
    $('#voiceSwitch').setAttribute('aria-checked', String(lumi.voice));
    $('#voiceSwitch').disabled = !('speechSynthesis' in window);
    $('#visBtn').textContent = t(lumi.masked ? 'c.show' : 'c.hide');
    root.classList.toggle('no-motion', !lumi.anim);
    renderPending();
  }
  function renderPending() {
    const n = L()?.pending.length || 0;
    $('#pendingTxt').textContent = t('c.pending', { n });
    const b = $('#pendingBadge'); b.hidden = !n; b.textContent = n;
  }
  const radios = $$('#modeSeg [role="radio"]');
  radios.forEach((r, i) => {
    r.addEventListener('click', () => L()?.setMode(r.dataset.mode));
    r.addEventListener('keydown', (e) => {
      const rtl = root.dir === 'rtl';
      const d = { ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = radios[(i + d + radios.length) % radios.length];
      L()?.setMode(n.dataset.mode); n.focus();
    });
  });
  $('#animSwitch').addEventListener('click', () => { const lumi = L(); lumi.setAnim(!lumi.anim); });
  $('#visBtn').addEventListener('click', () => { const lumi = L(); if (lumi.masked) lumi.show(); else lumi.hide(); });
  $('#recenterBtn').addEventListener('click', () => L()?.recenter());
  $('#voiceSwitch').addEventListener('click', () => { const lumi = L(); lumi.setVoice(!lumi.voice); });
  $('#talkBtn').addEventListener('click', openTalkBtn);
  $('#tourBtn2').addEventListener('click', () => L()?.startTour());
  renderers.push(renderControls);
  setInterval(renderPending, 1000);

  /* ================================================================ */
  /*  Journal + missions : alimentés par les événements de Lumi       */
  /* ================================================================ */
  const log = $('#log'), t0 = Date.now(), entries = [];
  let unseen = 0;
  const renderLogBadge = () => { const b = $('#logBadge'); b.hidden = !unseen; b.textContent = unseen; };
  function labelFor(id) {
    const base = id.split(':')[0];
    return DICT.fr['lbl.' + base] ? t('lbl.' + base) : id;
  }
  function lineText(e) {
    if (e.type === 'msg') return `${labelFor(e.id)}  ·  ${e.id}`;
    if (e.mode) return t(e.key, { m: t('mode.' + e.mode) }); // nom du mode dans la langue courante
    return t(e.key, e.p);
  }
  function renderLog() {
    if (!entries.length) { log.innerHTML = `<li class="empty">${t('log.empty')}</li>`; return; }
    log.innerHTML = '';
    entries.forEach((e) => {
      const li = document.createElement('li');
      li.innerHTML = `<time>${e.s}s</time><span class="lvl ${e.lvl}"></span><span class="msg"></span>`;
      li.querySelector('.lvl').textContent = e.lvl === 'sys' ? 'sys' : e.lvl;
      li.querySelector('.msg').textContent = lineText(e);
      log.appendChild(li);
    });
    log.scrollTop = log.scrollHeight;
  }
  function addLog(e) {
    e.s = ((Date.now() - t0) / 1000).toFixed(1).padStart(5, '0');
    entries.push(e); if (entries.length > 60) entries.shift();
    renderLog();
    if ($('#ct-log').getAttribute('aria-selected') !== 'true') { unseen++; renderLogBadge(); }
  }
  renderers.push(renderLog);

  const done = new Set();
  const complete = (k) => {
    if (done.has(k)) return; done.add(k);
    $(`.missions [data-mission="${k}"]`)?.classList.add('done');
    if (done.size === 4) addLog({ type: 'sys', lvl: 'sys', key: 'log.all' });
  };
  document.addEventListener('lumi:message', (e) => {
    const { id, prio, kind } = e.detail;
    if (id.startsWith('say:')) return;
    addLog({ type: 'msg', lvl: prio || 'user', id });
    if (id === 'err:email' || id === 'lutte:email') complete('email');
    if (id === 'aide:cp') complete('hesit');
    if (id === 'rage' && kind === 'disabled-form') complete('rage');
    if (id === 'submit-ok') complete('ok');
    renderPending();
  });
  document.addEventListener('lumi:deferred', (e) => addLog({ type: 'sys', lvl: 'sys', key: 'log.deferred', p: { id: e.detail.id } }));
  document.addEventListener('lumi:queued', (e) => { addLog({ type: 'sys', lvl: 'sys', key: 'log.queued', p: { id: e.detail.id } }); renderPending(); });
  document.addEventListener('lumi:mode', (e) => addLog({ type: 'sys', lvl: 'sys', key: 'log.mode', p: { m: '' }, mode: e.detail.mode }));
  document.addEventListener('lumi:visibility', (e) => addLog({ type: 'sys', lvl: 'sys', key: e.detail.hidden ? 'log.hidden' : 'log.shown' }));
  document.addEventListener('lumi:anim', (e) => addLog({ type: 'sys', lvl: 'sys', key: e.detail.anim ? 'log.animOn' : 'log.animOff' }));
  document.addEventListener('lumi:settings', () => { renderControls(); renderStatus(); renderStore(); });

  /* ================================================================ */
  /*  Formulaire                                                      */
  /* ================================================================ */
  const form = $('#signup'), submit = $('#submit');
  const fields = [...form.elements].filter((el) => el.willValidate);
  function refresh() {
    const ok = fields.filter((el) => el.validity.valid).length;
    submit.disabled = ok !== fields.length;
    const pct = Math.round((ok / fields.length) * 100);
    $('#progTxt').textContent = pct + '%';
    $('#progBar').style.width = pct + '%';
  }
  form.addEventListener('input', refresh); form.addEventListener('change', refresh); refresh();
  let strength = 0;
  const renderStrength = () => { $('#strength').dataset.s = strength; $('#strengthLabel').textContent = $('#mdp').value ? t('st.' + strength) : ''; };
  $('#mdp').addEventListener('input', (e) => {
    const v = e.target.value; let s = 0;
    if (v.length >= 6) s++;
    if (v.length >= 10) s++;
    if (/[^a-zA-Z]/.test(v) && /[a-zA-Z؀-ۿ]/.test(v)) s++;
    if (v.length >= 14 || (/[A-Z]/.test(v) && /\d/.test(v) && /[^\w]/.test(v))) s++;
    strength = v ? Math.max(1, s) : 0; renderStrength();
  });
  renderers.push(renderStrength);
  form.addEventListener('focusout', (e) => {
    const el = e.target;
    if (!el.matches?.('input') || el.validity.valid || !el.dataset.lumiTouched) return;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  });
  let sent = false;
  form.addEventListener('submit', (e) => {
    e.preventDefault(); // démonstration : rien n'est envoyé
    sent = true; $('#ok').classList.add('show'); submit.textContent = t('f.done');
  });
  renderers.push(() => { if (sent) submit.textContent = t('f.done'); });

  /* ================================================================ */
  /*  04 Confiance : preuves en direct                                */
  /* ================================================================ */
  // Compteur de requêtes réseau initiées par du code (fetch / XHR / beacon)
  let netCount = 0;
  const countNet = (list) => list.forEach((en) => { if (['fetch', 'xmlhttprequest', 'beacon'].includes(en.initiatorType)) netCount++; });
  try {
    countNet(performance.getEntriesByType('resource'));
    new PerformanceObserver((l) => { countNet(l.getEntries()); $('#netCount').textContent = netCount; }).observe({ type: 'resource', buffered: false });
  } catch { /* navigateur ancien */ }
  $('#netCount').textContent = netCount;

  const KEYS = [['lumi:v1', 'trust.key.lumi'], ['lumi-site-theme', 'trust.key.theme'], ['lumi-site-lang', 'trust.key.lang']];
  function renderStore() {
    const rows = KEYS.map(([k, desc]) => {
      const v = store.get(k); if (v == null) return '';
      let pretty = v; try { pretty = JSON.stringify(JSON.parse(v), null, 2); } catch { /* texte brut */ }
      const pre = document.createElement('pre'); pre.textContent = pretty;
      return `<div class="skey"><code>${k}</code><p>${t(desc)}</p>${pre.outerHTML}</div>`;
    }).join('');
    $('#storeView').innerHTML = rows || `<p class="skey">${t('trust.storeEmpty')}</p>`;
  }
  renderers.push(renderStore);
  addEventListener('storage', renderStore);
  $('#forgetBtn').addEventListener('click', () => {
    L()?.forget();
    store.del('lumi-site-theme'); store.del('lumi-site-lang');
    renderStore(); renderControls(); renderStatus();
    $('#forgetMsg').textContent = t('trust.forgotten');
    setTimeout(() => ($('#forgetMsg').textContent = ''), 5000);
  });
  const renderMotion = () => { $('#motionVal').textContent = t(sysReduce.matches ? 'yes' : 'no'); };
  sysReduce.addEventListener?.('change', () => { renderMotion(); restartCycle(); });
  renderers.push(renderMotion);

  /* ================================================================ */
  /*  05 Projet : extrait de code coloré + copie                      */
  /* ================================================================ */
  const escH = (x) => x.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const RULES = {
    html: [[/<!--[\s\S]*?-->/y, 'c'], [/"[^"]*"/y, 's'], [/<\/?[\w-]+/y, 't'], [/\/?>/y, 't'], [/[\w-]+(?==)/y, 'a']],
    js: [[/\/\/.*/y, 'c'], [/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/y, 's'], [/\b(?:const|let|new|return|function|document)\b/y, 'k'], [/[A-Za-z_$][\w$]*(?=\s*\()/y, 'f'], [/[A-Za-z_$][\w$]*(?=\s*:)/y, 'a']],
    css: [[/\/\*[\s\S]*?\*\//y, 'c'], [/--[\w-]+|[a-z-]+(?=\s*:)/y, 'a'], [/#[0-9a-fA-F]{3,8}\b|\d+px\b/y, 'n'], [/[a-z-]+(?=\s*\{)/y, 't']],
  };
  const RAW = {};
  $$('.code pre code').forEach((c) => {
    const raw = c.textContent, rules = RULES[c.dataset.lang]; RAW[c.closest('pre').id] = raw;
    let out = '', i = 0, plain = '';
    outer: while (i < raw.length) {
      for (const [re, cls] of rules) { re.lastIndex = i; const m = re.exec(raw); if (m && m[0].length) { out += escH(plain) + `<span class="tk-${cls}">${escH(m[0])}</span>`; plain = ''; i += m[0].length; continue outer; } }
      plain += raw[i++];
    }
    c.innerHTML = out + escH(plain);
  });
  tabs($('#codeTabs'), (tab) => $$('.code pre').forEach((p) => (p.hidden = p.id !== tab.getAttribute('aria-controls'))));
  $('#copyBtn').addEventListener('click', async (e) => {
    const btn = e.currentTarget, raw = RAW[$('.code pre:not([hidden])').id];
    try { await navigator.clipboard.writeText(raw); }
    catch { const ta = document.createElement('textarea'); ta.value = raw; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.parentNode.removeChild(ta); }
    btn.classList.add('ok'); btn.querySelector('span').textContent = t('proj.copied');
    setTimeout(() => { btn.classList.remove('ok'); btn.querySelector('span').textContent = t('proj.copy'); }, 1800);
  });

  /* Studio vocal : boutons d'ouverture */
  $('#heroTalk').addEventListener('click', openTalkBtn);
  $('#voiceStudioBtn').addEventListener('click', openTalkBtn);

  /* Micro-interactions : lueur qui suit le pointeur sur les cartes, onde au clic */
  document.addEventListener('pointermove', (e) => {
    const c = e.target.closest?.('.card'); if (!c) return;
    const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('.btn, .talk-pill'); if (!b || b.disabled || noMotion()) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), sp = document.createElement('span');
    sp.className = 'ripple'; sp.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(sp); setTimeout(() => sp.parentNode && sp.parentNode.removeChild(sp), 650);
  });

  /* ================================================================ */
  /*  Démarrage                                                       */
  /* ================================================================ */
  const lumi = L();
  if (lumi) lumi.style.setProperty('--lumi-font', 'var(--font)');
  syncTheme();
  applyLang(lang(), false);
  showExample(1, true); restartCycle();
  addLog({ type: 'sys', lvl: 'sys', key: 'log.ready', p: { m: '' }, mode: lumi?.mode || 'discret' });
  unseen = 0; renderLogBadge();
})();
