# Rapport technique — ChoosTek

**Date d’analyse :** 3 décembre 2026  
**Périmètre :** application web présente dans `front/` et API présente dans `back/`.  
**Méthode :** lecture statique des manifestes, configurations et sources, complétée par les deux builds de production. Les répertoires `node_modules/`, `dist/`, `.git/` et les fichiers secrets `.env` / `.env.local` n’ont pas été inspectés.

## 1. Présentation générale du projet

### Contexte et problématique

ChoosTek est présenté dans le code et la documentation comme une plateforme tunisienne de sélection de composants et de configuration de PC. Le produit vise à aider un utilisateur à parcourir un catalogue, composer une configuration et consulter une analyse personnalisée. Les prix affichés sont exprimés en dinars tunisiens (DT). La description de référence se trouve dans le [README du backend](back/readme.md), et l’interface principale dans [Home.tsx](front/src/pages/Home.tsx).

### Objectifs visibles dans le code

- Afficher un catalogue de composants et leur disponibilité.
- Permettre l’inscription, la connexion, la consultation de session et la réinitialisation du mot de passe.
- Composer une sélection d’éléments de différentes catégories, puis l’ajouter au panier.
- Conserver le panier dans le navigateur, séparément pour un visiteur et un compte connecté.
- Fournir une analyse de configuration par Qwen à partir du profil déclaré et des produits sélectionnés.
- Présenter un tableau de bord client et un résumé administratif.

### Solution proposée

Le dépôt contient deux applications distinctes :

1. une SPA React servie et construite avec Vite dans [`front/`](front/) ;
2. une API Node.js/Express en TypeScript dans [`back/`](back/), qui utilise MongoDB/Mongoose.

Le navigateur appelle l’API par `fetch`. La session est transportée dans un cookie JWT `HttpOnly`; les profils et le catalogue sont persistés côté serveur. Le panier, lui, est enregistré dans `localStorage`.

**Limite importante :** l’interface annonce une vérification de compatibilité matérielle, mais le code consulté ne contient pas de moteur déterministe comparant sockets, mémoire, dimensions, puissance recommandée ou autres contraintes. Le PC Builder organise les sélections et calcule un total ainsi qu’une somme de watts connus; l’analyse de compatibilité est sollicitée auprès de Qwen et dépend de la configuration du fournisseur.

## 2. Architecture du projet

### Architecture générale

```text
Navigateur (React, Vite)
  ├─ pages et composants
  ├─ AppContext (session, catalogue, panier, configuration)
  ├─ services/*Api.ts (fetch HTTP)
  └─ localStorage (panier)
          │ HTTP/JSON, cookies inclus pour les appels protégés
          ▼
API Express (Node.js, TypeScript, ESM)
  ├─ middlewares transverses (CORS, Helmet, cookies, limites, erreurs)
  ├─ routeurs user / products / admin / ai
  ├─ modèles Mongoose
  ├─ services (amorçage du compte admin, catalogue initial, email)
  └─ client HTTP natif vers Qwen
          ├─ MongoDB
          ├─ Gmail SMTP via Nodemailer
          └─ Qwen Model Studio (endpoint Singapore)
```

Le démarrage du serveur est orchestré dans [back/src/index.ts](back/src/index.ts) : chargement de dotenv, installation des middlewares, montage des routeurs, connexion MongoDB, tentative d’initialisation du SuperAdmin, insertion conditionnelle du catalogue initial, puis écoute sur `PORT` (5000 par défaut).

### Organisation des dossiers

