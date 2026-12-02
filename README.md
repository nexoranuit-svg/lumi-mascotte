# ✦ Lumi — la mascotte qui aide sans jamais déranger

> **Nuit de l'Info 2026 · Défi proposé par CESI Arras : « Réinventer la mascotte de l'interface »**
>
> 🌐 Démo en ligne : **https://nexoranuit-svg.github.io/lumi-mascotte/** · disponible en 🇫🇷 français, 🇬🇧 anglais et العربية (RTL)

Lumi est une petite créature-lanterne originale qui vit dans un coin de l'interface.
Elle **comprend le contexte** de la page, n'intervient **que lorsque l'utilisateur en a vraiment besoin**,
**explique toujours pourquoi** elle apparaît, et **obéit** : silence, calme, interactif, masquée — au choix de l'utilisateur.

---

## 🎯 Réponse au défi

| Attendu | Ce que fait Lumi | Où le vérifier |
|---|---|---|
| Personnage original | Lanterne SVG dessinée pour le projet : 9 émotions, sourcils, bras, ampoule-antenne expressive | Section « Découvrir » |
| Interaction contextuelle réelle | 9 situations détectées par un moteur de règles local (tableau ci-dessous) | « Fonctionnement » → boutons « Tester » |
| Aide utile | Messages courts + action concrète (« Corriger », « M'y emmener », raccourcis) | « Essayer » |
| Ne pas déranger | Limiteur de fréquence, pastille d'attente, **aucune interruption pendant la frappe** | Journal du moteur en direct |
| Contrôle utilisateur | 3 modes, « Ne plus me le dire », masquer / rappeler, déplacer / replacer, animations on/off | Console « Contrôle », réglages de Lumi |
| Accessibilité | Clavier complet, lecteurs d'écran, mouvement réduit, RTL, contrastes AA | « Confiance » |
| Vie privée | Zéro requête réseau, rien du formulaire stocké, stockage local affiché et effaçable | « Confiance » (preuves en direct) |
| IA optionnelle | Aucune IA : règles prévisibles, explicables, instantanées | — |

## 🧠 Le moteur de contexte

| # | Situation | Signal observé | Réaction |
|---|---|---|---|
| 1 | Clics de frustration | 4 clics < 1,4 s au même endroit | Explique le blocage : bouton grisé **et champs manquants**, zone inerte, chargement |
| 2 | Hésitation | Curseur immobile 12 s dans un champ | Indice propre au champ (`data-lumi-aide`) |
| 3 | Erreur de saisie | Champ invalide à la sortie | Erreur HTML5 traduite en phrase claire + « Corriger » |
| 4 | Formulaire difficile | Même champ refusé 2 fois, ou vidé/réécrit plusieurs fois | Explication détaillée + exemple valide (`data-lumi-exemple`) |
| 5 | Recherche dans la page | 4 inversions de défilement en 8 s | Raccourcis vers les sections |
| 6 | Connexion perdue / rétablie | Événements `offline` / `online` | Rassure, la saisie reste dans la page |
| 7 | Retour d'absence | Onglet quitté > 1 min | Propose de reprendre au champ en cours |
| 8 | Inactivité | 45 s sans action | S'endort sans un mot |
| 9 | Besoin de repères | Survol prolongé (`data-lumi-astuce`), menu « Que puis-je faire ici ? » | Explique la fonction, liste les sections, visite guidée |
| 10 | Question vocale ou écrite | Message vocal 🎙️ ou question tapée dans « Parler à Lumi » | Comprend l'intention et répond à l'écrit **et à voix haute** |

**Décision** : chaque message a une priorité (`low`, `normal`, `high`, `user`). Selon le mode :

- **Silence** — ne parle que si on la clique ; les conseils attendent dans une pastille.
- **Calme** *(défaut)* — au plus un conseil spontané toutes les 45 s ; le futile est ignoré.
- **Interactif** — astuces au survol et encouragements, 9 s minimum entre deux conseils.

Règle d'or : **tant que l'utilisateur tape, les conseils non urgents attendent une pause de 2,5 s** (seuls erreurs et blocages passent). Un message moins important n'en coupe jamais un plus important, et Lumi ne déplace jamais le focus d'elle-même.

## 🗂️ Le site de démonstration

Sept sections, dans l'ordre : **Présentation** (personnalité et émotions), **Philosophie** (fonctionnement, règle d'or, confiance et accessibilité),
**Démonstration** (laboratoire : formulaire, console de test, journal, studio vocal), **Scénarios** (les 10 situations, chacune testable),
**Comparaison** (avant / Lumi), **Intégration** (code, API, le projet) et **FAQ**.
Design « verre et lumière » : fond nuit, aurores violettes et bleues, cartes en verre dépoli, icônes cohérentes, thème clair et sombre.

