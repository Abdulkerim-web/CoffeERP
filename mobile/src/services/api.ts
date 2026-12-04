import axios from 'axios';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { NativeModules, Platform, TurboModule, TurboModuleRegistry } from 'react-native';
import {
  clearAccessToken,
  clearSavedServerUrl,
  getAccessToken,
  getSavedServerUrl,
  saveServerUrl,
} from './storage';
import {
  isLoopbackOrEmulatorOrigin,
  isValidHttpOrigin,
  normalizeOrigin,
  resolveMetroBackendOrigin,
} from '../utils/serverOrigin';

interface SourceCodeTurboModule extends TurboModule {
  getConstants?: () => { scriptURL?: string };
  scriptURL?: string;
}

interface ManifestShape {
  hostUri?: string;
  debuggerHost?: string;
  launchAsset?: { url?: string };
  extra?: {
    expoClient?: { hostUri?: string };
    expoGo?: { debuggerHost?: string };
  };
}

function parseManifest(raw: unknown): ManifestShape | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ManifestShape;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    return raw as ManifestShape;
  }
  return null;
}

function collectMetroHostCandidates(): Array<string | null | undefined> {
  const candidates: Array<string | null | undefined> = [];

  try {
    const sc = TurboModuleRegistry.get<SourceCodeTurboModule>('SourceCode');
    candidates.push(sc?.getConstants?.()?.scriptURL, sc?.scriptURL);
  } catch {}

  try {
    const sc = NativeModules?.SourceCode as
      | { getConstants?: () => { scriptURL?: string }; scriptURL?: string }
      | undefined;
    candidates.push(sc?.getConstants?.()?.scriptURL, sc?.scriptURL);
  } catch {}

  try {
    const expoGo = requireOptionalNativeModule<{ projectConfig?: { debuggerHost?: string } }>('ExpoGo');
    candidates.push(expoGo?.projectConfig?.debuggerHost);
  } catch {}

  try {
    const expoUpdates = requireOptionalNativeModule<{ manifest?: unknown; manifestString?: string }>(
      'ExpoUpdates',
    );
    const parsed = parseManifest(expoUpdates?.manifest ?? expoUpdates?.manifestString);
    candidates.push(
      parsed?.extra?.expoClient?.hostUri,
      parsed?.extra?.expoGo?.debuggerHost,
      parsed?.launchAsset?.url,
    );
  } catch {}

  try {
    const expConst = requireOptionalNativeModule<{
      linkingUri?: string;
      experienceUrl?: string;
      manifest?: unknown;
    }>('ExponentConstants');
    const parsed = parseManifest(expConst?.manifest);
    candidates.push(
      parsed?.extra?.expoClient?.hostUri,
      parsed?.extra?.expoGo?.debuggerHost,
      parsed?.hostUri,
      parsed?.debuggerHost,
      expConst?.linkingUri,
      expConst?.experienceUrl,
    );
  } catch {}

  return candidates;
}

export function detectMetroBackendOrigin(): string | null {
  if (Platform.OS === 'web') return null;
  return resolveMetroBackendOrigin(collectMetroHostCandidates(), 3000);
}

// Production backend URL — used when EXPO_PUBLIC_API_URL env var is not injected
// (e.g. local Gradle builds where eas.json env vars are not available at bundle time).
const PRODUCTION_BACKEND_URL = 'https://coffeerp-5uaj.onrender.com';

export function getDefaultServerOrigin(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) {
    return normalizeOrigin(envUrl);
  }

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location?.hostname) {
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:3000`;
      }
    }
    return 'http://localhost:3000';
  }

  // In a release APK built locally, Metro's scriptURL resolves to
  // "index.android.bundle" (not a real host), so skip Metro detection
  // in release mode and fall through to the production URL.
  if (__DEV__) {
    const metroOrigin = detectMetroBackendOrigin();
    if (metroOrigin) {
      return metroOrigin;
    }
  }

  // Default: use the live production backend for all release builds.
  return PRODUCTION_BACKEND_URL;
}

let activeOrigin = getDefaultServerOrigin();
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

export function getActiveServerOrigin(): string {
  return activeOrigin;
}

export function resolveAssetUrl(pathOrUrl?: string | null): string | null {
  if (!pathOrUrl) return null;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return null;
  if (/^(https?:|data:|file:|blob:)/i.test(trimmed)) return trimmed;
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${activeOrigin}${cleanPath}`;
}

