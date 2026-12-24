# La borne

Des jeux à la caméra pour les anniversaires et les mariages. On se place devant l'écran, on choisit un jeu d'un geste,
on joue seul ou à deux, et la borne prend des photos aux moments drôles.

Par Rémy DEVODDERE.

## Lancer

Il faut [Node.js](https://nodejs.org) (version 18 ou plus) et Google Chrome.

```
npm install
npm start
```

Au premier lancement, la borne télécharge les modèles de détection (environ 10 Mo). Ensuite, elle marche sans Internet.
Pour une soirée, `npm run kiosque` ouvre la borne en plein écran. Sur Mac, un double-clic sur `lancer.command` fait tout.
Pour quitter le plein écran : Cmd + Q sur Mac, Alt + F4 sous Windows.

Les images de la caméra ne quittent jamais l'ordinateur. MediaPipe essaie d'envoyer un journal d'utilisation à Google :
le serveur de la borne interdit à la page tout échange avec l'extérieur, donc rien ne part.

Les photos vont dans `photos/`, un dossier par soirée. Git les ignore.

## Commander

| | Geste | Clavier | Souris |
|---|---|---|---|
| Changer de jeu | Balayer de la main | Flèches gauche et droite | Clic à côté de la carte, molette |
| Choisir | Lever les deux bras | Entrée ou Espace | Clic sur la carte |
| Revenir au menu | | Échap | |
| Prendre une photo pendant un jeu | | P | |
| Debug | | D | |

Des boutons d'arcade USB se comportent comme un clavier : il suffit de leur donner ces touches.

## Les jeux

| Jeu | Détection | Principe |
|---|---|---|
| Les écureuils gourmands | visage | Ouvrir la bouche sous une noisette, la refermer dessus |
| L'oiseau en squat | corps | S'accroupir pour descendre, se relever pour monter |
| La pluie de cadeaux | corps | Attraper avec les mains, esquiver les tartes |
| La course de haies | corps | Sauter ou se baisser |
| Le duel de grimaces | visage | Faire la même tête que l'émoji |
| Le ping-pong néon | corps | La main guide la raquette ; seul, on joue contre la borne |
| Le mur qui arrive | corps | Prendre la forme du trou |
| La fièvre du disco | corps | Poser les mains sur les cercles, en rythme |
| 1, 2, 3, soleil ! | corps | Courir sur place, se figer quand le soleil ouvre les yeux |
| La pièce montée | corps | Garder le plateau droit |
| Le yoga de l'aube | corps | Tenir la pose jusqu'à la photo |

## Debug

La touche D ouvre le panneau : images par seconde, temps de calcul, mesures de chaque joueur, journal des annonces,
choix de la caméra, titre de la soirée. On peut y jouer sans caméra, à la souris ou avec des robots, et rejouer une vidéo filmée.

## Ajouter un jeu

Créer un fichier dans `public/src/jeux/`, puis l'ajouter à la liste de `public/src/jeux/index.js`.
Le contrat est décrit en haut de `public/src/noyau/partie.js`. La fonction `robot` fait jouer une marionnette :
elle sert à l'aperçu du menu et aux tests, donc un nouveau jeu a les deux d'office.

Chaque jeu a son univers : ses couleurs et son décor sont dans son `theme`, et le menu prend sa couleur.
Les décors sont dans `public/src/dessin/decor.js`.

## Ajouter une pose

Dans le panneau de debug, « Enregistrer une pose » : on donne un nom, on prend la pose, elle est dans le yoga ou le mur.
Chaque pose est un petit fichier de `poses/`.

## Brancher des lumières

Les jeux annoncent ce qui se passe (`decompte`, `depart`, `reussi`, `rate`, `photo`, `victoire`…) sans savoir qui écoute.
La liste est dans `public/src/noyau/bus.js`. Un futur module Arduino n'aura qu'à s'abonner :

```js
bus.ecouter('photo', () => envoyer('photo'));
```

## Organisation

```
serveur/            serveur local, modèles, lancement de Chrome
poses/              poses du yoga et du mur
public/src/noyau/   caméra, joueurs, gestes, squelette, son, photos
public/src/ecrans/  menu, placement, partie, résultat
public/src/jeux/    un fichier par jeu
public/src/dessin/  personnages, visages, décors, outils
tests/              parties jouées par des robots, navigation par gestes
```

Pour les tests : `npm install --no-save playwright`, puis `npm test`.
