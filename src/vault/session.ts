export const inactivityMs = 120_000;

export class VaultSession {
  #deadline = 0;

  unlock(now: number) {
    this.#deadline = now + inactivityMs;
  }

  lock() {
    this.#deadline = 0;
  }

  isUnlocked(now: number) {
    if (now >= this.#deadline) this.lock();
    return this.#deadline !== 0;
  }

  noteActivity(now: number) {
    if (!this.isUnlocked(now)) return false;
    this.unlock(now);
    return true;
  }
}
