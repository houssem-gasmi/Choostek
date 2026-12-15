# ChoosTek

ChoosTek is a Tunisian PC-components storefront and PC builder. Customers can browse
the MongoDB-backed catalogue, assemble a component list, keep a cart in the browser,
and request a profile-aware PC analysis from Gemini. The frontend and backend are
separate TypeScript applications in this repository.

## Application Screenshots

### Home & Product Catalog
<p align="center">
  <img src="./home.png" width="48%" />
  <img src="./catalog.png" width="48%" />
</p>

### Authentication
<p align="center">
  <img src="./login.png" width="48%" />
  <img src="./auth.png" width="48%" />
</p>

### AI Features
<p align="center">
  <img src="./ai.png" width="48%" />
  <img src="./ai%202.png" width="48%" />
</p>

### Admin Dashboard
<p align="center">
  <img src="./admin.png" width="48%" />
  <img src="./admin2.png" width="48%" />
</p>

---



## Features

- Component catalogue with category filters, search, product details, stock, and DT prices.
- PC Builder with one component slot per category, saved usage/priorities/budget, and AI analysis.
- Account registration, login, logout, current-session lookup, password changes, and password reset.
- Guest and signed-in carts stored separately in `localStorage`; a guest cart is merged on login.
- Cash-on-delivery checkout with server-side price/stock validation and order history.
- User reports with required callback phone numbers and a DigitalTeam inbox.
- DigitalTeam dashboard for product inventory, orders, support reports, and stock alerts.

The starter catalogue is demonstration data: prices and stock counts are indicative, and
images are illustrative rather than product photography. Replace them with verified offers
before using the site for sales. Checkout records orders for cash-on-delivery processing;
there is no online payment provider. Saved-build history remains a UI placeholder.

## Application structure

```text
choostek/
|-- back/
|   |-- src/
|   |   |-- admin/                 DigitalTeam summary, product, and order routes
|   |   |-- ai/                    PC-analysis route and Gemini integration
|   |   |-- config/                MongoDB, CORS, logging, and rate-limit setup
|   |   |-- middlewares/           JWT, role, upload, and error handling
|   |   |-- models/                User, product, order, report, and reset-token schemas
|   |   |-- orders/                Customer checkout and order-history API
|   |   |-- products/              Public catalogue API
|   |   |-- reports/               User reports and DigitalTeam inbox API
|   |   |-- services/              Email delivery, catalogue seeding, and role migration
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
Password sign-in sends a six-digit email code; it expires after 10 minutes and allows up to
five attempts. Configure `MAIL_USER` and `MAIL_PASSWORD` for this flow. The session cookie is
issued only after the code is verified. New registrations receive a welcome email with a
verification code and must verify it before their first session is created.

DigitalTeam is the only administrator role. On startup, existing accounts with the retired
SuperAdmin role are migrated to DigitalTeam; no administrator account is created automatically.
New DigitalTeam accounts must be provisioned through a trusted administrative process.

### Cart

The cart is browser-side state, persisted under a guest key or an account-specific key.
When a user signs in, the guest and account carts are merged by product ID. Signed-in users
can submit a delivery address and place a cash-on-delivery order. The backend recalculates
prices, checks and reserves stock, and returns a confirmation reference. DigitalTeam can
advance order status; cancellation restores reserved stock. Orders are not charged online.

### User reports

Visitors and signed-in customers can submit a report. A phone number is required; signed-in
users receive the number from their account profile and cannot edit it in the report form.
Reports are stored in MongoDB and appear in the DigitalTeam dashboard, where their status
can be updated.

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/user/register` | Register a customer |
| `POST` | `/api/user/register/verify-email` | Verify a new customer's email and create their session |
| `POST` | `/api/user/login` | Validate credentials and send a sign-in code |
| `POST` | `/api/user/login/verify-otp` | Verify the emailed sign-in code and set the session cookie |
| `POST` | `/api/user/logout` | Clear the session cookie |
| `GET` | `/api/user/me` | Read the current signed-in user |
| `PUT` | `/api/user/change-password` | Change the signed-in user's password |
| `GET`, `POST` | `/api/user/reset-password` | Validate a reset link and update a password |
| `GET` | `/api/products` | List/search/filter products |
| `GET` | `/api/products/:productId` | Read one product |
| `POST` | `/api/orders` | Place an authenticated cash-on-delivery order |
| `GET` | `/api/orders/mine` | Read the signed-in user's orders |
| `POST` | `/api/reports` | Submit a user or guest report |
| `GET` | `/api/reports` | Read the DigitalTeam report inbox |
| `GET` | `/api/admin/summary` | Read DigitalTeam metrics |
| `POST`, `PATCH`, `DELETE` | `/api/admin/products` | Manage catalogue products (DigitalTeam) |
| `GET` | `/api/admin/orders` | Read all orders (DigitalTeam) |
| `PATCH` | `/api/admin/orders/:orderId/status` | Advance/cancel an order (DigitalTeam) |
| `POST` | `/api/ai/pc-analysis` | Analyze selected components and profile with Gemini |

Some account-management endpoints are role-protected. See
`back/src/user-management/userManagementRouter.ts` for the complete route registration.

## Requirements

- Node.js 20 or newer.
- MongoDB, local or hosted.
- A Gemini API key for PC analysis.
- Mailjet API credentials and a validated sender for verification and password-reset emails.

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
| `MONGODB_URI` | For hosted DB | MongoDB connection string; defaults to local MongoDB in development |
| `JWT_SECRET` | Yes | Signs and verifies session cookies |
| `GEMINI_API_KEY` | For PC analysis | Gemini API key; backend only |
| `PORT` | No | API port; defaults to `5000` |
| `CORS_ORIGIN` | No | Comma-separated allowed browser origins |
| `FRONTEND_URL` | For reset links | Frontend origin used in password-reset emails |
| `MAILJET_API_KEY` | For email delivery | Mailjet API key; backend only |
| `MAILJET_API_SECRET` | For email delivery | Mailjet API secret; backend only |
| `EMAIL_FROM` | For email delivery | Validated Mailjet sender address |

Keep `.env` out of Git and never put database credentials or `GEMINI_API_KEY` in frontend
configuration. The backend loads `.env.local` and `.env` relative to the `back` directory.
Locally, use `MONGODB_URI` for the same database name as your existing local data; otherwise
the development fallback is `mongodb://127.0.0.1:27017/choostek`. In production, set
`MONGODB_URI` (Atlas connection string), `FRONTEND_URL=https://choostek-frontend.onrender.com`,
and `NODE_ENV=production` in the hosting environment. `FRONTEND_URL` must be the deployed
frontend's HTTPS origin so reset emails do not point to localhost.
Startup connects to MongoDB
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
`VITE_API_URL` in the frontend environment (for example `https://<backend-service>/api` in
Render). The frontend normalizes this value so the `/api` prefix appears exactly once.
Set the variable on the Render frontend service and redeploy so it is included in the build.
Frontend environment variables are public; do not put secrets there.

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
