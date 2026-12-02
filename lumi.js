/*!
 * Lumi — mascotte d'interface contextuelle
 * Défi CESI Arras · Nuit de l'Info 2026 « Réinventer la mascotte de l'interface »
 *
 * Web Component autonome, sans dépendance, sans IA, sans tracking.
 * Intégration : <script src="lumi.js" defer></script>  →  <lumi-mascotte></lumi-mascotte>
 *
 * Principes :
 *  1. Utile    : n'intervient que sur des signaux concrets (erreur, hésitation, blocage, perte).
 *  2. Discret  : limiteur de fréquence, 3 niveaux de bavardage, jamais de vol de focus.
 *  3. Contrôle : chaque message dit POURQUOI il apparaît, peut être banni, la mascotte se cache / se déplace.
 *  4. Inclusif : clavier, lecteurs d'écran (aria-live), prefers-reduced-motion, thème sombre.
 */
(() => {
  'use strict';
  if (customElements.get('lumi-mascotte')) return;
  const SCRIPT = document.currentScript;

  /* ------------------------------------------------------------------ */
  /*  Persistance (localStorage protégé : navigation privée, etc.)      */
  /* ------------------------------------------------------------------ */
  const STORE_KEY = 'lumi:v1';
  const loadStore = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; } };
  const saveStore = (s) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* ignoré */ } };

  /* ------------------------------------------------------------------ */
  /*  Réglages                                                          */
  /* ------------------------------------------------------------------ */
  // gap = délai minimal entre deux interventions spontanées
  const MODES = {
    muet:    { label: 'Muet',    desc: 'Je ne parle que si tu me cliques. Les conseils attendent dans une pastille.', gap: Infinity, minPrio: 3 },
    discret: { label: 'Discret', desc: 'Seulement quand tu sembles bloqué·e. Recommandé.',                          gap: 45000,    minPrio: 1 },
    bavard:  { label: 'Bavard',  desc: 'Astuces, encouragements et petites blagues.',                              gap: 9000,     minPrio: 0 },
  };
  const PRIO = { low: 0, normal: 1, high: 2, user: 3 };

  const MOUTHS = {
    idle:      'M52 78 Q60 83 68 78',
    happy:     'M49 75 Q60 89 71 75 Q60 81 49 75 Z',
    surprised: 'M56 79 a4 5 0 1 0 8 0 a4 5 0 1 0 -8 0',
    thinking:  'M53 80 Q58 78 67 77',
    worried:   'M51 82 Q60 74 69 82',
    sleepy:    'M55 79 Q60 81 65 79',
    wink:      'M50 76 Q60 86 70 76',
  };

  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Libellé lisible d'un champ de formulaire */
  function labelOf(el) {
    if (el.labels && el.labels[0]) return el.labels[0].textContent.replace(/[*:]/g, '').trim();
    return el.getAttribute('aria-label') || el.placeholder || el.name || 'ce champ';
  }

  /** Transforme une erreur de validation HTML5 en phrase humaine */
  function humanizeValidity(el) {
    if (el.dataset.lumiErreur) return el.dataset.lumiErreur;
    const v = el.validity, l = labelOf(el);
    if (v.valueMissing) return `Le champ « ${l} » est obligatoire.`;
    if (v.typeMismatch && el.type === 'email') {
      if (!el.value.includes('@')) return `Il manque l'arobase « @ » dans ton adresse e-mail.`;
      return `L'adresse e-mail semble incomplète : il manque peut-être le domaine (ex. « @exemple.fr »).`;
    }
    if (v.typeMismatch && el.type === 'url') return `« ${l} » doit commencer par https://`;
    if (v.tooShort) return `« ${l} » doit contenir au moins ${el.minLength} caractères (tu en as ${el.value.length}).`;
    if (v.tooLong) return `« ${l} » est limité à ${el.maxLength} caractères.`;
    if (v.rangeUnderflow) return `La valeur minimale pour « ${l} » est ${el.min}.`;
    if (v.rangeOverflow) return `La valeur maximale pour « ${l} » est ${el.max}.`;
    if (v.patternMismatch) return el.title || `Le format de « ${l} » n'est pas reconnu.`;
    return el.validationMessage || `« ${l} » contient une erreur.`;
  }

  /* ------------------------------------------------------------------ */
  /*  Gabarit                                                           */
  /* ------------------------------------------------------------------ */
  const SVG = `
  <svg class="svg" viewBox="0 0 120 130" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="lumiBody" cx="38%" cy="32%" r="75%">
        <stop offset="0%"  stop-color="var(--lumi-light)"/>
        <stop offset="55%" stop-color="var(--lumi-accent)"/>
        <stop offset="100%" stop-color="var(--lumi-deep)"/>
      </radialGradient>
      <radialGradient id="lumiGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff7c2"/>
        <stop offset="60%" stop-color="#ffd84d"/>
        <stop offset="100%" stop-color="#ffb800" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse class="shadow" cx="60" cy="122" rx="26" ry="4"/>
    <g class="body">
      <g class="antenna">
        <path d="M60 30 Q58 18 64 10" class="stem"/>
        <circle class="bulb-halo" cx="64" cy="9" r="10" fill="url(#lumiGlow)"/>
        <circle class="bulb" cx="64" cy="9" r="4.5"/>
      </g>
      <g class="arm arm-l"><ellipse cx="22" cy="74" rx="7" ry="10"/></g>
      <g class="arm arm-r"><ellipse cx="98" cy="74" rx="7" ry="10"/></g>
      <path class="blob" d="M60 26 C88 26 100 46 100 70 C100 96 84 112 60 112 C36 112 20 96 20 70 C20 46 32 26 60 26 Z" fill="url(#lumiBody)"/>
      <ellipse class="shine" cx="44" cy="44" rx="10" ry="6" transform="rotate(-25 44 44)"/>
      <g class="eyes">
        <g class="eye eye-l"><ellipse class="white" cx="47" cy="62" rx="9" ry="11"/><circle class="pupil" cx="47" cy="63" r="5"/><circle class="spark" cx="49" cy="60" r="1.6"/></g>
        <g class="eye eye-r"><ellipse class="white" cx="73" cy="62" rx="9" ry="11"/><circle class="pupil" cx="73" cy="63" r="5"/><circle class="spark" cx="75" cy="60" r="1.6"/></g>
      </g>
      <ellipse class="cheek" cx="37" cy="78" rx="5" ry="3"/>
      <ellipse class="cheek" cx="83" cy="78" rx="5" ry="3"/>
      <path class="mouth" d="${MOUTHS.idle}"/>
    </g>
    <g class="zzz"><text x="92" y="30">z</text><text x="100" y="18">z</text></g>
  </svg>`;

  const STYLE = `
  :host {
    --lumi-accent: #6d5dfc; --lumi-light: #b8adff; --lumi-deep: #3f2fc9;
    --lumi-bg: #ffffff; --lumi-fg: #1d1b2c; --lumi-muted: #6b6880; --lumi-line: #e6e3f3;
    --lumi-chip: #f2f0ff; --lumi-size: 84px;
    position: fixed; z-index: 2147483000; left: 0; top: 0;
    font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    color: var(--lumi-fg);
    transition: none;
  }
  @media (prefers-color-scheme: dark) {
    :host(:not([theme="light"])) { --lumi-bg:#1f1d2e; --lumi-fg:#f1effa; --lumi-muted:#a9a5c2; --lumi-line:#34314a; --lumi-chip:#2c2944; }
  }
  :host([theme="dark"]) { --lumi-bg:#1f1d2e; --lumi-fg:#f1effa; --lumi-muted:#a9a5c2; --lumi-line:#34314a; --lumi-chip:#2c2944; }
  :host([hidden]) { display: none; }
  :host(.flying) { transition: left .7s cubic-bezier(.5,-0.3,.3,1.3), top .7s cubic-bezier(.5,-0.3,.3,1.3); }
  * { box-sizing: border-box; }
  button { font: inherit; color: inherit; }

  .bot {
    position: relative; width: var(--lumi-size); height: calc(var(--lumi-size) * 1.08);
    padding: 0; border: 0; background: none; cursor: grab; touch-action: none;
    border-radius: 50%; display: block;
  }
  .bot:active { cursor: grabbing; }
  .bot:focus-visible { outline: 3px solid var(--lumi-accent); outline-offset: 4px; }
  .svg { width: 100%; height: 100%; overflow: visible; display: block; filter: drop-shadow(0 6px 14px rgba(63,47,201,.35)); }

  .shadow { fill: rgba(0,0,0,.18); transform-origin: 60px 122px; }
  .stem { fill: none; stroke: var(--lumi-deep); stroke-width: 3; stroke-linecap: round; }
  .bulb { fill: #ffe066; }
  .bulb-halo { opacity: .8; transform-origin: 64px 9px; }
  .arm ellipse { fill: var(--lumi-accent); }
  .arm-l { transform-origin: 26px 70px; } .arm-r { transform-origin: 94px 70px; }
  .shine { fill: rgba(255,255,255,.45); }
  .white { fill: #fff; }
  .pupil { fill: #1b1340; transition: transform .12s ease-out; }
  .spark { fill: #fff; transition: transform .12s ease-out; }
  .eye { transform-box: fill-box; transform-origin: center; transition: transform .12s; }
  .cheek { fill: #ff8fb1; opacity: .55; }
  .mouth { fill: none; stroke: #1b1340; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; transition: d .25s; }
  .zzz { opacity: 0; fill: var(--lumi-muted); font: 700 12px system-ui; }

  /* Animations au repos */
  .body { animation: float 3.6s ease-in-out infinite; transform-origin: 60px 112px; }
  .shadow { animation: shadow 3.6s ease-in-out infinite; }
  .bulb-halo { animation: pulse 2.4s ease-in-out infinite; }
  @keyframes float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
  @keyframes shadow { 0%,100% { transform: scaleX(1); opacity: 1 } 50% { transform: scaleX(.85); opacity: .7 } }
  @keyframes pulse { 0%,100% { transform: scale(.9); opacity: .65 } 50% { transform: scale(1.15); opacity: 1 } }

  .blink .eye { transform: scaleY(.1); }

  /* Humeurs */
  [data-mood="happy"] .arm-l { animation: waveL .5s ease-in-out 3; }
  [data-mood="happy"] .arm-r { animation: waveR .5s ease-in-out 3; }
  [data-mood="happy"] .cheek { opacity: .9; }
  @keyframes waveL { 50% { transform: rotate(35deg) } }
  @keyframes waveR { 50% { transform: rotate(-35deg) } }
  [data-mood="surprised"] .eye { transform: scale(1.12); }
  [data-mood="surprised"] .body { animation: hop .45s ease-out 1; }
  @keyframes hop { 40% { transform: translateY(-12px) } }
  [data-mood="worried"] .bulb { fill: #ff9f43; }
  [data-mood="worried"] .body { animation: shake .5s ease-in-out 1, float 3.6s ease-in-out .5s infinite; }
  @keyframes shake { 20%,60% { transform: translateX(-3px) } 40%,80% { transform: translateX(3px) } }
  [data-mood="thinking"] .bulb { animation: think 1s steps(2) infinite; }
  @keyframes think { 50% { fill: #fff; } }
  [data-mood="sleepy"] .eye { transform: scaleY(.18); }
  [data-mood="sleepy"] .bulb { fill: #8a86a8; }
  [data-mood="sleepy"] .bulb-halo { opacity: .15; animation: none; }
  [data-mood="sleepy"] .zzz { opacity: 1; animation: zzz 2.4s ease-in-out infinite; }
  [data-mood="sleepy"] .body { animation-duration: 6s; }
  @keyframes zzz { 0% { transform: translate(0,6px); opacity: 0 } 50% { opacity: 1 } 100% { transform: translate(6px,-6px); opacity: 0 } }
  [data-mood="wink"] .eye-r { transform: scaleY(.12); }
  .party .body { animation: party .6s ease-in-out 4; }
  @keyframes party { 25% { transform: rotate(-12deg) translateY(-8px) } 75% { transform: rotate(12deg) translateY(-8px) } }

  /* Pastille de conseils en attente */
  .badge {
    position: absolute; top: 6px; right: 4px; min-width: 22px; height: 22px; padding: 0 6px;
    border-radius: 11px; background: #ff4d6d; color: #fff; font: 700 12px/22px system-ui; text-align: center;
    box-shadow: 0 0 0 3px var(--lumi-bg); animation: pop .3s ease-out;
  }
  @keyframes pop { from { transform: scale(0) } }

  /* Bulle & menu */
  .panel {
    position: absolute; bottom: calc(100% + 10px); width: min(320px, calc(100vw - 24px));
    background: var(--lumi-bg); color: var(--lumi-fg); border: 1px solid var(--lumi-line);
    border-radius: 18px; padding: 14px 16px 12px; box-shadow: 0 18px 50px -12px rgba(30,20,90,.35), 0 2px 6px rgba(0,0,0,.06);
    animation: rise .22s ease-out;
  }
  .panel[hidden] { display: none; }
  :host([side="right"]) .panel { right: 0; } :host([side="left"]) .panel { left: 0; }
  :host([vside="below"]) .panel { bottom: auto; top: calc(100% + 10px); }
  .panel::after {
    content: ""; position: absolute; bottom: -7px; width: 12px; height: 12px; background: var(--lumi-bg);
    border-right: 1px solid var(--lumi-line); border-bottom: 1px solid var(--lumi-line); transform: rotate(45deg);
  }
  :host([side="right"]) .panel::after { right: 34px; } :host([side="left"]) .panel::after { left: 34px; }
  :host([vside="below"]) .panel::after { bottom: auto; top: -7px; transform: rotate(225deg); }
  @keyframes rise { from { opacity: 0; transform: translateY(6px) scale(.98) } }

  .head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
  .name { font-weight: 700; font-size: 13px; color: var(--lumi-accent); letter-spacing: .02em; }
  .tag { font-size: 11px; color: var(--lumi-muted); background: var(--lumi-chip); padding: 1px 8px; border-radius: 99px; }
  .x { margin-left: auto; width: 28px; height: 28px; border: 0; border-radius: 8px; background: transparent; cursor: pointer; color: var(--lumi-muted); font-size: 18px; line-height: 1; }
  .x:hover { background: var(--lumi-chip); color: var(--lumi-fg); }
  .text { margin: 2px 0 0; min-height: 1.45em; }
  .text b { color: var(--lumi-accent); }
  .actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .actions:empty { display: none; }
  .btn {
    border: 1px solid var(--lumi-line); background: var(--lumi-chip); border-radius: 10px; padding: 6px 11px;
    cursor: pointer; font-size: 13.5px; font-weight: 600; transition: transform .1s, background .15s;
  }
  .btn:hover { transform: translateY(-1px); border-color: var(--lumi-accent); }
  .btn.primary { background: var(--lumi-accent); color: #fff; border-color: var(--lumi-accent); }
  .btn:focus-visible, .x:focus-visible, .link:focus-visible, .item:focus-visible, .seg button:focus-visible { outline: 2px solid var(--lumi-accent); outline-offset: 2px; }
  .foot { display: flex; gap: 12px; margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--lumi-line); }
  .foot:empty { display: none; }
  .link { background: none; border: 0; padding: 0; color: var(--lumi-muted); font-size: 12px; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
  .link:hover { color: var(--lumi-fg); }
  .why { margin-top: 8px; font-size: 12.5px; color: var(--lumi-muted); background: var(--lumi-chip); border-radius: 10px; padding: 8px 10px; }
  .why[hidden] { display: none; }
  .progress { height: 4px; border-radius: 2px; background: var(--lumi-line); margin-top: 10px; overflow: hidden; }
  .progress i { display: block; height: 100%; background: var(--lumi-accent); transition: width .3s; }

  .menu-list { display: grid; gap: 4px; margin-top: 6px; }
  .item {
    display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; border: 0; background: transparent;
    padding: 8px 10px; border-radius: 10px; cursor: pointer; font-size: 14px;
  }
  .item:hover { background: var(--lumi-chip); }
  .item .ico { width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; background: var(--lumi-chip); font-size: 14px; flex: none; }
  .item small { display: block; color: var(--lumi-muted); font-size: 12px; }
  .kbd { font: 600 11px ui-monospace, monospace; border: 1px solid var(--lumi-line); border-bottom-width: 2px; border-radius: 5px; padding: 0 4px; }

  .seg { display: grid; grid-template-columns: repeat(3,1fr); gap: 4px; background: var(--lumi-chip); padding: 4px; border-radius: 12px; margin: 8px 0 6px; }
  .seg button { border: 0; background: transparent; padding: 7px 4px; border-radius: 9px; cursor: pointer; font-size: 13px; font-weight: 600; color: var(--lumi-muted); }
  .seg button[aria-checked="true"] { background: var(--lumi-bg); color: var(--lumi-accent); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
  .hint { font-size: 12.5px; color: var(--lumi-muted); min-height: 2.6em; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 0; font-size: 14px; border-top: 1px solid var(--lumi-line); }
  .switch { position: relative; width: 40px; height: 24px; border-radius: 12px; border: 0; background: var(--lumi-line); cursor: pointer; flex: none; }
  .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 1px 2px rgba(0,0,0,.2); }
  .switch[aria-checked="true"] { background: var(--lumi-accent); }
  .switch[aria-checked="true"]::after { transform: translateX(16px); }
  .caret::after { content: "▍"; animation: caret .8s steps(1) infinite; color: var(--lumi-accent); }
  @keyframes caret { 50% { opacity: 0 } }

  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  :host([reduced]) *, :host([reduced]) *::before, :host([reduced]) *::after { animation: none !important; transition: none !important; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
  `;

  /* ------------------------------------------------------------------ */
  /*  Composant                                                         */
  /* ------------------------------------------------------------------ */
  class LumiMascotte extends HTMLElement {
    constructor() {
      super();
      this.store = Object.assign({ mode: 'discret', banned: [], seen: [], pos: null, hidden: false, anim: true, visits: 0 }, loadStore());
      this.session = new Set();       // règles déjà jouées pendant cette session
      this.lastSpoke = 0;
      this.pending = [];              // conseils mis en attente (pastille)
      this.current = null;            // message affiché
      this.timers = {};
      this.lastActivity = Date.now();
      this.tourState = null;
      this.root = this.attachShadow({ mode: 'open' });
    }

    /* ---------- cycle de vie ---------- */
    connectedCallback() {
      this.root.innerHTML = `<style>${STYLE}</style>
        <div class="panel bubble" hidden>
          <div class="head"><span class="name">Lumi</span><span class="tag"></span>
            <button class="x" data-act="close" aria-label="Fermer le message (Échap)">×</button></div>
          <p class="text" role="status" aria-live="polite" aria-atomic="true"></p>
          <div class="progress" hidden><i></i></div>
          <div class="actions"></div>
          <div class="why" hidden></div>
          <div class="foot"></div>
        </div>
        <div class="panel menu" hidden role="dialog" aria-label="Menu de Lumi"></div>
        <button class="bot" aria-label="Lumi, ton assistant. Ouvrir le menu" aria-haspopup="dialog" aria-expanded="false">
          <span class="stage" data-mood="idle">${SVG}</span>
          <span class="badge" hidden></span>
        </button>
        <span class="sr" aria-live="assertive"></span>`;

      const $ = (s) => this.root.querySelector(s);
      this.$ = { bubble: $('.bubble'), text: $('.text'), tag: $('.tag'), actions: $('.actions'), why: $('.why'), foot: $('.foot'),
        progress: $('.progress'), menu: $('.menu'), bot: $('.bot'), stage: $('.stage'), badge: $('.badge'),
        mouth: $('.mouth'), pupils: [...this.root.querySelectorAll('.pupil, .spark')], svg: $('.svg'), live: $('.sr') };

      this.setAttribute('role', 'complementary');
      this.setAttribute('aria-label', 'Assistant Lumi');
      if (!this.store.anim) this.setAttribute('reduced', '');
      if (this.store.hidden) this.hidden = true;

      this.placeInitial();
      this.bindUI();
      this.bindContext();
      this.scheduleBlink();

      this.store.visits++;
      saveStore(this.store);
      this.timers.welcome = setTimeout(() => this.welcome(), 1200);
      this.dispatchEvent(new CustomEvent('lumi:ready', { bubbles: true }));
    }

    disconnectedCallback() {
      Object.values(this.timers).forEach(clearTimeout);
      this.ac?.abort();
    }

    /* ---------- position / glisser-déposer ---------- */
    get size() { return this.$.bot.getBoundingClientRect(); }

    placeInitial() {
      const p = this.store.pos;
      if (p) this.moveTo(p.x * innerWidth, p.y * innerHeight, false);
      else this.moveTo(innerWidth - 84 - 24, innerHeight - 92 - 24, false);
    }

    moveTo(x, y, fly = true) {
      const w = this.offsetWidth || 84, h = this.offsetHeight || 92;
      x = clamp(x, 8, innerWidth - w - 8);
      y = clamp(y, 8, innerHeight - h - 8);
      this.classList.toggle('flying', fly && !reducedMotion() && this.store.anim);
      this.style.left = x + 'px';
      this.style.top = y + 'px';
      this.x = x; this.y = y;
      this.setAttribute('side', x + w / 2 > innerWidth / 2 ? 'right' : 'left');
      this.setAttribute('vside', y < 330 ? 'below' : 'above');
      if (fly) { clearTimeout(this.timers.fly); this.timers.fly = setTimeout(() => this.classList.remove('flying'), 800); }
    }

    savePos() {
      this.store.pos = { x: this.x / innerWidth, y: this.y / innerHeight };
      saveStore(this.store);
    }

    /* ---------- liaisons interface ---------- */
    bindUI() {
      const bot = this.$.bot;
      let drag = null;

      bot.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        drag = { sx: e.clientX, sy: e.clientY, ox: this.x, oy: this.y, moved: false };
        bot.setPointerCapture(e.pointerId);
      });
      bot.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (!drag.moved && Math.hypot(dx, dy) < 6) return;
        if (!drag.moved) { drag.moved = true; this.closeAll(); this.mood('surprised'); }
        this.moveTo(drag.ox + dx, drag.oy + dy, false);
      });
      bot.addEventListener('pointerup', () => {
        if (!drag) return;
        const moved = drag.moved; drag = null;
        if (moved) { this.savePos(); this.mood('happy', 1200); return; }
        this.onBotClick();
      });
      bot.addEventListener('pointercancel', () => { drag = null; });
      bot.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.onBotClick(); }
        const step = e.shiftKey ? 60 : 20;
        const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        if (arrows[e.key]) { e.preventDefault(); this.moveTo(this.x + arrows[e.key][0], this.y + arrows[e.key][1], false); this.savePos(); }
      });

      // délégation des clics dans le shadow DOM
      this.root.addEventListener('click', (e) => {
        const t = e.target.closest('[data-act]');
        if (!t) return;
        const act = t.dataset.act;
        if (act === 'close') return this.closeAll(true);
        if (act === 'why') { const hid = this.$.why.hidden; this.$.why.hidden = !hid; t.setAttribute('aria-expanded', String(hid)); return; }
        if (act === 'ban' && this.current) {
          this.store.banned.push(this.current.id); saveStore(this.store);
          this.closeAll(); return this.toast('C\'est noté, je ne te le redirai plus. 🤐');
        }
        if (act === 'action') {
          const a = this.current?.actions?.[+t.dataset.i];
          if (a) { const keep = a.run?.(this); if (keep !== true) this.closeBubble(); }
          return;
        }
        if (act === 'menu') return this.menuAction(t.dataset.v);
        if (act === 'mode') return this.setMode(t.dataset.v);
        if (act === 'anim') {
          this.store.anim = !this.store.anim; saveStore(this.store);
          this.toggleAttribute('reduced', !this.store.anim);
          return this.openSettings();
        }
      });

      // Survol / focus de la bulle = on suspend la fermeture automatique
      ['pointerenter', 'focusin'].forEach((ev) => this.$.bubble.addEventListener(ev, () => clearTimeout(this.timers.auto)));
      ['pointerleave', 'focusout'].forEach((ev) => this.$.bubble.addEventListener(ev, () => this.armAutoClose()));

      addEventListener('resize', () => this.moveTo(this.x, this.y, false));
    }

    /* ---------- moteur de contexte ---------- */
    bindContext() {
      this.ac = new AbortController();
      const o = { signal: this.ac.signal, capture: true, passive: true };
      const on = (t, ev, fn, opts = o) => t.addEventListener(ev, fn, opts);

      // Activité générale → réveil / suivi du regard
      let raf = 0;
      on(document, 'pointermove', (e) => {
        this.activity();
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; this.look(e.clientX, e.clientY); });
      });
      ['keydown', 'scroll', 'pointerdown'].forEach((ev) => on(document, ev, () => this.activity()));

      // Raccourcis clavier globaux
      on(document, 'keydown', (e) => this.onKey(e), { signal: this.ac.signal });

      // --- Formulaires : hésitation, erreurs, envoi
      on(document, 'focusin', (e) => this.onFieldFocus(e.target));
      on(document, 'input', (e) => { if (e.target === this.focused) this.armHesitation(e.target); });
      on(document, 'focusout', (e) => this.onFieldBlur(e.target));
      on(document, 'invalid', (e) => this.onInvalid(e.target));
      on(document, 'submit', (e) => this.onSubmit(e));

      // --- Clics de frustration (« rage clicks »)
      this.clicks = [];
      on(document, 'pointerdown', (e) => this.onRageCandidate(e));

      // --- Défilement erratique : l'utilisateur cherche quelque chose
      this.scrollHist = []; this.lastY = scrollY; this.lastDir = 0;
      on(window, 'scroll', () => this.onScroll());

      // --- Astuces au survol prolongé (data-lumi-astuce)
      on(document, 'pointerover', (e) => {
        const el = e.target.closest?.('[data-lumi-astuce]');
        if (el === this.hoverEl) return;
        clearTimeout(this.timers.hover); this.hoverEl = el;
        if (el) this.timers.hover = setTimeout(() => this.suggest({
          id: 'astuce:' + (el.id || el.dataset.lumiAstuce.slice(0, 24)), prio: 'low', mood: 'wink', once: 'forever',
          text: el.dataset.lumiAstuce, reason: 'Tu survoles cet élément depuis un moment : il cache une fonctionnalité utile.',
        }), 1600);
      });

      // --- Copie
      on(document, 'copy', () => this.suggest({ id: 'copie', prio: 'low', mood: 'happy', once: 'session',
        text: 'Copié dans le presse-papiers ✓', reason: 'Tu viens de copier du texte.' }));

      // --- Réseau
      on(window, 'offline', () => this.suggest({ id: 'offline', prio: 'high', mood: 'worried', repeat: true,
        text: 'Oups, la connexion vient de sauter. 📡 Pas de panique : <b>ce que tu as saisi reste dans la page</b>, n\'actualise pas.',
        reason: 'Le navigateur signale une perte de connexion réseau.' }));
      on(window, 'online', () => this.suggest({ id: 'online', prio: 'high', mood: 'happy', repeat: true,
        text: 'Connexion rétablie ! Tu peux reprendre là où tu en étais.', reason: 'Le navigateur signale le retour du réseau.' }));

      // --- Retour sur l'onglet après une absence
      on(document, 'visibilitychange', () => {
        if (document.hidden) { this.leftAt = Date.now(); return; }
        if (this.leftAt && Date.now() - this.leftAt > 60000) {
          const f = this.lastFormField;
          this.suggest({ id: 'retour', prio: f ? 'normal' : 'low', mood: 'happy', repeat: true,
            text: f ? `Re-bonjour ! 👋 Tu remplissais « ${esc(labelOf(f))} ». On reprend ?` : 'Re-bonjour ! 👋',
            actions: f ? [{ label: 'Reprendre', primary: true, run: () => { f.focus(); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }] : [],
            reason: 'Tu as quitté cet onglet plus d\'une minute.' });
        }
      }, { signal: this.ac.signal });

      // --- Il est tard (clin d'œil Nuit de l'Info)
      const h = new Date().getHours();
      if (h >= 23 || h < 6) this.timers.night = setTimeout(() => this.suggest({
        id: 'nuit', prio: 'low', mood: 'sleepy', once: 'session',
        text: `Il est ${h}h${String(new Date().getMinutes()).padStart(2, '0')}… 🌙 Pense à boire un verre d'eau, la nuit est encore longue !`,
        reason: 'Il est tard et tu es actif·ve depuis un moment.' }), 90000);

      // --- Inactivité → Lumi s'endort (visuel uniquement, ne dérange pas)
      this.timers.idle = setInterval(() => {
        const idle = Date.now() - this.lastActivity;
        if (idle > 45000 && this.moodName !== 'sleepy' && !this.current && !this.tourState) this.mood('sleepy', 0);
      }, 5000);
    }

    activity() {
      this.lastActivity = Date.now();
      if (this.moodName === 'sleepy') { this.mood('surprised', 900); }
    }

    onKey(e) {
      // Alt+L : montrer / cacher Lumi
      if (e.altKey && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault();
        if (this.hidden) this.show(); else this.hide();
        return;
      }
      if (e.key === 'Escape') {
        if (this.tourState) return this.endTour();
        if (this.current || !this.$.menu.hidden) { this.closeAll(true); }
      }
      if (this.tourState && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest?.('input,textarea,select')) {
        this.tourGo(this.tourState.i + (e.key === 'ArrowRight' ? 1 : -1));
      }
      // Easter egg : code Konami
      const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
      this.konami = ((this.konami || []).concat(e.key)).slice(-10);
      if (this.konami.join() === seq.join()) this.party();
    }

    /* ----- formulaires ----- */
    isField(el) { return el && el.matches?.('input:not([type=hidden]):not([type=submit]):not([type=button]), textarea, select'); }

    onFieldFocus(el) {
      if (!this.isField(el)) return;
      this.focused = el; this.lastFormField = el;
      this.armHesitation(el);
      if (this.moodName !== 'thinking' && !this.current) this.mood('thinking', 0);
      this.lookAtEl(el);
    }

    armHesitation(el) {
      clearTimeout(this.timers.hesit);
      const aide = el.dataset.lumiAide;
      this.timers.hesit = setTimeout(() => {
        if (document.activeElement !== el) return;
        if (aide) this.suggest({ id: 'aide:' + (el.name || el.id), prio: 'normal', mood: 'thinking', once: 'session',
          text: `Un coup de main pour « ${esc(labelOf(el))} » ? ${aide}`,
          reason: `Ton curseur est dans ce champ depuis plus de ${Math.round(this.hesitDelay / 1000)} s sans avancer.` });
        else if (!el.value) this.suggest({ id: 'aide-gen:' + (el.name || el.id), prio: 'low', mood: 'thinking', once: 'session',
          text: `Tu hésites sur « ${esc(labelOf(el))} » ? Pas de pression, tu peux passer au champ suivant avec <span class="kbd">Tab</span> et revenir plus tard.`,
          reason: 'Le champ est vide depuis un moment alors qu\'il a le focus.' });
      }, this.hesitDelay);
    }
    get hesitDelay() { return +(this.getAttribute('hesitation') || 12000); }

    onFieldBlur(el) {
      if (!this.isField(el)) return;
      clearTimeout(this.timers.hesit);
      this.focused = null;
      if (this.moodName === 'thinking' && !this.current) this.mood('idle', 0);
      // On ne juge un champ qu'une fois qu'il a été touché (pas d'erreur sur un champ vide jamais rempli)
      if (el.value === '' && !el.dataset.lumiTouched) return;
      el.dataset.lumiTouched = '1';
      if (el.willValidate && !el.validity.valid) {
        this.suggest({ id: 'err:' + (el.name || el.id), prio: 'high', mood: 'worried', repeat: true,
          text: humanizeValidity(el),
          actions: [{ label: 'Corriger', primary: true, run: () => { el.focus(); el.select?.(); } }],
          reason: `La valeur saisie dans « ${esc(labelOf(el))} » ne respecte pas le format attendu.` });
      } else if (this.current?.id === 'err:' + (el.name || el.id)) {
        this.closeBubble();
        this.mood('happy', 900);
      }
    }

    onInvalid(el) {
      // déclenché pour chaque champ invalide lors d'un envoi : on regroupe
      (this.invalids ||= []).push(el);
      clearTimeout(this.timers.invalid);
      this.timers.invalid = setTimeout(() => {
        const list = [...new Set(this.invalids)]; this.invalids = [];
        const first = list[0];
        const names = list.slice(0, 3).map((f) => `« ${esc(labelOf(f))} »`).join(', ') + (list.length > 3 ? '…' : '');
        this.suggest({ id: 'submit-invalid', prio: 'high', mood: 'worried', repeat: true,
          text: list.length === 1 ? humanizeValidity(first) : `Presque ! <b>${list.length} champs</b> sont à revoir : ${names}.`,
          actions: [{ label: 'Aller au premier', primary: true, run: () => first.focus() }],
          reason: 'Le formulaire a été envoyé avec des champs invalides.' });
      }, 60);
    }

    onSubmit(e) {
      const f = e.target;
      const ok = !f.noValidate || [...f.elements].every((el) => !el.willValidate || el.validity.valid);
      if (ok) {
        this.suggest({ id: 'submit-ok', prio: 'high', mood: 'happy', repeat: true, tag: 'bravo', noBan: true,
          text: f.dataset.lumiSucces || 'C\'est envoyé ! 🎉 Bien joué.', reason: 'Le formulaire a été validé.' });
        this.party(true);
      }
    }

    /* ----- clics de frustration ----- */
    onRageCandidate(e) {
      if (e.composedPath().includes(this)) return;
      const now = Date.now();
      this.clicks = this.clicks.filter((c) => now - c.t < 1400);
      this.clicks.push({ t: now, x: e.clientX, y: e.clientY });
      const near = this.clicks.filter((c) => Math.hypot(c.x - e.clientX, c.y - e.clientY) < 40);
      if (near.length < 4) return;
      this.clicks = [];

      // Que se cache-t-il sous le pointeur ?
      const stack = document.elementsFromPoint(e.clientX, e.clientY);
      const target = stack.find((n) => n.matches?.('button, [role=button], a, input, select'));
      let text, actions = [], reason = 'Tu as cliqué plusieurs fois très vite au même endroit.';

      if (target && (target.disabled || target.getAttribute('aria-disabled') === 'true')) {
        const form = target.form || target.closest('form');
        const missing = form ? [...form.elements].filter((el) => this.isField(el) && el.willValidate && !el.validity.valid) : [];
        if (missing.length) {
          text = `Ce bouton est grisé car il manque encore : ${missing.slice(0, 3).map((m) => `<b>${esc(labelOf(m))}</b>`).join(', ')}${missing.length > 3 ? ` et ${missing.length - 3} autre${missing.length > 4 ? 's' : ''}` : ''}.`;
          actions = [{ label: 'M\'y emmener', primary: true, run: () => { missing[0].focus(); missing[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); } }];
          reason += ' Le bouton est désactivé tant que le formulaire est incomplet.';
        } else {
          text = target.dataset.lumiPourquoi || 'Ce bouton est désactivé pour le moment. Il s\'activera dès que les conditions seront réunies.';
        }
      } else if (target) {
        text = target.dataset.lumiPourquoi || 'Ça ne réagit pas comme prévu ? 🤔 Le chargement prend peut-être un peu de temps : un seul clic suffit, je surveille.';
      } else {
        text = 'Cette zone n\'est pas cliquable. 🙂 Tu cherches quelque chose ? Je peux te montrer ce qu\'on peut faire ici.';
        actions = [{ label: 'Que puis-je faire ici ?', primary: true, run: () => { this.helpHere(); return true; } }];
      }
      this.suggest({ id: 'rage', prio: 'high', mood: 'surprised', repeat: true, text, actions, reason });
    }

    /* ----- défilement erratique ----- */
    onScroll() {
      const y = scrollY, dir = Math.sign(y - this.lastY);
      if (dir && dir !== this.lastDir && Math.abs(y - (this.turnY ?? y)) > 250) {
        this.scrollHist.push(Date.now()); this.turnY = y;
        this.lastDir = dir;
      } else if (dir && !this.lastDir) this.lastDir = dir;
      this.lastY = y;
      const now = Date.now();
      this.scrollHist = this.scrollHist.filter((t) => now - t < 8000);
      if (this.scrollHist.length >= 4) {
        this.scrollHist = [];
        const sections = this.sections();
        this.suggest({ id: 'perdu', prio: 'normal', mood: 'thinking', once: 'session',
          text: 'Tu sembles chercher quelque chose. Je t\'emmène directement à une section ?',
          actions: sections.slice(0, 4).map((s) => ({ label: s.label, run: () => this.goTo(s.el) })),
          reason: 'Tu as fait plusieurs allers-retours rapides dans la page.' });
      }
    }

    sections() {
      return [...document.querySelectorAll('main h2, [data-lumi-section]')]
        .filter((h) => !this.contains(h) && h.offsetParent)
        .map((el) => ({ el, label: (el.dataset.lumiSection || el.textContent).trim().slice(0, 32) }));
    }

    goTo(el) {
      el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      setTimeout(() => el.focus({ preventScroll: true }), 400);
    }

    /* ---------- regard ---------- */
    look(px, py) {
      if (!this.$ || this.moodName === 'sleepy') return;
      const r = this.$.svg.getBoundingClientRect();
      if (!r.width) return;
      const cx = r.left + r.width / 2, cy = r.top + r.height * 0.48;
      const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 300) * 3.2;
      const tx = (dx / d) * k, ty = (dy / d) * k;
      this.$.pupils.forEach((p) => (p.style.transform = `translate(${tx}px, ${ty}px)`));
    }
    lookAtEl(el) {
      const r = el.getBoundingClientRect();
      this.look(r.left + r.width / 2, r.top + r.height / 2);
    }

    /* ---------- humeur ---------- */
    mood(name, ms = 2500) {
      this.moodName = name;
      this.$.stage.dataset.mood = name;
      this.$.mouth.setAttribute('d', MOUTHS[name] || MOUTHS.idle);
      clearTimeout(this.timers.mood);
      if (ms) this.timers.mood = setTimeout(() => this.mood(this.focused ? 'thinking' : 'idle', 0), ms);
    }

    scheduleBlink() {
      this.timers.blink = setTimeout(() => {
        if (this.moodName !== 'sleepy') {
          this.$.stage.classList.add('blink');
          setTimeout(() => this.$.stage.classList.remove('blink'), 140);
        }
        this.scheduleBlink();
      }, 2500 + Math.random() * 4000);
    }

    party(short) {
      const s = this.$.stage;
      s.classList.remove('party'); void s.offsetWidth; s.classList.add('party');
      setTimeout(() => s.classList.remove('party'), short ? 1300 : 2500);
      this.mood('happy', 2500);
      if (!short) this.say('🎶 Mode fête activé ! Tu connais les classiques, toi. 🕹️', { mood: 'happy' });
      this.confetti();
    }

    confetti() {
      if (reducedMotion() || !this.store.anim) return;
      const r = this.getBoundingClientRect();
      const colors = ['#6d5dfc', '#ffd84d', '#ff6b9a', '#2dd4bf', '#60a5fa'];
      for (let i = 0; i < 26; i++) {
        const p = document.createElement('i');
        const a = Math.random() * Math.PI - Math.PI, v = 90 + Math.random() * 120;
        p.style.cssText = `position:fixed;z-index:2147483001;pointer-events:none;width:7px;height:11px;border-radius:2px;
          left:${r.left + r.width / 2}px;top:${r.top + 20}px;background:${colors[i % colors.length]}`;
        document.body.appendChild(p);
        p.animate([
          { transform: 'translate(0,0) rotate(0)', opacity: 1 },
          { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 160}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
        ], { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
      }
    }

    /* ---------- décision : parler, mettre en attente ou se taire ---------- */
    /**
     * @param {object} m  { id, text, prio, mood, actions, reason, once:'session'|'forever', repeat }
     */
    suggest(m) {
      if (this.tourState) return false;
      const prio = PRIO[m.prio ?? 'normal'];
      if (this.store.banned.includes(m.id)) return false;
      if (m.once === 'forever' && this.store.seen.includes(m.id)) return false;
      if (!m.repeat && this.session.has(m.id)) return false;
      // ne pas couper un message plus important
      if (this.current && PRIO[this.current.prio ?? 'normal'] > prio && this.current.id !== m.id) return this.queue(m, prio);

      const mode = MODES[this.store.mode];
      const sinceLast = Date.now() - this.lastSpoke;
      if (this.hidden) return this.queue(m, prio);
      if (prio < mode.minPrio) return this.queue(m, prio);
      if (prio < PRIO.high && sinceLast < mode.gap) return this.queue(m, prio);

      this.session.add(m.id);
      if (m.once === 'forever') { this.store.seen.push(m.id); saveStore(this.store); }
      this.show_(m);
      this.dispatchEvent(new CustomEvent('lumi:message', { bubbles: true, detail: { id: m.id, prio: m.prio } }));
      return true;
    }

    queue(m, prio) {
      if (prio < PRIO.normal || m.id === 'copie') return false; // le futile n'est jamais mis en attente
      this.pending = this.pending.filter((p) => p.id !== m.id).concat(m).slice(-5);
      this.session.add(m.id);
      this.updateBadge();
      return false;
    }

    updateBadge() {
      const n = this.pending.length;
      this.$.badge.hidden = !n;
      this.$.badge.textContent = n;
      this.$.bot.setAttribute('aria-label', n ? `Lumi, ton assistant. ${n} conseil${n > 1 ? 's' : ''} en attente. Ouvrir` : 'Lumi, ton assistant. Ouvrir le menu');
    }

    /** API publique : faire parler Lumi immédiatement (ignore le limiteur) */
    say(text, opts = {}) {
      this.show_({ id: opts.id || 'say:' + Date.now(), prio: 'user', text, ...opts });
    }

    toast(text) { this.say(text, { mood: 'wink', noFoot: true, duration: 2600 }); }

    show_(m) {
      this.$.menu.hidden = true;
      this.$.bot.setAttribute('aria-expanded', 'false');
      this.current = m;
      this.lastSpoke = Date.now();
      const { text, tag, actions, why, foot, bubble, progress } = this.$;

      tag.textContent = m.tag || ({ high: 'important', normal: 'conseil', low: 'astuce' }[m.prio] || '');
      tag.hidden = !tag.textContent;
      actions.innerHTML = (m.actions || []).map((a, i) =>
        `<button class="btn${a.primary ? ' primary' : ''}" data-act="action" data-i="${i}">${esc(a.label)}</button>`).join('');
      why.hidden = true;
      why.innerHTML = m.reason ? `<b>Pourquoi je te parle :</b> ${m.reason}` : '';
      foot.innerHTML = m.noFoot ? '' :
        (m.reason ? `<button class="link" data-act="why" aria-expanded="false">Pourquoi ce message ?</button>` : '') +
        (m.prio !== 'user' && !m.noBan ? `<button class="link" data-act="ban">Ne plus me le dire</button>` : '');
      progress.hidden = m.progress == null;
      if (m.progress != null) progress.firstElementChild.style.width = (m.progress * 100) + '%';

      bubble.hidden = false;
      this.typeText(m.text);
      if (m.mood) this.mood(m.mood, 0);
      this.armAutoClose();
    }

    typeText(html) {
      const el = this.$.text;
      clearInterval(this.timers.type);
      if (reducedMotion() || !this.store.anim || /<[^>]+>/.test(html) && html.length > 220) { el.innerHTML = html; return; }
      // effet machine à écrire, en préservant les balises
      const tokens = html.match(/<[^>]+>|&[a-z#0-9]+;|[\s\S]/gi) || [];
      let i = 0, out = '';
      el.classList.add('caret');
      el.setAttribute('aria-busy', 'true');
      this.timers.type = setInterval(() => {
        for (let k = 0; k < 2 && i < tokens.length; k++) { out += tokens[i++]; while (tokens[i]?.startsWith('<')) out += tokens[i++]; }
        el.innerHTML = out;
        if (i >= tokens.length) { clearInterval(this.timers.type); el.classList.remove('caret'); el.removeAttribute('aria-busy'); }
      }, 16);
    }

    armAutoClose() {
      clearTimeout(this.timers.auto);
      const m = this.current;
      if (!m || m.sticky) return;
      const plain = String(m.text).replace(/<[^>]+>/g, '');
      const ms = m.duration || Math.max(7000, plain.length * 65) + (m.actions?.length ? 6000 : 0);
      this.timers.auto = setTimeout(() => this.closeBubble(), ms);
    }

    closeBubble() {
      clearInterval(this.timers.type);
      clearTimeout(this.timers.auto);
      this.$.bubble.hidden = true;
      this.$.text.classList.remove('caret');
      this.current = null;
      if (this.moodName !== 'sleepy') this.mood(this.focused ? 'thinking' : 'idle', 0);
    }

    closeAll(returnFocus) {
      const wasMenu = !this.$.menu.hidden;
      this.closeBubble();
      this.$.menu.hidden = true;
      this.$.bot.setAttribute('aria-expanded', 'false');
      if (returnFocus && wasMenu) this.$.bot.focus();
    }

    /* ---------- menu ---------- */
    onBotClick() {
      if (this.moodName === 'sleepy') this.mood('surprised', 900);
      if (this.pending.length) {
        const m = this.pending.pop(); this.updateBadge();
        return this.show_({ ...m, tag: 'en attente' });
      }
      if (!this.$.menu.hidden) return this.closeAll();
      this.openMenu();
    }

    openMenu() {
      this.closeBubble();
      const hasTour = document.querySelector('[data-lumi-etape]');
      const item = (v, ico, label, sub) => `<button class="item" data-act="menu" data-v="${v}"><span class="ico">${ico}</span><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
      this.$.menu.innerHTML = `
        <div class="head"><span class="name">Lumi</span><span class="tag">mode ${MODES[this.store.mode].label.toLowerCase()}</span>
          <button class="x" data-act="close" aria-label="Fermer le menu">×</button></div>
        <div class="menu-list">
          ${item('help', '🧭', 'Que puis-je faire ici ?', 'Les sections et actions de cette page')}
          ${hasTour ? item('tour', '✨', 'Visite guidée', 'Je te montre l\'essentiel en 1 minute') : ''}
          ${item('settings', '⚙️', 'Réglages', 'Muet, discret ou bavard')}
          ${item('hide', '🙈', 'Me cacher', 'Reviens-moi avec <span class="kbd">Alt</span>+<span class="kbd">L</span>')}
        </div>`;
      this.$.menu.hidden = false;
      this.$.bot.setAttribute('aria-expanded', 'true');
      this.mood('happy', 1000);
      this.$.menu.querySelector('.item')?.focus();
    }

    menuAction(v) {
      if (v === 'help') return this.helpHere();
      if (v === 'tour') { this.$.menu.hidden = true; return this.startTour(); }
      if (v === 'settings') return this.openSettings();
      if (v === 'hide') return this.hide();
      if (v === 'reset') {
        Object.assign(this.store, { banned: [], seen: [], pos: null }); saveStore(this.store);
        this.session.clear(); this.placeInitial();
        this.$.menu.hidden = true;
        return this.toast('Mémoire effacée, position réinitialisée. On repart à zéro ! ✨');
      }
    }

    helpHere() {
      const secs = this.sections();
      const tips = [...document.querySelectorAll('[data-lumi-astuce]')].length;
      this.$.menu.hidden = true;
      this.say(secs.length
        ? `Cette page contient <b>${secs.length} sections</b>${tips ? ` et ${tips} petites astuces cachées (survole les éléments marqués)` : ''}. Où veux-tu aller ?`
        : 'Cette page est simple : parcours-la tranquillement, je surveille les embûches. 😉',
      { mood: 'happy', actions: secs.slice(0, 6).map((s) => ({ label: s.label, run: () => this.goTo(s.el) })), noFoot: true, duration: 20000 });
    }

    openSettings() {
      const m = this.store.mode;
      this.closeBubble();
      this.$.menu.innerHTML = `
        <div class="head"><span class="name">Réglages</span>
          <button class="x" data-act="close" aria-label="Fermer les réglages">×</button></div>
        <div role="radiogroup" aria-label="Niveau de bavardage" class="seg">
          ${Object.entries(MODES).map(([k, d]) => `<button role="radio" aria-checked="${k === m}" data-act="mode" data-v="${k}">${d.label}</button>`).join('')}
        </div>
        <p class="hint">${MODES[m].desc}</p>
        <div class="row"><span>Animations</span><button class="switch" role="switch" aria-checked="${this.store.anim}" data-act="anim" aria-label="Animations"></button></div>
        <div class="row"><span>Messages masqués : ${this.store.banned.length}</span><button class="btn" data-act="menu" data-v="reset">Tout réinitialiser</button></div>
        <div class="row"><span>Déplacer Lumi</span><span class="tag">glisser · ou flèches</span></div>
        <p class="hint" style="margin-top:6px">🔒 Aucune donnée ne quitte ton navigateur. Pas d'IA, pas de traceur.</p>`;
      this.$.menu.hidden = false;
      this.$.bot.setAttribute('aria-expanded', 'true');
      this.$.menu.querySelector('[aria-checked="true"]')?.focus();
    }

    setMode(k) {
      if (!MODES[k]) return;
      this.store.mode = k; saveStore(this.store);
      this.openSettings();
      this.mood(k === 'muet' ? 'sleepy' : k === 'bavard' ? 'happy' : 'wink', 1200);
      this.$.live.textContent = `Mode ${MODES[k].label} activé`;
      this.dispatchEvent(new CustomEvent('lumi:mode', { bubbles: true, detail: { mode: k } }));
    }
    get mode() { return this.store.mode; }

    hide() {
      this.closeAll();
      this.hidden = true;
      this.store.hidden = true; saveStore(this.store);
      this.announce('Lumi est caché. Appuie sur Alt + L pour le faire revenir.');
    }
    show() {
      this.hidden = false;
      this.store.hidden = false; saveStore(this.store);
      this.moveTo(this.x, this.y, false);
      this.say('Me revoilà ! 👋', { mood: 'happy', noFoot: true, duration: 2500 });
    }
    announce(t) {
      // la région live du shadow DOM est masquée avec l'hôte : on annonce via le document
      const n = document.createElement('div');
      n.setAttribute('role', 'status');
      n.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
      document.body.appendChild(n);
      setTimeout(() => { n.textContent = t; }, 50);
      setTimeout(() => n.remove(), 4000);
    }

    /* ---------- accueil ---------- */
    welcome() {
      if (this.store.visits === 1) {
        this.suggest({ id: 'bienvenue', prio: 'user', mood: 'happy', once: 'forever', sticky: true, noFoot: true,
          text: 'Salut, moi c\'est <b>Lumi</b> ! ✨ Je reste dans mon coin et je n\'interviens que si tu sembles bloqué·e. Tu peux me déplacer, me faire taire ou me cacher à tout moment.',
          actions: [
            ...(document.querySelector('[data-lumi-etape]') ? [{ label: 'Visite guidée', primary: true, run: () => this.startTour() }] : []),
            { label: 'Réglages', run: () => { this.openSettings(); return true; } },
            { label: 'Compris !' },
          ] });
      } else {
        this.mood('happy', 1500); // simple salut de la main, sans un mot
      }
    }

    /* ---------- visite guidée ---------- */
    startTour() {
      const steps = [...document.querySelectorAll('[data-lumi-etape]')]
        .filter((el) => el.offsetParent || el.getClientRects().length)
        .sort((a, b) => (+a.dataset.lumiEtape || 0) - (+b.dataset.lumiEtape || 0));
      if (!steps.length) return;
      this.closeAll();
      this.tourState = { steps, i: 0, home: { x: this.x, y: this.y }, prevFocus: document.activeElement };
      const spot = document.createElement('div');
      spot.setAttribute('aria-hidden', 'true');
      spot.style.cssText = `position:fixed;z-index:2147482999;pointer-events:none;border-radius:14px;
        box-shadow:0 0 0 4px #6d5dfc, 0 0 0 9999px rgba(15,10,40,.55);
        transition:${reducedMotion() ? 'none' : 'all .45s cubic-bezier(.4,0,.2,1)'}`;
      document.body.appendChild(spot);
      this.tourState.spot = spot;
      this.tourState.onMove = () => this.tourPlace();
      addEventListener('scroll', this.tourState.onMove, { passive: true });
      addEventListener('resize', this.tourState.onMove);
      this.tourGo(0);
    }

    tourGo(i) {
      const t = this.tourState;
      if (!t) return;
      if (i < 0) return;
      if (i >= t.steps.length) return this.endTour(true);
      t.i = i;
      const el = t.steps[i];
      el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
      setTimeout(() => this.tourPlace(true), reducedMotion() ? 0 : 420);
      const last = i === t.steps.length - 1;
      this.show_({ id: 'tour', prio: 'user', sticky: true, noFoot: true, mood: last ? 'happy' : 'idle',
        tag: `${i + 1} / ${t.steps.length}`, progress: (i + 1) / t.steps.length,
        text: `${el.dataset.lumiTitre ? `<b>${esc(el.dataset.lumiTitre)}</b><br>` : ''}${el.dataset.lumiTexte || ''}`,
        actions: [
          ...(i > 0 ? [{ label: '← Précédent', run: () => { this.tourGo(i - 1); return true; } }] : []),
          { label: last ? 'Terminer ✓' : 'Suivant →', primary: true, run: () => { this.tourGo(i + 1); return true; } },
          ...(!last ? [{ label: 'Passer', run: () => { this.endTour(); return true; } }] : []),
        ] });
      setTimeout(() => this.$.actions.querySelector('.primary')?.focus({ preventScroll: true }), 30);
    }

    tourPlace(moveBot) {
      const t = this.tourState;
      if (!t) return;
      const r = t.steps[t.i].getBoundingClientRect(), pad = 8;
      Object.assign(t.spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      if (!moveBot) return;
      // Lumi vole à côté de l'élément : à droite si possible, sinon à gauche, sinon dessous
      const w = 84, h = 92;
      let x = r.right + 16, y = r.top + r.height / 2 - h / 2;
      if (x + w > innerWidth - 8) x = r.left - w - 16;
      if (x < 8) { x = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8); y = r.bottom + 16; if (y + h > innerHeight) y = r.top - h - 16; }
      this.moveTo(x, y, true);
      this.lookAtEl(t.steps[t.i]);
    }

    endTour(done) {
      const t = this.tourState;
      if (!t) return;
      t.spot.remove();
      removeEventListener('scroll', t.onMove);
      removeEventListener('resize', t.onMove);
      this.tourState = null;
      this.closeBubble();
      this.moveTo(t.home.x, t.home.y, true);
      if (done) setTimeout(() => { this.toast('Et voilà ! Je retourne dans mon coin. Clique-moi si besoin. 😊'); this.confetti(); }, 500);
      t.prevFocus?.focus?.({ preventScroll: true });
    }
  }

  customElements.define('lumi-mascotte', LumiMascotte);

  // Auto-injection si la page ne place pas la balise elle-même
  const boot = () => {
    if (!document.querySelector('lumi-mascotte') && !SCRIPT?.hasAttribute('data-manuel')) {
      document.body.appendChild(document.createElement('lumi-mascotte'));
    }
    window.Lumi = document.querySelector('lumi-mascotte');
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
