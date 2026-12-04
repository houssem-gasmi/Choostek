import rateLimit from "express-rate-limit";

// Apply a shared per-IP request ceiling to protect the API from bursts.
export const rateLimiterFactory = () =>
  rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  });