## 🎙️ Parler à Lumi (voix)

Bouton **« Parler à Lumi »** (accueil, studio vocal, menu de Lumi) : on enregistre un **message vocal** (ou on écrit sa question), Lumi le comprend et **répond à voix haute**.

- **Studio** : onde sonore en direct pendant l'écoute, minuteur, puis **brouillon à vérifier** : réécouter son message, corriger le texte compris,
  **réenregistrer** ou **effacer**, et seulement ensuite **envoyer**.
- **Indicateurs** : pastille d'état (Prête / En écoute / À vérifier / Lumi parle) et, sur Lumi elle-même, anneau rose quand elle écoute,
  ondes cyan et bouche animée quand elle parle.
- **Sous-titres** de ce que dit Lumi, mot à mot, avec **Pause / Reprendre**, **Arrêter**, **Réécouter**, et un bouton 🔊/🔇 pour couper les réponses vocales.

- **Ce qu'elle comprend** (règles locales, FR / EN / AR, sans IA) : aide sur la page, « pourquoi le bouton est grisé ? » (elle analyse le formulaire),
  « emmène-moi à… » (navigation), silence / calme / interactif, « cache-toi », visite guidée, vie privée, salutations, remerciements, heure, une blague.
- **Le message vocal** reste dans la mémoire de l'onglet (lecteur audio dans la conversation), il n'est **jamais sauvegardé ni envoyé par Lumi**.
- **Transcription** : par le service de reconnaissance du navigateur, **uniquement après accord explicite** ; on peut aussi « Enregistrer sans transcription »
  et taper le texte dans le brouillon. Sans reconnaissance (ex. Firefox), le clip reste écoutable et on peut écrire.
  *Note :* la détection de la reconnaissance « sur l'appareil » (`SpeechRecognition.available({ processLocally })`) a été retirée : dans Chromium 158, cet appel fait planter l'onglet.
- **Voix de Lumi** : synthèse vocale du système (voix locale privilégiée). Elle répond à voix haute aux questions vocales ; le réglage
  « Lire mes messages à voix haute » (désactivé par défaut) étend la voix à tous ses messages.
- Pendant une conversation, aucun message de contexte ne l'interrompt (ils attendent dans la pastille). Bouche animée quand elle parle, posture d'écoute quand elle enregistre.
- API : `Lumi.openTalk()`, `Lumi.ask('…')`, `Lumi.speak('…')`, `Lumi.setVoice(true)` · événements `lumi:ask`, `lumi:speak`, `lumi:recording`.

## 🌍 Trois langues

- Français (par défaut), anglais, arabe avec **mise en page RTL complète** (propriétés CSS logiques, position de Lumi en bas à gauche, flèches de la visite inversées).
- Tout est traduit : site, messages de Lumi, réglages, erreurs de formulaire, scénarios, journal.
- La langue est conservée (`localStorage` + paramètre `?lang=fr|en|ar` pour partager un lien).
- Lumi suit automatiquement `<html lang>` : aucune configuration pour l'intégrateur.

## 🔒 Vie privée — vérifiable

- `lumi.js` ne contient **aucun appel réseau** ; les polices sont **hébergées avec le site** (aucune ressource tierce). La page affiche en direct le nombre de requêtes fetch/XHR/beacon : **0**.
- Seule exception, **au choix de l'utilisateur et après accord** : la transcription de la voix par le service de reconnaissance du navigateur.
- Les messages vocaux restent en mémoire le temps de la conversation, jamais enregistrés.
- Lumi lit la **validité** et la **longueur** des champs, jamais leur contenu ; rien du formulaire n'est stocké.
- Seules ces clés sont écrites en `localStorage`, affichées en clair dans la page et effaçables d'un clic :
  - `lumi:v1` — mode, animations, voix, masquage, position, messages bannis, astuces vues, nombre de visites
  - `lumi-site-theme`, `lumi-site-lang` — thème et langue du site

## ♿ Accessibilité

Clavier complet (`Tab`, `Entrée`, flèches pour déplacer Lumi, `Échap`, `Alt + L` pour masquer/rappeler), `aria-live` poli,
rôles ARIA (onglets, radiogroup, switch, dialog), `prefers-reduced-motion` respecté partout, interrupteur « Animations »
qui coupe aussi celles de la page. Audit **axe-core : 0 violation WCAG 2 A/AA** (FR, EN, AR · thèmes clair et sombre · Lumi ouverte, réglages, message, masquée).

---

