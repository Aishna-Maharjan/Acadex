// Last loaded data, kept per user so pages can show it instantly.
const key = (name) => `cache:${localStorage.getItem("userId")}:${name}`;

export function readCache(name) {
  try {
    return JSON.parse(localStorage.getItem(key(name)));
  } catch {
    return null;
  }
}

export function writeCache(name, value) {
  try {
    localStorage.setItem(key(name), JSON.stringify(value));
  } catch {
    // Storage full or blocked: the page still works without the cache.
  }
}

export function clearCache() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith("cache:"))
    .forEach((k) => localStorage.removeItem(k));
}
