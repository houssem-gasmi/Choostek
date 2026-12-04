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


const __dirname = dirname(fileURLToPath(import.meta.url)); // get the current directory name (esm compatible)
// Resolve backend env files from this module so startup does not depend on the caller's working directory.
dotenv.config({
  path: [
    path.resolve(__dirname, "..", ".env.local"),
    path.resolve(__dirname, "..", ".env"),
  ],
});

const app = express();

app.use(rateLimiterFactory());
app.use(corsConfigFactory());
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: false }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (_, res) => res.send("Hello World!"));
app.use("/api/user", userManagementRouter);
app.use("/api/products", productRouter);
app.use("/api/admin", adminRouter);
app.use("/api/ai", aiRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/reports", reportsRouter);


app.use(GlobalErrorHandler);

// bootstrap and start the server
const bootstrapServer = async () => {
  await connectToDatabase();
  await migrateLegacyAdminRole();
  // Seed starter products only when the MongoDB catalogue is empty.
  await seedProducts();

  const port = Number(process.env.PORT || 5000);
  app.listen(port, () => {
    logger.info(`ChoosTek API is running on port ${port}`);
  });
};

bootstrapServer();