export const api = axios.create({
  baseURL: `${activeOrigin}/api/v1`,
  timeout: 20000,
});

export async function initApiBaseUrl(): Promise<string> {
  const saved = await getSavedServerUrl();
  const normalizedSaved = saved ? normalizeOrigin(saved) : null;
  const metroDetected = detectMetroBackendOrigin();

  // Do not let an old Android Emulator/localhost override trap a physical phone in Expo Go
  if (normalizedSaved && isLoopbackOrEmulatorOrigin(normalizedSaved) && metroDetected) {
    await clearSavedServerUrl();
    activeOrigin = metroDetected;
  } else {
    activeOrigin = normalizedSaved || getDefaultServerOrigin();
  }

  api.defaults.baseURL = `${activeOrigin}/api/v1`;
  return activeOrigin;
}

export async function updateApiServerOrigin(rawOrigin: string): Promise<string> {
  const normalized = normalizeOrigin(rawOrigin);
  if (!normalized || !isValidHttpOrigin(normalized)) {
    throw new Error('Server URL must look like http://192.168.1.50:3000 or https://api.example.com');
  }
  activeOrigin = normalized;
  api.defaults.baseURL = `${activeOrigin}/api/v1`;
  await saveServerUrl(normalized);
  return activeOrigin;
}

export async function resetApiServerOrigin(): Promise<string> {
  await clearSavedServerUrl();
  activeOrigin = getDefaultServerOrigin();
  api.defaults.baseURL = `${activeOrigin}/api/v1`;
  return activeOrigin;
}

export interface ServerProbeResult {
  ok: boolean;
  origin: string;
  latencyMs: number;
  status?: number;
  message: string;
}

export async function probeBackendServer(rawOrigin?: string): Promise<ServerProbeResult> {
  const normalized = normalizeOrigin(rawOrigin || activeOrigin);
  if (!normalized || !isValidHttpOrigin(normalized)) {
    return {
      ok: false,
      origin: normalized || rawOrigin || '',
      latencyMs: 0,
      message: 'Server URL must start with http:// or https:// (e.g. http://192.168.1.50:3000).',
    };
  }
  const startedAt = Date.now();
  try {
    const res = await axios.get(`${normalized}/api/v1/auth/me`, {
      timeout: 6000,
      validateStatus: () => true,
    });
    const latencyMs = Date.now() - startedAt;
    if (res.status < 500) {
      return {
        ok: true,
        origin: normalized,
        latencyMs,
        status: res.status,
        message: `Connected! Flavor ERP backend responded (HTTP ${res.status}, ${latencyMs}ms).`,
      };
    }
    return {
      ok: false,
      origin: normalized,
      latencyMs,
      status: res.status,
      message: `Server at ${normalized} returned HTTP ${res.status}. Check backend logs.`,
    };
  } catch (err: unknown) {
    const latencyMs = Date.now() - startedAt;
    const anyErr = err as { message?: string };
    return {
      ok: false,
      origin: normalized,
      latencyMs,
      message: `Cannot reach ${normalized} (${anyErr?.message || 'Network Error'}). Check Wi-Fi, backend port 3000, or try adb reverse.`,
    };
  }
}

api.interceptors.request.use(async (config) => {
  config.baseURL = `${activeOrigin}/api/v1`;
  const token = await getAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const reqUrl: string = err?.config?.url ?? '';
    const isAuthAttempt = reqUrl.includes('/auth/login') || reqUrl.includes('/portal/auth/login');
    if (err?.response?.status === 401 && !isAuthAttempt) {
      await clearAccessToken();
      if (unauthorizedHandler) unauthorizedHandler();
    }
    return Promise.reject(err);
  },
);

export default api;

