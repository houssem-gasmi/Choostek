import { ChoosTekUser } from "../models/ChoosTekUser.js";
import { logger } from "../config/loggerSetup.js";

// Keep existing administrator accounts usable after removing the legacy role.
export async function migrateLegacyAdminRole() {
  const result = await ChoosTekUser.updateMany(
    { role: "SuperAdmin" },
    { $set: { role: "DigitalTeam" } },
  );
  if (result.modifiedCount > 0) {
    logger.info(`Migrated ${result.modifiedCount} legacy administrator account(s) to DigitalTeam.`);
  }
}