| Dossier/fichier | Responsabilité constatée |
|---|---|
| [`front/src/app/`](front/src/app/) | Déclaration des routes React dans [App.tsx](front/src/app/App.tsx). |
| [`front/src/pages/`](front/src/pages/) | Écrans Accueil, Catalogue, fiche produit, PC Builder, Panier, Auth, mot de passe oublié, Dashboard et Admin. |
| [`front/src/components/`](front/src/components/) | Coquille commune, cartes produit, logo et titres de sections. |
| [`front/src/store/`](front/src/store/) | État partagé du navigateur dans [AppContext.tsx](front/src/store/AppContext.tsx). |
| [`front/src/services/`](front/src/services/) | Clients HTTP pour l’authentification, la session, les produits, l’admin et l’analyse IA. |
| [`front/src/styles.css`](front/src/styles.css), [`front/src/branding.css`](front/src/branding.css) | Styles globaux, responsive et identité visuelle. |
| [`back/src/config/`](back/src/config/) | Connexion MongoDB, CORS, logs Pino et limiteur HTTP global. |
| [`back/src/middlewares/`](back/src/middlewares/) | Vérification JWT/roles, traitement d’erreurs, configuration Multer. |
| [`back/src/models/`](back/src/models/) | Schémas Mongoose pour utilisateurs, produits et jetons. |
| [`back/src/user-management/`](back/src/user-management/) | Routes et cas d’usage de compte, authentification et récupération du mot de passe. |
| [`back/src/products/`](back/src/products/) | Routeur de lecture du catalogue. |
| [`back/src/admin/`](back/src/admin/) | Résumé administratif protégé par rôle. |
| [`back/src/ai/`](back/src/ai/) | Route d’analyse et intégration Qwen. |
| [`back/src/services/`](back/src/services/) | Amorçage du SuperAdmin, catalogue initial et envoi de courriels. |
| `front/package.json`, `back/package.json` | Manifestes npm indépendants; aucun manifeste racine n’a été trouvé. |

### Communication et flux de données

- Au démarrage, `AppProvider` charge le catalogue et la session en parallèle avec `Promise.allSettled` ([AppContext.tsx](front/src/store/AppContext.tsx)).
- Le catalogue est exposé par `GET /api/products`; le serveur renvoie des DTO avec `id` correspondant au `productId` MongoDB ([productRouter.ts](back/src/products/productRouter.ts)).
- Les requêtes d’authentification, de session, d’administration et d’analyse incluent `credentials: 'include'` côté navigateur afin d’envoyer le cookie.
- L’API valide les composants fournis à Qwen en les résolvant dans MongoDB. Les identifiants invalides ou indisponibles sont rejetés.
- Les données de profil PC sont enregistrées dans le document utilisateur au moment de la requête d’analyse. Il n’existe pas de route distincte visible pour enregistrer explicitement le profil.
- Le panier ne passe pas par une API de commande : ses lignes (identifiant produit et quantité) sont sauvegardées dans `localStorage`, puis les produits sont rechargés depuis le catalogue actuel.

## 3. Technologies utilisées

### Langages et plateformes

- TypeScript sur le backend et le frontend; JSX via TSX sur l’interface.
- HTML et CSS pour l’application web.
- Node.js avec modules ES (`"type": "module"`).

Les manifestes ne déclarent pas de version minimale/maximale de Node.js ni de fichier de version de runtime dans le périmètre inspecté.

### Frameworks et bibliothèques

**Frontend** — voir [front/package.json](front/package.json) :

- React 18 et React DOM.
- React Router DOM 7 pour le routage.
- Vite 6 et `@vitejs/plugin-react`.
- `lucide-react` pour les icônes.
- CSS écrit dans le projet; aucune bibliothèque de composants ou d’état externe déclarée.

**Backend** — voir [back/package.json](back/package.json) :

