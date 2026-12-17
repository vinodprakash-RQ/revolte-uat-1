import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getVaultState, setupVault, unlockVault } from "./storage";

const passphrase = "dummy vault passphrase only";
let stored: unknown;
const local = {
  get: vi.fn(async () => (stored === undefined ? {} : { vault: stored })),
  set: vi.fn(async ({ vault }: { vault: unknown }) => {
    stored = vault;
  }),
  setAccessLevel: vi.fn(async () => {}),
};

beforeEach(() => {
  stored = undefined;
  vi.clearAllMocks();
  vi.stubGlobal("chrome", { storage: { local } });
  vi.stubGlobal("navigator", {
    locks: {
      request: async (_name: string, operation: () => Promise<unknown>) =>
        operation(),
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

it("stores an encrypted vault once and leaves it untouched after a failed unlock", async () => {
  expect(await getVaultState()).toBe("new");
  expect(local.setAccessLevel).toHaveBeenCalledWith({
    accessLevel: "TRUSTED_CONTEXTS",
  });
  expect(await setupVault("dummy-owner", passphrase)).toBe(true);
  expect(await setupVault("another-owner", passphrase)).toBe(false);
  expect(await getVaultState()).toBe("locked");
  expect(await unlockVault("dummy-owner", "wrong passphrase")).toBe(false);
  expect(await unlockVault("dummy-owner", passphrase)).toBe(true);
  expect(local.set).toHaveBeenCalledTimes(1);
});

it("does not replace a damaged record", async () => {
  stored = null;
  expect(await getVaultState()).toBe("invalid");
  expect(await setupVault("dummy-owner", passphrase)).toBe(false);
  expect(local.set).not.toHaveBeenCalled();
});

it("does not report success if writing fails", async () => {
  local.set.mockRejectedValueOnce(new Error("Storage unavailable"));
  await expect(setupVault("dummy-owner", passphrase)).rejects.toThrow(
    "Storage unavailable",
  );
  expect(await getVaultState()).toBe("new");
});
