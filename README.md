# La borne

Des jeux à la caméra pour les anniversaires et les mariages. On se place devant l'écran, on choisit un jeu d'un geste,
on joue seul ou à deux, et la borne prend des photos aux moments drôles.

Par Rémy DEVODDERE.

**Jouer en ligne : https://remy-live.github.io/Borne/**

## Lancer pour une fête

Il faut [Node.js](https://nodejs.org) (version 18 ou plus) et Google Chrome. Rien à installer d'autre : la borne marche sans Internet.

```
npm start
```

Pour une soirée, `npm run kiosque` ouvre la borne en plein écran. Sur Mac, un double-clic sur `lancer.command` fait tout.
Pour quitter le plein écran : Cmd + Q sur Mac, Alt + F4 sous Windows.

Les images de la caméra ne quittent jamais l'ordinateur. MediaPipe essaie d'envoyer un journal d'utilisation à Google :
la page s'interdit tout échange avec un autre site (première ligne de `public/index.html`), donc rien ne part.

Les photos et la mini-vidéo de chaque partie vont dans `photos/`, un dossier par soirée. Git les ignore.

## En ligne

GitHub Pages sert `public/` tel quel à chaque envoi sur `main`. C'est la même borne, avec trois différences :

- une page d'accueil, car le navigateur attend un clic avant d'ouvrir la caméra et le son ;
- les photos restent dans la page : un clic sur l'écran de résultat les enregistre toutes ;
- les questions, le morceau et les poses ajoutés dans le debug restent dans le navigateur de celui qui les ajoute.

Il faut un écran large et un ordinateur assez récent. Les bloqueurs de publicités jugent un fichier à son nom :
ne pas en appeler un `boomerang.js`, `analytics.js` ou `tracker.js`, il ne serait pas chargé.

## Commander

| | Geste | Clavier | Souris |
|---|---|---|---|
| Changer de jeu | Balayer de la main | Flèches gauche et droite | Clic à côté de la carte, molette |
| Choisir | Lever les deux bras | Entrée ou Espace | Clic sur la carte |
| Revenir au menu | | Échap | |
| Prendre une photo pendant un jeu | | P | |
| Plein écran | | F | |
| Debug | | D | |

Des boutons d'arcade USB se comportent comme un clavier : il suffit de leur donner ces touches.

## Les jeux

| Jeu | Détection | Principe |
|---|---|---|
| Les écureuils gourmands | visage | Ouvrir la bouche sous une noisette, la refermer dessus |
| La bataille de peinture | corps | Couvrir le tableau avec les mains, attraper le pot pour le gros pinceau |
| L'oiseau en squat | corps | S'accroupir pour descendre, se relever pour monter |
| La pluie de cadeaux | corps | Attraper avec les mains, esquiver les tartes |
| Qui de nous deux ? | corps, à deux | Lever le bras du côté de la bonne personne : êtes-vous d'accord ? |
| La course de haies | corps | Sauter ou se baisser |
| Le duel de grimaces | visage | Faire la même tête que l'émoji |
| Le gardien de but | corps | Arrêter les ballons, mains, tête ou pieds |
| Le ping-pong néon | corps | La main guide la raquette ; seul, on joue contre la borne |
| Ne ris pas ! | visage | Garder son sérieux face aux blagues, au miroir déformant et à la patate |
| Le mur qui arrive | corps | Prendre la forme du trou |
| La fièvre du disco | corps | Poser les mains sur les cercles, en rythme |
| Les as du ciel | corps | Écarter les bras et se pencher pour passer dans les anneaux |
| 1, 2, 3, soleil ! | corps | Courir sur place, se figer quand le soleil ouvre les yeux |
| La pièce montée | corps | Garder le plateau droit |
| Le miroir | corps | L'un invente une pose, l'autre la copie |
| Le yoga de l'aube | corps | Tenir la pose jusqu'à la photo |

## Préparer une soirée

Tout se règle dans le panneau de debug (touche D) et reste enregistré :

- **Titre de la soirée** : écrit sur chaque photo.
- **Jeux au menu** : décocher ceux qui ne vont pas avec la fête.
- **Questions et blagues** : celles de « Qui de nous deux ? » et de « Ne ris pas ! ». Tes textes vont dans `contenu/perso/`, que Git ignore.
- **Morceau du disco** : choisir un fichier audio, lancer l'écoute, taper le tempo en rythme, puis donner la seconde du premier temps.
- **Effets** : détourage des joueurs, liseré, chapeaux, ralenti, écran « Rouge contre Bleu », mini-vidéo.

Le détourage demande le plus de calcul. Si la borne rame, le panneau le signale : c'est la première case à décocher.

## Debug

Le même panneau montre les images par seconde, les temps de calcul, l'état du jeu en cours, les mesures de chaque joueur et
le journal des annonces. On peut y jouer sans caméra, à la souris ou avec des robots, et rejouer une vidéo filmée.
« Copier le rapport » met toutes ces mesures dans le presse-papiers, pratique pour décrire un problème.

## Ajouter un jeu

Créer un fichier dans `public/src/jeux/`, puis l'ajouter à la liste de `public/src/jeux/index.js`.
Le contrat est décrit en haut de `public/src/noyau/partie.js`. La fonction `robot` fait jouer une marionnette :
elle sert à l'aperçu du menu et aux tests, donc un nouveau jeu a les deux d'office.

Chaque jeu a son univers : ses couleurs et son décor sont dans son `theme`, et le menu prend sa couleur.
Les décors sont dans `public/src/dessin/decor.js`, les chapeaux et lunettes dans `public/src/dessin/accessoires.js`.

## Ajouter une pose

Dans le panneau de debug, « Enregistrer une pose » : on donne un nom, on prend la pose, elle est dans le yoga ou le mur.
Les poses sont dans `public/poses.json`, une par ligne : envoyées sur GitHub, elles arrivent aussi en ligne.

## Brancher des lumières

Les jeux annoncent ce qui se passe (`decompte`, `depart`, `reussi`, `rate`, `fort`, `photo`, `victoire`…) sans savoir qui écoute.
La liste est dans `public/src/noyau/bus.js`. Un futur module Arduino n'aura qu'à s'abonner :

```js
bus.ecouter('photo', () => envoyer('photo'));
```

## Organisation

```
serveur/            serveur local, lancement de Chrome
musique/            morceau du disco (ignoré par Git)
contenu/perso/      questions et blagues personnelles (ignoré par Git)
public/contenu/     questions et blagues d'origine
public/mediapipe/   moteur de détection de Google, version 1.5.0 (licence Apache 2.0)
public/modeles/     modèles du corps et du visage
public/src/noyau/   caméra, recherche des deux corps, détourage, joueurs, gestes, squelette, son, photos, mini-vidéo
public/src/ecrans/  menu, placement, partie, résultat
public/src/jeux/    un fichier par jeu
public/src/dessin/  personnages, visages, accessoires, décors, outils
tests/              suivi de deux joueurs, parties jouées par des robots, navigation par gestes, version en ligne
```

Pour les tests : `npm install --no-save playwright`, puis `npm test`.
