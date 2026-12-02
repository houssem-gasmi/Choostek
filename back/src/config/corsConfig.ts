import cors from "cors";

export const corsConfigFactory = () => {
  const configuredOrigins = process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean) ?? [];
  const origins = configuredOrigins.length > 0
    ? configuredOrigins
    : ["http://localhost:5173", "http://localhost:3000", "http://localhost:3001"];
  return cors({
    origin: origins,
    credentials: true,
  });
};
