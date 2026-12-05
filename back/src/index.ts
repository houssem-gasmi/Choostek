// Backend entry point: load local configuration, register middleware/routes, then start MongoDB and Express.

import dotenv from "dotenv";
import path from "path";
import morgan from "morgan";
import helmet from "helmet";
import express from "express";
import { dirname } from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";

import { logger } from "./config/loggerSetup.js";
import { corsConfigFactory } from "./config/corsConfig.js";
import { connectToDatabase } from "./config/databaseSetup.js";
import { seedProducts } from "./services/seedProducts.js";
import { migrateLegacyAdminRole } from "./services/migrateLegacyAdminRole.js";
import { GlobalErrorHandler } from "./middlewares/errorHandler.js";
import { rateLimiterFactory } from "./config/rateLimiterConfig.js";

import { userManagementRouter } from "./user-management/userManagementRouter.js";
import { productRouter } from "./products/productRouter.js";
import { adminRouter } from "./admin/adminRouter.js";
import { aiRouter } from "./ai/aiRouter.js";
import { ordersRouter } from "./orders/ordersRouter.js";
import { reportsRouter } from "./reports/reportsRouter.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load environment variables
dotenv.config({
  path: [
    path.resolve(__dirname, "..", ".env.local"),
    path.resolve(__dirname, "..", ".env"),
  ],
});

const app = express();

// CORS must be registered before other middleware
app.use(corsConfigFactory());

// Rate limiter
app.use(rateLimiterFactory());

// Security and logging middleware
app.use(helmet());
app.use(morgan("dev"));

// Body parsers
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: false }));

// Static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Health check
app.get("/", (_, res) => {
  res.send("ChoosTek API is running!");
});

// API routes
app.use("/api/user", userManagementRouter);
app.use("/api/products", productRouter);
app.use("/api/admin", adminRouter);
app.use("/api/ai", aiRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/reports", reportsRouter);

// Global error handler
app.use(GlobalErrorHandler);

// Start server
const bootstrapServer = async () => {
  try {
    await connectToDatabase();
    await migrateLegacyAdminRole();
    await seedProducts();

    const port = Number(process.env.PORT || 5000);

    app.listen(port, () => {
      logger.info(`ChoosTek API is running on port ${port}`);
    });
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
};

bootstrapServer();
