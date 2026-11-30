import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'flavor_erp_access_token';
const SERVER_URL_KEY = 'flavor_erp_server_url';
const LAST_REG_KEY = 'flavor_last_registration';

export async function saveAccessToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(TOKEN_KEY, token);
    } catch {}
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function getAccessToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearAccessToken(): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {}
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function saveServerUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(SERVER_URL_KEY, url);
}

export async function getSavedServerUrl(): Promise<string | null> {
  return AsyncStorage.getItem(SERVER_URL_KEY);
}

export async function clearSavedServerUrl(): Promise<void> {
  await AsyncStorage.removeItem(SERVER_URL_KEY);
}

export async function saveLastRegistration(ref: string, token: string): Promise<void> {
  await AsyncStorage.setItem(LAST_REG_KEY, JSON.stringify({ ref, token }));
}

export async function getLastRegistration(): Promise<{ ref: string; token: string } | null> {
  const raw = await AsyncStorage.getItem(LAST_REG_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.ref && parsed?.token) {
      return { ref: String(parsed.ref), token: String(parsed.token) };
    }
    return null;
  } catch {
    return null;
  }
}

