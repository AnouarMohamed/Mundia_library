import { describe, expect, it, vi } from "vitest";
import { getDailyFineAmountForCalculation } from "./config";

vi.mock("@/database/drizzle", () => ({
  db: {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([{ value: "0" }]),
        }),
      }),
    }),
  },
}));

vi.mock("@/lib/security/admin-capabilities", () => ({
  requireAdminCapability: vi.fn(),
}));

describe("getDailyFineAmountForCalculation", () => {
  it("preserves a configured zero rate", async () => {
    expect(await getDailyFineAmountForCalculation()).toBe(0);
  });
});