- Express 4, Mongoose et MongoDB.
- `jsonwebtoken`, `bcrypt`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`.
- `zod` et `validator` pour une partie de la validation.
- `pino` / `pino-pretty` et Morgan pour les logs.
- Nodemailer pour l’envoi de courriels.
- TypeScript, `ts-node` et Nodemon pour développement/exécution.

Plusieurs dépendances du manifeste backend, notamment `bcryptjs`, `express-async-handler`, `moment`, `moment-timezone`, `node-cron` et `mongo`, n’ont pas été retrouvées dans les imports de `back/src` lors d’une recherche statique. Cela ne prouve pas qu’elles ne servent dans aucun script externe; leur utilité mérite une vérification avant toute suppression.

### APIs et services externes

- **MongoDB** : stockage des comptes, produits, profils et jetons de réinitialisation.
- **Qwen Model Studio** : endpoint compatible OpenAI hébergé dans la région Singapore. L’appel est construit avec `fetch` dans [qwenAnalysis.ts](back/src/ai/qwenAnalysis.ts); la clé reste côté backend.
- **Gmail** via Nodemailer : courriel de bienvenue et lien de réinitialisation dans [mailingService.ts](back/src/services/mailingService.ts).
- **Unsplash** : URLs d’images initiales codées dans [seedProducts.ts](back/src/services/seedProducts.ts).
- **Google Fonts** : Inter et JetBrains Mono importées dans [styles.css](front/src/styles.css).

Le fichier [back/.env.example](back/.env.example) documente les variables nécessaires. Les valeurs des fichiers `.env` réels n’ont pas été lues.

## 4. Fonctionnalités détaillées

### Catalogue et produits

- La page [Catalogue.tsx](front/src/pages/Catalogue.tsx) filtre localement par catégorie et recherche le nom/la marque; le tri proposé est par prix croissant ou décroissant.
- [ProductCard.tsx](front/src/components/ProductCard.tsx) affiche catégorie, marque, caractéristiques, prix et stock; l’ajout est désactivé si le stock est nul.
- [ProductDetail.tsx](front/src/pages/ProductDetail.tsx) cherche le produit par identifiant dans le catalogue déjà chargé, affiche ses champs et permet l’ajout au panier.
- Côté API, `GET /api/products` accepte `category` et `search`; la recherche est échappée avant la création d’une expression régulière. `GET /api/products/:productId` renvoie une fiche ou une réponse 404.
- [seedProducts.ts](back/src/services/seedProducts.ts) fournit neuf composants initiaux. Le seeding ne s’effectue que si la collection entière est vide; il ne complète pas une collection partiellement remplie.

### PC Builder et analyse IA

- [Builder.tsx](front/src/pages/Builder.tsx) propose un emplacement pour CPU, carte mère, GPU, RAM, stockage, alimentation et boîtier. Une sélection par catégorie est gardée dans l’état React.
- L’écran calcule le prix total et additionne les champs `wattage` disponibles; il ne compare pas ces valeurs à une alimentation ni aux exigences des autres composants.
- Un utilisateur connecté peut saisir usage, priorités et budget. L’analyse démarre après un délai de 750 ms lorsque le profil ou la sélection change; les requêtes précédentes sont annulées via `AbortController`.
- `POST /api/ai/pc-analysis` exige une session, limite les entrées, refuse les identifiants dupliqués, persiste le profil, récupère les produits MongoDB et envoie profil et caractéristiques à Qwen.
- La réponse Qwen est contrainte à une structure JSON (`summary`, `strengths`, `concerns`, `recommendations`) validée par Zod. Le code utilise un cache mémoire de cinq minutes, une déduplication des requêtes simultanées, un plafond de 500 entrées et un maximum de 1 200 tokens.
- L’accès au fournisseur est refusé si la clé, l’URL, le modèle ou le drapeau de confirmation du quota gratuit ne sont pas correctement configurés. L’URL est limitée à HTTPS et aux domaines Singapore prévus par le code.

### Panier

- [Cart.tsx](front/src/pages/Cart.tsx) affiche les quantités, le sous-total et les frais de livraison. Les frais sont de 25 DT pour un total inférieur ou égal à 2 000 DT, et gratuits au-delà.
- [AppContext.tsx](front/src/store/AppContext.tsx) stocke le panier visiteur sous `choostek-cart:guest` et les paniers connectés sous une clé associée à l’adresse email. À la connexion, les lignes visiteur et compte sont fusionnées.
- Les quantités sont bornées par le stock connu localement.
- L’utilisateur connecté peut poursuivre, mais l’interface indique explicitement que la validation des commandes n’est pas disponible. Aucun paiement, création de commande ou réservation de stock n’a été trouvé.

### Comptes, authentification et mots de passe

- Inscription via `POST /api/user/register`, avec validation des champs requis, vérification du format email, bcrypt et rôle par défaut `Customer`.
- Connexion via `POST /api/user/login`; la session est créée dans un cookie `HttpOnly` d’une durée d’un jour.
- `GET /api/user/me` renvoie le profil connecté; `POST /api/user/logout` efface le cookie.
- Les pages [Auth.tsx](front/src/pages/Auth.tsx) et [ForgotPassword.tsx](front/src/pages/ForgotPassword.tsx) assurent les formulaires d’authentification et de récupération.
- L’API permet aussi `PUT /api/user/change-password`, `POST /api/user/forget-password/getLink`, `GET /api/user/reset-password` et `POST /api/user/reset-password`. Le formulaire frontend soumet directement le jeton à la route POST.
- Les jetons de réinitialisation sont enregistrés dans MongoDB; leur schéma visible ne définit ni expiration TTL ni suppression après réinitialisation.

### Dashboard et administration

- `/dashboard` protège l’écran côté client et redirige l’utilisateur non connecté. Les compteurs de configurations et de commandes sont actuellement codés à zéro; aucun modèle ou endpoint de commandes/configurations sauvegardées n’a été observé.
- `/admin` est réservé aux rôles `SuperAdmin` et `DigitalTeam`. `GET /api/admin/summary` renvoie les nombres de clients, produits et produits avec stock inférieur ou égal à cinq. La page affiche aussi les produits à faible stock depuis le catalogue.
- La gestion des commandes est signalée comme non configurée. Aucun écran de création/modification de produits ni interface d’administration des utilisateurs n’est présent dans les pages inspectées.
- Une route de bascule d’état utilisateur existe (`PUT /api/user/handle-Account-Status`) avec contrôle de rôle, mais aucun appel frontend à cette route n’a été trouvé.

## 5. Analyse technique du code

### Fichiers et composants centraux

- [front/src/app/App.tsx](front/src/app/App.tsx) mappe les routes `/`, `/catalogue`, `/produit/:id`, `/pc-builder`, `/panier`, `/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/reset-password`, `/dashboard` et `/admin`.
- [front/src/store/AppContext.tsx](front/src/store/AppContext.tsx) centralise l’état global, le chargement initial, le panier et la session. Le catalogue et la session sont chargés en parallèle; les erreurs sont journalisées et certaines sont rendues dans l’interface.
- [back/src/index.ts](back/src/index.ts) configure Express et monte `/api/user`, `/api/products`, `/api/admin` et `/api/ai`.
- [back/src/models/ChoosTekUser.ts](back/src/models/ChoosTekUser.ts) contient les données de compte et les champs `pcUsage`, `pcPriorities`, `pcBudget`, `isEnabled` et `isArchived`.
- [back/src/models/Product.ts](back/src/models/Product.ts) définit l’identifiant stable `productId`, les catégories, prix, stock et caractéristiques optionnelles `wattage` et `socket`.
- [back/src/middlewares/verifyToken.ts](back/src/middlewares/verifyToken.ts) vérifie le JWT du cookie; [verifyRole.ts](back/src/middlewares/verifyRole.ts) contrôle les rôles.

### Contrats et réponses

La plupart des contrôleurs renvoient un objet JSON avec `success`, `status`, `message` et, en cas de succès, `data`. Les services frontend contrôlent `response.ok` et le champ `success`, puis lèvent une erreur à partir du message reçu. Les réponses et statuts ne sont toutefois pas parfaitement uniformes entre tous les cas d’usage.

### Gestion des erreurs

- Les routes produits, admin et analyse journalisent les erreurs serveur et renvoient des messages génériques.
- Le middleware [errorHandler.ts](back/src/middlewares/errorHandler.ts) journalise l’exception et renvoie un 500 générique.
- Les erreurs de Qwen ont une classe dédiée `QwenAnalysisError`, avec conversion en codes HTTP spécifiques.
- Plusieurs cas d’usage d’authentification utilisent plutôt `console.*`, parfois avec des détails qui ne devraient pas être journalisés (voir sécurité).
- `bootstrapServer()` n’a pas de gestion globale explicite d’échec autour de la connexion MongoDB et des tâches d’amorçage. `initializeSuperAdmin()` absorbe ses propres erreurs, ce qui peut laisser le serveur poursuivre sans compte admin créé.

### Points d’attention techniques établis par le code

- Le middleware `uploadImage.ts` et le modèle `registerTokenSchema.ts` ne sont pas référencés par les routeurs ou services consultés; leur rôle paraît non raccordé au parcours courant.
- Le README backend décrit une installation à la racine, mais les manifestes npm sont séparés dans `front/` et `back/`; aucun `package.json` racine n’a été trouvé. Le mode opératoire de lancement doit donc être clarifié.
- `SMTP_HOST` figure dans l’exemple de configuration mais le transporteur utilise `service: "gmail"` et les identifiants `MAIL_USER` / `MAIL_PASSWORD`; le champ `SMTP_HOST` n’est pas consommé par le code actuel.
- Les fichiers `front/vite.config.js` et `front/vite.config.d.ts` existent à côté de `vite.config.ts`; leur statut généré ou leur nécessité n’a pas été établi.

## 6. Installation et exécution

### Prérequis déduits des fichiers

- Node.js et npm.
- MongoDB accessible avec une base `choostek`.
- Pour l’email : compte/identifiants utilisables par le transport Gmail configuré.
- Pour l’analyse : clé Qwen Singapore, URL compatible, modèle disponible et confirmation explicite de la politique « Free Quota Only ».

Les versions de Node.js/npm compatibles ne sont pas fixées par `engines`, `.nvmrc` ou un fichier équivalent identifié.

### Installation

Les deux applications ont leur propre manifeste et leur propre `package-lock.json`; installer séparément :

```powershell
cd back
npm install

