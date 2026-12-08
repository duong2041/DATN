import type { Tokens } from './types';
// Preview sessions last only as long as this browser tab. Native builds use SecureStore.
const key = 'dentcare.mobile.preview.tokens';
export const tokenStore = {
 async get(): Promise<Tokens | null> { try { const value = globalThis.sessionStorage?.getItem(key); return value ? JSON.parse(value) : null; } catch { return null; } },
 async set(tokens: Tokens) { globalThis.sessionStorage.setItem(key, JSON.stringify(tokens)); },
 async clear() { globalThis.sessionStorage.removeItem(key); },
};
