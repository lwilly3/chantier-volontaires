# Journal des versions

Ce qui change d'une version à l'autre. Les numéros suivent la forme `MAJEURE.MINEURE.CORRECTIF` :

- **correctif** (1.0.0 → 1.0.1) : corrections, sans rien de nouveau à apprendre ;
- **mineure** (1.0.0 → 1.1.0) : nouveautés, sans rien casser ;
- **majeure** (1.0.0 → 2.0.0) : changement qui demande une action à l'installation (variable à ajouter,
  manipulation de la base…), expliquée dans les notes.

Chaque version est téléchargeable depuis la page
[Releases](https://github.com/lwilly3/chantier-volontaires/releases) du dépôt.
Pour publier une version : [docs/INSTALLATION.md § 6](docs/INSTALLATION.md#6-mettre-à-jour-lapplication).

## Non publié

## [1.8.2] — 2026-12-25

- **Modèle « Mineurs : rappel de sécurité » : explication en tête**. Le message commence par dire qu'il
  s'agit d'un rappel de sécurité et que la personne le reçoit parce qu'elle a indiqué pouvoir venir avec
  des mineurs. Il est découpé en courts paragraphes.

## [1.8.1] — 2026-12-24

- **Export du calendrier de couverture : mention « Mineurs inclus » ou « Mineurs non inclus »**. L'image
  et le PDF portent, en haut à droite, une étiquette qui dit si les chiffres comptent les mineurs
  accompagnés ; la légende du bas le précise aussi.

## [1.8.0] — 2026-12-24

- **Calendrier de couverture : compter aussi les mineurs**. Une case « Compter aussi les mineurs
  accompagnés » fait afficher, pour chaque jour, les inscrits plus leurs mineurs (grand chiffre et
  jauge). C'est un affichage, retenu sur l'appareil et repris dans l'image et le PDF exportés ; les
  couleurs et le plafond ne changent pas.

## [1.7.3] — 2026-12-24

- **Modèle de message « Mineurs : rappel de sécurité » réécrit sur un ton chaleureux** : il remercie le
  volontaire pour ses efforts et sa disposition à accompagner des jeunes, puis lui demande de bien vouloir
  s'assurer que ceux qui l'accompagneront ont au moins 17 ans.

## [1.7.2] — 2026-12-24

- **Mineurs à charge : rappel plus direct**. Le message affiché quand on coche la case commence par
  l'interdiction pour les moins de 17 ans et demande de ne compter que les jeunes de 17 ans.

## [1.7.1] — 2026-12-24

- **Rappel sur l'âge reformulé** : le formulaire d'inscription et le modèle de message « Mineurs : rappel
  de sécurité » disent maintenant sans ambiguïté que les enfants et les jeunes de moins de 17 ans ne sont
  pas autorisés sur le chantier (et non plus qu'ils « restent en dehors de la zone »).

## [1.7.0] — 2026-12-24

- **Alerte « jours hors des dates » : bouton « C'est fait »**. Une fois les volontaires prévenus, le
  responsable ou un adjoint masque l'alerte de la page Couverture pour toute l'équipe. Elle laisse une
  simple ligne de rappel, et revient d'elle-même si un nouveau changement de dates concerne d'autres
  volontaires.

## [1.6.0] — 2026-12-24

- **Fiche du jour en image : avis à la cuisine**. L'image exportée porte, sous les chiffres, un encadré
  « Pour l'équipe cuisine » rappelant que ces chiffres sont une indication et que le nombre réel de
  présents peut être plus élevé ou plus bas.

## [1.5.0] — 2026-12-24

- **Fiche du jour en image** : dans Couverture, le bouton « Exporter cette fiche en image » produit une
  image des prévisions du jour choisi (volontaires attendus, repas à prévoir, présents probables, mineurs,
  matin et après-midi, réserve, assemblées et compétences annoncées), sans aucun nom. Sur téléphone, elle
  s'ouvre directement dans le partage (WhatsApp…) ; sur ordinateur, elle se télécharge.

- **Liens personnels temporaires pour compter les présents** : dans Réglages → Saisie des présences, le
  responsable crée un lien par personne désignée, sans mot de passe, valable seulement du jour au jour
  choisis. La personne n'indique les présents que pour les jours de sa période, son nom est noté à chaque
  saisie, et le lien se prolonge, se raccourcit ou se supprime à tout moment. Chaque lien s'envoie par
  WhatsApp ou se copie. Le lien commun avec mot de passe reste disponible.

## [1.4.0] — 2026-12-24

- **Messages aux volontaires ayant des mineurs à charge** : dans Messages, la case « Seulement ceux qui
  ont des mineurs à leur charge » restreint n'importe quel choix de destinataires (tous, un jour, une
  assemblée, mes recrues). Un modèle « Mineurs : rappel de sécurité » reprend les règles d'âge de la DC-82.
- **Frère ou sœur** : le formulaire d'inscription demande si l'on est un frère ou une sœur (les personnes
  déjà inscrites peuvent le préciser depuis leur lien personnel, l'équipe depuis la fiche). L'information
  figure dans l'export CSV et dans les mentions légales.
- **Formule d'appel des messages** : au choix, neutre (« Bonjour Jean ») ou fraternelle (« Bonjour frère
  Jean », « Bonjour sœur Marie »), avec « Bonjour » ou « Bonsoir » (proposé selon l'heure). Quand on ne
  sait pas encore si c'est un frère ou une sœur, on l'indique dans la liste d'envoi : le choix est
  enregistré sur la fiche et repris pour les messages suivants. Les accords du type « attendu(e) »
  suivent automatiquement. Nouveau champ `{salutation}` dans les modèles.

## [1.3.0] — 2026-12-24

- **Rappel de sécurité sur l'âge** : le formulaire d'inscription affiche en tête un encart rappelant que
  la zone de chantier n'est pas ouverte aux enfants ni aux jeunes de moins de 17 ans, et encourageant à
  lire la DC-82. Un rappel apparaît aussi quand on déclare des mineurs à sa charge, et le texte de la
  case « J'ai 18 ans ou plus » a été précisé.

## [1.2.0] — 2026-12-09

- **Export en PDF** : le calendrier « Couverture par jour » et la grille des compétences s'exportent
  aussi en PDF (page A4 prête à imprimer, en paysage pour la grille), en plus de l'image. Le format se
  choisit à côté des boutons d'export.
- **Marge en cas de retard** : les réglages acceptent une « fin prévue du chantier » (facultative),
  distincte du dernier jour. Les jours qui la suivent sont une marge : on peut s'y inscrire, mais ils
  sont présentés à part, sous un séparateur « Marge en cas de retard », dans le calendrier de couverture,
  la grille des compétences, les exports (image et PDF) et le formulaire d'inscription. Ils ne comptent
  ni dans les jours sans personne ni dans la moyenne par jour, et les raccourcis « Tous les lundis… » du
  formulaire ne les cochent pas. Dans les messages, `{dates}` annonce la fin prévue et la prolongation
  possible. Sans fin prévue, rien ne change. La base est mise à jour automatiquement au démarrage.

## [1.1.1] — 2026-11-16

- **Formulaire** : la légende des pastilles de la grille des jours affiche les vraies plages de
  chaque couleur, calculées d'après le plafond et le seuil d'alerte des réglages (au lieu d'exemples
  fixes qui ne correspondaient pas aux couleurs).

## [1.1.0] — 2026-11-14

- **Export en image** : les images du calendrier et de la grille des compétences rappellent l'état des
  inscriptions (total et détail par assemblée) sous le titre.

## [1.0.0] — 2026-11-13

Première version numérotée.

- **Volontaires** : inscription sans compte, grille des jours (journée, matin ou après-midi), lien
  personnel pour modifier ses jours, code d'accès facultatif, accord explicite sur les données.
- **Couverture** : calendrier coloré, plafond par jour et réserve automatique, repas à prévoir,
  répartition par assemblée et compétence, grille compétences × jours, export en image.
- **Équipe** : liste des volontaires (recherche, filtres, saisie manuelle, export CSV), messages
  WhatsApp ciblés avec modèles, présents constatés et analyses, hommes clés, journal paginé.
- **Réglages** : dates du chantier (avec annonce de l'impact d'un changement), assemblées, compétences,
  comptes et rôles.
- **Protection des données** : rôles sans accès aux noms, jours passés figés, mentions légales,
  anonymisation ou effacement en fin de projet.
- **Espace de démonstration** à données fictives, recréé chaque nuit.
- **Version affichée** en pied de page et dans `/api/health`.
