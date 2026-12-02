# ✦ Lumi — la mascotte qui aide sans déranger

> **Défi CESI Arras · Nuit de l'Info 2026 — « Réinventer la mascotte de l'interface »**

Lumi est une petite créature-lanterne originale qui vit dans un coin de l'application.
Elle **observe le contexte** et n'intervient **que lorsque l'utilisateur semble bloqué**.
Chaque intervention est **explicable, désactivable et respectueuse** de l'utilisateur.

---

## 🎯 Réponse au sujet

| Exigence du défi | Ce que fait Lumi |
|---|---|
| **Utilité réelle** | Messages déclenchés par des signaux concrets : erreur de saisie, hésitation sur un champ, clics de frustration, défilement perdu, coupure réseau, retour après absence. |
| **Contexte** | Lumi lit la page : libellés des champs, règles de validation HTML5, bouton désactivé et champs manquants, sections de la page. |
| **Personnalité** | Personnage SVG animé avec 9 émotions (joie, réflexion, sommeil, confusion, aide, inquiétude, surprise, clin d'œil, fête), transitions fluides, yeux et corps qui réagissent à la souris, ampoule-antenne expressive. |
| **Contrôle utilisateur** | 3 niveaux (Muet / Discret / Bavard), « Pourquoi ce message ? », « Ne plus me le dire », déplaçable, cachable (`Alt + L`), mémoire réinitialisable. |
| **Personnage original** | Créé pour l'occasion, aucune reprise de personnage protégé. |
| **IA optionnelle** | Aucune IA : moteur de règles prévisible, instantané, sans aucune donnée envoyée. |

## 🧠 Comportements contextuels

| Déclencheur | Signal détecté | Réaction de Lumi |
|---|---|---|
| Erreur de saisie | champ invalide à la sortie | Phrase humaine (« Il manque l'arobase @ ») + bouton **Corriger** |
| Hésitation | focus > 12 s sans saisie | Indice personnalisé (`data-lumi-aide`) |
| Clics de frustration | 4 clics en < 1,4 s au même endroit | Explique **pourquoi** le bouton est grisé et **quels champs** manquent + **M'y emmener** |
| Utilisateur perdu | ≥ 4 allers-retours de défilement en 8 s | Raccourcis vers les sections |
| Envoi raté | formulaire soumis avec erreurs | « 3 champs à revoir : … » + **Aller au premier** |
| Succès | formulaire validé | Félicitations + confettis |
| Réseau | `offline` / `online` | Rassure : la saisie n'est pas perdue |
| Retour d'absence | onglet quitté > 1 min | Propose de reprendre au champ en cours |
| Inactivité | 45 s sans action | S'endort **sans parler** |
| Il est tard | après 23 h | Rappel de boire de l'eau 🌙 (clin d'œil Nuit de l'Info) |
| Easter egg | code Konami | Danse 🕺 |

## 🤫 Le limiteur : pourquoi Lumi n'est pas Clippy

Chaque message a une **priorité** (`low`, `normal`, `high`, `user`). Le mode choisi décide :

- **Muet** : Lumi ne parle que si on le clique. Les conseils importants s'accumulent dans une **pastille**.
- **Discret** *(par défaut)* : au plus un conseil spontané toutes les 45 s ; les astuces futiles sont ignorées.
- **Bavard** : astuces et encouragements, toutes les 9 s maximum.

Les messages déjà vus ne sont pas répétés, un message moins important n'en coupe jamais un plus important,
et Lumi **ne déplace jamais le focus** sans action de l'utilisateur.

## 🎨 Design du site de démonstration

- Identité futuriste : Midnight Blue, Violet, Electric Cyan, glassmorphism, dégradés lumineux.
- Hero immersif : particules lumineuses (canvas), orbites, halo, parallaxe à la souris, textes qui apparaissent progressivement.
- « Découvrir Lumi » : onde de choc + gerbe de particules + orbe de lumière qui rejoint la mascotte, puis visite guidée.
- Sélecteur d'émotions dans le hero : la grande Lumi (`<lumi-avatar>`) **et** la mascotte flottante réagissent.
- Section « Essayer » : missions qui se cochent **à partir des vrais événements** de Lumi, journal du moteur de contexte en direct, jauge de progression, force du mot de passe.
- Scénarios jury : cartes filtrables, scénarios essentiels mis en avant, bouton « Tester le scénario » qui passe par le vrai moteur (vrais `pointerdown`, vrai délai d'hésitation…).
- Intégration : onglets de code avec coloration syntaxique maison et bouton Copier.
- Thème clair / sombre mémorisé, navbar en verre au défilement, menu mobile, aucune bibliothèque externe (hors polices).

## ♿ Accessibilité

- Navigable entièrement au clavier : `Tab`, `Entrée`, flèches pour le déplacer, `Échap` pour fermer, `Alt + L` pour cacher.
- Bulle en `aria-live="polite"`, boutons étiquetés, menu en `role="dialog"`.
- `prefers-reduced-motion` respecté, plus un interrupteur « Animations » dans les réglages.
- Thème sombre automatique ; responsive jusqu'à 320 px.

## 🔒 Vie privée

Pas de réseau, pas de cookie, pas d'IA, pas de traceur. Seules les préférences (mode, position, messages masqués) sont gardées en `localStorage`.

---

## ⚙️ Intégration dans l'application

```html
<script src="lumi.js" defer></script>
```

C'est tout : la balise `<lumi-mascotte>` est ajoutée automatiquement. Pour enrichir le contexte :

```html
<!-- Indice si l'utilisateur hésite / message d'erreur sur mesure -->
<input name="cp" pattern="\d{5}" required
       data-lumi-aide="5 chiffres, par ex. 62000"
       data-lumi-erreur="Un code postal contient exactement 5 chiffres.">

<!-- Astuce affichée après un survol prolongé -->
<button data-lumi-astuce="Ce bouton exporte en PDF.">Exporter</button>

<!-- Étapes de la visite guidée -->
<section data-lumi-etape="1" data-lumi-titre="Tableau de bord" data-lumi-texte="Tout commence ici.">

<!-- Message de réussite d'un formulaire -->
<form data-lumi-succes="Demande envoyée ! 🎉">

<!-- Explication en cas de clics répétés -->
<button disabled data-lumi-pourquoi="Disponible après validation de votre dossier.">Payer</button>
```

### API JavaScript

```js
Lumi.say('Bonjour !', { mood: 'happy', actions: [{ label: 'OK' }] });
Lumi.suggest({ id: 'nouveaute', prio: 'normal', text: '…', reason: '…', once: 'forever' });
Lumi.mood('thinking');          // idle | happy | thinking | sleepy | confused | helping | worried | surprised | wink
Lumi.startTour();
Lumi.addEventListener('lumi:message', (e) => console.log(e.detail));
```

### Personnalisation

```css
lumi-mascotte { --lumi-accent: #000091; --lumi-light: #8b8bff; --lumi-deep: #00006d; --lumi-size: 72px; }
```

Attributs : `theme="light|dark"`, `hesitation="8000"` (délai d'hésitation en ms).

## 📁 Fichiers

- `lumi.js` — `<lumi-mascotte>` (la mascotte) et `<lumi-avatar>` (le personnage seul), un seul fichier sans dépendance
- `index.html` — page de démonstration + scénarios pour le jury
- `lumi-demo-autonome.html` — la démo en **un seul fichier** (à ouvrir directement ou héberger)

## 🎬 Démo jury en 2 minutes

1. Ouvrir la page → message d'accueil → **Visite guidée** (5 étapes, Lumi vole vers chaque élément).
2. Formulaire : taper `marie.dupont` dans l'e-mail → erreur humanisée.
3. Cliquer 4× sur « Créer mon compte » grisé → Lumi liste les champs manquants.
4. Ouvrir les réglages → **Muet** → provoquer une erreur → la pastille apparaît au lieu d'interrompre.
5. Cliquer « Pourquoi ce message ? » → transparence totale.
6. `Alt + L` pour le cacher, `Alt + L` pour le faire revenir.
