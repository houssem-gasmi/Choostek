import cors from "cors";

// Allow configured frontend origins; local development origins are used when none are set.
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
