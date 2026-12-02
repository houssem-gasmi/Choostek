# ChoosTek API

ChoosTek API provides authentication, account management, and password reset services for the ChoosTek PC Builder platform.
## Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB
- **Authentication**: JWT (JSON Web Tokens)
- **Email Service**: SMTP (Gmail integration for sending reset password links)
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

3. **Install dependencies:**

    ```bash
    npm install
    ```


  4. **Open the `.env` file:**

    Open the `.env` file in the root directory of the project (if it doesn't exist, create one) and add the following variables:

    ```plaintext
    MONGO_URI=<Your MongoDB URI>
    PORT=5000
    JWT_SECRET=<Your JWT Secret Key>
    MAIL_USER=<Your Email Address>
    MAIL_PASSWORD=<Your Email Password>
    SMTP_HOST=smtp.gmail.com
    CORS_ORIGIN=http://localhost:3000
    ```

    - Replace `<Your MongoDB URI>` with your MongoDB connection string.
    5. **Run the application:**

    ```bash
    npm start
    ```

    This will start the server on port `5000` (or the port you defined in your `.env` file).

    ### Product catalogue

    The API reads catalogue records from MongoDB's `products` collection. On the first
    startup with an empty collection, the backend inserts the starter catalogue once.
    After that, MongoDB is the source of truth; changes made to product documents are
    returned by the catalogue and PC Builder APIs.

    - `GET /api/products` returns the catalogue.
    - `GET /api/products/:productId` returns one product by its stable `productId`.

    Product documents use `productId`, `name`, `brand`, `category`, `price`, `stock`,
    `specs`, and `image`; `wattage` and `socket` are optional. Categories are `CPU`,
    `GPU`, `Carte mère`, `RAM`, `Stockage`, `Alimentation`, and `Boîtier`.

    ### Qwen PC analysis

    Set `QWEN_API_KEY`, `QWEN_BASE_URL`, and `QWEN_MODEL` in the ignored backend
    `.env.local` file. The default Singapore model is `qwen4-max`; use a Singapore
    Model Studio key and the compatible-mode endpoint for your account.
    `POST /api/ai/pc-analysis` is authenticated, stores the current user's free-form
    PC usage, priorities, and budget in MongoDB, resolves component IDs from the
    MongoDB catalogue, and sends the actual profile and product data to Qwen. The
    browser never receives provider credentials.

    Model Studio switches to pay-as-you-go when a free quota is exhausted unless
    **Free Quota Only** is enabled for the selected model in the Singapore console.
    Enable that provider-side safeguard first, then set
    `QWEN_FREE_QUOTA_ONLY_CONFIRMED=true` in `.env.local` to allow uncached requests.
    The backend rejects requests unless this explicit confirmation is set. The API
    also applies per-account limits, a five-minute result cache, in-flight request
    deduplication, and a 1,200-token output cap. The PC Builder automatically
    refreshes analysis after profile or component changes.