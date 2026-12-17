import { createVault, isEnvelope, verifyUnlock } from "./crypto";

const area = () => chrome.storage.local;

async function readVault(): Promise<unknown> {
  const contents = await area().get("vault");
  return contents.vault;
}

export async function getVaultState(): Promise<"new" | "locked" | "invalid"> {
  await area().setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  const value = await readVault();
  if (value === undefined) return "new";
  return isEnvelope(value) ? "locked" : "invalid";
}

export async function setupVault(
  username: string,
  passphrase: string,
): Promise<boolean> {
  return navigator.locks.request("password-vault-write", async () => {
    if ((await readVault()) !== undefined) return false;
    const vault = await createVault(username, passphrase);
    await area().set({ vault });
    return true;
  });
}

export async function unlockVault(
  username: string,
  passphrase: string,
): Promise<boolean> {
  return verifyUnlock(await readVault(), username, passphrase);
}