## ⚙️ Intégrer Lumi dans une application

```html
<script src="lumi.js" charset="utf-8" defer></script>
```

La balise `<lumi-mascotte>` est ajoutée automatiquement. Pour enrichir le contexte :

```html
<input name="cp" pattern="\d{5}" required
       data-lumi-aide="5 chiffres, par ex. 62000"
       data-lumi-erreur="Un code postal contient exactement 5 chiffres."
       data-lumi-exemple="62000">
<button data-lumi-astuce="Ce bouton exporte en PDF.">Exporter</button>
<button disabled data-lumi-pourquoi="Disponible après validation du dossier.">Payer</button>
<form data-lumi-succes="Demande envoyée ! 🎉">…</form>
<section data-lumi-section="Tableau de bord" data-lumi-etape="1" data-lumi-titre="…" data-lumi-texte="…">
```

### API JavaScript

```js
Lumi.say('Bonjour !', { mood: 'happy' });                 // message immédiat
Lumi.suggest({ id, prio: 'normal', text, reason });       // conseil soumis au limiteur
Lumi.mood('thinking');   // idle | happy | thinking | helping | confused | worried | surprised | sleepy | wink
Lumi.setMode('muet' | 'discret' | 'bavard');  Lumi.setAnim(false);
Lumi.hide();  Lumi.show();  Lumi.recenter();  Lumi.startTour();  Lumi.forget();
// Événements : lumi:message, lumi:deferred, lumi:queued, lumi:mode, lumi:anim,
//              lumi:visibility, lumi:settings, lumi:mood, lumi:tour, lumi:ready
```

Personnalisation : `lumi-mascotte { --lumi-accent; --lumi-light; --lumi-deep; --lumi-cyan; --lumi-size; --lumi-font }`,
attributs `theme="light|dark"`, `lang="fr|en|ar"`, `hesitation="8000"`.
Le personnage seul est disponible via `<lumi-avatar mood="helping">`.

## 📁 Structure

```
index.html               Site de démonstration (6 sections)
lumi.js                  <lumi-mascotte> + <lumi-avatar> — un fichier, aucune dépendance
assets/site.css          Design du site (propriétés logiques → RTL natif)
assets/site.js           Langues, thème, démonstrations reliées au vrai moteur
assets/i18n.js           Textes du site (FR / EN / AR)
assets/fonts/            Inter, Space Grotesk, IBM Plex Sans Arabic (licence OFL)
lumi-demo-autonome.html  Tout le site en un seul fichier (généré)
tools/build-standalone.py  Régénère le fichier autonome
```

## ✅ Tests réalisés

Parcours automatisé (Playwright) — **75/75** vérifications sur le site et le fichier autonome, plus **50/50** pour la compréhension des questions (FR/EN/AR) et **42/42** pour le studio vocal (micro factice, reconnaissance simulée : accord, écoute, brouillon, réécoute, réenregistrement, effacement, envoi, réponse vocale sous-titrée, pause/arrêt/réécoute, réponses coupées, mobile), **0 erreur JavaScript** :
les 9 scénarios (depuis le tableau et la console), différé pendant la frappe, champ réécrit, clics sur bouton grisé,
3 modes synchronisés dans les deux sens, animations, masquer/rappeler (bouton et `Alt + L`), glisser-déposer et replacer,
missions, journal, envoi du formulaire, visite guidée (6 étapes), compteur réseau, stockage affiché et effacé, copie,
thème, liens, FR/EN/AR, RTL (position, flèches), persistance de la langue, mobile 390 px sans défilement horizontal,
mouvement réduit. Poids total de la page : ~350 Ko polices comprises.

## 🎬 Démo jury en 2 minutes

1. Ouvrir le site → message d'accueil de Lumi → **Visite guidée**.
2. **Découvrir** : cliquer les émotions, la vraie Lumi réagit aussi.
3. **Fonctionnement** : bouton « Tester » sur « Clics de frustration », puis « Formulaire difficile ».
4. **Essayer** : taper vite dans un champ → le journal montre « conseil différé ». Passer en **Silence**, provoquer une erreur → pastille.
5. Cliquer « Pourquoi ce message ? », puis `Alt + L` pour masquer et le bouton « Afficher Lumi » pour la rappeler.
6. Menu de Lumi → **Parler à Lumi** → 🎙️ « Pourquoi le bouton est grisé ? » : elle répond à voix haute et propose « M'y emmener ».
7. Changer de langue → **العربية** : tout bascule en RTL, Lumi parle arabe (« خذني إلى المشروع »).
8. **Confiance** : 0 requête réseau, stockage visible, « Effacer mes données ».
