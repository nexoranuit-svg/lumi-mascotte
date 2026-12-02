/*!
 * Lumi — mascotte d'interface contextuelle
 * Défi CESI Arras · Nuit de l'Info 2026 « Réinventer la mascotte de l'interface »
 *
 * Web Component autonome, sans dépendance, sans IA, sans requête réseau.
 * Intégration : <script src="lumi.js" defer></script>  →  <lumi-mascotte></lumi-mascotte>
 *
 * Principes :
 *  1. Utile    : n'intervient que sur des signaux concrets (erreur, hésitation, blocage, perte).
 *  2. Discret  : limiteur de fréquence, 3 modes, jamais d'interruption pendant la frappe, jamais de vol de focus.
 *  3. Contrôle : chaque message dit POURQUOI il apparaît, peut être banni, la mascotte se cache / se déplace.
 *  4. Inclusif : clavier, lecteurs d'écran (aria-live), prefers-reduced-motion, FR / EN / AR (RTL).
 *
 * Données : seules les préférences ci-dessous sont gardées, en localStorage, sous la clé « lumi:v1 » :
 *   mode, animations, masquée, position, messages bannis, astuces déjà vues, nombre de visites.
 *   Le contenu des champs de formulaire n'est jamais lu pour être stocké ni transmis.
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
  /*  Modes : gap = délai minimal entre deux interventions spontanées   */
  /* ------------------------------------------------------------------ */
  const MODES = {
    muet:    { gap: Infinity, minPrio: 3 },   // Silence
    discret: { gap: 45000,    minPrio: 1 },   // Calme (défaut)
    bavard:  { gap: 9000,     minPrio: 0 },   // Interactif
  };
  const PRIO = { low: 0, normal: 1, high: 2, user: 3 };
  const TYPING_PAUSE = 2500; // ms sans frappe avant qu'un conseil non urgent puisse s'afficher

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
    listening: 'M56.5 79 a3.5 4 0 1 0 7 0 a3.5 4 0 1 0 -7 0',
  };

  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ------------------------------------------------------------------ */
  /*  Textes : français (défaut), anglais, arabe                        */
  /*  La langue suit <html lang> (ou l'attribut lang de la balise).     */
  /* ------------------------------------------------------------------ */
  const I18N = {
    fr: {
      q: (s) => `« ${s} »`,
      list: (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1]),
      more: (n) => `${n} autre${n > 1 ? 's' : ''}`,
      modes: {
        muet: ['Silence', 'Je ne parle que si tu me cliques. Les conseils attendent dans une pastille.'],
        discret: ['Calme', 'Seulement quand tu sembles bloqué·e. Recommandé.'],
        bavard: ['Interactif', 'En plus : astuces au survol, encouragements et petits clins d\'œil.'],
      },
      assistant: 'Assistante Lumi',
      bot: 'Lumi, ton assistante. Ouvrir le menu',
      botPending: (n) => `Lumi, ton assistante. ${n} conseil${n > 1 ? 's' : ''} en attente. Ouvrir`,
      close: 'Fermer (Échap)', menuLabel: 'Menu de Lumi',
      tag: { high: 'important', normal: 'conseil', low: 'astuce', pending: 'en attente', bravo: 'bravo' },
      why: 'Pourquoi ce message ?', whyPrefix: 'Pourquoi je te parle :', ban: 'Ne plus me le dire',
      banned: 'C\'est noté, je ne te le redirai plus. 🤐',
      mHelp: ['Que puis-je faire ici ?', 'Les sections et actions de cette page'],
      mTour: ['Visite guidée', 'Je te montre l\'essentiel en 1 minute'],
      mSettings: ['Réglages', 'Silence, calme ou interactif'],
      mHide: ['Me cacher', 'Un petit bouton permet de me rappeler'],
      modeTag: (m) => `mode ${m.toLowerCase()}`,
      sTitle: 'Réglages', sLevel: 'Niveau d\'intervention', sAnim: 'Animations', sBanned: (n) => `Messages masqués : ${n}`,
      sReset: 'Tout réinitialiser', sPos: 'Position', sPosHint: 'glisser ou flèches', sRecenter: 'Replacer',
      sPrivacy: '🔒 Réglages gardés dans ce navigateur uniquement. Lumi n\'envoie rien sur le réseau.',
      resetDone: 'Mémoire effacée, position réinitialisée. On repart à zéro ! ✨',
      recentered: 'Je reprends ma place habituelle. 😊',
      modeOn: (m) => `Mode ${m} activé`,
      hiddenAnnounce: 'Lumi est masquée. Utilise le bouton « Afficher Lumi » ou Alt + L pour la rappeler.',
      revive: 'Afficher Lumi', back: 'Me revoilà ! 👋',
      welcome: 'Salut, moi c\'est <b>Lumi</b> ! ✨ Je reste dans mon coin et je n\'interviens que si tu sembles bloqué·e. Tu peux me déplacer, me faire taire ou me cacher à tout moment.',
      wTour: 'Visite guidée', wSettings: 'Réglages', wOk: 'Compris !',
      prev: 'Précédent', next: 'Suivant', done: 'Terminer ✓', skip: 'Passer',
      tourEnd: 'Et voilà ! Je retourne dans mon coin. Clique-moi si besoin. 😊',
      helpSections: (n, t) => `Cette page contient <b>${n} sections</b>${t ? ` et ${t} astuces cachées (survole les éléments marqués 💡)` : ''}. Où veux-tu aller ?`,
      helpSimple: 'Cette page est simple : parcours-la tranquillement, je surveille les embûches. 😉',
      party: '🎶 Mode fête activé ! Tu connais les classiques, toi. 🕹️',
      eRequired: (l) => `Le champ ${l} est obligatoire.`,
      eEmailAt: 'Il manque l\'arobase « @ » dans ton adresse e-mail.',
      eEmailDomain: 'L\'adresse e-mail semble incomplète : il manque peut-être le domaine (ex. « @exemple.fr »).',
      eUrl: (l) => `${l} doit commencer par https://`,
      eShort: (l, min, n) => `${l} doit contenir au moins ${min} caractères (tu en as ${n}).`,
      eLong: (l, max) => `${l} est limité à ${max} caractères.`,
      eMin: (l, v) => `La valeur minimale pour ${l} est ${v}.`,
      eMax: (l, v) => `La valeur maximale pour ${l} est ${v}.`,
      ePattern: (l) => `Le format de ${l} n'est pas reconnu.`,
      eGeneric: (l) => `${l} contient une erreur.`,
      fix: 'Corriger', errReason: (l) => `La valeur saisie dans ${l} ne respecte pas le format attendu.`,
      struggle: (l, n, msg, ex) => `${l} te résiste un peu (${n}e essai), on y va pas à pas. ${msg}${ex ? ` Exemple valide : <b>${ex}</b>.` : ''}`,
      struggleReason: (l, n) => `${l} a été refusé ${n} fois. Je donne plus de détails qu'au premier essai.`,
      rewrite: (l, a) => `Tu as effacé ${l} plusieurs fois. ${a || 'Prends ton temps : je te dirai tout de suite si le format ne va pas.'}`,
      rewriteReason: 'Le champ a été vidé puis réécrit plusieurs fois.',
      invalidMany: (n, names) => `Presque ! <b>${n} champs</b> sont à revoir : ${names}.`,
      goFirst: 'Aller au premier', invalidReason: 'Le formulaire a été envoyé avec des champs invalides.',
      submitOk: 'C\'est envoyé ! 🎉 Bien joué.', submitReason: 'Le formulaire a été validé.',
      aide: (l, a) => `Un coup de main pour ${l} ? ${a}`,
      aideReason: (s) => `Ton curseur est dans ce champ depuis plus de ${s} s sans avancer.`,
      aideGen: (l) => `Tu hésites sur ${l} ? Pas de pression : passe au champ suivant avec <span class="kbd">Tab</span> et reviens plus tard.`,
      aideGenReason: 'Le champ est vide depuis un moment alors qu\'il a le focus.',
      rageMissing: (names) => `Ce bouton est grisé car il manque encore : ${names}.`,
      takeMe: 'M\'y emmener', rageDisabledReason: 'Le bouton est désactivé tant que le formulaire est incomplet.',
      rageDisabled: 'Ce bouton est désactivé pour le moment. Il s\'activera dès que les conditions seront réunies.',
      rageSlow: 'Ça ne réagit pas comme prévu ? 🤔 Le chargement prend peut-être un peu de temps : un seul clic suffit, je surveille.',
      rageDead: 'Cette zone n\'est pas cliquable. 🙂 Tu cherches quelque chose ? Je peux te montrer ce qu\'on peut faire ici.',
      whatHere: 'Que puis-je faire ici ?', rageReason: 'Tu as cliqué plusieurs fois très vite au même endroit.',
      lost: 'Tu sembles chercher quelque chose. Je t\'emmène directement à une section ?',
      lostReason: 'Tu as fait plusieurs allers-retours rapides dans la page.',
      tipReason: 'Tu survoles cet élément depuis un moment : il cache une fonctionnalité utile.',
      copied: 'Copié dans le presse-papiers ✓', copiedReason: 'Tu viens de copier du texte.',
      offline: 'Oups, la connexion vient de sauter. 📡 Pas de panique : <b>ce que tu as saisi reste dans la page</b>, n\'actualise pas.',
      offlineReason: 'Le navigateur signale une perte de connexion réseau.',
      online: 'Connexion rétablie ! Tu peux reprendre là où tu en étais.', onlineReason: 'Le navigateur signale le retour du réseau.',
      backField: (l) => `Re-bonjour ! 👋 Tu remplissais ${l}. On reprend ?`, hello: 'Re-bonjour ! 👋', resume: 'Reprendre',
      backReason: 'Tu as quitté cet onglet plus d\'une minute.',
      night: (h, m) => `Il est ${h}h${m}… 🌙 Pense à boire un verre d'eau, la nuit est encore longue !`,
      nightReason: 'Il est tard et tu es actif·ve depuis un moment.',

      // --- Conversation (voix ou texte)
      bcp: 'fr-FR',
      mTalk: ['Parler à Lumi', 'Message vocal ou question écrite'],
      talkTitle: 'Parler à Lumi', micStart: 'Enregistrer un message vocal', micStop: 'Arrêter l\'enregistrement',
      talkIdle: 'Appuie sur le micro et pose ta question, ou écris-la.', listening: 'Je t\'écoute…', processing: 'Je réfléchis…',
      askPh: 'Écris ta question…', askLabel: 'Ta question pour Lumi', send: 'Envoyer', listen: '🔊 Écouter', you: 'Toi', yourClip: 'Ton message vocal',
      privLocal: '🔒 Transcription sur ton appareil. Ton enregistrement reste en mémoire, il n\'est ni envoyé ni sauvegardé.',
      privRemote: '⚠️ Ton navigateur transcrit la voix avec son propre service en ligne (Lumi, elle, n\'envoie rien). Tu peux aussi écrire.',
      privNone: 'Ton navigateur ne sait pas transcrire la voix : ton message vocal reste écoutable ici, et tu peux écrire ta question.',
      consent: 'Pour comprendre ta voix, ton navigateur va envoyer l\'audio à son service de reconnaissance (par exemple Google pour Chrome). Lumi n\'envoie rien elle-même et rien n\'est sauvegardé.',
      consentYes: 'J\'accepte', consentNo: 'Enregistrer sans transcription',
      installing: 'Préparation de la reconnaissance vocale sur ton appareil…',
      noMic: 'Aucun micro disponible dans ce navigateur. Tu peux écrire ta question.',
      micDenied: 'Accès au micro refusé. Tu peux l\'autoriser dans ton navigateur, ou écrire ta question.',
      noSpeech: 'Je n\'ai rien entendu. Réessaie un peu plus près du micro, ou écris ta question.',
      srFail: 'La transcription a échoué. Ton message vocal est gardé ci-dessous : tu peux l\'écouter ou écrire ta question.',
      clipOnly: 'Message enregistré (sans transcription). Écris-moi ta question pour que je puisse t\'aider.',
      voiceLabel: 'Lire mes messages à voix haute',
      chips: ['Que puis-je faire ici ?', 'Pourquoi le bouton est grisé ?', 'Emmène-moi aux scénarios', 'Tais-toi'],
      rGreet: 'Salut ! 👋 Je suis là si tu as besoin. Demande-moi de t\'aider, de t\'emmener quelque part ou de changer de mode.',
      rWho: 'Je suis <b>Lumi</b>, une petite lanterne qui aide sans déranger. Je comprends ce qui se passe sur la page et je n\'interviens que si tu bloques.',
      rThanks: 'Avec plaisir ! 😊', rJoke: 'Pourquoi les lanternes ne mentent jamais ? Parce qu\'elles sont toujours <b>transparentes</b>. 💡',
      rTime: (h, m) => `Il est ${h}h${m}.`,
      rSilence: 'D\'accord, je passe en mode <b>Silence</b>. Clique sur moi quand tu veux.',
      rCalm: 'Mode <b>Calme</b> activé : je n\'interviens que si tu bloques.', rInteractive: 'Mode <b>Interactif</b> activé : je te donnerai plus d\'astuces.',
      rHide: 'Je me cache. Le bouton « Afficher Lumi » ou Alt + L me fera revenir. 👋', rTour: 'C\'est parti pour la visite guidée !',
      rPrivacy: 'Je garde seulement mes réglages dans ce navigateur (mode, position, messages masqués). Ta voix et tes réponses de formulaire ne sont jamais sauvegardées, et je n\'envoie rien sur le réseau.',
      rGoto: (s) => `Je t\'emmène à « ${s} ». 🧭`, rGotoWhich: 'Où veux-tu aller ?',
      rNoProblem: 'Je ne vois pas d\'erreur sur cette page pour l\'instant. Dis-moi ce qui ne marche pas, ou clique 4 fois sur l\'élément qui bloque : je regarderai.',
      rUnknown: 'Je n\'ai pas bien compris. 🤔 Je peux t\'aider sur cette page, expliquer une erreur, t\'emmener à une section, changer de mode ou me cacher.',
      tagAnswer: 'réponse',

      stReady: 'Prête', stListening: 'En écoute', stSpeaking: 'Lumi parle', stPreview: 'À vérifier',
      previewHint: 'Écoute ton message, corrige le texte si besoin, puis envoie-le.', heardLabel: 'Ce que j\'ai compris (modifiable)',
      sendVoice: 'Envoyer', rerecord: 'Réenregistrer', discard: 'Effacer', playClip: 'Écouter mon message', pauseClip: 'Mettre en pause',
      captionLabel: 'Lumi dit', ttsPause: 'Pause', ttsResume: 'Reprendre', ttsStop: 'Arrêter', ttsReplay: 'Réécouter',
      repliesOn: 'Réponses vocales activées', repliesOff: 'Réponses vocales coupées', clipReceived: 'J\'ai bien reçu ton message vocal, mais je ne peux pas le transcrire ici. Écris-moi ta question et je t\'aide tout de suite.',
    },
    en: {
      q: (s) => `“${s}”`,
      list: (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]),
      more: (n) => `${n} more`,
      modes: {
        muet: ['Silent', 'I only speak when you click me. Tips wait in a small badge.'],
        discret: ['Calm', 'Only when you seem stuck. Recommended.'],
        bavard: ['Interactive', 'Plus: hover tips, encouragement and a few friendly winks.'],
      },
      assistant: 'Lumi assistant',
      bot: 'Lumi, your assistant. Open the menu',
      botPending: (n) => `Lumi, your assistant. ${n} tip${n > 1 ? 's' : ''} waiting. Open`,
      close: 'Close (Esc)', menuLabel: 'Lumi menu',
      tag: { high: 'important', normal: 'tip', low: 'hint', pending: 'waiting', bravo: 'well done' },
      why: 'Why am I seeing this?', whyPrefix: 'Why I\'m talking to you:', ban: 'Don\'t tell me again',
      banned: 'Got it, I won\'t say that again. 🤐',
      mHelp: ['What can I do here?', 'Sections and actions on this page'],
      mTour: ['Guided tour', 'The essentials in one minute'],
      mSettings: ['Settings', 'Silent, calm or interactive'],
      mHide: ['Hide me', 'A small button lets you call me back'],
      modeTag: (m) => `${m.toLowerCase()} mode`,
      sTitle: 'Settings', sLevel: 'How often I step in', sAnim: 'Animations', sBanned: (n) => `Muted messages: ${n}`,
      sReset: 'Reset everything', sPos: 'Position', sPosHint: 'drag or arrow keys', sRecenter: 'Reset',
      sPrivacy: '🔒 Settings stay in this browser only. Lumi sends nothing over the network.',
      resetDone: 'Memory cleared, position reset. Fresh start! ✨',
      recentered: 'Back to my usual spot. 😊',
      modeOn: (m) => `${m} mode on`,
      hiddenAnnounce: 'Lumi is hidden. Use the “Show Lumi” button or Alt + L to bring her back.',
      revive: 'Show Lumi', back: 'I\'m back! 👋',
      welcome: 'Hi, I\'m <b>Lumi</b>! ✨ I stay in my corner and only step in when you seem stuck. You can move me, mute me or hide me at any time.',
      wTour: 'Guided tour', wSettings: 'Settings', wOk: 'Got it!',
      prev: 'Previous', next: 'Next', done: 'Finish ✓', skip: 'Skip',
      tourEnd: 'That\'s it! Back to my corner. Click me if you need me. 😊',
      helpSections: (n, t) => `This page has <b>${n} sections</b>${t ? ` and ${t} hidden hints (hover the 💡 items)` : ''}. Where would you like to go?`,
      helpSimple: 'This page is simple: take your time, I\'ll watch out for pitfalls. 😉',
      party: '🎶 Party mode on! You know your classics. 🕹️',
      eRequired: (l) => `The ${l} field is required.`,
      eEmailAt: 'Your email address is missing the “@” sign.',
      eEmailDomain: 'The email address looks incomplete: the domain may be missing (e.g. “@example.com”).',
      eUrl: (l) => `${l} must start with https://`,
      eShort: (l, min, n) => `${l} needs at least ${min} characters (you have ${n}).`,
      eLong: (l, max) => `${l} is limited to ${max} characters.`,
      eMin: (l, v) => `The minimum value for ${l} is ${v}.`,
      eMax: (l, v) => `The maximum value for ${l} is ${v}.`,
      ePattern: (l) => `The format of ${l} isn't recognised.`,
      eGeneric: (l) => `${l} contains an error.`,
      fix: 'Fix it', errReason: (l) => `The value entered in ${l} doesn't match the expected format.`,
      struggle: (l, n, msg, ex) => `${l} is being stubborn (attempt ${n}), let's go step by step. ${msg}${ex ? ` A valid example: <b>${ex}</b>.` : ''}`,
      struggleReason: (l, n) => `${l} was rejected ${n} times, so I'm giving more detail than the first time.`,
      rewrite: (l, a) => `You've cleared ${l} several times. ${a || 'Take your time: I\'ll tell you right away if the format is off.'}`,
      rewriteReason: 'The field was emptied and retyped several times.',
      invalidMany: (n, names) => `Almost! <b>${n} fields</b> need another look: ${names}.`,
      goFirst: 'Go to the first one', invalidReason: 'The form was submitted with invalid fields.',
      submitOk: 'Sent! 🎉 Well done.', submitReason: 'The form passed validation.',
      aide: (l, a) => `Need a hand with ${l}? ${a}`,
      aideReason: (s) => `Your cursor has been in this field for more than ${s} s without progress.`,
      aideGen: (l) => `Unsure about ${l}? No pressure: move on with <span class="kbd">Tab</span> and come back later.`,
      aideGenReason: 'The field has been empty and focused for a while.',
      rageMissing: (names) => `This button is greyed out because these are still missing: ${names}.`,
      takeMe: 'Take me there', rageDisabledReason: 'The button stays disabled until the form is complete.',
      rageDisabled: 'This button is disabled for now. It will turn on as soon as the conditions are met.',
      rageSlow: 'Not responding as expected? 🤔 It may still be loading: one click is enough, I\'m keeping an eye on it.',
      rageDead: 'This area isn\'t clickable. 🙂 Looking for something? I can show you what you can do here.',
      whatHere: 'What can I do here?', rageReason: 'You clicked several times very quickly in the same spot.',
      lost: 'Looks like you\'re searching for something. Shall I take you straight to a section?',
      lostReason: 'You scrolled back and forth quickly several times.',
      tipReason: 'You\'ve been hovering this item for a while: it hides a useful feature.',
      copied: 'Copied to clipboard ✓', copiedReason: 'You just copied some text.',
      offline: 'Oops, the connection just dropped. 📡 Don\'t worry: <b>what you typed is still on the page</b>, don\'t refresh.',
      offlineReason: 'The browser reports that the network connection was lost.',
      online: 'Back online! You can pick up where you left off.', onlineReason: 'The browser reports that the network is back.',
      backField: (l) => `Welcome back! 👋 You were filling in ${l}. Shall we continue?`, hello: 'Welcome back! 👋', resume: 'Continue',
      backReason: 'You left this tab for more than a minute.',
      night: (h, m) => `It's ${h}:${m}… 🌙 Remember to drink some water, the night is still young!`,
      nightReason: 'It\'s late and you\'ve been active for a while.',

      bcp: 'en-US',
      mTalk: ['Talk to Lumi', 'Voice message or typed question'],
      talkTitle: 'Talk to Lumi', micStart: 'Record a voice message', micStop: 'Stop recording',
      talkIdle: 'Press the mic and ask your question, or type it.', listening: 'I\'m listening…', processing: 'Thinking…',
      askPh: 'Type your question…', askLabel: 'Your question for Lumi', send: 'Send', listen: '🔊 Listen', you: 'You', yourClip: 'Your voice message',
      privLocal: '🔒 Transcribed on your device. Your recording stays in memory and is never sent or saved.',
      privRemote: '⚠️ Your browser transcribes voice with its own online service (Lumi herself sends nothing). You can also type.',
      privNone: 'Your browser can\'t transcribe voice: your voice message stays playable here, and you can type your question.',
      consent: 'To understand your voice, your browser will send the audio to its speech service (for example Google for Chrome). Lumi sends nothing herself and nothing is saved.',
      consentYes: 'I agree', consentNo: 'Record without transcription',
      installing: 'Setting up on-device speech recognition…',
      noMic: 'No microphone available in this browser. You can type your question.',
      micDenied: 'Microphone access denied. You can allow it in your browser, or type your question.',
      noSpeech: 'I didn\'t hear anything. Try a little closer to the mic, or type your question.',
      srFail: 'Transcription failed. Your voice message is kept below: you can play it or type your question.',
      clipOnly: 'Message recorded (no transcription). Type your question so I can help.',
      voiceLabel: 'Read my messages aloud',
      chips: ['What can I do here?', 'Why is the button greyed out?', 'Take me to the scenarios', 'Be quiet'],
      rGreet: 'Hi! 👋 I\'m here if you need me. Ask me to help, take you somewhere or change my mode.',
      rWho: 'I\'m <b>Lumi</b>, a little lantern that helps without getting in the way. I understand what\'s happening on the page and only step in when you\'re stuck.',
      rThanks: 'You\'re welcome! 😊', rJoke: 'Why do lanterns never lie? Because they\'re always <b>transparent</b>. 💡',
      rTime: (h, m) => `It's ${h}:${m}.`,
      rSilence: 'Okay, switching to <b>Silent</b> mode. Click me whenever you like.',
      rCalm: '<b>Calm</b> mode on: I only step in when you\'re stuck.', rInteractive: '<b>Interactive</b> mode on: I\'ll share more tips.',
      rHide: 'Hiding now. The “Show Lumi” button or Alt + L brings me back. 👋', rTour: 'Let\'s start the guided tour!',
      rPrivacy: 'I only keep my settings in this browser (mode, position, muted messages). Your voice and form answers are never saved, and I send nothing over the network.',
      rGoto: (s) => `Taking you to “${s}”. 🧭`, rGotoWhich: 'Where would you like to go?',
      rNoProblem: 'I don\'t see any error on this page right now. Tell me what isn\'t working, or click the blocking element 4 times: I\'ll take a look.',
      rUnknown: 'I didn\'t quite get that. 🤔 I can help with this page, explain an error, take you to a section, change my mode or hide.',
      tagAnswer: 'answer',

      stReady: 'Ready', stListening: 'Listening', stSpeaking: 'Lumi is speaking', stPreview: 'Review',
      previewHint: 'Listen to your message, fix the text if needed, then send it.', heardLabel: 'What I understood (editable)',
      sendVoice: 'Send', rerecord: 'Record again', discard: 'Delete', playClip: 'Play my message', pauseClip: 'Pause',
      captionLabel: 'Lumi says', ttsPause: 'Pause', ttsResume: 'Resume', ttsStop: 'Stop', ttsReplay: 'Replay',
      repliesOn: 'Spoken replies on', repliesOff: 'Spoken replies off', clipReceived: 'I received your voice message, but I can\'t transcribe it here. Type your question and I\'ll help right away.',
    },
    ar: {
      q: (s) => `«${s}»`,
      list: (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join('، ') + ' و' + a[a.length - 1]),
      more: (n) => `${n} ${n > 2 && n < 11 ? 'حقول أخرى' : 'حقل آخر'}`,
      modes: {
        muet: ['صامت', 'لا أتكلم إلا إذا نقرت عليّ. تنتظر النصائح في شارة صغيرة.'],
        discret: ['هادئ', 'أتدخل فقط عندما يبدو أنك متعثر. الوضع الموصى به.'],
        bavard: ['تفاعلي', 'إضافةً إلى ذلك: تلميحات عند التمرير، وتشجيع، ولمسات لطيفة.'],
      },
      assistant: 'المساعدة لومي',
      bot: 'لومي، مساعدتك. افتح القائمة',
      botPending: (n) => `لومي، مساعدتك. ${n} ${n > 1 ? 'نصائح' : 'نصيحة'} في الانتظار. افتح`,
      close: 'إغلاق (Esc)', menuLabel: 'قائمة لومي',
      tag: { high: 'مهم', normal: 'نصيحة', low: 'تلميح', pending: 'في الانتظار', bravo: 'أحسنت' },
      why: 'لماذا هذه الرسالة؟', whyPrefix: 'لماذا أتحدث إليك:', ban: 'لا تذكّرني بهذا مجدداً',
      banned: 'حسناً، لن أكرر ذلك. 🤐',
      mHelp: ['ماذا يمكنني أن أفعل هنا؟', 'أقسام هذه الصفحة وإجراءاتها'],
      mTour: ['جولة إرشادية', 'أريك الأساسيات في دقيقة'],
      mSettings: ['الإعدادات', 'صامت أو هادئ أو تفاعلي'],
      mHide: ['إخفائي', 'زر صغير يتيح لك استدعائي'],
      modeTag: (m) => `الوضع ${m}`,
      sTitle: 'الإعدادات', sLevel: 'مستوى التدخل', sAnim: 'الحركات', sBanned: (n) => `الرسائل المحجوبة: ${n}`,
      sReset: 'إعادة ضبط الكل', sPos: 'الموضع', sPosHint: 'بالسحب أو بالأسهم', sRecenter: 'إعادة',
      sPrivacy: '🔒 تُحفظ الإعدادات في هذا المتصفح فقط. لا ترسل لومي أي شيء عبر الشبكة.',
      resetDone: 'مُسحت الذاكرة وأُعيد الموضع. لنبدأ من جديد! ✨',
      recentered: 'عدت إلى مكاني المعتاد. 😊',
      modeOn: (m) => `تم تفعيل الوضع ${m}`,
      hiddenAnnounce: 'لومي مخفية. استخدم زر «إظهار لومي» أو Alt + L لاستدعائها.',
      revive: 'إظهار لومي', back: 'ها قد عدت! 👋',
      welcome: 'مرحباً، أنا <b>لومي</b>! ✨ أبقى في زاويتي ولا أتدخل إلا إذا بدا أنك متعثر. يمكنك تحريكي أو إسكاتي أو إخفائي في أي وقت.',
      wTour: 'جولة إرشادية', wSettings: 'الإعدادات', wOk: 'فهمت!',
      prev: 'السابق', next: 'التالي', done: 'إنهاء ✓', skip: 'تخطٍّ',
      tourEnd: 'هذا كل شيء! أعود إلى زاويتي. انقر عليّ متى احتجت. 😊',
      helpSections: (n, t) => `تحتوي هذه الصفحة على <b>${n} أقسام</b>${t ? ` و${t} تلميحات مخفية (مرّر المؤشر فوق العناصر المميزة بـ 💡)` : ''}. إلى أين تريد الذهاب؟`,
      helpSimple: 'هذه الصفحة بسيطة: تصفحها بهدوء، وأنا أراقب العقبات. 😉',
      party: '🎶 وضع الاحتفال مفعّل! يبدو أنك تعرف الكلاسيكيات. 🕹️',
      eRequired: (l) => `الحقل ${l} إلزامي.`,
      eEmailAt: 'ينقص بريدَك الإلكتروني الرمز «@».',
      eEmailDomain: 'يبدو البريد الإلكتروني ناقصاً: ربما ينقصه اسم النطاق (مثل «@example.com»).',
      eUrl: (l) => `يجب أن يبدأ ${l} بـ https://`,
      eShort: (l, min, n) => `يجب أن يحتوي ${l} على ${min} أحرف على الأقل (لديك ${n}).`,
      eLong: (l, max) => `الحد الأقصى لـ ${l} هو ${max} حرفاً.`,
      eMin: (l, v) => `أصغر قيمة مقبولة لـ ${l} هي ${v}.`,
      eMax: (l, v) => `أكبر قيمة مقبولة لـ ${l} هي ${v}.`,
      ePattern: (l) => `صيغة ${l} غير معروفة.`,
      eGeneric: (l) => `يحتوي ${l} على خطأ.`,
      fix: 'تصحيح', errReason: (l) => `القيمة المُدخلة في ${l} لا تطابق الصيغة المطلوبة.`,
      struggle: (l, n, msg, ex) => `يبدو أن ${l} صعب قليلاً (المحاولة ${n})، لنمضِ خطوة بخطوة. ${msg}${ex ? ` مثال صحيح: <b>${ex}</b>.` : ''}`,
      struggleReason: (l, n) => `رُفض ${l} ${n} مرات، لذا أقدم تفاصيل أكثر من المرة الأولى.`,
      rewrite: (l, a) => `مسحتَ ${l} عدة مرات. ${a || 'خذ وقتك: سأخبرك فوراً إن لم تكن الصيغة صحيحة.'}`,
      rewriteReason: 'أُفرغ الحقل ثم أُعيدت كتابته عدة مرات.',
      invalidMany: (n, names) => `اقتربت! <b>${n} حقول</b> تحتاج إلى مراجعة: ${names}.`,
      goFirst: 'الانتقال إلى الأول', invalidReason: 'أُرسل النموذج وفيه حقول غير صحيحة.',
      submitOk: 'تم الإرسال! 🎉 أحسنت.', submitReason: 'اجتاز النموذج التحقق.',
      aide: (l, a) => `هل تحتاج مساعدة في ${l}؟ ${a}`,
      aideReason: (s) => `مؤشرك في هذا الحقل منذ أكثر من ${s} ثوانٍ دون تقدم.`,
      aideGen: (l) => `مترددٌ في ${l}؟ لا بأس: انتقل إلى الحقل التالي بـ <span class="kbd">Tab</span> وعُد لاحقاً.`,
      aideGenReason: 'الحقل فارغ ومحدد منذ مدة.',
      rageMissing: (names) => `هذا الزر معطّل لأنه ما زال ينقص: ${names}.`,
      takeMe: 'خذني إليه', rageDisabledReason: 'يبقى الزر معطلاً حتى يكتمل النموذج.',
      rageDisabled: 'هذا الزر معطّل حالياً، وسيُفعَّل بمجرد استيفاء الشروط.',
      rageSlow: 'لا يستجيب كما توقعت؟ 🤔 ربما ما زال التحميل جارياً: نقرة واحدة تكفي، وأنا أراقب.',
      rageDead: 'هذه المنطقة غير قابلة للنقر. 🙂 هل تبحث عن شيء؟ يمكنني أن أريك ما يمكنك فعله هنا.',
      whatHere: 'ماذا يمكنني أن أفعل هنا؟', rageReason: 'نقرتَ عدة مرات بسرعة في المكان نفسه.',
      lost: 'يبدو أنك تبحث عن شيء ما. هل آخذك مباشرة إلى أحد الأقسام؟',
      lostReason: 'تنقلتَ صعوداً ونزولاً بسرعة عدة مرات.',
      tipReason: 'تمرر المؤشر فوق هذا العنصر منذ مدة: إنه يخفي ميزة مفيدة.',
      copied: 'نُسخ إلى الحافظة ✓', copiedReason: 'نسختَ نصاً للتو.',
      offline: 'عذراً، انقطع الاتصال للتو. 📡 لا تقلق: <b>ما كتبته ما زال في الصفحة</b>، لا تُعد تحميلها.',
      offlineReason: 'أبلغ المتصفح عن انقطاع الاتصال بالشبكة.',
      online: 'عاد الاتصال! يمكنك المتابعة من حيث توقفت.', onlineReason: 'أبلغ المتصفح عن عودة الشبكة.',
      backField: (l) => `أهلاً بعودتك! 👋 كنت تملأ ${l}. هل نتابع؟`, hello: 'أهلاً بعودتك! 👋', resume: 'متابعة',
      backReason: 'غادرتَ هذا التبويب أكثر من دقيقة.',
      night: (h, m) => `الساعة ${h}:${m}… 🌙 لا تنسَ شرب الماء، فالليل ما زال طويلاً!`,
      nightReason: 'الوقت متأخر وأنت نشط منذ مدة.',

      bcp: 'ar-SA',
      mTalk: ['تحدّث مع لومي', 'رسالة صوتية أو سؤال مكتوب'],
      talkTitle: 'تحدّث مع لومي', micStart: 'تسجيل رسالة صوتية', micStop: 'إيقاف التسجيل',
      talkIdle: 'اضغط على الميكروفون واطرح سؤالك، أو اكتبه.', listening: 'أنا أستمع إليك…', processing: 'أفكر…',
      askPh: 'اكتب سؤالك…', askLabel: 'سؤالك إلى لومي', send: 'إرسال', listen: '🔊 استمع', you: 'أنت', yourClip: 'رسالتك الصوتية',
      privLocal: '🔒 يتم التفريغ النصي على جهازك. يبقى تسجيلك في الذاكرة فقط، ولا يُرسل ولا يُحفظ.',
      privRemote: '⚠️ يفرّغ متصفحك الصوت عبر خدمته الخاصة على الإنترنت (أما لومي فلا ترسل شيئاً). يمكنك الكتابة أيضاً.',
      privNone: 'متصفحك لا يستطيع تفريغ الصوت: تبقى رسالتك الصوتية قابلة للاستماع هنا، ويمكنك كتابة سؤالك.',
      consent: 'لفهم صوتك، سيرسل متصفحك التسجيل إلى خدمة التعرف على الكلام الخاصة به (مثل Google في Chrome). لومي نفسها لا ترسل شيئاً ولا يُحفظ أي شيء.',
      consentYes: 'أوافق', consentNo: 'تسجيل دون تفريغ نصي',
      installing: 'جارٍ تجهيز التعرف على الكلام على جهازك…',
      noMic: 'لا يوجد ميكروفون متاح في هذا المتصفح. يمكنك كتابة سؤالك.',
      micDenied: 'رُفض الوصول إلى الميكروفون. يمكنك السماح به من إعدادات المتصفح، أو كتابة سؤالك.',
      noSpeech: 'لم أسمع شيئاً. اقترب قليلاً من الميكروفون، أو اكتب سؤالك.',
      srFail: 'تعذّر التفريغ النصي. رسالتك الصوتية محفوظة أدناه: يمكنك الاستماع إليها أو كتابة سؤالك.',
      clipOnly: 'سُجّلت الرسالة (دون تفريغ نصي). اكتب لي سؤالك لأتمكن من مساعدتك.',
      voiceLabel: 'قراءة رسائلي بصوت عالٍ',
      chips: ['ماذا يمكنني أن أفعل هنا؟', 'لماذا الزر معطّل؟', 'خذني إلى السيناريوهات', 'اصمتي'],
      rGreet: 'مرحباً! 👋 أنا هنا إن احتجتني. اطلب مني المساعدة، أو أن آخذك إلى مكان ما، أو أن أغيّر وضعي.',
      rWho: 'أنا <b>لومي</b>، فانوس صغير يساعد دون أن يزعج. أفهم ما يحدث في الصفحة ولا أتدخل إلا عندما تتعثر.',
      rThanks: 'بكل سرور! 😊', rJoke: 'لماذا لا تكذب الفوانيس أبداً؟ لأنها دائماً <b>شفافة</b>. 💡',
      rTime: (h, m) => `الساعة الآن ${h}:${m}.`,
      rSilence: 'حسناً، أنتقل إلى الوضع <b>الصامت</b>. انقر عليّ متى شئت.',
      rCalm: 'تم تفعيل الوضع <b>الهادئ</b>: لا أتدخل إلا عندما تتعثر.', rInteractive: 'تم تفعيل الوضع <b>التفاعلي</b>: سأقدّم لك نصائح أكثر.',
      rHide: 'سأختفي الآن. زر «إظهار لومي» أو Alt + L يعيدني. 👋', rTour: 'لنبدأ الجولة الإرشادية!',
      rPrivacy: 'لا أحتفظ إلا بإعداداتي في هذا المتصفح (الوضع، والموضع، والرسائل المحجوبة). لا يُحفظ صوتك ولا إجاباتك في النماذج أبداً، ولا أرسل شيئاً عبر الشبكة.',
      rGoto: (s) => `سآخذك إلى «${s}». 🧭`, rGotoWhich: 'إلى أين تريد الذهاب؟',
      rNoProblem: 'لا أرى أي خطأ في هذه الصفحة حالياً. أخبرني بما لا يعمل، أو انقر 4 مرات على العنصر المعطّل وسألقي نظرة.',
      rUnknown: 'لم أفهم جيداً. 🤔 يمكنني مساعدتك في هذه الصفحة، أو شرح خطأ، أو أخذك إلى قسم، أو تغيير وضعي، أو الاختفاء.',
      tagAnswer: 'رد',

      stReady: 'جاهزة', stListening: 'تستمع', stSpeaking: 'لومي تتحدث', stPreview: 'للمراجعة',
      previewHint: 'استمع إلى رسالتك، وصحّح النص إن لزم، ثم أرسلها.', heardLabel: 'ما فهمته (قابل للتعديل)',
      sendVoice: 'إرسال', rerecord: 'إعادة التسجيل', discard: 'حذف', playClip: 'الاستماع إلى رسالتي', pauseClip: 'إيقاف مؤقت',
      captionLabel: 'لومي تقول', ttsPause: 'إيقاف مؤقت', ttsResume: 'متابعة', ttsStop: 'إيقاف', ttsReplay: 'إعادة الاستماع',
      repliesOn: 'الردود الصوتية مفعّلة', repliesOff: 'الردود الصوتية متوقفة', clipReceived: 'وصلتني رسالتك الصوتية، لكن لا يمكنني تفريغها هنا. اكتب لي سؤالك وسأساعدك فوراً.',
    },
  };
  const langOf = (el) => {
    const l = ((el && el.getAttribute('lang')) || document.documentElement.lang || 'fr').slice(0, 2).toLowerCase();
    return I18N[l] ? l : 'fr';
  };

  /** Libellé lisible d'un champ de formulaire */
  function labelOf(el) {
    if (el.labels && el.labels[0]) return el.labels[0].textContent.replace(/[*:]/g, '').trim();
    return el.getAttribute('aria-label') || el.placeholder || el.name || '…';
  }

  /** Transforme une erreur de validation HTML5 en phrase humaine, dans la langue courante */
  function humanizeValidity(el, t) {
    if (el.dataset.lumiErreur) return el.dataset.lumiErreur;
    const v = el.validity, l = t.q(esc(labelOf(el)));
    if (v.valueMissing) return t.eRequired(l);
    if (v.typeMismatch && el.type === 'email') return el.value.includes('@') ? t.eEmailDomain : t.eEmailAt;
    if (v.typeMismatch && el.type === 'url') return t.eUrl(l);
    if (v.tooShort) return t.eShort(l, el.minLength, el.value.length);
    if (v.tooLong) return t.eLong(l, el.maxLength);
    if (v.rangeUnderflow) return t.eMin(l, el.min);
    if (v.rangeOverflow) return t.eMax(l, el.max);
    if (v.patternMismatch) return el.title || t.ePattern(l);
    return t.eGeneric(l);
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
      <radialGradient id="lumiIris" cx="40%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#b9a8ff"/><stop offset="55%" stop-color="#6a4ff0"/><stop offset="100%" stop-color="#2a1b86"/>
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
          <g class="open"><ellipse class="white" cx="47" cy="62" rx="9" ry="11"/><circle class="iris" cx="47" cy="63" r="6" fill="url(#lumiIris)"/><circle class="pupil" cx="47" cy="63" r="3.1"/><circle class="spark" cx="49.2" cy="60.2" r="1.8"/><circle class="spark spark2" cx="45" cy="65.6" r=".8"/></g>
          <path class="joy" d="M39 65 Q47 55 55 65"/><path class="lid" d="M39 62 Q47 68 55 62"/>
        </g>
        <g class="eye eye-r">
          <g class="open"><ellipse class="white" cx="73" cy="62" rx="9" ry="11"/><circle class="iris" cx="73" cy="63" r="6" fill="url(#lumiIris)"/><circle class="pupil" cx="73" cy="63" r="3.1"/><circle class="spark" cx="75.2" cy="60.2" r="1.8"/><circle class="spark spark2" cx="71" cy="65.6" r=".8"/></g>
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
  .pupil { fill: var(--lumi-ink); transition: transform .18s cubic-bezier(.3,.7,.4,1); }
  .iris { transition: transform .18s cubic-bezier(.3,.7,.4,1); }
  .white { filter: drop-shadow(0 1px 0 rgba(35,24,122,.25)); }
  .spark2 { opacity: .8; }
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
  .blob, .rim { transform-origin: 60px 112px; animation: breath 3.8s ease-in-out infinite; }
  @keyframes breath { 0%,100% { transform: scale(1, 1); } 50% { transform: scale(.985, 1.018); } }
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
  [data-mood="thinking"] .pupil, [data-mood="thinking"] .iris, [data-mood="thinking"] .spark { transform: translate(2.6px, -3px) !important; }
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

  /* --- Écoute (message vocal) --- */
  [data-mood="listening"] .eye { transform: scale(1.1); }
  [data-mood="listening"] .brow { opacity: 1; transform: translateY(-3px); }
  [data-mood="listening"] .react { transform: rotate(7deg); }
  [data-mood="listening"] .arm-l { transform: translate(3px, -13px) rotate(135deg); }
  [data-mood="listening"] .bulb { fill: #ff8fc7; animation: think .8s ease-in-out infinite; }
  [data-mood="listening"] .rays { opacity: .7; animation: spin 4s linear infinite; }
  /* --- Parole (synthèse vocale) --- */
  .talking .mouth { animation: talk .16s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: center; }
  @keyframes talk { from { transform: scaleY(.5); } to { transform: scaleY(1.6); } }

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
    font-size: 15px; line-height: 1.5; font-family: var(--lumi-font, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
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
  }
  .panel.menu, .panel.pop { animation: rise .38s cubic-bezier(.2,1.3,.4,1); }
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
  .x { margin-inline-start: auto; width: 28px; height: 28px; border: 0; border-radius: 9px; background: transparent; cursor: pointer; color: var(--lumi-muted); font-size: 18px; line-height: 1; transition: background .2s, color .2s, transform .2s; }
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
  .why { margin-top: 8px; font-size: 12.5px; color: var(--lumi-muted); background: var(--lumi-chip); border-radius: 12px; padding: 9px 11px; border-inline-start: 3px solid var(--lumi-cyan); animation: rise .3s ease-out; }
  .why[hidden] { display: none; }
  .progress { height: 4px; border-radius: 2px; background: var(--lumi-line); margin-top: 12px; overflow: hidden; }
  .progress i { display: block; height: 100%; background: linear-gradient(90deg, var(--lumi-accent), var(--lumi-cyan)); transition: width .5s cubic-bezier(.3,1,.4,1); box-shadow: 0 0 10px var(--lumi-cyan); }

  .menu-list { display: grid; gap: 4px; margin-top: 6px; }
  .item {
    display: flex; align-items: center; gap: 12px; width: 100%; text-align: start; border: 1px solid transparent; background: transparent;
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

  /* Conversation */
  .panel.menu { max-height: min(640px, calc(100vh - 140px)); overflow: auto; }
  .convo { list-style: none; margin: 8px 0 6px; padding: 0; max-height: 240px; overflow: auto; display: grid; gap: 8px; }
  .convo[hidden] { display: none; }
  .convo li { padding: 8px 11px; border-radius: 14px; font-size: 14px; max-width: 94%; border: 1px solid var(--lumi-line); }
  .convo li p { margin: 0; }
  .convo .who { display: block; font-size: 11px; font-weight: 700; color: var(--lumi-muted); margin-bottom: 2px; }
  .convo .me { justify-self: end; background: var(--lumi-solid); border-color: var(--lumi-accent); }
  .convo .lumi { justify-self: start; background: var(--lumi-chip); }
  .convo .lumi p b { color: var(--lumi-strong); }
  .convo audio { display: block; width: 230px; max-width: 100%; height: 34px; margin-top: 6px; }
  .convo .actions { margin-top: 8px; }
  .convo .link { margin-top: 6px; }
  .talk { display: flex; align-items: center; gap: 12px; padding: 8px 0 10px; }
  .mic { position: relative; flex: none; width: 52px; height: 52px; border-radius: 50%; border: 0; cursor: pointer; color: #fff; display: grid; place-items: center;
    background: linear-gradient(135deg, #8b6cff, #5b3df5); box-shadow: 0 8px 20px -8px rgba(124,92,255,.9); transition: transform .2s; }
  .mic svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .mic:hover { transform: scale(1.06); }
  .mic:disabled { opacity: .4; cursor: not-allowed; transform: none; }
  .mic:focus-visible { outline: 2px solid var(--lumi-cyan); outline-offset: 3px; }
  .mic[aria-pressed="true"] { background: linear-gradient(135deg, #ff5c8a, #d91a4d); }
  .mic[aria-pressed="true"]::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; border: 2px solid #ff5c8a; animation: ring 1.2s ease-out infinite; }
  @keyframes ring { from { transform: scale(.92); opacity: 1; } to { transform: scale(1.35); opacity: 0; } }
  .talk-side { flex: 1; min-width: 0; }
  .talk-status { margin: 0; font-size: 13px; color: var(--lumi-muted); overflow-wrap: anywhere; }
  .meter { display: flex; gap: 3px; height: 18px; align-items: center; margin-top: 6px; opacity: .3; }
  .rec .meter { opacity: 1; }
  .meter i { width: 4px; height: 16px; border-radius: 2px; background: var(--lumi-cyan); transform: scaleY(.2); transition: transform .08s; }
  .ask { display: flex; gap: 6px; }
  .ask input { flex: 1; min-width: 0; padding: 9px 12px; border-radius: 11px; border: 1px solid var(--lumi-line); background: var(--lumi-solid); color: var(--lumi-fg); font: inherit; font-size: 14px; }
  .ask input::placeholder { color: var(--lumi-muted); }
  .ask input:focus { outline: 2px solid var(--lumi-cyan); outline-offset: 1px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .chip { border: 1px solid var(--lumi-line); background: transparent; color: var(--lumi-fg); font-size: 12.5px; padding: 5px 10px; border-radius: 99px; cursor: pointer; transition: border-color .2s; }
  .chip:hover { border-color: var(--lumi-accent); }
  .chip:focus-visible { outline: 2px solid var(--lumi-cyan); outline-offset: 2px; }
  .consent { margin: 2px 0 10px; padding: 10px 12px; border-radius: 12px; background: var(--lumi-chip); border-inline-start: 3px solid #fbbf24; font-size: 13px; }
  .consent[hidden] { display: none; }
  .consent p { margin: 0; }
  .priv { margin: 10px 0 0; min-height: 0; }

  /* Studio vocal */
  .head .state { display: inline-flex; align-items: center; gap: 6px; margin-inline-start: 4px; padding: 2px 9px 2px 7px; border-radius: 99px; font-size: 11px; border: 1px solid var(--lumi-line); color: var(--lumi-muted); }
  .head .state b { font-weight: 600; }
  .head .state i { width: 7px; height: 7px; border-radius: 50%; background: var(--lumi-muted); }
  .head .state[data-s="listening"] { color: #ff8fb1; border-color: rgba(255,92,138,.45); }
  .head .state[data-s="listening"] i { background: #ff5c8a; animation: pulse 1s ease-in-out infinite; }
  .head .state[data-s="speaking"] { color: var(--lumi-cyan); border-color: rgba(34,211,238,.45); }
  .head .state[data-s="speaking"] i { background: var(--lumi-cyan); animation: pulse .7s ease-in-out infinite; }
  .head .state[data-s="preview"] { color: #fbbf24; border-color: rgba(251,191,36,.45); }
  .head .state[data-s="preview"] i { background: #fbbf24; }
  .x.replies { margin-inline-start: auto; display: grid; place-items: center; }
  .x.replies + .x { margin-inline-start: 0; }
  .x.replies svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .x.replies .mute { display: none; }
  .x.replies[aria-pressed="false"] .mute { display: inline; } .x.replies[aria-pressed="false"] .w1, .x.replies[aria-pressed="false"] .w2 { display: none; }
  .caption { margin: 4px 0 10px; padding: 10px 12px; border-radius: 14px; border: 1px solid var(--lumi-line); background: var(--lumi-chip); }
  .caption[hidden] { display: none; }
  .caption.live { border-color: rgba(34,211,238,.45); box-shadow: 0 0 0 3px rgba(34,211,238,.08); }
  .cap-head { display: flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 700; color: var(--lumi-muted); text-transform: uppercase; letter-spacing: .05em; }
  .sw { display: flex; gap: 2px; align-items: center; height: 12px; }
  .sw i { width: 3px; height: 12px; border-radius: 2px; background: var(--lumi-cyan); transform: scaleY(.25); }
  .caption.live .sw i { animation: sw .9s ease-in-out infinite; }
  .sw i:nth-child(2) { animation-delay: .15s !important; } .sw i:nth-child(3) { animation-delay: .3s !important; } .sw i:nth-child(4) { animation-delay: .45s !important; } .sw i:nth-child(5) { animation-delay: .6s !important; }
  @keyframes sw { 0%, 100% { transform: scaleY(.25); } 50% { transform: scaleY(1); } }
  .cap-t { margin: 6px 0 0; font-size: 14.5px; line-height: 1.55; }
  .cap-t span { opacity: .45; transition: opacity .15s, color .15s; }
  .cap-t span.said { opacity: 1; }
  .caption.live .cap-t span.said:last-of-type { color: var(--lumi-strong); }
  .cap-ctrl { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
  .ctl { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--lumi-line); background: var(--lumi-solid); color: var(--lumi-fg); font-size: 12.5px; font-weight: 600; padding: 5px 10px; border-radius: 9px; cursor: pointer; transition: border-color .2s, transform .15s; }
  .ctl:hover { border-color: var(--lumi-accent); } .ctl:active { transform: scale(.96); }
  .ctl[hidden] { display: none; }
  .ctl svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .ctl .ic-play { display: none; } .ctl.paused .ic-play { display: inline; } .ctl.paused .ic-pause { display: none; }
  .ctl:focus-visible, .play:focus-visible, .heard:focus-visible { outline: 2px solid var(--lumi-cyan); outline-offset: 2px; }
  .studio { padding: 6px 0 4px; }
  .rec-row { display: flex; align-items: center; gap: 10px; }
  .studio[data-s="preview"] .rec-row { opacity: .45; }
  .mic .ic-stop { display: none; } .mic[aria-pressed="true"] .ic-stop { display: block; } .mic[aria-pressed="true"] .ic-mic { display: none; }
  .mic .ic-stop { fill: currentColor; stroke: none; }
  .wave, .pwave { flex: 1; display: flex; align-items: center; gap: 2px; height: 34px; min-width: 0; }
  .wave i, .pwave i { flex: 1; height: 100%; max-width: 4px; border-radius: 2px; background: var(--lumi-line); transform: scaleY(.12); transition: transform .08s; }
  .studio[data-s="rec"] .wave i { background: linear-gradient(var(--lumi-cyan), var(--lumi-accent)); }
  .studio[data-s="idle"] .wave i { animation: idlewave 2.4s ease-in-out infinite; }
  .wave i:nth-child(3n) { animation-delay: .3s !important; } .wave i:nth-child(3n+1) { animation-delay: .6s !important; }
  @keyframes idlewave { 0%, 100% { transform: scaleY(.1); } 50% { transform: scaleY(.22); } }
  .timer, .dur { flex: none; font: 600 12px ui-monospace, monospace; color: var(--lumi-muted); min-width: 34px; text-align: end; direction: ltr; }
  .studio[data-s="rec"] .timer { color: #ff8fb1; }
  .talk-status { margin: 8px 0 0; font-size: 13px; color: var(--lumi-muted); overflow-wrap: anywhere; }
  .preview { margin-top: 10px; padding: 12px; border-radius: 14px; border: 1px solid rgba(251,191,36,.35); background: var(--lumi-chip); }
  .preview[hidden] { display: none; }
  .player { display: flex; align-items: center; gap: 10px; }
  .play { flex: none; width: 38px; height: 38px; border-radius: 50%; border: 0; cursor: pointer; color: #fff; display: grid; place-items: center; background: linear-gradient(135deg, #8b6cff, #5b3df5); }
  .play:disabled { opacity: .4; cursor: not-allowed; }
  .play svg { width: 16px; height: 16px; fill: currentColor; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
  .play .ic-pause { display: none; } .play.playing .ic-pause { display: inline; } .play.playing .ic-play { display: none; }
  .play .ic-pause { fill: none; }
  .pwave i { background: color-mix(in srgb, var(--lumi-accent) 40%, var(--lumi-line)); }
  .pwave i.on { background: var(--lumi-cyan); }
  .heard-l { display: block; margin-top: 10px; font-size: 12px; font-weight: 600; color: var(--lumi-muted); }
  .heard { display: block; width: 100%; margin-top: 4px; padding: 8px 11px; border-radius: 10px; border: 1px solid var(--lumi-line); background: var(--lumi-solid); color: var(--lumi-fg); font: inherit; font-size: 14px; }
  .pv-hint { margin: 6px 0 0; min-height: 0; }
  .preview .actions { margin-top: 10px; }

  /* Indicateurs portés par la mascotte elle-même */
  .vw { position: absolute; top: 18%; inset-inline-end: -10px; display: flex; gap: 2px; align-items: center; height: 18px; opacity: 0; transition: opacity .25s; pointer-events: none; }
  .vw i { width: 3px; height: 18px; border-radius: 2px; background: var(--lumi-cyan); transform: scaleY(.3); }
  :host([speaking]) .vw { opacity: 1; }
  :host([speaking]) .vw i { animation: sw .7s ease-in-out infinite; }
  .vw i:nth-child(2) { animation-delay: .12s !important; } .vw i:nth-child(3) { animation-delay: .24s !important; } .vw i:nth-child(4) { animation-delay: .36s !important; }
  :host([listening]) .bot::before { content: ""; position: absolute; inset: 6% 2% 0; border-radius: 50%; border: 2px solid #ff5c8a; animation: ring 1.2s ease-out infinite; pointer-events: none; }

  /* Apparition / disparition */
  .bot.entering { animation: enter .8s cubic-bezier(.2,1.4,.4,1) both; }
  .bot.leaving { animation: leave .3s cubic-bezier(.5,0,.8,.3) both; pointer-events: none; }
  @keyframes enter { 0% { opacity: 0; transform: translateY(30px) scale(.3); } 60% { opacity: 1; transform: translateY(-6px) scale(1.06); } 100% { transform: none; } }
  @keyframes leave { to { opacity: 0; transform: translateY(24px) scale(.3); } }
  :host(.dragging) .bot { transform: scale(1.08) rotate(-4deg); cursor: grabbing; }
  :host(.dragging) .svg { filter: drop-shadow(0 18px 24px rgba(35,24,122,.5)); }
  .bot[hidden], .revive[hidden] { display: none; }

  /* Bouton discret pour rappeler Lumi quand elle est masquée */
  .revive {
    position: absolute; bottom: 0; display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px 0 10px;
    border-radius: 99px; border: 1px solid var(--lumi-line); background: var(--lumi-bg); color: var(--lumi-fg); cursor: pointer;
    -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); font-size: 13px; font-weight: 600; white-space: nowrap;
    box-shadow: 0 10px 30px -14px rgba(10,8,50,.6); animation: rise .35s cubic-bezier(.2,1.3,.4,1);
    transition: transform .2s, border-color .2s;
  }
  :host([side="right"]) .revive { right: 0; } :host([side="left"]) .revive { left: 0; }
  .revive:hover { transform: translateY(-2px); border-color: var(--lumi-accent); }
  .revive:focus-visible { outline: 2px solid var(--lumi-cyan); outline-offset: 3px; }
  .rv-dot { width: 18px; height: 18px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #f5f3ff, var(--lumi-accent) 60%, var(--lumi-deep)); box-shadow: 0 0 0 3px rgba(103,232,249,.25); }
  .rv-badge { position: static; box-shadow: none; }
  .row small.tag { margin-inline-start: 6px; }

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
      this.lastInput = 0;             // dernière frappe (protection du « flow »)
      this.pending = [];              // conseils mis en attente (pastille)
      this.current = null;            // message affiché
      this.timers = {};
      this.lastActivity = Date.now();
      this.tourState = null;
      this.fieldStats = new WeakMap(); // erreurs / effacements par champ (jamais la valeur saisie)
      this.root = this.attachShadow({ mode: 'open' });
    }

    /** Textes de la langue courante */
    get t() { return I18N[langOf(this)]; }
    get rtl() { return getComputedStyle(this).direction === 'rtl'; }

    /* ---------- cycle de vie ---------- */
    connectedCallback() {
      if (this.$) return;
      this.root.innerHTML = `<style>${STYLE}</style>
        <div class="panel bubble" hidden>
          <div class="head"><span class="dot" aria-hidden="true"></span><span class="name">Lumi</span><span class="tag"></span>
            <button class="x" data-act="close">×</button></div>
          <p class="text" role="status" aria-live="polite" aria-atomic="true"></p>
          <div class="progress" hidden><i></i></div>
          <div class="actions"></div>
          <div class="why" hidden></div>
          <div class="foot"></div>
        </div>
        <div class="panel menu" hidden role="dialog"></div>
        <button class="bot" aria-haspopup="dialog" aria-expanded="false">
          <span class="stage" data-mood="idle">${SVG}</span>
          <span class="badge" hidden></span>
          <span class="vw" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </button>
        <button class="revive" data-act="revive" hidden><span class="rv-dot" aria-hidden="true"></span><span class="rv-txt"></span><span class="badge rv-badge" hidden></span></button>
        <span class="sr" aria-live="assertive"></span>`;

      const $ = (s) => this.root.querySelector(s);
      this.$ = { bubble: $('.bubble'), text: $('.text'), tag: $('.tag'), actions: $('.actions'), why: $('.why'), foot: $('.foot'),
        progress: $('.progress'), menu: $('.menu'), bot: $('.bot'), stage: $('.stage'), badge: $('.badge'),
        revive: $('.revive'), rvBadge: $('.rv-badge'), close: $('.bubble .x'),
        mouth: $('.mouth'), pupils: [...this.root.querySelectorAll('.iris, .pupil, .spark')], svg: $('.svg'), live: $('.sr') };

      this.setAttribute('role', 'complementary');
      if (!this.store.anim) this.setAttribute('reduced', '');
      this.applyTexts();

      this.placeInitial();
      this.bindUI();
      this.bindContext();
      this.scheduleBlink();
      this.scheduleGlance();

      if (this.store.hidden) this.setMasked(true, false);
      else this.enter();

      // Changement de langue de la page → Lumi suit
      this.langObs = new MutationObserver(() => this.onLangChange());
      this.langObs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });

      this.store.visits++;
      saveStore(this.store);
      this.timers.welcome = setTimeout(() => this.welcome(), 1200);
      this.dispatchEvent(new CustomEvent('lumi:ready', { bubbles: true }));
    }

    disconnectedCallback() {
      Object.values(this.timers).forEach((t) => { clearTimeout(t); clearInterval(t); });
      this.ac?.abort();
      this.langObs?.disconnect();
      if (this._talk?.recording) this.stopRec(true);
    }

    static get observedAttributes() { return ['lang']; }
    attributeChangedCallback() { if (this.$) this.onLangChange(); }

    applyTexts() {
      const t = this.t;
      this.setAttribute('aria-label', t.assistant);
      this.$.menu.setAttribute('aria-label', t.menuLabel);
      this.$.close.setAttribute('aria-label', t.close);
      this.$.revive.querySelector('.rv-txt').textContent = t.revive;
      this.$.revive.setAttribute('aria-label', t.revive + ' (Alt + L)');
      this.updateBadge();
    }

    onLangChange() {
      this.applyTexts();
      if (!this.store.pos && !this.tourState) { const d = this.defaultPos(); if (Math.abs(d.x - this.x) > 4) this.moveTo(d.x, d.y, true); }
      if (this.tourState) return this.tourGo(this.tourState.i);
      const menuOpen = !this.$.menu.hidden;
      const view = menuOpen && this.$.menu.dataset.view;
      if (this.current) this.closeBubble();
      if (view === 'settings') this.openSettings(); else if (view === 'talk') { if (this._talk?.recording) this.stopRec(true); this.openTalk(); } else if (menuOpen) this.openMenu();
    }

    /* ---------- apparition / disparition ---------- */
    enter() {
      if (reducedMotion() || !this.store.anim) return;
      const s = this.$.bot;
      s.classList.remove('leaving'); s.classList.add('entering');
      setTimeout(() => s.classList.remove('entering'), 900);
    }

    setMasked(masked, animate = true) {
      clearTimeout(this.timers.mask);
      const apply = () => {
        this.toggleAttribute('masked', masked);
        this.$.bot.hidden = masked;
        this.$.revive.hidden = !masked;
        this.$.bot.classList.remove('leaving');
        this.updateBadge();
      };
      if (masked && animate && !reducedMotion() && this.store.anim) {
        this.$.bot.classList.add('leaving');
        this.timers.mask = setTimeout(apply, 320);
      } else apply();
      if (!masked) this.enter();
    }

    /** Choix de l'utilisateur (vrai dès la demande, même pendant l'animation de sortie) */
    get masked() { return !!this.store.hidden; }

    /* ---------- position / glisser-déposer ---------- */
    get size() { return this.$.bot.getBoundingClientRect(); }

    defaultPos() {
      // coin bas, du côté où se termine la lecture : droite en LTR, gauche en RTL
      const rtl = getComputedStyle(document.documentElement).direction === 'rtl';
      return { x: rtl ? 24 : innerWidth - 84 - 24, y: innerHeight - 92 - 24 };
    }

    placeInitial() {
      const p = this.store.pos;
      if (p) this.moveTo(p.x * innerWidth, p.y * innerHeight, false);
      else { const d = this.defaultPos(); this.moveTo(d.x, d.y, false); }
    }

    /** Remet Lumi à sa place par défaut (bas de l'écran, côté fin de lecture) */
    recenter() {
      this.store.pos = null; saveStore(this.store);
      const d = this.defaultPos(); this.moveTo(d.x, d.y, true);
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
        if (!drag.moved) { drag.moved = true; this.closeAll(); this.mood('surprised'); this.classList.add('dragging'); }
        this.moveTo(drag.ox + dx, drag.oy + dy, false);
      });
      bot.addEventListener('pointerup', () => {
        if (!drag) return;
        const moved = drag.moved; drag = null;
        this.classList.remove('dragging');
        if (moved) { this.savePos(); this.mood('happy', 1200); return; }
        this.onBotClick();
      });
      bot.addEventListener('pointercancel', () => { drag = null; this.classList.remove('dragging'); });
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
        if (act === 'revive') return this.show();
        if (act === 'why') { const hid = this.$.why.hidden; this.$.why.hidden = !hid; t.setAttribute('aria-expanded', String(hid)); return; }
        if (act === 'ban' && this.current) {
          this.store.banned.push(this.current.id); saveStore(this.store);
          this.emitSettings();
          this.closeAll(); return this.toast(this.t.banned);
        }
        if (act === 'action') {
          const a = this.current?.actions?.[+t.dataset.i];
          if (a) { const keep = a.run?.(this); if (keep !== true) this.closeBubble(); }
          return;
        }
        if (act === 'menu') return this.menuAction(t.dataset.v);
        if (act === 'mode') return this.setMode(t.dataset.v);
        if (act === 'anim') return this.setAnim(!this.store.anim);
        if (act === 'voice') return this.setVoice(!this.store.voice);
        if (act === 'mic') return this.toggleMic();
        if (act === 'consent-yes') return this.consent(true);
        if (act === 'consent-no') return this.consent(false);
        if (act === 'chip') return this.ask(this.t.chips[+t.dataset.i]);
        if (act === 'say') return this.speak(this.talk.convo[+t.dataset.i]?.html || '');
        if (act === 'send-voice') return this.sendVoice();
        if (act === 'rerecord') return this.rerecord();
        if (act === 'discard') return this.discardClip();
        if (act === 'play-clip') return this.playClip();
        if (act === 'tts-pause') return this.toggleSpeechPause();
        if (act === 'tts-stop') return this.stopSpeaking();
        if (act === 'tts-replay') return this.speak(this.talk.lastSpoken);
        if (act === 'replies') return this.setReplies(!this.replies);
        if (act === 'cact') {
          const a = this.talk.convo[+t.dataset.i]?.actions?.[+t.dataset.j];
          if (a) { const keep = a.run?.(this); if (keep !== true) this.closeAll(); }
        }
      });
      // Question écrite dans le panneau « Parler à Lumi »
      this.root.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = e.target.querySelector('input');
        if (inp && inp.value.trim()) { this.ask(inp.value); inp.value = ''; inp.focus(); }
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
        this.activity(); this.lastPointer = Date.now();
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; this.look(e.clientX, e.clientY); });
      });
      ['keydown', 'scroll', 'pointerdown'].forEach((ev) => on(document, ev, () => this.activity()));

      // Raccourcis clavier globaux
      on(document, 'keydown', (e) => this.onKey(e), { signal: this.ac.signal });

      // --- Formulaires : hésitation, erreurs, difficultés, envoi
      on(document, 'focusin', (e) => this.onFieldFocus(e.target));
      on(document, 'input', (e) => this.onFieldInput(e.target));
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
          id: 'astuce:' + (el.id || el.dataset.lumiAstuceId || el.dataset.lumiAstuce.slice(0, 24)), prio: 'low', mood: 'wink', once: 'forever',
          text: el.dataset.lumiAstuce, reason: this.t.tipReason,
        }), 1600);
      });

      // --- Copie
      on(document, 'copy', () => this.suggest({ id: 'copie', prio: 'low', mood: 'happy', once: 'session',
        text: this.t.copied, reason: this.t.copiedReason }));

      // --- Réseau
      on(window, 'offline', () => this.suggest({ id: 'offline', prio: 'high', mood: 'worried', repeat: true,
        text: this.t.offline, reason: this.t.offlineReason }));
      on(window, 'online', () => this.suggest({ id: 'online', prio: 'high', mood: 'happy', repeat: true,
        text: this.t.online, reason: this.t.onlineReason }));

      // --- Retour sur l'onglet après une absence
      on(document, 'visibilitychange', () => {
        if (document.hidden) { this.leftAt = Date.now(); return; }
        if (this.leftAt && Date.now() - this.leftAt > 60000) {
          const f = this.lastFormField, t = this.t;
          this.suggest({ id: 'retour', prio: f ? 'normal' : 'low', mood: 'happy', repeat: true,
            text: f ? t.backField(t.q(esc(labelOf(f)))) : t.hello,
            actions: f ? [{ label: t.resume, primary: true, run: () => { f.focus(); f.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); } }] : [],
            reason: t.backReason });
        }
      }, { signal: this.ac.signal });

      // --- Il est tard (clin d'œil Nuit de l'Info)
      const h = new Date().getHours();
      if (h >= 23 || h < 6) this.timers.night = setTimeout(() => this.suggest({
        id: 'nuit', prio: 'low', mood: 'sleepy', once: 'session',
        text: this.t.night(h, String(new Date().getMinutes()).padStart(2, '0')), reason: this.t.nightReason }), 90000);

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
      if (e.altKey && (e.key === 'l' || e.key === 'L' || e.code === 'KeyL')) {
        e.preventDefault();
        if (this.masked) this.show(); else this.hide();
        return;
      }
      if (e.key === 'Escape') {
        if (this.tourState) return this.endTour();
        if (this.current || !this.$.menu.hidden) { this.closeAll(true); }
      }
      if (this.tourState && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest?.('input,textarea,select')) {
        const forward = (e.key === 'ArrowRight') !== this.rtl;
        this.tourGo(this.tourState.i + (forward ? 1 : -1));
      }
      // Easter egg : code Konami
      const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
      this.konami = ((this.konami || []).concat(e.key)).slice(-10);
      if (this.konami.join() === seq.join()) this.party();
    }

    /* ----- formulaires ----- */
    isField(el) { return el && el.matches?.('input:not([type=hidden]):not([type=submit]):not([type=button]), textarea, select'); }
    fieldKey(el) { return el.name || el.id || 'champ'; }
    stats(el) {
      let s = this.fieldStats.get(el);
      if (!s) { s = { errors: 0, clears: 0, peak: 0 }; this.fieldStats.set(el, s); }
      return s;
    }

    onFieldFocus(el) {
      if (!this.isField(el)) return;
      this.focused = el; this.lastFormField = el;
      this.armHesitation(el);
      if (this.moodName !== 'thinking' && !this.current) this.mood('thinking', 0);
      this.lookAtEl(el);
    }

    onFieldInput(el) {
      if (!this.isField(el)) return;
      this.lastInput = Date.now();
      if (el === this.focused) this.armHesitation(el);
      // Difficulté : champ vidé puis réécrit plusieurs fois (on ne garde que des longueurs)
      if (el.type === 'checkbox' || el.type === 'radio') return;
      const s = this.stats(el), len = el.value.length;
      s.peak = Math.max(s.peak, len);
      if (len === 0 && s.peak >= 3) {
        s.clears++; s.peak = 0;
        if (s.clears >= 2) {
          const t = this.t;
          this.suggest({ id: 'reecrit:' + this.fieldKey(el), prio: 'normal', mood: 'helping', once: 'session', force: true,
            text: t.rewrite(t.q(esc(labelOf(el))), el.dataset.lumiAide || ''), reason: t.rewriteReason });
        }
      }
    }

    armHesitation(el) {
      clearTimeout(this.timers.hesit);
      this.timers.hesit = setTimeout(() => {
        if (document.activeElement !== el) return;
        const t = this.t, aide = el.dataset.lumiAide, l = t.q(esc(labelOf(el)));
        if (aide) this.suggest({ id: 'aide:' + this.fieldKey(el), prio: 'normal', mood: 'helping', once: 'session',
          text: t.aide(l, aide), reason: t.aideReason(Math.round(this.hesitDelay / 1000)) });
        else if (!el.value) this.suggest({ id: 'aide-gen:' + this.fieldKey(el), prio: 'low', mood: 'thinking', once: 'session',
          text: t.aideGen(l), reason: t.aideGenReason });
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
      const key = this.fieldKey(el), s = this.stats(el), t = this.t, l = t.q(esc(labelOf(el)));
      if (el.willValidate && !el.validity.valid) {
        s.errors++;
        const fix = [{ label: t.fix, primary: true, run: () => { el.focus(); el.select?.(); } }];
        if (s.errors >= 2) {
          // Difficulté répétée : explication plus détaillée + exemple
          this.suggest({ id: 'lutte:' + key, prio: 'high', mood: 'helping', repeat: true, actions: fix,
            text: t.struggle(l, s.errors, humanizeValidity(el, t), el.dataset.lumiExemple ? esc(el.dataset.lumiExemple) : ''),
            reason: t.struggleReason(l, s.errors) });
        } else {
          this.suggest({ id: 'err:' + key, prio: 'high', mood: 'worried', repeat: true, actions: fix,
            text: humanizeValidity(el, t), reason: t.errReason(l) });
        }
      } else {
        const had = s.errors > 0;
        s.errors = 0;
        if (this.current && (this.current.id === 'err:' + key || this.current.id === 'lutte:' + key)) this.closeBubble();
        if (had) this.mood('happy', 1200); // petite réaction de joie : l'erreur est corrigée
      }
    }

    onInvalid(el) {
      // déclenché pour chaque champ invalide lors d'un envoi : on regroupe
      (this.invalids ||= []).push(el);
      clearTimeout(this.timers.invalid);
      this.timers.invalid = setTimeout(() => {
        const t = this.t, list = [...new Set(this.invalids)]; this.invalids = [];
        const first = list[0];
        const names = list.slice(0, 3).map((f) => t.q(esc(labelOf(f)))).join(', ') + (list.length > 3 ? '…' : '');
        this.suggest({ id: 'submit-invalid', prio: 'high', mood: 'worried', repeat: true,
          text: list.length === 1 ? humanizeValidity(first, t) : t.invalidMany(list.length, names),
          actions: [{ label: t.goFirst, primary: true, run: () => first.focus() }],
          reason: t.invalidReason });
      }, 60);
    }

    onSubmit(e) {
      const f = e.target;
      const ok = !f.noValidate || [...f.elements].every((el) => !el.willValidate || el.validity.valid);
      if (ok) {
        this.suggest({ id: 'submit-ok', prio: 'high', mood: 'happy', repeat: true, tag: this.t.tag.bravo, noBan: true,
          text: f.dataset.lumiSucces || this.t.submitOk, reason: this.t.submitReason });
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
      const t = this.t;
      const stack = document.elementsFromPoint(e.clientX, e.clientY);
      const target = stack.find((n) => n.matches?.('button, [role=button], a, input, select'));
      let text, actions = [], mood = 'confused', kind = 'dead', reason = t.rageReason;

      if (target && (target.disabled || target.getAttribute('aria-disabled') === 'true')) {
        const form = target.form || target.closest('form');
        const missing = form ? [...form.elements].filter((el) => this.isField(el) && el.willValidate && !el.validity.valid) : [];
        if (missing.length) {
          const names = missing.slice(0, 3).map((m) => `<b>${esc(labelOf(m))}</b>`);
          if (missing.length > 3) names.push(t.more(missing.length - 3));
          text = target.dataset.lumiPourquoi || t.rageMissing(t.list(names));
          mood = 'helping'; kind = 'disabled-form';
          actions = [{ label: t.takeMe, primary: true, run: () => { missing[0].focus(); missing[0].scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); } }];
          reason += ' ' + t.rageDisabledReason;
        } else {
          text = target.dataset.lumiPourquoi || t.rageDisabled; kind = 'disabled';
        }
      } else if (target) {
        text = target.dataset.lumiPourquoi || t.rageSlow; kind = 'slow';
      } else {
        text = t.rageDead;
        actions = [{ label: t.whatHere, primary: true, run: () => { this.helpHere(); return true; } }];
      }
      this.suggest({ id: 'rage', prio: 'high', mood, kind, repeat: true, text, actions, reason });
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
        this.suggestLost('normal');
      }
    }

    suggestLost(prio = 'normal') {
      const sections = this.sections();
      return this.suggest({ id: 'perdu', prio, mood: 'helping', once: 'session',
        text: this.t.lost,
        actions: sections.slice(0, 4).map((s) => ({ label: s.label, run: () => this.goTo(s.el) })),
        reason: this.t.lostReason });
    }

    sections() {
      return [...document.querySelectorAll('[data-lumi-section], main h2')]
        .filter((h) => !this.contains(h) && h.offsetParent && !(h.matches('h2') && h.closest('[data-lumi-section]')))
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
    /** Petits coups d'œil naturels quand la souris ne bouge pas */
    scheduleGlance() {
      this.timers.glance = setTimeout(() => {
        const still = Date.now() - (this.lastPointer || 0) > 3500;
        if (still && !this.current && !this.tourState && this.moodName === 'idle' && !this.masked) {
          const r = this.getBoundingClientRect();
          this.look(r.left + (Math.random() - .5) * 900, r.top + (Math.random() - .7) * 600);
        }
        this.scheduleGlance();
      }, 3000 + Math.random() * 4000);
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
          const s = this.$.stage;
          s.classList.add('blink');
          setTimeout(() => s.classList.remove('blink'), 140);
          // parfois un double clignement, comme un vrai regard
          if (Math.random() < .25) setTimeout(() => { s.classList.add('blink'); setTimeout(() => s.classList.remove('blink'), 120); }, 260);
        }
        this.scheduleBlink();
      }, 2500 + Math.random() * 4000);
    }

    party(short) {
      const s = this.$.stage;
      s.classList.remove('party'); void s.offsetWidth; s.classList.add('party');
      setTimeout(() => s.classList.remove('party'), short ? 1300 : 2500);
      this.mood('happy', 2500);
      if (!short) this.say(this.t.party, { mood: 'happy' });
      this.confetti();
    }

    confetti() {
      if (reducedMotion() || !this.store.anim || this.masked) return;
      const r = this.getBoundingClientRect();
      const colors = ['#7c5cff', '#22d3ee', '#c4b5ff', '#ffffff', '#ffd98a'];
      for (let i = 0; i < 22; i++) {
        const p = document.createElement('i');
        const a = Math.random() * Math.PI - Math.PI, v = 80 + Math.random() * 110;
        p.setAttribute('aria-hidden', 'true');
        p.style.cssText = `position:fixed;z-index:2147483001;pointer-events:none;width:6px;height:10px;border-radius:2px;
          left:${r.left + r.width / 2}px;top:${r.top + 20}px;background:${colors[i % colors.length]}`;
        document.body.appendChild(p);
        p.animate([
          { transform: 'translate(0,0) rotate(0)', opacity: 1 },
          { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 150}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
        ], { duration: 1000 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
      }
    }

    /* ---------- décision : parler, différer, mettre en attente ou se taire ---------- */
    /**
     * @param {object} m  { id, text, prio, mood, actions, reason, once:'session'|'forever', repeat, force }
     *   force : ignore la protection « frappe en cours » (utile quand le signal vient de la frappe elle-même)
     */
    suggest(m) {
      if (this.tourState) return false;
      const prio = PRIO[m.prio ?? 'normal'];
      if (this.store.banned.includes(m.id)) return false;
      if (m.once === 'forever' && this.store.seen.includes(m.id)) return false;
      if (!m.repeat && this.session.has(m.id)) return false;

      // Ne jamais interrompre quelqu'un qui tape avec succès : les conseils non urgents attendent une pause
      if (prio < PRIO.high && !m.force && Date.now() - this.lastInput < TYPING_PAUSE) return this.defer(m);

      // ne pas couper un message plus important
      if (this.current && PRIO[this.current.prio ?? 'normal'] > prio && this.current.id !== m.id) return this.queue(m, prio);

      const mode = MODES[this.store.mode] || MODES.discret;
      const sinceLast = Date.now() - this.lastSpoke;
      if (this.masked) return this.queue(m, prio);
      if (this.talkOpen && prio < PRIO.user) return this.queue(m, prio); // on ne coupe pas une conversation
      if (prio < mode.minPrio) return this.queue(m, prio);
      if (prio < PRIO.high && sinceLast < mode.gap) return this.queue(m, prio);

      this.session.add(m.id);
      if (m.once === 'forever') { this.store.seen.push(m.id); saveStore(this.store); }
      this.show_(m);
      this.dispatchEvent(new CustomEvent('lumi:message', { bubbles: true, detail: { id: m.id, prio: m.prio, kind: m.kind || null } }));
      return true;
    }

    defer(m) {
      this.deferred = m;
      clearTimeout(this.timers.defer);
      const check = () => {
        if (!this.deferred) return;
        if (Date.now() - this.lastInput < TYPING_PAUSE) { this.timers.defer = setTimeout(check, 600); return; }
        const d = this.deferred; this.deferred = null;
        this.suggest(d);
      };
      this.timers.defer = setTimeout(check, 600);
      this.dispatchEvent(new CustomEvent('lumi:deferred', { bubbles: true, detail: { id: m.id } }));
      return false;
    }

    queue(m, prio) {
      if (prio < PRIO.normal || m.id === 'copie') return false; // le futile n'est jamais mis en attente
      this.pending = this.pending.filter((p) => p.id !== m.id).concat(m).slice(-5);
      this.session.add(m.id);
      this.updateBadge();
      this.dispatchEvent(new CustomEvent('lumi:queued', { bubbles: true, detail: { id: m.id, prio: m.prio } }));
      return false;
    }

    updateBadge() {
      if (!this.$) return;
      const n = this.pending.length, t = this.t;
      for (const b of [this.$.badge, this.$.rvBadge]) { b.hidden = !n; b.textContent = n; }
      this.$.bot.setAttribute('aria-label', n ? t.botPending(n) : t.bot);
    }

    /** API publique : faire parler Lumi immédiatement (ignore le limiteur) */
    say(text, opts = {}) {
      if (this.masked) return;
      this.show_({ id: opts.id || 'say:' + Date.now(), prio: 'user', text, ...opts });
    }

    toast(text) { this.say(text, { mood: 'wink', noFoot: true, duration: 2600 }); }

    show_(m) {
      const t = this.t;
      this.$.menu.hidden = true;
      this.$.bot.setAttribute('aria-expanded', 'false');
      this.current = m;
      this.lastSpoke = Date.now();
      const { text, tag, actions, why, foot, bubble, progress } = this.$;

      tag.textContent = m.tag || (t.tag[m.prio] || '');
      tag.hidden = !tag.textContent;
      actions.innerHTML = (m.actions || []).map((a, i) =>
        `<button class="btn${a.primary ? ' primary' : ''}" data-act="action" data-i="${i}">${esc(a.label)}</button>`).join('');
      why.hidden = true;
      why.innerHTML = m.reason ? `<b>${t.whyPrefix}</b> ${m.reason}` : '';
      foot.innerHTML = m.noFoot ? '' :
        (m.reason ? `<button class="link" data-act="why" aria-expanded="false">${t.why}</button>` : '') +
        (m.prio !== 'user' && !m.noBan ? `<button class="link" data-act="ban">${t.ban}</button>` : '');
      progress.hidden = m.progress == null;
      if (m.progress != null) progress.firstElementChild.style.width = (m.progress * 100) + '%';

      bubble.hidden = false;
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
      this.typeText(m.text);
      if (this.store.voice) this.speak(m.text);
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
      if (this._talk?.recording) this.stopRec(true);
      this._clip?.pause();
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
        return this.show_({ ...m, tag: this.t.tag.pending });
      }
      if (!this.$.menu.hidden) return this.closeAll();
      this.openMenu();
    }

    openMenu() {
      const t = this.t;
      this.closeBubble();
      const hasTour = document.querySelector('[data-lumi-etape]');
      const item = (v, ico, [label, sub]) => `<button class="item" data-act="menu" data-v="${v}"><span class="ico" aria-hidden="true">${ico}</span><span>${label}<small>${sub}</small></span></button>`;
      this.$.menu.dataset.view = 'menu';
      this.$.menu.innerHTML = `
        <div class="head"><span class="name">Lumi</span><span class="tag">${t.modeTag(t.modes[this.store.mode][0])}</span>
          <button class="x" data-act="close" aria-label="${t.close}">×</button></div>
        <div class="menu-list">
          ${item('help', '🧭', t.mHelp)}
          ${item('talk', '🎙️', t.mTalk)}
          ${hasTour ? item('tour', '✨', t.mTour) : ''}
          ${item('settings', '⚙️', t.mSettings)}
          ${item('hide', '🙈', t.mHide)}
        </div>`;
      this.$.menu.hidden = false;
      this.$.bot.setAttribute('aria-expanded', 'true');
      this.mood('happy', 1000);
      this.$.menu.querySelector('.item')?.focus();
    }

    menuAction(v) {
      if (v === 'help') return this.helpHere();
      if (v === 'talk') return this.openTalk();
      if (v === 'tour') { this.$.menu.hidden = true; return this.startTour(); }
      if (v === 'settings') return this.openSettings();
      if (v === 'hide') return this.hide();
      if (v === 'recenter') { this.recenter(); this.$.menu.hidden = true; return this.toast(this.t.recentered); }
      if (v === 'reset') { this.resetMemory(); this.$.menu.hidden = true; return this.toast(this.t.resetDone); }
    }

    /** Oublie messages bannis, astuces vues et position (garde mode et animations) */
    resetMemory() {
      Object.assign(this.store, { banned: [], seen: [], pos: null }); saveStore(this.store);
      this.session.clear(); this.pending = []; this.updateBadge(); this.placeInitial();
      this.emitSettings();
    }

    /** Efface toutes les données locales de Lumi et revient aux valeurs par défaut */
    forget() {
      try { localStorage.removeItem(STORE_KEY); } catch { /* ignoré */ }
      this.store = { mode: 'discret', banned: [], seen: [], pos: null, hidden: false, anim: true, voice: false, visits: 0 };
      this._talk?.convo.forEach((c) => c.url && URL.revokeObjectURL(c.url));
      if (this._talk) { this._talk.convo = []; if (this._talk.preview?.url) URL.revokeObjectURL(this._talk.preview.url); this._talk.preview = null; this._talk.lastSpoken = ''; }
      try { window.speechSynthesis?.cancel(); } catch { /* ignoré */ }
      this.session.clear(); this.pending = []; this.updateBadge();
      this.removeAttribute('reduced'); this.setMasked(false, false); this.placeInitial();
      this.emitSettings();
    }

    helpHere() {
      const t = this.t, secs = this.sections();
      const tips = [...document.querySelectorAll('[data-lumi-astuce]')].length;
      this.$.menu.hidden = true;
      this.say(secs.length ? t.helpSections(secs.length, tips) : t.helpSimple,
        { mood: 'helping', actions: secs.slice(0, 6).map((s) => ({ label: s.label, run: () => this.goTo(s.el) })), noFoot: true, duration: 20000 });
    }

    openSettings() {
      const t = this.t, m = this.store.mode;
      this.closeBubble();
      this.$.menu.dataset.view = 'settings';
      this.$.menu.innerHTML = `
        <div class="head"><span class="name">${t.sTitle}</span>
          <button class="x" data-act="close" aria-label="${t.close}">×</button></div>
        <div role="radiogroup" aria-label="${t.sLevel}" class="seg">
          ${Object.keys(MODES).map((k) => `<button role="radio" aria-checked="${k === m}" data-act="mode" data-v="${k}">${t.modes[k][0]}</button>`).join('')}
        </div>
        <p class="hint">${t.modes[m][1]}</p>
        <div class="row"><span id="lumi-anim-l">${t.sAnim}</span><button class="switch" role="switch" aria-checked="${this.store.anim}" data-act="anim" aria-labelledby="lumi-anim-l"></button></div>
        ${'speechSynthesis' in window ? `<div class="row"><span id="lumi-voice-l">${t.voiceLabel}</span><button class="switch" role="switch" aria-checked="${!!this.store.voice}" data-act="voice" aria-labelledby="lumi-voice-l"></button></div>` : ''}
        <div class="row"><span>${t.sPos} <small class="tag">${t.sPosHint}</small></span><button class="btn" data-act="menu" data-v="recenter">${t.sRecenter}</button></div>
        <div class="row"><span>${t.sBanned(this.store.banned.length)}</span><button class="btn" data-act="menu" data-v="reset">${t.sReset}</button></div>
        <p class="hint" style="margin-top:6px">${t.sPrivacy}</p>`;
      this.$.menu.hidden = false;
      this.$.bot.setAttribute('aria-expanded', 'true');
      this.$.menu.querySelector('[aria-checked="true"]')?.focus();
    }

    get settingsOpen() { return !this.$.menu.hidden && this.$.menu.dataset.view === 'settings'; }

    emitSettings() {
      this.dispatchEvent(new CustomEvent('lumi:settings', { bubbles: true,
        detail: { mode: this.store.mode, anim: this.store.anim, voice: !!this.store.voice, hidden: this.masked, banned: this.store.banned.length } }));
    }

    setMode(k) {
      if (!MODES[k]) return;
      this.store.mode = k; saveStore(this.store);
      if (this.settingsOpen) { this.openSettings(); this.$.menu.querySelector('[aria-checked="true"]')?.focus(); }
      this.mood(k === 'muet' ? 'sleepy' : k === 'bavard' ? 'happy' : 'wink', 1200);
      this.$.live.textContent = this.t.modeOn(this.t.modes[k][0]);
      this.dispatchEvent(new CustomEvent('lumi:mode', { bubbles: true, detail: { mode: k } }));
      this.emitSettings();
    }
    get mode() { return this.store.mode; }

    setAnim(on) {
      this.store.anim = !!on; saveStore(this.store);
      this.toggleAttribute('reduced', !this.store.anim);
      if (this.settingsOpen) { this.openSettings(); this.$.menu.querySelector('.switch')?.focus(); }
      this.dispatchEvent(new CustomEvent('lumi:anim', { bubbles: true, detail: { anim: this.store.anim } }));
      this.emitSettings();
    }
    get anim() { return this.store.anim; }

    hide() {
      if (this.tourState) this.endTour();
      this.closeAll();
      this.store.hidden = true; saveStore(this.store);
      this.setMasked(true);
      this.announce(this.t.hiddenAnnounce);
      this.dispatchEvent(new CustomEvent('lumi:visibility', { bubbles: true, detail: { hidden: true } }));
      this.emitSettings();
    }
    show() {
      const wasFocused = this.root.activeElement === this.$.revive;
      this.store.hidden = false; saveStore(this.store);
      this.setMasked(false);
      this.moveTo(this.x, this.y, false);
      if (wasFocused) this.$.bot.focus();
      this.say(this.t.back, { mood: 'happy', noFoot: true, duration: 2500 });
      this.dispatchEvent(new CustomEvent('lumi:visibility', { bubbles: true, detail: { hidden: false } }));
      this.emitSettings();
    }
    announce(t) {
      const n = document.createElement('div');
      n.setAttribute('role', 'status');
      n.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
      document.body.appendChild(n);
      setTimeout(() => { n.textContent = t; }, 50);
      setTimeout(() => n.remove(), 4000);
    }

    /* ---------- accueil ---------- */
    welcome() {
      if (this.masked) return;
      const t = this.t;
      if (this.store.visits === 1) {
        this.suggest({ id: 'bienvenue', prio: 'user', mood: 'happy', once: 'forever', sticky: true, noFoot: true,
          text: t.welcome,
          actions: [
            ...(document.querySelector('[data-lumi-etape]') ? [{ label: t.wTour, primary: true, run: () => this.startTour() }] : []),
            { label: t.wSettings, run: () => { this.openSettings(); return true; } },
            { label: t.wOk },
          ] });
      } else {
        this.mood('happy', 1500); // simple salut de la main, sans un mot
      }
    }

    /* ================================================================ */
    /*  Studio vocal : message vocal ou question écrite                 */
    /*  - L'enregistrement reste en mémoire (Blob local), jamais envoyé  */
    /*    par Lumi ni sauvegardé. On peut l'écouter, corriger le texte,  */
    /*    réenregistrer ou effacer AVANT de l'envoyer.                  */
    /*  - Transcription : sur l'appareil si possible ; sinon, accord    */
    /*    explicite (service du navigateur) ou pas de transcription.    */
    /*  - Compréhension : règles locales (aucune IA).                   */
    /*  - Réponse : écrite + voix de synthèse du système, sous-titrée.  */
    /* ================================================================ */
    get talk() {
      return (this._talk ||= { convo: [], recording: false, srMode: null, remoteOk: false, consentAsked: false, levels: [], preview: null, speaking: false, lastSpoken: '' });
    }
    get talkOpen() { return !!this.$ && !this.$.menu.hidden && this.$.menu.dataset.view === 'talk'; }
    get replies() { return this.store.voiceReplies !== false; }

    openTalk() {
      const t = this.t, tk = this.talk;
      this.closeBubble();
      this.$.menu.dataset.view = 'talk';
      const canMic = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
      const bars = (n, cls) => `<div class="${cls}" aria-hidden="true">${'<i></i>'.repeat(n)}</div>`;
      const spk = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="w1" d="M16 9.5a3.5 3.5 0 0 1 0 5"/><path class="w2" d="M18.5 7a7 7 0 0 1 0 10"/><path class="mute" d="M16 9l5 6M21 9l-5 6"/></svg>';
      this.$.menu.innerHTML = `
        <div class="head"><span class="dot" aria-hidden="true"></span><span class="name">${t.talkTitle}</span>
          <span class="state" data-s="ready"><i aria-hidden="true"></i><b>${t.stReady}</b></span>
          <button class="x replies" data-act="replies" aria-pressed="${this.replies}" aria-label="${this.replies ? t.repliesOn : t.repliesOff}" title="${this.replies ? t.repliesOn : t.repliesOff}">${spk}</button>
          <button class="x" data-act="close" aria-label="${t.close}">×</button></div>
        <ol class="convo" aria-live="polite"></ol>
        <div class="caption" hidden>
          <div class="cap-head"><span class="cap-l">${t.captionLabel}</span>${bars(5, 'sw')}</div>
          <p class="cap-t"></p>
          <div class="cap-ctrl">
            <button class="ctl" data-act="tts-pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic-pause" d="M8 5v14M16 5v14"/><path class="ic-play" d="M7 5l12 7-12 7z"/></svg><span>${t.ttsPause}</span></button>
            <button class="ctl" data-act="tts-stop"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg><span>${t.ttsStop}</span></button>
            <button class="ctl" data-act="tts-replay"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/></svg><span>${t.ttsReplay}</span></button>
          </div>
        </div>
        <div class="studio" data-s="idle">
          <div class="rec-row">
            <button class="mic" data-act="mic" aria-pressed="false" aria-label="${t.micStart}" ${canMic ? '' : 'disabled'}>
              <svg class="ic-mic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></svg>
              <svg class="ic-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>
            </button>
            ${bars(28, 'wave')}
            <span class="timer" aria-hidden="true">0:00</span>
          </div>
          <p class="talk-status" role="status">${canMic ? t.talkIdle : t.noMic}</p>
          <div class="preview" hidden>
            <div class="player">
              <button class="play" data-act="play-clip" aria-label="${t.playClip}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic-play" d="M7 5l12 7-12 7z"/><path class="ic-pause" d="M8 5v14M16 5v14"/></svg></button>
              ${bars(28, 'pwave')}<span class="dur">0:00</span>
            </div>
            <label class="heard-l"><span>${t.heardLabel}</span><input class="heard" type="text" maxlength="200" autocomplete="off"></label>
            <p class="hint pv-hint">${t.previewHint}</p>
            <div class="actions">
              <button class="btn primary" data-act="send-voice">${t.sendVoice}</button>
              <button class="btn" data-act="rerecord">↻ ${t.rerecord}</button>
              <button class="btn" data-act="discard">${t.discard}</button>
            </div>
          </div>
        </div>
        <div class="consent" hidden><p>${t.consent}</p>
          <div class="actions"><button class="btn primary" data-act="consent-yes">${t.consentYes}</button><button class="btn" data-act="consent-no">${t.consentNo}</button></div></div>
        <form class="ask"><input type="text" maxlength="200" autocomplete="off" placeholder="${t.askPh}" aria-label="${t.askLabel}"><button class="btn primary" type="submit">${t.send}</button></form>
        <div class="chips">${t.chips.map((c, i) => `<button class="chip" data-act="chip" data-i="${i}">${esc(c)}</button>`).join('')}</div>
        <p class="hint priv"></p>`;
      this.$.menu.hidden = false;
      this.$.bot.setAttribute('aria-expanded', 'true');
      this.renderConvo();
      if (tk.preview) this.showPreview(); // un message en attente d'envoi est conservé
      if (tk.lastSpoken) this.renderCaption(tk.lastSpoken, tk.speaking ? -1 : Infinity);
      this.setTalkState(tk.speaking ? 'speaking' : 'ready');
      this.detectSR().then(() => this.renderPrivacy());
      this.mood('happy', 900);
      this.$.menu.querySelector(canMic ? '.mic' : '.ask input')?.focus();
    }

    /** Détermine comment la voix peut être transcrite : 'remote' (service du navigateur, après accord) ou 'none'.
     *  Volontairement, aucune sonde « sur l'appareil » (SpeechRecognition.available / install) :
     *  dans certaines versions de Chromium, cet appel fait planter l'onglet. La sécurité passe avant. */
    async detectSR() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      return (this.talk.srMode = SR ? 'remote' : 'none');
    }

    renderPrivacy() {
      const el = this.$.menu.querySelector('.priv'); if (!el) return;
      const m = this.talk.srMode, t = this.t;
      el.textContent = m === 'none' ? t.privNone : m === 'remote' ? t.privRemote : t.privLocal;
    }

    setTalkStatus(txt) { const s = this.$.menu.querySelector('.talk-status'); if (s) s.textContent = txt; }

    /** Indicateurs d'état : panneau (pastille) + mascotte elle-même (anneau d'écoute, ondes de parole) */
    setTalkState(s) {
      const t = this.t;
      this.toggleAttribute('listening', s === 'listening');
      this.toggleAttribute('speaking', s === 'speaking');
      const chip = this.$.menu.querySelector('.state');
      if (chip) { chip.dataset.s = s; chip.querySelector('b').textContent = { ready: t.stReady, listening: t.stListening, speaking: t.stSpeaking, preview: t.stPreview }[s]; }
    }

    renderConvo() {
      const ol = this.$.menu.querySelector('.convo'); if (!ol) return;
      const t = this.t;
      ol.innerHTML = this.talk.convo.map((m, i) => m.from === 'me'
        ? `<li class="me"><span class="who">${t.you}</span>${m.text ? `<p>${esc(m.text)}</p>` : ''}${m.url ? `<audio controls preload="metadata" src="${m.url}" aria-label="${t.yourClip}"></audio>` : ''}</li>`
        : `<li class="lumi"><span class="who">Lumi</span><p>${m.html}</p>
            ${m.actions?.length ? `<div class="actions">${m.actions.map((a, j) => `<button class="btn${a.primary ? ' primary' : ''}" data-act="cact" data-i="${i}" data-j="${j}">${esc(a.label)}</button>`).join('')}</div>` : ''}
            ${'speechSynthesis' in window ? `<button class="link" data-act="say" data-i="${i}">${t.listen}</button>` : ''}</li>`).join('');
      ol.hidden = !this.talk.convo.length;
      ol.scrollTop = ol.scrollHeight;
    }

    pushConvo(entry) {
      const c = this.talk.convo;
      c.push(entry);
      while (c.length > 8) { const old = c.shift(); if (old.url) URL.revokeObjectURL(old.url); }
      this.renderConvo();
    }

    /* ---------- enregistrement ---------- */
    async toggleMic() {
      if (this.talk.recording) return this.stopRec();
      const tk = this.talk, t = this.t;
      if (tk.preview) this.discardClip(true); // nouvel enregistrement = on remplace le brouillon
      if (tk.srMode === null) await this.detectSR();
      // Transcription en ligne : on demande d'abord l'accord (une fois par session)
      if (tk.srMode === 'remote' && !tk.consentAsked) {
        const c = this.$.menu.querySelector('.consent'); c.hidden = false;
        c.querySelector('.primary').focus();
        return;
      }
      this.startRec();
    }

    consent(yes) {
      const tk = this.talk;
      tk.consentAsked = true; tk.remoteOk = !!yes;
      this.$.menu.querySelector('.consent').hidden = true;
      this.renderPrivacy();
      this.startRec();
    }

    async startRec() {
      const tk = this.talk, t = this.t;
      this.stopSpeaking();
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { this.setTalkStatus(e && e.name === 'NotAllowedError' ? t.micDenied : t.noMic); return; }
      tk.stream = stream; tk.chunks = []; tk.transcript = ''; tk.srError = null; tk.recording = true; tk.levels = []; tk.t0 = Date.now();
      try {
        tk.rec = new MediaRecorder(stream);
        tk.rec.ondataavailable = (e) => { if (e.data.size) tk.chunks.push(e.data); };
        tk.rec.onstop = () => this.onRecStop();
        tk.rec.start();
      } catch { tk.recording = false; stream.getTracks().forEach((x) => x.stop()); this.setTalkStatus(t.noMic); return; }

      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR && tk.srMode === 'remote' && tk.remoteOk) {
        try {
          const sr = new SR();
          sr.lang = t.bcp; sr.interimResults = true; sr.continuous = false; sr.maxAlternatives = 1;
          sr.onresult = (e) => {
            tk.transcript = [...e.results].map((r) => r[0].transcript).join(' ').trim();
            this.setTalkStatus('« ' + tk.transcript + ' »');
          };
          sr.onerror = (e) => { tk.srError = e.error; };
          sr.onend = () => { if (tk.recording) this.stopRec(); };
          sr.start(); tk.sr = sr;
        } catch { tk.sr = null; }
      } else tk.sr = null;

      // Onde sonore en direct (analyse locale, rien n'est envoyé)
      const bars = [...this.$.menu.querySelectorAll('.wave i')], timer = this.$.menu.querySelector('.timer');
      const hist = new Array(bars.length).fill(0);
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        tk.ac = new AC(); const an = tk.ac.createAnalyser(); an.fftSize = 256;
        tk.ac.createMediaStreamSource(stream).connect(an);
        const data = new Uint8Array(an.fftSize);
        let last = 0;
        const tick = (now) => {
          if (!tk.recording) return;
          an.getByteTimeDomainData(data);
          let peak = 0; for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
          const lvl = Math.min(1, peak / 70);
          if (now - last > 60) { last = now; hist.push(lvl); hist.shift(); tk.levels.push(lvl); bars.forEach((b, i) => { b.style.transform = `scaleY(${.12 + hist[i] * .88})`; }); }
          if (timer) timer.textContent = this.fmt((Date.now() - tk.t0) / 1000);
          tk.raf = requestAnimationFrame(tick);
        };
        tk.raf = requestAnimationFrame(tick);
      } catch { /* pas d'analyse : l'onde reste animée en CSS */ }

      const mic = this.$.menu.querySelector('.mic');
      mic?.setAttribute('aria-pressed', 'true'); mic?.setAttribute('aria-label', t.micStop);
      this.$.menu.querySelector('.studio').dataset.s = 'rec';
      this.setTalkStatus(t.listening);
      this.setTalkState('listening');
      this.mood('listening', 0);
      clearTimeout(this.timers.recMax);
      this.timers.recMax = setTimeout(() => this.stopRec(), 15000); // 15 s maximum
      this.dispatchEvent(new CustomEvent('lumi:recording', { bubbles: true, detail: { active: true } }));
    }

    fmt(sec) { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

    stopRec(cancel) {
      const tk = this.talk;
      if (!tk.recording) return;
      tk.recording = false; tk.cancelled = !!cancel;
      tk.duration = (Date.now() - tk.t0) / 1000;
      clearTimeout(this.timers.recMax);
      cancelAnimationFrame(tk.raf);
      try { tk.sr?.stop(); } catch { /* déjà arrêté */ }
      try { tk.rec?.state !== 'inactive' && tk.rec.stop(); } catch { /* déjà arrêté */ }
      tk.stream?.getTracks().forEach((x) => x.stop());
      try { tk.ac?.close(); } catch { /* ignoré */ }
      const mic = this.$.menu.querySelector('.mic');
      mic?.setAttribute('aria-pressed', 'false'); mic?.setAttribute('aria-label', this.t.micStart);
      const st = this.$.menu.querySelector('.studio'); if (st) st.dataset.s = 'idle';
      this.$.menu.querySelectorAll('.wave i').forEach((b) => (b.style.transform = ''));
      this.setTalkState('ready');
      if (cancel) this.mood('idle', 0); else this.mood('thinking', 0);
      this.dispatchEvent(new CustomEvent('lumi:recording', { bubbles: true, detail: { active: false } }));
    }

    onRecStop() {
      const tk = this.talk;
      if (tk.cancelled) { tk.chunks = []; return; }
      const blob = new Blob(tk.chunks, { type: tk.rec?.mimeType || 'audio/webm' });
      tk.chunks = [];
      // laisse à la reconnaissance le temps de livrer son dernier résultat
      setTimeout(() => {
        const usedSR = !!tk.sr;
        tk.preview = { url: blob.size ? URL.createObjectURL(blob) : null, text: tk.transcript || '', levels: tk.levels.slice(), duration: tk.duration, usedSR, error: tk.srError };
        tk.sr = null;
        this.showPreview();
      }, 350);
    }

    /** Brouillon : écouter, corriger le texte, réenregistrer, effacer ou envoyer */
    showPreview() {
      const tk = this.talk, pv = tk.preview, t = this.t; if (!pv || !this.talkOpen) return;
      const box = this.$.menu.querySelector('.preview'); box.hidden = false;
      this.$.menu.querySelector('.studio').dataset.s = 'preview';
      this.setTalkState('preview');
      // onde statique du message
      const bars = [...box.querySelectorAll('.pwave i')], L = pv.levels.length || 1;
      bars.forEach((b, i) => {
        const a = Math.floor((i / bars.length) * L), z = Math.max(a + 1, Math.floor(((i + 1) / bars.length) * L));
        const v = pv.levels.slice(a, z).reduce((m, x) => Math.max(m, x), 0);
        b.style.transform = `scaleY(${.15 + v * .85})`; b.classList.remove('on');
      });
      box.querySelector('.dur').textContent = this.fmt(pv.duration || 0);
      const inp = box.querySelector('.heard'); inp.value = pv.text;
      // messages d'état honnêtes
      if (pv.text) this.setTalkStatus('« ' + pv.text + ' »');
      else this.setTalkStatus(!pv.usedSR ? (tk.srMode === 'none' ? t.privNone : t.clipOnly) : (!pv.error || pv.error === 'no-speech') ? t.noSpeech : t.srFail);
      box.querySelector('.play').disabled = !pv.url;
      this.mood(pv.text ? 'helping' : 'confused', 1600);
      (pv.text ? box.querySelector('[data-act="send-voice"]') : inp).focus({ preventScroll: true });
      this.dispatchEvent(new CustomEvent('lumi:preview', { bubbles: true, detail: { hasText: !!pv.text } }));
    }

    playClip() {
      const pv = this.talk.preview; if (!pv?.url) return;
      const t = this.t, box = this.$.menu.querySelector('.preview'), btn = box.querySelector('.play');
      const bars = [...box.querySelectorAll('.pwave i')];
      if (!this._clip) {
        this._clip = new Audio();
        this._clip.ontimeupdate = () => {
          const a = this._clip, d = isFinite(a.duration) && a.duration ? a.duration : (this.talk.preview?.duration || 1);
          const k = Math.round((a.currentTime / d) * bars.length);
          this.$.menu.querySelectorAll('.pwave i').forEach((b, i) => b.classList.toggle('on', i < k));
        };
        this._clip.onended = this._clip.onpause = () => {
          const b = this.$.menu.querySelector('.preview .play'); if (!b) return;
          b.classList.remove('playing'); b.setAttribute('aria-label', this.t.playClip);
        };
      }
      const a = this._clip;
      if (a.src !== pv.url) a.src = pv.url;
      if (!a.paused) { a.pause(); return; }
      a.play().then(() => { btn.classList.add('playing'); btn.setAttribute('aria-label', t.pauseClip); }).catch(() => {});
    }

    sendVoice() {
      const tk = this.talk, pv = tk.preview; if (!pv) return;
      const text = (this.$.menu.querySelector('.preview .heard')?.value || '').trim();
      this._clip?.pause();
      tk.preview = null;
      this.$.menu.querySelector('.preview').hidden = true;
      this.$.menu.querySelector('.studio').dataset.s = 'idle';
      this.setTalkState('ready');
      this.pushConvo({ from: 'me', text, url: pv.url });
      if (text) return this.ask(text, 'voice', true);
      this.pushConvo({ from: 'lumi', html: this.t.clipReceived, actions: [] });
      this.setTalkStatus(this.t.talkIdle);
      this.mood('helping', 1800);
      this.$.menu.querySelector('.ask input')?.focus();
    }

    discardClip(silent) {
      const tk = this.talk;
      this._clip?.pause();
      if (tk.preview?.url) URL.revokeObjectURL(tk.preview.url);
      tk.preview = null;
      const box = this.$.menu.querySelector('.preview');
      if (box) box.hidden = true;
      const st = this.$.menu.querySelector('.studio'); if (st) st.dataset.s = 'idle';
      this.setTalkState('ready');
      if (!silent) { this.setTalkStatus(this.t.talkIdle); this.$.menu.querySelector('.mic')?.focus(); }
    }

    rerecord() { this.discardClip(true); this.toggleMic(); }

    /* ---------- compréhension (règles locales) ---------- */
    static norm(s) {
      return ' ' + String(s).toLowerCase()
        .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
        .normalize('NFD').replace(/[̀-ًͯ-ٰٟـ]/g, '')
        .replace(/['’\-_]/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim() + ' ';
    }

    /* Mots-clés : alternatives latines (mots entiers) | racines arabes (sous-chaînes, pour gérer « ال » et les suffixes) */
    static get INTENTS() {
      return [
        ['hide', /cache toi|disparais|masque toi|\bhide\b|go away/, /اختف|اخفي نفسك|اخفى نفسك|اخفيني/],
        ['silence', /tais toi|\bchut\b|\bsilence\b|\bmuet\b|\bmute\b|be quiet|shut up|stop talking/, /اسكت|اصمت|صامت|صمت/],
        ['interactive', /\binteracti(f|ve)\b|\bbavard|parle plus|talk more/, /تفاعل/],
        ['calm', /\bcalme?\b|\bdiscrete?\b/, /هادي|هدوء|هادا/],
        ['tour', /\bvisite\b|\btour\b|\bguided\b|\bguidee\b/, /جوله/],
        ['error', /\berreurs?\b|\bbloquee?s?\b|marche pas|fonctionne pas|\bgris|\bdesactive|\bproblemes?\b|\berrors?\b|\bstuck\b|\bbroken\b|\bdisabled\b|\bgreyed\b|\bgrayed\b|not working|doesn t work|\bproblem/, /خطا|اخطاء|لا يعمل|ما يخدم|معطل|مشكل/],
        ['privacy', /\bdonnees?\b|vie privee|confidentialite|\bstock|\benregistres?\b|\bgardes?\b|\bprivacy\b|\bdata\b|\bpersonal\b|\bcookies?\b/, /بيانات|خصوصي|تحفظ|تخزن/],
        ['who', /qui es tu|t es qui|c est quoi lumi|tu es quoi|who are you|what are you|what is lumi/, /من انت|ما انت|من تكون|شكون نتي|من انتي/],
        ['thanks', /\bmerci\b|\bthanks?\b|thank you|\bthx\b/, /شكر|مشكور/],
        ['joke', /\bblague|\bdrole\b|\bjoke|\bfunny\b/, /نكت|اضحك/],
        ['time', /quelle heure|\bheure\b|what time|time is it/, /الساعه|كم الوقت/],
        ['help', /\baide\b|\baider\b|\bhelp\b|que faire|quoi faire|que puis|what can|how do|\bcomment\b/, /ساعد|مساعد|ماذا افعل|ماذا يمكن|كيف/],
        ['greet', /\bbonjour\b|\bsalut\b|\bcoucou\b|\bbonsoir\b|\bhello\b|\bhi\b|\bhey\b/, /مرحب|السلام|اهلا|هلا/],
      ];
    }

    intentOf(text) {
      const n = LumiMascotte.norm(text);
      const match = (lat, ar) => lat.test(n) || ar.test(n);
      // section nommée explicitement (« projet », « essayer »…) ?
      const secs = this.sections().map((s) => ({ ...s, key: LumiMascotte.norm(s.label).trim() }));
      const section = secs.find((s) => s.key.length > 2 && n.includes(s.key))
        || secs.find((s) => s.key.split(' ').some((w) => w.length > 4 && n.includes(' ' + w + ' ')));
      const wantsGo = match(/\b(emmene|amene|va|aller|montre|ouvre|go to|take me|show me|open|navigate)\b/, /خذني|اذهب|انتقل|افتح|اعرض|وديني|روح/);
      const list = LumiMascotte.INTENTS;
      if (match(/\bca va\b|comment vas|comment allez|how are you|how s it going/, /كيف حال|لاباس|شنو اخبار|كيفك/)) return { id: 'greet' };
      // commandes d'abord (mode, cacher, visite), puis navigation, puis le reste
      for (const [id, lat, ar] of list.slice(0, 5)) if (match(lat, ar)) return { id };
      if (section && (wantsGo || n.trim().split(' ').length <= 3)) return { id: 'goto', section };
      if (wantsGo) return { id: 'goto' };
      for (const [id, lat, ar] of list.slice(5)) if (match(lat, ar)) return { id, button: id === 'error' && match(/\b(bouton|button|gris|greyed|grayed|disabled|desactive)/, /زر|معطل/) };
      return { id: 'unknown' };
    }

    /** Diagnostique la page : champ en erreur, bouton bloqué… */
    diagnose(aboutButton) {
      const t = this.t;
      const fields = [...document.querySelectorAll('input, select, textarea')].filter((el) => this.isField(el) && !this.contains(el) && el.willValidate && el.offsetParent);
      const bad = fields.filter((el) => !el.validity.valid);
      const typed = (el) => el.dataset.lumiTouched || (!['checkbox', 'radio'].includes(el.type) && el.value);
      const touched = bad.filter(typed);
      const go = (el) => () => { el.focus(); el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); };
      const listMissing = () => {
        const names = bad.slice(0, 3).map((m) => `<b>${esc(labelOf(m))}</b>`);
        if (bad.length > 3) names.push(t.more(bad.length - 3));
        return { html: t.rageMissing(t.list(names)), mood: 'helping', actions: [{ label: t.takeMe, primary: true, run: go(bad[0]) }] };
      };
      if (bad.length && aboutButton) return listMissing();
      if (touched.length) return { html: humanizeValidity(touched[0], t), mood: 'helping', actions: [{ label: t.fix, primary: true, run: go(touched[0]) }] };
      if (bad.length) return listMissing();
      return { html: t.rNoProblem, mood: 'thinking' };
    }

    /** API publique : poser une question à Lumi (texte), comme par la voix */
    ask(text, via = 'text', alreadyShown = false) {
      text = String(text || '').trim();
      if (!text) return null;
      const t = this.t;
      if (!this.talkOpen) this.openTalk();
      if (!alreadyShown) this.pushConvo({ from: 'me', text });
      const it = this.intentOf(text);
      const secs = this.sections();
      let r;
      switch (it.id) {
        case 'greet': r = { html: t.rGreet, mood: 'happy' }; break;
        case 'who': r = { html: t.rWho, mood: 'happy' }; break;
        case 'thanks': r = { html: t.rThanks, mood: 'happy' }; break;
        case 'joke': r = { html: t.rJoke, mood: 'wink' }; break;
        case 'time': { const d = new Date(); r = { html: t.rTime(d.getHours(), String(d.getMinutes()).padStart(2, '0')), mood: 'idle' }; break; }
        case 'privacy': r = { html: t.rPrivacy, mood: 'helping' }; break;
        case 'help': r = { html: secs.length ? t.helpSections(secs.length, document.querySelectorAll('[data-lumi-astuce]').length) : t.helpSimple, mood: 'helping',
          actions: secs.slice(0, 6).map((s) => ({ label: s.label, run: () => this.goTo(s.el) })) }; break;
        case 'error': r = this.diagnose(it.button); break;
        case 'goto': r = it.section
          ? { html: t.rGoto(esc(it.section.label)), mood: 'helping', after: () => this.goTo(it.section.el) }
          : { html: t.rGotoWhich, mood: 'helping', actions: secs.slice(0, 6).map((s) => ({ label: s.label, run: () => this.goTo(s.el) })) }; break;
        case 'silence': r = { html: t.rSilence, mood: 'sleepy', after: () => this.setMode('muet') }; break;
        case 'calm': r = { html: t.rCalm, mood: 'wink', after: () => this.setMode('discret') }; break;
        case 'interactive': r = { html: t.rInteractive, mood: 'happy', after: () => this.setMode('bavard') }; break;
        case 'tour': r = { html: t.rTour, mood: 'helping', after: () => setTimeout(() => this.startTour(), 900) }; break;
        case 'hide': r = { html: t.rHide, mood: 'wink', after: () => setTimeout(() => this.hide(), 1600) }; break;
        default: r = { html: t.rUnknown, mood: 'confused',
          actions: t.chips.slice(0, 3).map((c) => ({ label: c, run: () => { this.ask(c); return true; } })) };
      }
      this.pushConvo({ from: 'lumi', html: r.html, actions: r.actions || [] });
      this.setTalkStatus(t.talkIdle);
      this.mood(r.mood || 'idle', 2600);
      // On répond à voix haute à une question vocale, ou toujours si l'utilisateur l'a choisi
      if ((via === 'voice' && this.replies) || this.store.voice) this.speak(r.html);
      r.after?.();
      this.dispatchEvent(new CustomEvent('lumi:message', { bubbles: true, detail: { id: 'voix:' + it.id, prio: 'user', kind: via } }));
      this.dispatchEvent(new CustomEvent('lumi:ask', { bubbles: true, detail: { text, via, intent: it.id } }));
      return it.id;
    }

    /* ---------- voix de Lumi (synthèse vocale du système), sous-titrée ---------- */
    static plain(html) {
      return String(html).replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')
        .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim();
    }

    /** Sous-titres : les mots déjà prononcés s'allument (upTo = index de caractère) */
    renderCaption(text, upTo) {
      const box = this.$.menu.querySelector('.caption'); if (!box) return;
      box.hidden = false;
      const p = box.querySelector('.cap-t');
      if (p.dataset.src !== text) {
        let i = 0;
        p.innerHTML = text.split(/(\s+)/).map((w) => { const s = i; i += w.length; return /\s/.test(w) ? w : `<span data-c="${s}">${esc(w)}</span>`; }).join('');
        p.dataset.src = text;
      }
      p.querySelectorAll('span').forEach((s) => s.classList.toggle('said', +s.dataset.c <= upTo));
      const sp = this.talk.speaking;
      box.classList.toggle('live', sp);
      const pb = box.querySelector('[data-act="tts-pause"]');
      pb.hidden = !sp; box.querySelector('[data-act="tts-stop"]').hidden = !sp;
      const paused = sp && window.speechSynthesis?.paused;
      pb.classList.toggle('paused', !!paused);
      pb.querySelector('span').textContent = paused ? this.t.ttsResume : this.t.ttsPause;
    }

    speak(html) {
      if (!('speechSynthesis' in window)) return false;
      const text = LumiMascotte.plain(html);
      if (!text) return false;
      const synth = window.speechSynthesis, tk = this.talk;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = this.t.bcp; u.rate = 1.02; u.pitch = 1.15;
      const pre = this.t.bcp.slice(0, 2), voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(pre));
      const voice = voices.find((v) => v.localService) || voices[0];
      if (voice) u.voice = voice;
      tk.lastSpoken = text;
      const token = (this._ttsToken = (this._ttsToken || 0) + 1);
      u.onstart = () => {
        if (token !== this._ttsToken) return;
        tk.speaking = true; this.$.stage.classList.add('talking'); this.setTalkState('speaking'); this.renderCaption(text, -1);
      };
      u.onboundary = (e) => { if (token === this._ttsToken && typeof e.charIndex === 'number') this.renderCaption(text, e.charIndex); };
      u.onend = u.onerror = () => {
        if (token !== this._ttsToken) return;
        tk.speaking = false; this.$.stage.classList.remove('talking');
        if (!tk.recording) this.setTalkState(tk.preview ? 'preview' : 'ready');
        this.renderCaption(text, Infinity);
      };
      synth.speak(u);
      this.dispatchEvent(new CustomEvent('lumi:speak', { bubbles: true, detail: { text } }));
      return true;
    }

    stopSpeaking() {
      if (!this._talk?.speaking && !window.speechSynthesis?.speaking) return;
      this._ttsToken = (this._ttsToken || 0) + 1; // ignore les événements de l'énoncé annulé
      try { window.speechSynthesis.cancel(); } catch { /* ignoré */ }
      const tk = this.talk;
      tk.speaking = false; this.$.stage.classList.remove('talking');
      if (!tk.recording) this.setTalkState(tk.preview ? 'preview' : 'ready');
      if (tk.lastSpoken) this.renderCaption(tk.lastSpoken, Infinity);
    }

    toggleSpeechPause() {
      const s = window.speechSynthesis; if (!s || !this.talk.speaking) return;
      if (s.paused) s.resume(); else s.pause();
      setTimeout(() => this.renderCaption(this.talk.lastSpoken, -1), 50);
    }

    setVoice(on) {
      this.store.voice = !!on; saveStore(this.store);
      if (!on) this.stopSpeaking();
      if (this.settingsOpen) { this.openSettings(); this.$.menu.querySelector('[data-act="voice"]')?.focus(); }
      this.emitSettings();
    }
    get voice() { return !!this.store.voice; }

    /** Réponses vocales aux messages vocaux (activées par défaut, coupables depuis le panneau) */
    setReplies(on) {
      this.store.voiceReplies = !!on; saveStore(this.store);
      if (!on) this.stopSpeaking();
      const b = this.$.menu.querySelector('[data-act="replies"]');
      if (b) { const l = on ? this.t.repliesOn : this.t.repliesOff; b.setAttribute('aria-pressed', String(!!on)); b.setAttribute('aria-label', l); b.title = l; }
      this.emitSettings();
    }

    /* ---------- visite guidée ---------- */
    startTour() {
      if (this.masked) this.show();
      const steps = [...document.querySelectorAll('[data-lumi-etape]')]
        .filter((el) => (el.offsetParent || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden')
        .sort((a, b) => (+a.dataset.lumiEtape || 0) - (+b.dataset.lumiEtape || 0));
      if (!steps.length) return;
      if (this.tourState) this.endTour();
      this.closeAll();
      this.tourState = { steps, i: 0, home: { x: this.x, y: this.y }, prevFocus: document.activeElement };
      const spot = document.createElement('div');
      spot.setAttribute('aria-hidden', 'true');
      spot.style.cssText = `position:fixed;z-index:2147482999;pointer-events:none;border-radius:16px;
        box-shadow:0 0 0 2px rgba(103,232,249,.9), 0 0 0 9999px rgba(5,7,25,.62);
        transition:${reducedMotion() ? 'none' : 'all .45s cubic-bezier(.4,0,.2,1)'}`;
      document.body.appendChild(spot);
      this.tourState.spot = spot;
      this.tourState.onMove = () => this.tourPlace();
      addEventListener('scroll', this.tourState.onMove, { passive: true });
      addEventListener('resize', this.tourState.onMove);
      this.dispatchEvent(new CustomEvent('lumi:tour', { bubbles: true, detail: { active: true } }));
      this.tourGo(0);
    }

    tourGo(i) {
      const tr = this.tourState, t = this.t;
      if (!tr) return;
      if (i < 0) return;
      if (i >= tr.steps.length) return this.endTour(true);
      tr.i = i;
      const el = tr.steps[i];
      el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
      setTimeout(() => this.tourPlace(true), reducedMotion() ? 0 : 420);
      const last = i === tr.steps.length - 1;
      const back = this.rtl ? '→' : '←', fwd = this.rtl ? '←' : '→';
      this.show_({ id: 'tour', prio: 'user', sticky: true, noFoot: true, mood: last ? 'happy' : 'helping',
        tag: `${i + 1} / ${tr.steps.length}`, progress: (i + 1) / tr.steps.length,
        text: `${el.dataset.lumiTitre ? `<b>${esc(el.dataset.lumiTitre)}</b><br>` : ''}${el.dataset.lumiTexte || ''}`,
        actions: [
          ...(i > 0 ? [{ label: `${back} ${t.prev}`, run: () => { this.tourGo(i - 1); return true; } }] : []),
          { label: last ? t.done : `${t.next} ${fwd}`, primary: true, run: () => { this.tourGo(i + 1); return true; } },
          ...(!last ? [{ label: t.skip, run: () => { this.endTour(); return true; } }] : []),
        ] });
      setTimeout(() => this.$.actions.querySelector('.primary')?.focus({ preventScroll: true }), 30);
    }

    tourPlace(moveBot) {
      const tr = this.tourState;
      if (!tr) return;
      const r = tr.steps[tr.i].getBoundingClientRect(), pad = 8;
      Object.assign(tr.spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      if (!moveBot) return;
      // Lumi vole à côté de l'élément : côté fin de lecture si possible, sinon l'autre, sinon dessous
      const w = 84, h = 92, rtl = this.rtl;
      let x = rtl ? r.left - w - 16 : r.right + 16, y = r.top + r.height / 2 - h / 2;
      if (!rtl && x + w > innerWidth - 8) x = r.left - w - 16;
      if (rtl && x < 8) x = r.right + 16;
      if (x < 8 || x + w > innerWidth - 8) { x = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8); y = r.bottom + 16; if (y + h > innerHeight) y = r.top - h - 16; }
      this.moveTo(x, y, true);
      this.lookAtEl(tr.steps[tr.i]);
    }

    endTour(done) {
      const tr = this.tourState;
      if (!tr) return;
      tr.spot.remove();
      removeEventListener('scroll', tr.onMove);
      removeEventListener('resize', tr.onMove);
      this.tourState = null;
      this.closeBubble();
      this.moveTo(tr.home.x, tr.home.y, true);
      if (done) setTimeout(() => { this.toast(this.t.tourEnd); this.confetti(); }, 500);
      tr.prevFocus?.focus?.({ preventScroll: true });
      this.dispatchEvent(new CustomEvent('lumi:tour', { bubbles: true, detail: { active: false } }));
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
        pupils: [...root.querySelectorAll('.iris, .pupil, .spark')] };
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
