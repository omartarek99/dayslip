import type { StateStorage } from 'zustand/middleware';

// The one place app data is read and written. To add a backend (Supabase, an Express API),
// pass persist() another StateStorage; its methods may return promises.
const memory = new Map<string, string>();

export const storage: StateStorage = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  setItem: (key, value) => {
    memory.set(key, value);
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private mode or storage full: the session keeps working from memory.
    }
  },
  removeItem: (key) => {
    memory.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      /* nothing stored */
    }
  },
};

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
