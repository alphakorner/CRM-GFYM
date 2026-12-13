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
