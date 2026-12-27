# RocketBird Reloaded

Jeu 3D pour navigateur inspiré du classique mobile RocketBird : un petit oiseau jaune, une fusée sur le dos et une planète verdoyante remplie d'obstacles. Écrit en HTML, CSS et JavaScript avec [Three.js](https://threejs.org/), chargé depuis un CDN, avec la police [Fredoka](https://fonts.google.com/specimen/Fredoka) (Google Fonts) : rien à installer ni à compiler.

## Modes de jeu

| Mode | Vitesse (m/s) | Ambiance | Particularités |
| --- | --- | --- | --- |
| Facile | 14 à 32 | Plein soleil | Peu d'obstacles, carburant généreux |
| Normal | 18 à 44 | Fin d'après-midi dorée | L'équilibre de base |
| Difficile | 23 à 53 | Crépuscule d'hiver, neige | Parcours dense, carburant serré |
| Turbo Rocket | 26 à 60 | Nuit et pluie | Accélération brutale, passages étroits |

La vitesse augmente avec la distance parcourue, jusqu'au plafond du mode.

## Règles

- L'oiseau avance tout seul, de plus en plus vite.
- Chaque étoile rend du carburant. Seule la distance parcourue compte.
- La partie s'arrête au premier obstacle touché ou quand la jauge est vide.
- Les 10 meilleures distances de chaque mode sont conservées dans le navigateur (`localStorage`).

## Un monde sans fin

L'oiseau peut tourner indéfiniment. Le terrain est découpé en voies de 21 m : celles situées à moins de 80 m de lui existent, les autres sont créées ou retirées sous l'horizon. Chaque voie contient un passage libre, toujours à portée de l'oiseau.

Des séquences scriptées s'intercalent sur sa trajectoire, avec au moins 18 m de terrain libre avant et après. Fréquence et espacement se règlent dans `SEQUENCES` (`js/config.js`) ; leur contenu est dans `js/sequences.js`.

## Hangar

Chaque étoile attrapée s'ajoute au solde (`starBalance` dans le navigateur), à dépenser en couleurs d'oiseau, fusées, traînées et casques. Quatre éléments de prestige ne s'achètent pas : ils se gagnent avec un record de distance. Toucher un élément non possédé le montre sur l'oiseau, avec son bouton d'achat. Un élément obtenu reste acquis.

Le catalogue et les prix sont dans `js/skins.js`, les formes et les effets dans `js/oiseau.js`.

## Trophées

Dix défis, suivis pendant la partie et enregistrés dans le navigateur. Un défi réussi se réclame dans la fenêtre Trophées : sa récompense s'ajoute au solde d'étoiles du Hangar. Pour en ajouter un, complétez la liste `DEFIS` de `js/defis.js`.

## Contrôles

Les trois fonctionnent en même temps. Le curseur **Sensibilité** de l'accueil règle le gyroscope et le tactile.

| Contrôle | Utilisation |
| --- | --- |
| Gyroscope | Téléphone en paysage, inclinez-le à gauche ou à droite comme un volant |
| Tactile | Glissez le doigt à gauche ou à droite (la souris fonctionne aussi) |
| Pause | Bouton en haut à droite, `Échap` ou `P` ; automatique si vous quittez la page |
| Clavier | `←` / `→`, ou `Q` / `D` (`A` / `D` sur un clavier QWERTY) |

Le gyroscope se calibre tout seul : la façon dont vous tenez le téléphone en touchant **Jouer** ou **Reprendre** devient la position neutre.

## Lancer le jeu en local

Les modules JavaScript ne se chargent pas en double-cliquant sur `index.html` : il faut un petit serveur local, et une connexion internet pour le CDN.

```bash
# Avec Python
python3 -m http.server 8000

# Ou avec Node.js
npx serve -l 8000
```

Ouvrez ensuite <http://localhost:8000>.

## Déployer en HTTPS (nécessaire pour le gyroscope)

Les navigateurs mobiles n'autorisent le gyroscope que sur une page **HTTPS**. Si vous ouvrez `http://192.168.x.x:8000` sur votre téléphone, le jeu marche, mais seulement au doigt.

### GitHub Pages

1. Poussez le projet sur GitHub.
2. Dans le dépôt : **Settings → Pages**.
3. Sous **Build and deployment**, choisissez **Deploy from a branch**, puis votre branche et le dossier `/ (root)`.
4. Après une minute environ, le jeu est en ligne sur `https://<utilisateur>.github.io/<depot>/`.

Avec un compte GitHub gratuit, le dépôt doit être public.

### Vercel

Importez le dépôt sur [vercel.com/new](https://vercel.com/new) avec le préréglage **Other**, sans commande de build. Ou en ligne de commande :

```bash
npx vercel --prod
```

### Après une modification

Dans `index.html`, augmentez le numéro de tous les suffixes `?v=21` (`?v=22`, etc.). Sans cela, les téléphones peuvent garder les anciens fichiers en mémoire.

## Jouer sur iPhone

1. Ouvrez l'adresse HTTPS dans Safari et tournez le téléphone en paysage (verrouillage de l'orientation désactivé).
2. Touchez **Jouer**, puis **Autoriser** quand Safari demande l'accès aux mouvements.

### Plein écran, sans les onglets

Dans Safari : bouton **Partager**, puis **Sur l'écran d'accueil**. Si l'option **Ouvrir comme app web** est proposée, laissez-la activée. Lancez ensuite le jeu depuis sa nouvelle icône. Le record y est enregistré séparément de celui de Safari.

Sur Android, le jeu passe en plein écran tout seul quand on touche **Jouer**.

### Autorisation refusée

En cas de refus, le jeu se pilote au doigt. Pour que Safari repose la question, fermez l'onglet puis rouvrez la page ; si cela ne suffit pas, effacez les données du site dans les réglages de Safari.

## Organisation du code

```
index.html          Structure de la page et import de Three.js
css/style.css       Interface et écrans
manifest.json       Mode appli (écran d'accueil)
icon.png            Icône de l'appli et de l'onglet
js/main.js          Boucle de jeu, états, caméra
js/config.js        Tous les réglages, dont CONFIG : les paramètres des 4 modes
js/controles.js     Gyroscope, tactile, clavier
js/parcours.js      Monde sans fin : voies d'obstacles autour de l'oiseau, étoiles, collisions
js/sequences.js     Séquences scriptées : couloir de barrières, allée d'arbres, grange
js/monde.js         Ciel, lumières, ombres, décor
js/sol.js           Texture procédurale du sol
js/oiseau.js        Oiseau et fusée
js/modeles.js       Modèles low-poly
js/particules.js    Flammes, fumée, éclats
js/sons.js          Sons synthétisés (Web Audio) et mode muet
js/vent.js          Lignes de vent liées à la vitesse
js/neige.js         Flocons du mode Difficile
js/pluie.js         Pluie du mode Turbo Rocket
js/defis.js         Défis, progression et trophées
js/skins.js         Hangar : cosmétiques et déblocages
js/scores.js        Top 10 par mode et préférences enregistrées
js/interface.js     Compteurs, jauge, écrans, classements
js/outils.js        Courbure du monde (vertex shader) et matériaux cartoon
```

Pour ajuster la difficulté ou la sensibilité du gyroscope, modifiez `js/config.js`.
