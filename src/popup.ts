import "./popup.css";
import { validateSetup } from "./vault/crypto";
import { inactivityMs, VaultSession } from "./vault/session";
import { getVaultState, setupVault, unlockVault } from "./vault/storage";

const view = document.querySelector<HTMLHeadingElement>("#view")!;
const status = document.querySelector<HTMLParagraphElement>("#status")!;
const form = document.querySelector<HTMLFormElement>("#vault-form")!;
const username = document.querySelector<HTMLInputElement>("#username")!;
const passphrase = document.querySelector<HTMLInputElement>("#passphrase")!;
const confirmation = document.querySelector<HTMLInputElement>("#confirmation")!;
const confirmationField = document.querySelector<HTMLDivElement>(
  "#confirmation-field",
)!;
const submit = document.querySelector<HTMLButtonElement>("#submit")!;
const lock = document.querySelector<HTMLButtonElement>("#lock")!;
const retry = document.querySelector<HTMLButtonElement>("#retry")!;
const session = new VaultSession();
let timer: number | undefined;
let setup = false;
let pageClosed = false;

function updateView(title: string, message: string) {
  view.textContent = title;
  status.textContent = message;
  form.hidden = true;
  lock.hidden = true;
  retry.hidden = true;
}

async function showLockedView() {
  updateView("Loading vault", "");
  try {
    const state = await getVaultState();
    if (pageClosed) return;
    if (state === "invalid") {
      updateView(
        "Vault unavailable",
        "The saved vault is damaged or unsupported. Nothing was changed.",
      );
      return;
    }
    setup = state === "new";
    updateView(
      setup ? "Create a vault" : "Unlock vault",
      setup
        ? "Use a unique dummy passphrase of at least 15 characters. There is no recovery in this prototype."
        : "Enter your local vault credentials.",
    );
    confirmationField.hidden = !setup;
    confirmation.required = setup;
    passphrase.minLength = setup ? 15 : 1;
    submit.textContent = setup ? "Create vault" : "Unlock";
    form.hidden = false;
    username.focus();
  } catch {
    updateView(
      "Vault unavailable",
      "Chrome storage could not be accessed. Try again.",
    );
    retry.hidden = false;
    retry.focus();
  }
}

function lockVault() {
  session.lock();
  window.clearTimeout(timer);
  form.reset();
  if (!pageClosed) void showLockedView();
}

function scheduleLock() {
  window.clearTimeout(timer);
  timer = window.setTimeout(lockVault, inactivityMs);
}

function noteActivity() {
  if (lock.hidden) return;
  if (session.noteActivity(performance.now())) scheduleLock();
  else lockVault();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  const name = username.value.trim();
  const secret = passphrase.value;
  if (setup) {
    try {
      validateSetup(name, secret);
    } catch (error) {
      if (error instanceof Error) status.textContent = error.message;
      return;
    }
    if (secret !== confirmation.value) {
      status.textContent = "The passphrases do not match.";
      confirmation.focus();
      return;
    }
  }
  submit.disabled = true;
  status.textContent = setup ? "Encrypting vault…" : "Unlocking vault…";
  passphrase.value = "";
  confirmation.value = "";
  try {
    const accepted = setup
      ? await setupVault(name, secret)
      : await unlockVault(name, secret);
    if (pageClosed) return;
    if (!accepted) {
      if (setup) {
        await showLockedView();
        status.textContent = "A vault already exists. Unlock it to continue.";
      } else {
        status.textContent =
          "Could not unlock. Check your credentials. The saved vault was not changed.";
        passphrase.focus();
      }
      return;
    }
    form.reset();
    session.unlock(performance.now());
    updateView(
      "Vault unlocked",
      "The encrypted vault is ready. Website entries and autofill are not available in this prototype yet.",
    );
    lock.hidden = false;
    lock.focus();
    scheduleLock();
  } catch {
    status.textContent = "Could not complete the vault operation. Try again.";
    passphrase.focus();
  } finally {
    submit.disabled = false;
  }
});

lock.addEventListener("click", lockVault);
retry.addEventListener("click", showLockedView);
document.addEventListener("pointerdown", noteActivity);
document.addEventListener("keydown", noteActivity);
window.addEventListener("pagehide", () => {
  pageClosed = true;
  lockVault();
  updateView("Vault locked", "");
});
void showLockedView();
