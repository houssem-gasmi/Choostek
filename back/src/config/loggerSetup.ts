import { pino } from "pino";

// Use structured Pino logs with readable local-development formatting.
export const logger = pino({
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true,
    },
  },
});
