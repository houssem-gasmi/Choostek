# ChoosTek API

ChoosTek API provides authentication, account management, and password reset services for the ChoosTek PC Builder platform.
## Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB
- **Authentication**: JWT (JSON Web Tokens)
- **Email Service**: Mailjet transactional email API over HTTPS
- **Error Handling**: Centralized error handler to capture and manage errors.
- **Rate Limiting**: Custom rate limiter to prevent brute force attacks.
## Getting Started

To get a local copy up and running, follow these simple steps:

### Prerequisites

Make sure you have the following installed:

- Node.js
- MongoDB (if you're using a local instance)
- A code editor like VSCode

### Installation

1. **Clone the repository:**

    ```bash
    git clone <your-choostek-repository-url>
    ```

2. **Navigate to the project directory:**

    ```bash
    cd choostek
    ```

3. **Install backend dependencies:**

    ```bash
    cd back
    npm install
    ```

  4. **Open the `.env` file:**

    Copy `.env.example` to `.env` in the `back` directory if needed, then configure:

    ```plaintext
    MONGODB_URI=mongodb://127.0.0.1:27017/choostek
    PORT=5000
    JWT_SECRET=<Your JWT Secret Key>
    MAILJET_API_KEY=<Your Mailjet API key>
    MAILJET_API_SECRET=<Your Mailjet API secret>
    EMAIL_FROM=ChoosTek <houssemgasmi693@gmail.com>
    FRONTEND_URL=http://localhost:5173
    CORS_ORIGIN=http://localhost:5173
    GEMINI_API_KEY=<Google Gemini API key>
    ```

    - Keep the existing local database name to continue using its data. In production, set `MONGODB_URI` to your Atlas connection string in Render's Environment settings.
    - Set `FRONTEND_URL` to `https://choostek-frontend.onrender.com` in Render so password-reset emails link to the deployed frontend. Production rejects localhost and non-HTTPS reset URLs.
    - Configure `MAILJET_API_KEY`, `MAILJET_API_SECRET`, and `EMAIL_FROM` locally and in the backend service's Render Environment settings. The sender address must be validated and active in Mailjet.
    - Email delivery uses Mailjet's HTTPS API, so it does not rely on outbound SMTP ports blocked on Render Free.
    - Login requires a six-digit email verification code; codes expire after 10 minutes and allow up to five attempts.
    - New accounts also receive a welcome email with a verification code and cannot sign in until they verify the email.
    5. **Run the application:**

    ```bash
    npm start
    ```

    This will start the server on port `5000` (or the port you defined in your `.env` file).

    ### Product catalogue

    The API reads catalogue records from MongoDB's `products` collection. At startup,
    the backend inserts any missing demo catalogue entries without replacing existing
    product details. These records have indicative prices/stock and illustrative images;
    replace them with verified offers before using the site for sales.

    - `GET /api/products` returns the catalogue.
    - `GET /api/products/:productId` returns one product by its stable `productId`.

    Product documents use `productId`, `name`, `brand`, `category`, `price`, `stock`,
    `specs`, and `image`; `wattage`, `socket`, and the `isDemo` display flag are optional.
    Categories are `CPU`,
    `GPU`, `Carte mère`, `RAM`, `Stockage`, `Alimentation`, and `Boîtier`.

    ### Orders and reports

    Signed-in customers can create cash-on-delivery orders with `POST /api/orders`; prices,
    totals, and stock are validated by the backend. Customers can read their own orders at
    `GET /api/orders/mine`. DigitalTeam reviews all orders at `GET /api/admin/orders` and
    updates their workflow status through `PATCH /api/admin/orders/:orderId/status`.
    Cancelled orders return reserved quantities to inventory.

    `POST /api/reports` stores a report from a visitor or signed-in user. For signed-in
    users, the backend uses the account's name, email, and phone number rather than trusting
    contact details sent by the browser. DigitalTeam reads the report inbox at
    `GET /api/reports` and updates report status through `PATCH /api/reports/:reportId/status`.

    ### Administrator role

    `DigitalTeam` is the only active administrator role. During startup, existing
    `SuperAdmin` accounts and their signed-in tokens are mapped to `DigitalTeam`; no new
    administrator account is created automatically.

    ### PC analysis with Gemini

    Set `GEMINI_API_KEY` in the ignored `back/.env` file. Keep this key in the
    backend only; never put it in a frontend environment variable or send it to the
    browser. The backend uses native `fetch` with the official Gemini
    `generateContent` API and the stable `gemini-3.5-flash-lite` model. Environment
    files are resolved relative to the backend directory, regardless of the launch
    directory.

    `POST /api/ai/pc-analysis` is authenticated, saves the user's usage, priorities,
    and budget, resolves selected components from MongoDB, and sends the profile and
    component data to Gemini. Gemini generates the analysis; its output is validated
    against the existing Zod response schema before it is returned to the frontend.

    The API retains per-account rate limits, a five-minute result cache, in-flight
    request deduplication, a 30-second timeout, and a 1,200-token output cap. The PC
    Builder automatically refreshes analysis after profile or component changes.