import { db } from "@/database/drizzle";
import { systemConfig } from "@/database/schema";
import { requireAdminCapability } from "@/lib/security/admin-capabilities";
import { eq } from "drizzle-orm";

// Configuration keys
export const CONFIG_KEYS = {
  DAILY_FINE_AMOUNT: "daily_fine_amount",
} as const;

const assertAdmin = async () => {
  const guard = await requireAdminCapability("fines.manage_policy");
  if (!guard.ok) {
    throw new Error(guard.message);
  }

  return guard;
};

// Get configuration value
/**
 * Read a config value from storage.
 */
const getConfigValueFromStorage = async (
  key: string,
  defaultValue?: string
): Promise<string> => {
  try {
    const result = await db
      .select({ value: systemConfig.value })
      .from(systemConfig)
      .where(eq(systemConfig.key, key))
      .limit(1);

    return result[0]?.value || defaultValue || "";
  } catch (error) {
    console.error(`Error getting config value for key ${key}:`, error);
    return defaultValue || "";
  }
};

export async function getConfigValue(
  key: string,
  defaultValue?: string
): Promise<string> {
  await assertAdmin();

  return getConfigValueFromStorage(key, defaultValue);
}

// Set configuration value
/**
 * Write or update a config value.
 */
const setConfigValueInStorage = async (
  key: string,
  value: string,
  description?: string,
  updatedBy?: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    // Check if config exists
    const existing = await db
      .select({ id: systemConfig.id })
      .from(systemConfig)
      .where(eq(systemConfig.key, key))
      .limit(1);

    if (existing.length > 0) {
      // Update existing config
      await db
        .update(systemConfig)
        .set({
          value,
          description,
          updatedBy,
          updatedAt: new Date(),
        })
        .where(eq(systemConfig.key, key));
    } else {
      // Insert new config
      await db.insert(systemConfig).values({
        key,
        value,
        description,
        updatedBy,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    return { success: true };
  } catch (error) {
    console.error(`Error setting config value for key ${key}:`, error);
    return {
      success: false,
      error: "Unable to persist configuration",
    };
  }
};

export async function setConfigValue(
  key: string,
  value: string,
  description?: string,
  updatedBy?: string
): Promise<{ success: boolean; error?: string }> {
  const guard = await assertAdmin();

  return setConfigValueInStorage(
    key,
    value,
    description,
    updatedBy || guard.user.id
  );
}

// Get daily fine amount with default
/**
 * Read the daily fine amount with a default fallback.
 */
export async function getDailyFineAmount(): Promise<number> {
  await assertAdmin();

  return getDailyFineAmountForCalculation();
}

/**
 * Internal policy read used by the separately authorized fine-calculation
 * command. This does not mutate policy and is not exposed as an HTTP handler.
 */
export async function getDailyFineAmountForCalculation(): Promise<number> {
  const value = await getConfigValueFromStorage(
    CONFIG_KEYS.DAILY_FINE_AMOUNT,
    "1.00"
  );
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : 1.0;
}

// Set daily fine amount
/**
 * Update the daily fine amount.
 */
export async function setDailyFineAmount(
  amount: number,
  updatedBy?: string
): Promise<{ success: boolean; error?: string }> {
  const guard = await assertAdmin();

  if (!Number.isFinite(amount) || amount < 0) {
    return { success: false, error: "Invalid daily fine amount" };
  }

  return setConfigValueInStorage(
    CONFIG_KEYS.DAILY_FINE_AMOUNT,
    amount.toString(),
    "Daily fine amount for overdue books",
    updatedBy || guard.user.id
  );
}

// Initialize default configurations
/**
 * Ensure default config entries exist.
 */
export async function initializeDefaultConfigs(): Promise<void> {
  try {
    // Check if daily fine amount exists
    const existingFine = await db
      .select({ id: systemConfig.id })
      .from(systemConfig)
      .where(eq(systemConfig.key, CONFIG_KEYS.DAILY_FINE_AMOUNT))
      .limit(1);

    if (existingFine.length === 0) {
      // Insert default daily fine amount
      await db.insert(systemConfig).values({
        key: CONFIG_KEYS.DAILY_FINE_AMOUNT,
        value: "1.00",
        description: "Daily fine amount for overdue books",
        updatedBy: "system",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  } catch (error) {
    console.error("Error initializing default configs:", error);
  }
}