cd ..\front
npm install
```

Le rapport ne lit pas les valeurs de `.env` / `.env.local`. Le modèle de variables côté backend est dans [back/.env.example](back/.env.example). La configuration réelle doit inclure, selon les fonctionnalités activées, `MONGO_URI`, `PORT`, `JWT_SECRET`, `CORS_ORIGIN`, `FRONTEND_URL`, `MAIL_USER`, `MAIL_PASSWORD`, `QWEN_API_KEY`, `QWEN_BASE_URL`, `QWEN_MODEL` et `QWEN_FREE_QUOTA_ONLY_CONFIRMED`.

`dotenv` charge `.env.local` puis `.env` dans [back/src/index.ts](back/src/index.ts); les chemins sont relatifs au répertoire courant de lancement. Ne pas renseigner de vrais secrets dans `.env.example` ni dans le dépôt.

### Commandes

```powershell
# Backend, depuis back/
npm run dev       # Nodemon + ts-node/esm via nodemon.json
npm run build     # tsc
npm start         # compile puis lance dist/index.js

# Frontend, depuis front/
npm run dev       # serveur Vite
npm run build     # tsc -b puis vite build
npm run preview   # prévisualisation du build Vite
```

Le frontend utilise `VITE_API_URL` si elle est définie, sinon `http://localhost:5000/api` ([services frontend](front/src/services/)).

