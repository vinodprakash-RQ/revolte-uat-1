const iterations = 600_000;
const encoder = new TextEncoder();
const maxUsernameLength = 100;
const maxPassphraseLength = 256;

type Envelope = {
  version: 1;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  cipher: "AES-256-GCM";
  salt: string;
  iv: string;
  ciphertext: string;
};

export function validateSetup(username: string, passphrase: string) {
  if (
    !username ||
    username.length > maxUsernameLength ||
    username !== username.trim()
  ) {
    throw new Error(
      "Use a username of 1 to 100 characters without surrounding spaces.",
    );
  }
  if (
    Array.from(passphrase).length < 15 ||
    passphrase.length > maxPassphraseLength
  ) {
    throw new Error("Use a master passphrase between 15 and 256 characters.");
  }
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (byte) => byte.charCodeAt(0));
}

function encodedWithin(
  value: unknown,
  min: number,
  max = min,
): value is string {
  if (typeof value !== "string" || value.length > Math.ceil(max / 3) * 4)
    return false;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0)
    return false;
  const bytes = fromBase64(value);
  return (
    bytes.length >= min && bytes.length <= max && toBase64(bytes) === value
  );
}

export function isEnvelope(value: unknown): value is Envelope {
  if (!value || typeof value !== "object") return false;
  return (
    "version" in value &&
    value.version === 1 &&
    "kdf" in value &&
    value.kdf === "PBKDF2-SHA256" &&
    "iterations" in value &&
    value.iterations === iterations &&
    "cipher" in value &&
    value.cipher === "AES-256-GCM" &&
    "salt" in value &&
    encodedWithin(value.salt, 16) &&
    "iv" in value &&
    encodedWithin(value.iv, 12) &&
    "ciphertext" in value &&
    encodedWithin(value.ciphertext, 17, 4096)
  );
}

function parameters(envelope: Omit<Envelope, "ciphertext">): AesGcmParams {
  return {
    name: "AES-GCM",
    iv: fromBase64(envelope.iv),
    tagLength: 128,
    additionalData: encoder.encode(
      JSON.stringify([
        envelope.version,
        envelope.kdf,
        envelope.iterations,
        envelope.cipher,
        envelope.salt,
      ]),
    ),
  };
}

async function deriveKey(passphrase: string, salt: string): Promise<CryptoKey> {
  const material = encoder.encode(passphrase);
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      material,
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    return await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: fromBase64(salt), iterations, hash: "SHA-256" },
      key,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  } finally {
    material.fill(0);
  }
}

export async function createVault(
  username: string,
  passphrase: string,
): Promise<Envelope> {
  validateSetup(username, passphrase);
  const metadata = {
    version: 1,
    kdf: "PBKDF2-SHA256",
    iterations,
    cipher: "AES-256-GCM",
    salt: toBase64(crypto.getRandomValues(new Uint8Array(16))),
    iv: toBase64(crypto.getRandomValues(new Uint8Array(12))),
  } as const;
  const key = await deriveKey(passphrase, metadata.salt);
  const plaintext = encoder.encode(
    JSON.stringify({ vaultUsername: username, revision: 0, entries: [] }),
  );
  try {
    const ciphertext = await crypto.subtle.encrypt(
      parameters(metadata),
      key,
      plaintext,
    );
    return { ...metadata, ciphertext: toBase64(new Uint8Array(ciphertext)) };
  } finally {
    plaintext.fill(0);
  }
}

export async function verifyUnlock(
  envelope: unknown,
  username: string,
  passphrase: string,
): Promise<boolean> {
  if (
    !isEnvelope(envelope) ||
    !username ||
    username.length > maxUsernameLength ||
    !passphrase ||
    passphrase.length > maxPassphraseLength
  )
    return false;
  try {
    const key = await deriveKey(passphrase, envelope.salt);
    const plaintext = new Uint8Array(
      await crypto.subtle.decrypt(
        parameters(envelope),
        key,
        fromBase64(envelope.ciphertext),
      ),
    );
    try {
      const payload: unknown = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(plaintext),
      );
      return Boolean(
        payload &&
        typeof payload === "object" &&
        "vaultUsername" in payload &&
        payload.vaultUsername === username &&
        "revision" in payload &&
        payload.revision === 0 &&
        "entries" in payload &&
        Array.isArray(payload.entries) &&
        payload.entries.length === 0,
      );
    } finally {
      plaintext.fill(0);
    }
  } catch {
    return false;
  }
}
