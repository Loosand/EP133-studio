export const STORAGE_PREFIX = "koii-studio.";
const OLD_PREFIX = "koii.";

export function migrateLegacyStorage(): void {
  try {
    const oldKeys = Object.keys(localStorage).filter((key) => key.startsWith(OLD_PREFIX));
    for (const key of oldKeys) {
      const renamed = STORAGE_PREFIX + key.slice(OLD_PREFIX.length);
      const value = localStorage.getItem(key);
      if (localStorage.getItem(renamed) === null && value !== null) {
        localStorage.setItem(renamed, value);
      }
      localStorage.removeItem(key);
    }
  } catch {
    // Storage may be blocked in restricted browser contexts.
  }
}