## 7. État actuel du projet

### Fonctionnalités implémentées et vérifiées statiquement

- SPA avec navigation et écrans catalogue, fiche produit, PC Builder, panier, authentification, dashboard et résumé admin.
- API de lecture produits, gestion de compte/session, résumé admin et analyse Qwen.
- Schémas MongoDB de produits, utilisateurs et jetons de reset.
- Panier persistant dans le stockage local du navigateur.
- Contrôles de rôles, limites de débit et validations d’entrée sur plusieurs routes.

### Fonctionnalités incomplètes ou absentes du code observé

- Finalisation de commande, paiement, facturation et suivi de commande.
- Sauvegarde/consultation réelle de configurations PC et d’historique de commandes.
- Moteur local de compatibilité matérielle; la somme de puissance affichée ne constitue pas une vérification.
- Gestion CRUD du catalogue et interface d’administration des utilisateurs.
- Aucun endpoint d’upload n’est monté malgré l’existence d’un middleware Multer.
- Aucune suite de tests automatisés ou script `test` n’a été trouvé dans les manifestes ou parmi les fichiers `*.test.*` / `*.spec.*`.

### Validation effectuée

- `front`: `npm run build` **réussi** — TypeScript/Vite ont produit le bundle de production.
- `back`: `npm run build` **réussi** — `tsc` s’est terminé sans erreur.
- Aucun démarrage avec MongoDB, SMTP ou Qwen n’a été réalisé; les intégrations externes et les parcours d’exécution réels restent donc non vérifiés.

