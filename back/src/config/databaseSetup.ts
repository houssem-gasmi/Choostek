import mongoose from "mongoose";
import { logger } from "./loggerSetup.js";

// Connect before the API starts so route handlers do not run without the database.
export const connectToDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI
    || (process.env.NODE_ENV === "production" ? undefined : "mongodb://127.0.0.1:27017/choostek");
  if (!mongoUri) throw new Error("MONGODB_URI is not defined in the backend environment.");
  await mongoose.connect(mongoUri);
};

mongoose.connection.on("connected", () => {
  logger.info("Connected to MongoDB database!");
});

mongoose.connection.on("error", err => {
  logger.fatal(`Failed to connect to MongoDB database: ${err}`);
});
