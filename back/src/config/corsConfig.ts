
import cors from "cors";

export const corsConfigFactory = () => {
  const configuredOrigins = process.env.CORS_ORIGIN
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) ?? [];

  const origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:3001",
    "https://choostek-frontend.onrender.com",
    ...configuredOrigins,
  ];

  return cors({
    origin: origins,
    credentials: true,
  });
};