### Problèmes et risques constatables

- Les fonctions de commande et de configuration sauvegardée sont explicitement absentes ou représentées par des placeholders.
- Les écrans annoncent une compatibilité vérifiée, mais aucune règle de compatibilité déterministe n’a été trouvée.
- Le catalogue initial est statique et inséré seulement dans une collection vide; il n’existe pas de mécanisme visible de synchronisation des prix ou stocks avec un fournisseur.
- Le changement de mot de passe et la réinitialisation ne révoquent pas les JWT déjà émis. Le jeton reset n’a pas d’expiration ou d’usage unique visible.
- Le démarrage et le compte SuperAdmin dépendent fortement des variables d’environnement et de la disponibilité de MongoDB; les scénarios réels n’ont pas été exécutés.

## 8. Améliorations possibles

### Sécurité et robustesse

1. **Supprimer les secrets des logs.** [login.ts](back/src/user-management/useCases/login/login.ts) journalise le JWT généré et le transmet au log; [changePassword.ts](back/src/user-management/useCases/changePassword/changePassword.ts) journalise le hash du nouveau mot de passe et des données de validation. Remplacer ces sorties par des événements expurgés.
2. **Uniformiser la gestion d’identité.** Normaliser l’email à la connexion comme à l’inscription et répondre de façon cohérente sans révéler si un compte existe lors du reset de mot de passe.
3. **Rendre les jetons reset temporaires et à usage unique.** Ajouter une expiration TTL MongoDB, invalider le jeton après succès et envisager de révoquer les sessions existantes après changement/reset.
4. **Réduire l’exposition des tokens.** L’inscription place le JWT dans un cookie `HttpOnly` mais le renvoie également dans le JSON. Le frontend n’en a pas besoin; éviter de l’inclure dans la réponse.
5. **Valider les secrets et la configuration au démarrage.** Vérifier explicitement `JWT_SECRET`, les champs du SuperAdmin, MongoDB, le courrier et les paramètres Qwen; échouer clairement lorsque des paramètres requis manquent.
6. **Renforcer les limites opérationnelles.** Pour un déploiement multi-instance, remplacer le stockage mémoire des limites de débit par un store partagé; définir aussi une politique de logs, de rotation et de rétention.
7. Ajouter des tests ciblés pour les routes auth, permissions, stock/panier, reset des mots de passe, catalogue, et validation/caching Qwen.

### Fonctionnel et architecture

- Implémenter une validation de compatibilité explicite, fondée sur des attributs structurés (socket CPU/carte mère, génération mémoire, dimensions, connectique et consommation), plutôt que sur une promesse uniquement visuelle ou un avis généré.
- Créer des modèles et endpoints de commandes, réservations de stock et configurations sauvegardées; rendre les écrans Dashboard/Admin réels.
- Séparer les DTO et schémas de validation API dans des modules réutilisables; harmoniser les formats d’erreur et codes HTTP.
- Clarifier l’organisation d’installation à deux applications, documenter précisément les variables, les ports, les versions Node et le fonctionnement local/prod.
- Vérifier les dépendances non utilisées, supprimer seulement après confirmation, et déplacer les paquets de types dans `devDependencies` lorsqu’ils sont effectivement nécessaires.
- Définir une stratégie de migrations/initialisation de données plutôt qu’un seul seeding « collection vide ».
- Ajouter un pipeline automatisé build + tests, vérification des dépendances et contrôle de secrets.

## Éléments non vérifiés

- Le contenu des fichiers `.env` et `.env.local`, ainsi que les secrets ou valeurs d’exploitation qu’ils contiennent.
- L’accès réel à MongoDB, aux identifiants Gmail et au compte/modèle Qwen.
- La disponibilité commerciale des produits, l’exactitude des spécifications/prix et les garanties annoncées dans l’interface.
- Le fonctionnement visuel dans un navigateur, l’expérience responsive réelle et les intégrations avec un éventuel déploiement hébergé.
- L’éventuelle utilisation des middlewares/modèles non référencés par des scripts, outils externes ou fichiers hors du code applicatif examiné.
