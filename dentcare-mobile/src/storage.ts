import * as SecureStore from 'expo-secure-store';
import type { Tokens } from './types';
const key = 'dentcare.customer.tokens';
export const tokenStore = {
 async get(): Promise<Tokens | null> { const value = await SecureStore.getItemAsync(key); return value ? JSON.parse(value) : null; },
 async set(tokens: Tokens) { await SecureStore.setItemAsync(key, JSON.stringify(tokens)); },
 async clear() { await SecureStore.deleteItemAsync(key); },
};
