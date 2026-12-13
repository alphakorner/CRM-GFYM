# GFYM Terrain — application d'interventions terrain (PWA / APK)

## Lancer
Le service worker exige un serveur HTTP(S). En local : `python3 -m http.server 8080` dans ce dossier puis http://localhost:8080.
En production : déposer le dossier sur un hébergement HTTPS (Cloudflare Pages, Netlify, OVH…). Sur Android, Chrome propose « Installer l'application ».

## Comptes de démonstration
- Ouvrier : `ouvrier@gfym.fr` / `gfym2026` — 001_VELA LOPEZ Fabrice
- Admin : `admin@gfym.fr` / `admin2026` — Direction
Réinitialiser la démo : Admin → Compte → Réinitialiser.

## Structure
- `index.html` — point d'entrée · `css/app.css` — design system
- `js/core.js` — utilitaires, icônes, stockage, géolocalisation, file de synchro, **API_CONFIG** (backend)
- `js/seed.js` — données démo · `js/app.js` — routeur, connexion, rôles
- `js/fiche.js` — fiche partagée · `js/ouvrier.js` — espace ouvrier, compte rendu, clôture GPS · `js/admin.js` — espace admin · `js/pdf.js` — PDF
- `lib/jspdf.umd.min.js` — PDF hors ligne · `manifest.json`, `service-worker.js`, `icons/`

## Règles métier
- Fiche Planifiée / En cours : l'ouvrier modifie (crayon), remplit le compte rendu, clôture.
- Clôture : `navigator.geolocation.getCurrentPosition` obligatoire ; en cas de refus, message clair + « Réessayer » ou clôture « sans position » signalée en alerte au siège.
- Clôturée (Réalisée / Clôturée) : lecture seule pour l'ouvrier ; seul l'admin modifie, valide ou rouvre (l'ancienne clôture reste archivée).

## Brancher Supabase / Workers
Renseigner `API_CONFIG.baseUrl` et `apiKey` dans `js/core.js`. Chaque événement (clôture, mise à jour, activité) part dans une file d'envoi (`Sync`) rejouée au retour du réseau. Tables conseillées : users, clients, sites, interventions, clotures, activites, media (photos et signatures dans Supabase Storage). L'authentification démo (mots de passe en clair) doit être remplacée par Supabase Auth.

## APK
- TWA (recommandé) : `npx @bubblewrap/cli init --manifest https://VOTRE-DOMAINE/manifest.json` puis `bubblewrap build`.
- Capacitor : `npm i @capacitor/core @capacitor/cli @capacitor/android`, `npx cap init GFYM fr.gfym.terrain --web-dir .`, `npx cap add android`, `npx cap open android`.


## Version 2 — Planning, devis, gestion complète, équipes

- **Planning admin** (`#/a/planning`) : vues Jour (colonnes par technicien), Semaine, Mois et Agenda ; filtres technicien / statut / devis ; glisser-déposer à la souris ; clic sur un créneau vide pour créer ; conflits d'horaire signalés ; heures hors horaires grisées.
- **Fenêtre détaillée** d'un rendez-vous : changer de client ou de site, modifier le client et le site, replanifier, réassigner l'équipe, changer le statut, dupliquer, supprimer, ouvrir ou modifier la fiche.
- **Clients & sites** : créer, modifier, supprimer (avec confirmation et comptage des fiches concernées).
- **Devis** (`#/a/devis`) : remontent automatiquement quand le technicien coche « Devis à faire » (même pendant la saisie). Ceux déjà en cours sont triés en premier, avec la saisie du technicien (note, matériel, travaux, photos) et un lien direct vers l'agenda.
- **Menu Raccourcis** (bouton Menu / barre latérale) : planning, devis, à valider, urgences, nouvelle fiche, client, employé, export, état de la synchronisation.
- **Équipes** : équipes personnalisables par métier (Électricité, Eau – Sanitaire, Embellissement, TCE), **page de réglages par employé** (identité, métiers, niveau, équipe, couleur d'agenda, horaires, autorisations, compte actif, mot de passe). Chaque réglage est enregistré immédiatement et diffusé en direct aux autres onglets ; les règles s'appliquent côté ouvrier (compte désactivé, photo / signature obligatoires, hors planning, téléphones visibles).
- **Sélecteurs maison** : toutes les listes déroulantes natives sont remplacées par une fenêtre de choix avec recherche (`js/pick.js`).
- **Synchro Supabase / API** : `API_CONFIG.endpoints` couvre `user`, `team`, `client`, `devis` et les suppressions ; `API_CONFIG.snapshot` + `Sync.pull()` récupèrent les changements des autres appareils (poll 15 s, ou Realtime à brancher).

## Version 3 — Refonte claire, effets et outils pro

- **Thème clair blanc par défaut** aux couleurs GFYM (magenta, bleu, jaune, vert), style iOS : verre dépoli, coins continus, contrôles segmentés, interrupteurs. Bascule clair / sombre dans Compte ou dans le menu du compte. Fichiers : `css/theme-light.css`, `css/pro.css`.
- **Effets** (`lib/fx.bundle.js`, source dans `tools/fx/`, `npm i && npm run build`) : effet métal (metal-fx) sur les boutons clés, titres et badges ; cadre lumineux (border-beam) sur ce qui est en cours ; orbes animées (thinking-orbs) sur le direct. Il suffit de marquer un élément : `data-metal`, `data-metal-text`, `data-metal-badge`, `data-beam`, `data-orb`. Repli propre sans WebGL et si l'utilisateur réduit les animations.
- **Fiche client pro en 6 étapes** : professionnel ou particulier, recherche dans l'annuaire officiel des entreprises (recherche-entreprises.api.gouv.fr, gratuit), SIRET vérifié (clé de Luhn), TVA intracommunautaire calculée, NAF, forme juridique, interlocuteurs, conditions de paiement, TVA par défaut (20 / 10 / 5,5 % / autoliquidation), IBAN vérifié, bon de commande, Chorus Pro, premier site avec digicode et consignes, RGPD.
- **Dossier employé en 8 étapes** : identité et n° de sécurité sociale vérifié, coordonnées, contrat (CDI, CDD, intérim, apprentissage…), classification convention ouvriers du bâtiment, habilitations électriques NF C 18-510, CACES, travail en hauteur, amiante, visite médicale, tailles EPI, véhicule et matériel, contact d'urgence. Échéances signalées sur la page réglages.
- **Tableau de bord** : tendance sur 7 jours et mini-graphe dans chaque indicateur, graphique d'activité 7 / 14 / 30 jours avec info-bulles.
- **Recherche Ctrl+K / ⌘K** partout : pages, fiches, clients (nom, code, SIRET, ville), techniciens, devis, actions rapides.
- **Deux types de compte** : sélecteur Direction ⇄ Technicien (barre latérale, en-têtes) pour passer d'un espace à l'autre sur le même appareil. « Se déconnecter » retire le compte de l'appareil.
- Menu Raccourcis : les tuiles ouvrent la bonne liste filtrée (Urgences, À valider, En direct…).
