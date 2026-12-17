import { expect, it } from "vitest";
import { inactivityMs, VaultSession } from "./session";

it("starts locked and locks explicitly", () => {
  const session = new VaultSession();
  expect(session.isUnlocked(0)).toBe(false);
  session.unlock(1);
  expect(session.isUnlocked(2)).toBe(true);
  session.lock();
  expect(session.isUnlocked(3)).toBe(false);
});

it("expires at the inactivity boundary without requiring a timer callback", () => {
  const session = new VaultSession();
  session.unlock(0);
  expect(session.noteActivity(100)).toBe(true);
  expect(session.isUnlocked(inactivityMs + 99)).toBe(true);
  expect(session.noteActivity(inactivityMs + 100)).toBe(false);
  expect(session.isUnlocked(inactivityMs + 101)).toBe(false);
});
