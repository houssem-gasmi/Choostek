# ChoosTek

ChoosTek is a Tunisian PC-components storefront and PC builder. Customers can browse
the MongoDB-backed catalogue, assemble a component list, keep a cart in the browser,
and request a profile-aware PC analysis from Gemini. The frontend and backend are
separate TypeScript applications in this repository.

## Features

- Component catalogue with category filters, search, product details, stock, and DT prices.
- PC Builder with one component slot per category, saved usage/priorities/budget, and AI analysis.
- Account registration, login, logout, current-session lookup, password changes, and password reset.
- Guest and signed-in carts stored separately in `localStorage`; a guest cart is merged on login.
- Admin summary for customer/product counts and low-stock products.

The starter catalogue is demonstration data: prices and stock counts are indicative, and
images are illustrative rather than product photography. Replace them with verified offers
before using the site for sales. Order checkout and saved-build history are UI placeholders;
the backend does not currently provide order processing.

## Application structure

```text
choostek/
|-- back/
|   |-- src/
|   |   |-- admin/                 Admin-only summary route
|   |   |-- ai/                    PC-analysis route and Gemini integration
|   |   |-- config/                MongoDB, CORS, logging, and rate-limit setup
|   |   |-- middlewares/           JWT, role, upload, and error handling
|   |   |-- models/                Mongoose user, product, and reset-token schemas
|   |   |-- products/              Catalogue API
|   |   |-- services/              Email delivery and demonstration catalogue seeding
|   |   |-- user-management/       Authentication, profile, and password routes
|   |   |-- index.ts               API entry point and application bootstrap
|   |-- .env.example               Backend environment-variable template
|   `-- package.json               Backend scripts and dependencies
|-- front/
|   |-- src/
|   |   |-- app/                   Route table
|   |   |-- components/            Shared navigation and product UI
|   |   |-- pages/                 Home, catalogue, builder, account, and admin screens
|   |   |-- services/              Typed HTTP clients for backend endpoints
|   |   |-- store/                 Shared React state and browser cart persistence
|   |   |-- types.ts               Frontend product, cart, and build types
|   |   |-- styles.css             Main responsive application styles
|   |   `-- branding.css           ChoosTek brand styles
|   `-- package.json               Frontend scripts and dependencies
`-- README.md
```

## Main request flows

### Catalogue and PC Builder

1. `AppProvider` loads products from `GET /api/products` and restores the current session.
2. Catalogue and Builder pages read products from that shared state.
3. Builder keeps one selected item per component category and sends only component IDs plus
   the profile (usage, priorities, and budget) to `POST /api/ai/pc-analysis`.
4. The backend validates the request, saves the profile on the signed-in user, and resolves
   the selected IDs against MongoDB before asking Gemini for an analysis.
5. Gemini output is parsed and validated against the backend Zod schema before it is returned.

The analysis response has exactly these fields:

```json
{
  "summary": "string",
  "strengths": ["string"],
  "concerns": ["string"],
  "recommendations": ["string"]
}
```

The model is instructed to write the values in Tunisian Arabic using Latin characters.
The JSON keys remain English so the existing frontend contract stays stable.

### Accounts and authorization

The backend sets the signed-in session in an HTTP-only `token` cookie. Protected routes use
`verifyToken`; admin operations additionally use `verifyRole`. The Admin page's role check
only controls frontend navigation and is not a substitute for backend authorization.

The backend no longer creates a SuperAdmin during startup. Admin accounts must already be
provisioned in MongoDB through a trusted administrative process. Removing the startup seed
does not remove the admin role or the protected admin routes.

### Cart

The cart is browser-side state, persisted under a guest key or an account-specific key.
When a user signs in, the guest and account carts are merged by product ID. Checkout is not
implemented yet.

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/user/register` | Register a customer |
| `POST` | `/api/user/login` | Sign in and set the session cookie |
| `POST` | `/api/user/logout` | Clear the session cookie |
| `GET` | `/api/user/me` | Read the current signed-in user |
| `PUT` | `/api/user/change-password` | Change the signed-in user's password |
| `GET`, `POST` | `/api/user/reset-password` | Validate a reset link and update a password |
| `GET` | `/api/products` | List/search/filter products |
| `GET` | `/api/products/:productId` | Read one product |
| `GET` | `/api/admin/summary` | Read admin counts and low-stock count |
| `POST` | `/api/ai/pc-analysis` | Analyze selected components and profile with Gemini |

Some account-management endpoints are role-protected. See
`back/src/user-management/userManagementRouter.ts` for the complete route registration.

## Requirements

- Node.js 20 or newer.
- MongoDB, local or hosted.
- A Gemini API key for PC analysis.
- Gmail SMTP credentials if password-reset and welcome emails are required.

## Local setup

### Backend

In PowerShell:

```powershell
cd back
npm install
Copy-Item .env.example .env
```

Fill in the backend `.env` file:

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Signs and verifies session cookies |
| `GEMINI_API_KEY` | For PC analysis | Gemini API key; backend only |
| `PORT` | No | API port; defaults to `5000` |
| `CORS_ORIGIN` | No | Comma-separated allowed browser origins |
| `FRONTEND_URL` | For reset links | Frontend origin used in password-reset emails |
| `MAIL_USER` | For email | Gmail sender account |
| `MAIL_PASSWORD` | For email | Gmail app password |

Keep `.env` out of Git and never put `GEMINI_API_KEY` in frontend configuration. The backend
loads `.env.local` and `.env` relative to the `back` directory. Startup connects to MongoDB
and inserts any missing demonstration catalogue records without replacing existing
product details. Known seed records are marked as demo data in the API response.

Run the backend in development:

```powershell
npm run dev
```

Build and run the compiled backend:

```powershell
npm run build
npm start
```

### Frontend

In a second terminal:

```powershell
cd front
npm install
npm run dev
```

The default API base URL is `http://localhost:5000/api`. To use another backend URL, define
`VITE_API_URL` in the frontend's local environment (for example
`http://localhost:5000/api`). Frontend environment variables are public; do not put secrets
there.

Build the frontend:

```powershell
npm run build
```

## Gemini PC analysis

The backend calls the Gemini `generateContent` endpoint using native Node.js `fetch`.
`GEMINI_API_KEY` is sent only from the backend. The analysis service:

- includes the selected MongoDB product data and saved profile in the request;
- asks for Tunisian Latin-script output while keeping the JSON keys stable;
- validates generated JSON with Zod before returning it;
- uses a five-minute in-memory cache and deduplicates identical in-flight requests;
- aborts requests after 30 seconds and limits output size;
- enforces per-user request limits on the route.

Gemini-generated compatibility statements should be treated as recommendations unless the
provided product specifications are sufficient to verify them.

## Useful commands

| Working directory | Command | Description |
| --- | --- | --- |
| `back` | `npm run dev` | Run backend with nodemon |
| `back` | `npm run build` | Type-check and compile backend |
| `back` | `npm start` | Compile and run backend |
| `front` | `npm run dev` | Run Vite development server |
| `front` | `npm run build` | Type-check and build frontend |
| `front` | `npm run preview` | Preview the production frontend build |

The project currently defines build scripts but no automated test script.
