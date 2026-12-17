import { beforeAll, describe, expect, it } from "vitest";
import { createVault, isEnvelope, validateSetup, verifyUnlock } from "./crypto";

const username = "example-owner";
const passphrase = "dummy vault passphrase only";
let envelope: Awaited<ReturnType<typeof createVault>>;

beforeAll(async () => {
  envelope = await createVault(username, passphrase);
});

describe("vault envelope", () => {
  it("rejects weak setup and empty usernames", () => {
    expect(() => validateSetup(username, "short")).toThrow();
    expect(() => validateSetup("", passphrase)).toThrow();
  });

  it("keeps the username and passphrase out of storage and unlocks after serialization", async () => {
    const serialized = JSON.stringify(envelope);
    expect(serialized).not.toContain(username);
    expect(serialized).not.toContain(passphrase);
    expect(
      await verifyUnlock(JSON.parse(serialized), username, passphrase),
    ).toBe(true);
  });

  it("rejects incorrect credentials", async () => {
    expect(await verifyUnlock(envelope, "other", passphrase)).toBe(false);
    expect(await verifyUnlock(envelope, username, "incorrect passphrase")).toBe(
      false,
    );
  });

  it("rejects tampered ciphertext and unsupported metadata", async () => {
    const firstChar = envelope.ciphertext.startsWith("A") ? "B" : "A";
    const tampered = {
      ...envelope,
      ciphertext: firstChar + envelope.ciphertext.slice(1),
    };
    expect(await verifyUnlock(tampered, username, passphrase)).toBe(false);
    expect(isEnvelope({ ...envelope, iterations: 1 })).toBe(false);
    expect(isEnvelope({ ...envelope, version: 2 })).toBe(false);
    expect(isEnvelope({ ...envelope, salt: "a" })).toBe(false);
  });

  it("uses a different salt and IV for a new vault", async () => {
    const second = await createVault(username, passphrase);
    expect(second.salt).not.toBe(envelope.salt);
    expect(second.iv).not.toBe(envelope.iv);
  });
});
