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

3. **Install backend dependencies:**

    ```bash
    cd back
    npm install
    ```

  4. **Open the `.env` file:**

    Copy `.env.example` to `.env` in the `back` directory if needed, then configure:

    ```plaintext
    MONGO_URI=<Your MongoDB URI>
    PORT=5000
    JWT_SECRET=<Your JWT Secret Key>
    MAIL_USER=<Your Email Address>
    MAIL_PASSWORD=<Your Email Password>
    SMTP_HOST=smtp.gmail.com
    CORS_ORIGIN=http://localhost:5173
    HF_TOKEN=<Hugging Face token with Inference Providers permission>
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

    ### Qwen PC analysis via Hugging Face

    Set `HF_TOKEN` in the ignored `back/.env` file. Use an active Hugging Face user
    access token (normally prefixed `hf_`) with **Make calls to Inference Providers**
    permission. The backend resolves these env files relative to its own directory,
    regardless of the launch working directory. Never put the token in a frontend
    environment variable or send it to the browser. The backend calls the
    official `https://router.huggingface.co/v1/chat/completions` endpoint using
    `Qwen/Qwen2.5-72B-Instruct:deepinfra`.

    `POST /api/ai/pc-analysis` is authenticated, saves the user's usage, priorities,
    and budget, resolves selected components and in-stock alternatives from MongoDB,
    and sends that product data to Qwen. The provider token stays exclusively in the
    backend. Model output is validated against the existing Zod response schema;
    verified socket or power-capacity conflicts are distinguished from AI-generated
    concerns that still need checking.

    The API retains per-account rate limits, a five-minute result cache, in-flight
    request deduplication, a 30-second timeout, and a 1,200-token output cap. The PC
    Builder automatically refreshes analysis after profile or component changes.