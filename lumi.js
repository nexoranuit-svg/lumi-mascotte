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
    happy:     'M48 75 Q60 90 72 75 Q60 81 48 75 Z',
    surprised: 'M56 79 a4 5 0 1 0 8 0 a4 5 0 1 0 -8 0',
    thinking:  'M53 80 Q58 78 67 77',
    worried:   'M51 82 Q60 74 69 82',
    sleepy:    'M55 80 Q60 82 65 80',
    wink:      'M50 76 Q60 86 70 76',
    confused:  'M51 80 Q55 76 60 80 Q65 84 69 79',
    helping:   'M50 76 Q60 88 70 76 Q60 80 50 76 Z',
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
  /*  Personnage (partagé par <lumi-mascotte> et <lumi-avatar>)         */
  /* ------------------------------------------------------------------ */
  const SVG = `
  <svg class="svg" viewBox="-6 -14 132 150" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="lumiBody" cx="36%" cy="30%" r="78%">
        <stop offset="0%"  stop-color="#f5f3ff"/>
        <stop offset="28%" stop-color="var(--lumi-light)"/>
        <stop offset="66%" stop-color="var(--lumi-accent)"/>
        <stop offset="100%" stop-color="var(--lumi-deep)"/>
      </radialGradient>
      <linearGradient id="lumiRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="var(--lumi-cyan)" stop-opacity="0"/>
        <stop offset="70%" stop-color="var(--lumi-cyan)" stop-opacity=".0"/>
        <stop offset="100%" stop-color="var(--lumi-cyan)" stop-opacity=".95"/>
      </linearGradient>
      <radialGradient id="lumiGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="45%" stop-color="var(--lumi-bulb)"/>
        <stop offset="100%" stop-color="var(--lumi-bulb)" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="lumiAura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="var(--lumi-cyan)" stop-opacity=".38"/>
        <stop offset="55%" stop-color="var(--lumi-accent)" stop-opacity=".16"/>
        <stop offset="100%" stop-color="var(--lumi-accent)" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle class="aura" cx="60" cy="70" r="62" fill="url(#lumiAura)"/>
    <ellipse class="shadow" cx="60" cy="124" rx="26" ry="4"/>
    <g class="lean"><g class="float"><g class="react">
      <g class="rays">
        <path d="M64 -6 V-11 M64 24 V29 M49 9 H44 M79 9 H84 M53 -2 L50 -5 M75 -2 L78 -5 M53 20 L50 23 M75 20 L78 23"/>
      </g>
      <g class="antenna">
        <path d="M60 30 Q58 18 64 10" class="stem"/>
        <circle class="bulb-halo" cx="64" cy="9" r="11" fill="url(#lumiGlow)"/>
        <circle class="bulb" cx="64" cy="9" r="4.5"/>
      </g>
      <path class="blob" d="M60 26 C88 26 100 46 100 70 C100 96 84 112 60 112 C36 112 20 96 20 70 C20 46 32 26 60 26 Z" fill="url(#lumiBody)"/>
      <path class="rim" d="M60 26 C88 26 100 46 100 70 C100 96 84 112 60 112 C36 112 20 96 20 70 C20 46 32 26 60 26 Z" fill="none" stroke="url(#lumiRim)" stroke-width="2.5"/>
      <ellipse class="shine" cx="43" cy="43" rx="11" ry="6" transform="rotate(-28 43 43)"/>
      <circle class="shine2" cx="56" cy="37" r="2.2"/>
      <g class="arm arm-l"><ellipse class="hand" cx="22" cy="76" rx="7" ry="10"/></g>
      <g class="arm arm-r"><ellipse class="hand" cx="98" cy="76" rx="7" ry="10"/></g>
      <g class="face">
        <path class="brow brow-l" d="M39 46 Q47 42 55 46"/>
        <path class="brow brow-r" d="M65 46 Q73 42 81 46"/>
        <g class="eye eye-l">
          <g class="open"><ellipse class="white" cx="47" cy="62" rx="9" ry="11"/><circle class="pupil" cx="47" cy="63" r="5.2"/><circle class="spark" cx="49.2" cy="60" r="1.7"/></g>
          <path class="joy" d="M39 65 Q47 55 55 65"/><path class="lid" d="M39 62 Q47 68 55 62"/>
        </g>
        <g class="eye eye-r">
          <g class="open"><ellipse class="white" cx="73" cy="62" rx="9" ry="11"/><circle class="pupil" cx="73" cy="63" r="5.2"/><circle class="spark" cx="75.2" cy="60" r="1.7"/></g>
          <path class="joy" d="M65 65 Q73 55 81 65"/><path class="lid" d="M65 62 Q73 68 81 62"/>
        </g>
        <ellipse class="cheek" cx="36" cy="78" rx="5.5" ry="3"/>
        <ellipse class="cheek" cx="84" cy="78" rx="5.5" ry="3"/>
        <path class="mouth" d="${MOUTHS.idle}"/>
      </g>
    </g></g></g>
    <g class="fx sparkles">
      <path d="M14 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/><path d="M106 44 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z"/><path d="M100 98 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z"/>
    </g>
    <g class="fx dots"><circle cx="90" cy="34" r="2.6"/><circle cx="98" cy="26" r="3.4"/><circle cx="107" cy="16" r="4.4"/></g>
    <g class="fx qmark"><text x="96" y="36">?</text></g>
    <g class="fx zzz"><text x="92" y="30">z</text><text x="102" y="16">z</text></g>
  </svg>`;

  const PALETTE = `
    --lumi-accent: #7c5cff; --lumi-light: #c4b5ff; --lumi-deep: #23187a; --lumi-cyan: #22d3ee; --lumi-bulb: #67e8f9;
    --lumi-ink: #120c3a;`;

  const CHAR_CSS = `
  .svg { width: 100%; height: 100%; overflow: visible; display: block; filter: drop-shadow(0 8px 18px rgba(35,24,122,.45)); }
  .aura { transform-origin: 60px 70px; animation: aura 4s ease-in-out infinite; transition: opacity .5s; }
  @keyframes aura { 0%,100% { transform: scale(.92); opacity: .75 } 50% { transform: scale(1.04); opacity: 1 } }
  .shadow { fill: rgba(5,4,30,.28); transform-origin: 60px 124px; animation: shadow 3.6s ease-in-out infinite; }
  .stem { fill: none; stroke: var(--lumi-light); stroke-width: 3; stroke-linecap: round; }
  .bulb { fill: var(--lumi-bulb); transition: fill .4s; }
  .bulb-halo { opacity: .85; transform-origin: 64px 9px; animation: pulse 2.4s ease-in-out infinite; transition: opacity .4s; }
  .rays path { stroke: var(--lumi-cyan); stroke-width: 2; stroke-linecap: round; fill: none; }
  .rays { opacity: 0; transform-origin: 64px 9px; transition: opacity .4s; }
  .hand { fill: #9d85ff; stroke: rgba(35,24,122,.35); stroke-width: 1.2; }
  .arm { transition: transform .5s cubic-bezier(.3,1.4,.5,1); }
  .arm-l, .arm-l .hand { transform-origin: 27px 67px; } .arm-r, .arm-r .hand { transform-origin: 93px 67px; }
  .shine { fill: rgba(255,255,255,.5); } .shine2 { fill: rgba(255,255,255,.7); }
  .white { fill: #fff; }
  .pupil { fill: var(--lumi-ink); transition: transform .15s ease-out; }
  .spark { fill: #fff; transition: transform .15s ease-out; }
  .eye { transform-box: fill-box; transform-origin: center; transition: transform .25s cubic-bezier(.3,1.3,.5,1); }
  .open { transition: opacity .2s; }
  .joy, .lid { fill: none; stroke: var(--lumi-ink); stroke-width: 3.2; stroke-linecap: round; opacity: 0; transition: opacity .2s; }
  .brow { fill: none; stroke: var(--lumi-ink); stroke-width: 2.6; stroke-linecap: round; opacity: 0; transform-box: fill-box; transform-origin: center; transition: transform .35s cubic-bezier(.3,1.3,.5,1), opacity .3s; }
  .cheek { fill: #ff8fc7; opacity: .5; transition: opacity .4s; }
  .mouth { fill: none; stroke: var(--lumi-ink); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; transition: d .3s cubic-bezier(.3,1.2,.5,1); }
  .fx { opacity: 0; transition: opacity .3s; pointer-events: none; }
  .sparkles path { fill: var(--lumi-cyan); transform-box: fill-box; transform-origin: center; }
  .dots circle { fill: var(--lumi-light); }
  .qmark text { font: 800 26px system-ui, sans-serif; fill: var(--lumi-cyan); }
  .zzz text { fill: var(--lumi-light); font: 800 13px system-ui, sans-serif; }

  /* Réaction subtile à la souris (variables posées par JS) */
  .lean { transform-origin: 60px 112px; transform: translate(calc(var(--lx, 0) * 2px), calc(var(--ly, 0) * 1.5px)) rotate(calc(var(--lx, 0) * 5deg)); transition: transform .6s cubic-bezier(.2,.8,.3,1); }
  .face { transform: translate(calc(var(--lx, 0) * 2.6px), calc(var(--ly, 0) * 2px)); transition: transform .4s ease-out; }
  .float { animation: float 3.8s ease-in-out infinite; }
  .react { transform-origin: 60px 110px; transition: transform .5s cubic-bezier(.3,1.4,.5,1); }

  @keyframes float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
  @keyframes shadow { 0%,100% { transform: scaleX(1); opacity: 1 } 50% { transform: scaleX(.82); opacity: .6 } }
  @keyframes pulse { 0%,100% { transform: scale(.88); opacity: .6 } 50% { transform: scale(1.2); opacity: 1 } }

  .blink .open { transform-origin: center; }
  .blink .eye { transform: scaleY(.08); }

  /* --- Joie --- */
  [data-mood="happy"] .open { opacity: 0 } [data-mood="happy"] .joy { opacity: 1 }
  [data-mood="happy"] .cheek { opacity: .95 }
  [data-mood="happy"] .react { animation: joy .7s cubic-bezier(.3,1.5,.5,1) 2; }
  [data-mood="happy"] .arm-l .hand { animation: waveL .45s ease-in-out 4; }
  [data-mood="happy"] .arm-r .hand { animation: waveR .45s ease-in-out 4; }
  [data-mood="happy"] .sparkles { opacity: 1 } [data-mood="happy"] .sparkles path { animation: twinkle 1.2s ease-in-out infinite; }
  [data-mood="happy"] .sparkles path:nth-child(2) { animation-delay: .3s } [data-mood="happy"] .sparkles path:nth-child(3) { animation-delay: .6s }
  @keyframes joy { 0% { transform: scale(1) } 30% { transform: scale(1.06,.92) translateY(2px) } 60% { transform: scale(.96,1.06) translateY(-9px) } 100% { transform: scale(1) } }
  @keyframes waveL { 50% { transform: rotate(38deg) } }
  @keyframes waveR { 50% { transform: rotate(-38deg) } }
  @keyframes twinkle { 0%,100% { transform: scale(.4) rotate(0); opacity: .3 } 50% { transform: scale(1.1) rotate(45deg); opacity: 1 } }

  /* --- Réflexion --- */
  [data-mood="thinking"] .brow-r { opacity: 1; transform: translateY(-3px) rotate(-8deg); }
  [data-mood="thinking"] .brow-l { opacity: 1; transform: translateY(1px); }
  [data-mood="thinking"] .pupil, [data-mood="thinking"] .spark { transform: translate(2.6px, -3px) !important; }
  [data-mood="thinking"] .arm-r { transform: translate(-13px, 11px) rotate(55deg); }
  [data-mood="thinking"] .react { transform: rotate(4deg); }
  [data-mood="thinking"] .bulb { animation: think 1.1s ease-in-out infinite; }
  [data-mood="thinking"] .dots { opacity: 1 } [data-mood="thinking"] .dots circle { animation: dot 1.5s ease-in-out infinite; }
  [data-mood="thinking"] .dots circle:nth-child(2) { animation-delay: .2s } [data-mood="thinking"] .dots circle:nth-child(3) { animation-delay: .4s }
  @keyframes think { 50% { fill: #ffffff; } }
  @keyframes dot { 0%,100% { opacity: .25; transform: translateY(0) } 40% { opacity: 1; transform: translateY(-2px) } }

  /* --- Sommeil --- */
  [data-mood="sleepy"] .open { opacity: 0 } [data-mood="sleepy"] .lid { opacity: 1 }
  [data-mood="sleepy"] .bulb { fill: #6b6f9c; } [data-mood="sleepy"] .bulb-halo { opacity: .1; animation: none; }
  [data-mood="sleepy"] .aura { opacity: .35 }
  [data-mood="sleepy"] .zzz { opacity: 1 } [data-mood="sleepy"] .zzz text { animation: zzz 2.6s ease-in-out infinite; }
  [data-mood="sleepy"] .zzz text:nth-child(2) { animation-delay: 1.3s }
  [data-mood="sleepy"] .float { animation: breathe 4.5s ease-in-out infinite; }
  [data-mood="sleepy"] .react { transform: rotate(-6deg) translateY(2px); }
  [data-mood="sleepy"] .arm { transform: rotate(0deg) translateY(3px); }
  @keyframes breathe { 0%,100% { transform: scale(1,1) } 50% { transform: scale(1.03,.97) translateY(1px) } }
  @keyframes zzz { 0% { transform: translate(0,8px); opacity: 0 } 40% { opacity: 1 } 100% { transform: translate(8px,-8px); opacity: 0 } }

  /* --- Confusion --- */
  [data-mood="confused"] .react { transform: rotate(-9deg); }
  [data-mood="confused"] .brow-l { opacity: 1; transform: translateY(2px) rotate(12deg); }
  [data-mood="confused"] .brow-r { opacity: 1; transform: translateY(-4px) rotate(-10deg); }
  [data-mood="confused"] .eye-l { transform: scale(.82); }
  [data-mood="confused"] .eye-r { transform: scale(1.08); }
  [data-mood="confused"] .arm-l { transform: translate(3px, -13px) rotate(135deg); }
  [data-mood="confused"] .qmark { opacity: 1 } [data-mood="confused"] .qmark text { animation: qmark 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: bottom center; }
  [data-mood="confused"] .bulb { fill: #f0abfc; }
  @keyframes qmark { 0%,100% { transform: rotate(-10deg) } 50% { transform: rotate(12deg) translateY(-3px) } }

  /* --- Aide --- */
  [data-mood="helping"] .bulb { fill: #ffffff; }
  [data-mood="helping"] .bulb-halo { animation-duration: 1.2s; opacity: 1; }
  [data-mood="helping"] .rays { opacity: 1; animation: spin 6s linear infinite; }
  [data-mood="helping"] .aura { opacity: 1; animation-duration: 2s; }
  [data-mood="helping"] .arm-r { transform: translate(9px, -4px) rotate(-125deg); }
  [data-mood="helping"] .arm-r .hand { animation: point 1s ease-in-out infinite; }
  [data-mood="helping"] .brow { opacity: 1; transform: translateY(-2px); }
  [data-mood="helping"] .eye { transform: scale(1.06); }
  [data-mood="helping"] .react { transform: rotate(-3deg) translateY(-2px); }
  [data-mood="helping"] .sparkles { opacity: .9 } [data-mood="helping"] .sparkles path { animation: twinkle 1.6s ease-in-out infinite; }
  @keyframes spin { to { transform: rotate(360deg) } }
  @keyframes point { 50% { transform: rotate(-14deg) } }

  /* --- Inquiétude / surprise / clin d'œil --- */
  [data-mood="worried"] .bulb { fill: #fb923c; }
  [data-mood="worried"] .brow-l { opacity: 1; transform: rotate(-14deg) translateY(-1px); }
  [data-mood="worried"] .brow-r { opacity: 1; transform: rotate(14deg) translateY(-1px); }
  [data-mood="worried"] .react { animation: shake .5s ease-in-out 1; }
  @keyframes shake { 20%,60% { transform: translateX(-3px) } 40%,80% { transform: translateX(3px) } }
  [data-mood="surprised"] .eye { transform: scale(1.14); }
  [data-mood="surprised"] .brow { opacity: 1; transform: translateY(-5px); }
  [data-mood="surprised"] .react { animation: hop .5s cubic-bezier(.3,1.5,.5,1) 1; }
  @keyframes hop { 40% { transform: translateY(-13px) } }
  [data-mood="wink"] .eye-r .open { opacity: 0 } [data-mood="wink"] .eye-r .joy { opacity: 1 }
  [data-mood="wink"] .cheek { opacity: .85 }

  .party .react { animation: party .6s ease-in-out 4 !important; }
  @keyframes party { 25% { transform: rotate(-14deg) translateY(-9px) } 75% { transform: rotate(14deg) translateY(-9px) } }
  `;

  const MOOD_ALIAS = { sleeping: 'sleepy', sleep: 'sleepy', help: 'helping', joy: 'happy' };

  /** Applique une humeur à un personnage (stage = conteneur, mouth = <path>) */
  function paintMood(stage, mouth, name) {
    name = MOOD_ALIAS[name] || name;
    stage.dataset.mood = name;
    mouth.setAttribute('d', MOUTHS[name] || MOUTHS.idle);
    return name;
  }

  /** Oriente regard + corps vers un point de l'écran */
  function paintLook(stage, svg, pupils, px, py) {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.5;
    const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 320);
    const tx = (dx / d) * k * 3.3, ty = (dy / d) * k * 3.3;
    pupils.forEach((p) => (p.style.transform = `translate(${tx}px, ${ty}px)`));
    stage.style.setProperty('--lx', ((dx / d) * Math.min(1, d / 600)).toFixed(3));
    stage.style.setProperty('--ly', ((dy / d) * Math.min(1, d / 600)).toFixed(3));
  }

  const STYLE = `
  :host {
    ${PALETTE}
    --lumi-bg: rgba(255,255,255,.92); --lumi-solid: #ffffff; --lumi-fg: #0e1230; --lumi-muted: #545a80; --lumi-line: rgba(70,80,160,.16);
    --lumi-chip: rgba(124,92,255,.09); --lumi-strong: #5b3df5; --lumi-size: 84px;
    position: fixed; z-index: 2147483000; left: 0; top: 0;
    font: 15px/1.5 "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    color: var(--lumi-fg);
    transition: none;
  }
  @media (prefers-color-scheme: dark) {
    :host(:not([theme="light"])) { --lumi-bg: rgba(13,16,40,.86); --lumi-solid:#111536; --lumi-fg:#eef0ff; --lumi-muted:#a8aed6; --lumi-line: rgba(148,160,255,.18); --lumi-chip: rgba(124,92,255,.16); --lumi-strong:#b4a6ff; }
  }
  :host([theme="dark"]) { --lumi-bg: rgba(13,16,40,.86); --lumi-solid:#111536; --lumi-fg:#eef0ff; --lumi-muted:#a8aed6; --lumi-line: rgba(148,160,255,.18); --lumi-chip: rgba(124,92,255,.16); --lumi-strong:#b4a6ff; }
  :host([hidden]) { display: none; }
  :host(.flying) { transition: left .8s cubic-bezier(.5,-0.3,.3,1.3), top .8s cubic-bezier(.5,-0.3,.3,1.3); }
  * { box-sizing: border-box; }
  button { font: inherit; color: inherit; }

  .bot {
    position: relative; width: var(--lumi-size); height: calc(var(--lumi-size) * 1.08);
    padding: 0; border: 0; background: none; cursor: grab; touch-action: none;
    border-radius: 50%; display: block; transition: transform .3s cubic-bezier(.3,1.4,.5,1);
  }
  .bot:hover { transform: scale(1.06); }
  .bot:active { cursor: grabbing; transform: scale(.96); }
  .bot:focus-visible { outline: 3px solid var(--lumi-cyan); outline-offset: 4px; }
  .stage { display: block; width: 100%; height: 100%; }
  ${CHAR_CSS}

  /* Pastille de conseils en attente */
  .badge {
    position: absolute; top: 4px; right: 2px; min-width: 22px; height: 22px; padding: 0 6px;
    border-radius: 11px; background: linear-gradient(135deg,#ff5c8a,#ff2e63); color: #fff; font: 700 12px/22px system-ui; text-align: center;
    box-shadow: 0 0 0 3px var(--lumi-solid), 0 0 16px rgba(255,46,99,.6); animation: pop .4s cubic-bezier(.3,1.6,.5,1);
  }
  @keyframes pop { from { transform: scale(0) } }

  /* Bulle & menu — verre dépoli */
  .panel {
    position: absolute; bottom: calc(100% + 12px); width: min(330px, calc(100vw - 24px));
    background: var(--lumi-bg); color: var(--lumi-fg); border: 1px solid var(--lumi-line);
    -webkit-backdrop-filter: blur(20px) saturate(1.5); backdrop-filter: blur(20px) saturate(1.5);
    border-radius: 20px; padding: 14px 16px 12px;
    box-shadow: 0 30px 70px -20px rgba(10,8,50,.55), 0 0 0 1px rgba(255,255,255,.04) inset, 0 0 40px -10px rgba(34,211,238,.25);
    animation: rise .38s cubic-bezier(.2,1.3,.4,1);
  }
  :host([side="right"]) .panel { right: 0; transform-origin: bottom right; } :host([side="left"]) .panel { left: 0; transform-origin: bottom left; }
  :host([vside="below"]) .panel { bottom: auto; top: calc(100% + 12px); }
  :host([vside="below"][side="right"]) .panel { transform-origin: top right; } :host([vside="below"][side="left"]) .panel { transform-origin: top left; }
  .panel::before {
    content: ""; position: absolute; left: 18px; right: 18px; top: -1px; height: 2px; border-radius: 2px;
    background: linear-gradient(90deg, transparent, var(--lumi-cyan), var(--lumi-accent), transparent); opacity: .9;
  }
  .panel[hidden] { display: none; }
  .panel::after {
    content: ""; position: absolute; bottom: -7px; width: 12px; height: 12px; background: var(--lumi-solid);
    border-right: 1px solid var(--lumi-line); border-bottom: 1px solid var(--lumi-line); transform: rotate(45deg);
  }
  :host([side="right"]) .panel::after { right: 34px; } :host([side="left"]) .panel::after { left: 34px; }
  :host([vside="below"]) .panel::after { bottom: auto; top: -7px; transform: rotate(225deg); }
  @keyframes rise { from { opacity: 0; transform: translateY(10px) scale(.92); filter: blur(4px) } }

  .head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
  .name { font-weight: 800; font-size: 13px; letter-spacing: .04em; background: linear-gradient(90deg, var(--lumi-strong), var(--lumi-cyan)); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--lumi-cyan); box-shadow: 0 0 10px var(--lumi-cyan); animation: pulse 2s ease-in-out infinite; }
  .tag { font-size: 11px; font-weight: 600; color: var(--lumi-muted); background: var(--lumi-chip); padding: 2px 9px; border-radius: 99px; border: 1px solid var(--lumi-line); }
  .x { margin-left: auto; width: 28px; height: 28px; border: 0; border-radius: 9px; background: transparent; cursor: pointer; color: var(--lumi-muted); font-size: 18px; line-height: 1; transition: background .2s, color .2s, transform .2s; }
  .x:hover { background: var(--lumi-chip); color: var(--lumi-fg); transform: rotate(90deg); }
  .text { margin: 4px 0 0; min-height: 1.5em; }
  .text b { color: var(--lumi-strong); }
  .actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .actions:empty { display: none; }
  .btn {
    border: 1px solid var(--lumi-line); background: var(--lumi-chip); border-radius: 11px; padding: 7px 12px;
    cursor: pointer; font-size: 13.5px; font-weight: 600; transition: transform .15s, box-shadow .2s, border-color .2s;
    animation: btnIn .4s cubic-bezier(.2,1.3,.4,1) backwards;
  }
  .btn:nth-child(2) { animation-delay: .05s } .btn:nth-child(3) { animation-delay: .1s } .btn:nth-child(n+4) { animation-delay: .15s }
  @keyframes btnIn { from { opacity: 0; transform: translateY(6px) } }
  .btn:hover { transform: translateY(-1px); border-color: var(--lumi-accent); box-shadow: 0 6px 18px -8px rgba(124,92,255,.7); }
  .btn.primary { background: linear-gradient(135deg, #8b6cff, #5b3df5); color: #fff; border-color: transparent; box-shadow: 0 6px 20px -8px rgba(124,92,255,.9); }
  .btn.primary:hover { box-shadow: 0 8px 24px -6px rgba(124,92,255,.9), 0 0 0 3px rgba(34,211,238,.25); }
  .btn:focus-visible, .x:focus-visible, .link:focus-visible, .item:focus-visible, .seg button:focus-visible, .switch:focus-visible { outline: 2px solid var(--lumi-cyan); outline-offset: 2px; }
  .foot { display: flex; gap: 14px; margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--lumi-line); }
  .foot:empty { display: none; }
  .link { background: none; border: 0; padding: 0; color: var(--lumi-muted); font-size: 12px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--lumi-line); transition: color .2s; }
  .link:hover { color: var(--lumi-fg); text-decoration-color: var(--lumi-cyan); }
  .why { margin-top: 8px; font-size: 12.5px; color: var(--lumi-muted); background: var(--lumi-chip); border-radius: 12px; padding: 9px 11px; border-left: 3px solid var(--lumi-cyan); animation: rise .3s ease-out; }
  .why[hidden] { display: none; }
  .progress { height: 4px; border-radius: 2px; background: var(--lumi-line); margin-top: 12px; overflow: hidden; }
  .progress i { display: block; height: 100%; background: linear-gradient(90deg, var(--lumi-accent), var(--lumi-cyan)); transition: width .5s cubic-bezier(.3,1,.4,1); box-shadow: 0 0 10px var(--lumi-cyan); }

  .menu-list { display: grid; gap: 4px; margin-top: 6px; }
  .item {
    display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; border: 1px solid transparent; background: transparent;
    padding: 8px 10px; border-radius: 12px; cursor: pointer; font-size: 14px; font-weight: 600; transition: background .2s, border-color .2s, transform .2s;
  }
  .item:hover { background: var(--lumi-chip); border-color: var(--lumi-line); transform: translateX(2px); }
  .item .ico { width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center; background: var(--lumi-chip); font-size: 15px; flex: none; border: 1px solid var(--lumi-line); }
  .item small { display: block; color: var(--lumi-muted); font-size: 12px; font-weight: 400; }
  .kbd { font: 600 11px ui-monospace, monospace; border: 1px solid var(--lumi-line); border-bottom-width: 2px; border-radius: 5px; padding: 0 4px; }

  .seg { display: grid; grid-template-columns: repeat(3,1fr); gap: 4px; background: var(--lumi-chip); padding: 4px; border-radius: 13px; margin: 8px 0 6px; border: 1px solid var(--lumi-line); }
  .seg button { border: 0; background: transparent; padding: 7px 4px; border-radius: 9px; cursor: pointer; font-size: 13px; font-weight: 700; color: var(--lumi-muted); transition: background .2s, color .2s; }
  .seg button[aria-checked="true"] { background: linear-gradient(135deg, #8b6cff, #5b3df5); color: #fff; box-shadow: 0 4px 14px -6px rgba(124,92,255,.9); }
  .hint { font-size: 12.5px; color: var(--lumi-muted); min-height: 2.6em; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 0; font-size: 14px; border-top: 1px solid var(--lumi-line); }
  .switch { position: relative; width: 42px; height: 24px; border-radius: 12px; border: 0; background: var(--lumi-line); cursor: pointer; flex: none; transition: background .2s; }
  .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .25s cubic-bezier(.3,1.4,.5,1); box-shadow: 0 1px 3px rgba(0,0,0,.25); }
  .switch[aria-checked="true"] { background: linear-gradient(135deg, var(--lumi-accent), var(--lumi-cyan)); }
  .switch[aria-checked="true"]::after { transform: translateX(18px); }
  .caret::after { content: "▍"; animation: caret .8s steps(1) infinite; color: var(--lumi-cyan); }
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
          <div class="head"><span class="dot" aria-hidden="true"></span><span class="name">Lumi</span><span class="tag"></span>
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
      if (this.sleepGrace && Date.now() < this.sleepGrace) return; // laisse le temps de voir Lumi s'endormir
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
        if (aide) this.suggest({ id: 'aide:' + (el.name || el.id), prio: 'normal', mood: 'helping', once: 'session',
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
      let text, actions = [], mood = 'confused', reason = 'Tu as cliqué plusieurs fois très vite au même endroit.';

      if (target && (target.disabled || target.getAttribute('aria-disabled') === 'true')) {
        const form = target.form || target.closest('form');
        const missing = form ? [...form.elements].filter((el) => this.isField(el) && el.willValidate && !el.validity.valid) : [];
        if (missing.length) {
          text = `Ce bouton est grisé car il manque encore : ${missing.slice(0, 3).map((m) => `<b>${esc(labelOf(m))}</b>`).join(', ')}${missing.length > 3 ? ` et ${missing.length - 3} autre${missing.length > 4 ? 's' : ''}` : ''}.`;
          mood = 'helping';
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
      this.suggest({ id: 'rage', prio: 'high', mood, repeat: true, text, actions, reason });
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
        this.suggest({ id: 'perdu', prio: 'normal', mood: 'helping', once: 'session',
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
      paintLook(this.$.stage, this.$.svg, this.$.pupils, px, py);
    }
    lookAtEl(el) {
      const r = el.getBoundingClientRect();
      this.look(r.left + r.width / 2, r.top + r.height / 2);
    }

    /* ---------- humeur ---------- */
    mood(name, ms = 2500) {
      name = paintMood(this.$.stage, this.$.mouth, name);
      this.moodName = name;
      this.dispatchEvent(new CustomEvent('lumi:mood', { bubbles: true, detail: { mood: name } }));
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
      const colors = ['#7c5cff', '#22d3ee', '#c4b5ff', '#ffffff', '#f0abfc'];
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
      { mood: 'helping', actions: secs.slice(0, 6).map((s) => ({ label: s.label, run: () => this.goTo(s.el) })), noFoot: true, duration: 20000 });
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
        .filter((el) => (el.offsetParent || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden')
        .sort((a, b) => (+a.dataset.lumiEtape || 0) - (+b.dataset.lumiEtape || 0));
      if (!steps.length) return;
      this.closeAll();
      this.tourState = { steps, i: 0, home: { x: this.x, y: this.y }, prevFocus: document.activeElement };
      const spot = document.createElement('div');
      spot.setAttribute('aria-hidden', 'true');
      spot.style.cssText = `position:fixed;z-index:2147482999;pointer-events:none;border-radius:14px;
        box-shadow:0 0 0 2px #22d3ee, 0 0 30px 6px rgba(34,211,238,.45), 0 0 0 9999px rgba(5,7,25,.66);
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
      this.show_({ id: 'tour', prio: 'user', sticky: true, noFoot: true, mood: last ? 'happy' : 'helping',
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

  /* ------------------------------------------------------------------ */
  /*  <lumi-avatar mood="happy"> : le personnage seul, décoratif         */
  /*  (même dessin, mêmes humeurs, suit la souris, cligne des yeux)      */
  /* ------------------------------------------------------------------ */
  class LumiAvatar extends HTMLElement {
    static get observedAttributes() { return ['mood']; }
    connectedCallback() {
      if (this.shadowRoot) return;
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>:host { ${PALETTE} display: inline-block; width: 240px; aspect-ratio: 132 / 150; }
        .stage { display: block; width: 100%; height: 100%; } ${CHAR_CSS}
        .svg { filter: drop-shadow(0 20px 40px rgba(35,24,122,.55)); }
        @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }</style>
        <span class="stage" data-mood="idle">${SVG}</span>`;
      this.setAttribute('aria-hidden', 'true');
      this.$ = { stage: root.querySelector('.stage'), mouth: root.querySelector('.mouth'), svg: root.querySelector('.svg'),
        pupils: [...root.querySelectorAll('.pupil, .spark')] };
      this.ac = new AbortController();
      let raf = 0;
      document.addEventListener('pointermove', (e) => {
        if (raf || this.$.stage.dataset.mood === 'sleepy') return;
        raf = requestAnimationFrame(() => { raf = 0; paintLook(this.$.stage, this.$.svg, this.$.pupils, e.clientX, e.clientY); });
      }, { passive: true, signal: this.ac.signal });
      const blink = () => {
        this.blinkT = setTimeout(() => {
          if (this.$.stage.dataset.mood !== 'sleepy') {
            this.$.stage.classList.add('blink');
            setTimeout(() => this.$.stage.classList.remove('blink'), 150);
          }
          blink();
        }, 2200 + Math.random() * 3800);
      };
      blink();
      this.attributeChangedCallback();
    }
    disconnectedCallback() { this.ac?.abort(); clearTimeout(this.blinkT); }
    attributeChangedCallback() { if (this.$) paintMood(this.$.stage, this.$.mouth, this.getAttribute('mood') || 'idle'); }
    set mood(v) { this.setAttribute('mood', v); }
    get mood() { return this.getAttribute('mood') || 'idle'; }
    party() {
      const s = this.$.stage;
      s.classList.remove('party'); void s.offsetWidth; s.classList.add('party');
      setTimeout(() => s.classList.remove('party'), 2500);
    }
  }
  customElements.define('lumi-avatar', LumiAvatar);

  // Auto-injection si la page ne place pas la balise elle-même
  const boot = () => {
    if (!document.querySelector('lumi-mascotte') && !SCRIPT?.hasAttribute('data-manuel')) {
      document.body.appendChild(document.createElement('lumi-mascotte'));
    }
    window.Lumi = document.querySelector('lumi-mascotte');
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
