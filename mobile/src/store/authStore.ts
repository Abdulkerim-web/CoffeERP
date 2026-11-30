import { create } from 'zustand';
import api, { initApiBaseUrl, setUnauthorizedHandler } from '../services/api';
import {
  clearAccessToken,
  getAccessToken,
  saveAccessToken,
} from '../services/storage';
import { AuthUser } from '../types';

export interface DemoAccount {
  role: 'CUSTOMER' | 'SUPPLIER' | 'DELIVERY_DRIVER';
  label: string;
  subtitle: string;
  email: string;
  pass: string;
  accent: string;
  icon: string;
}

export const PORTAL_DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'CUSTOMER',
    label: 'Customer Demo',
    subtitle: 'Customer Ordering Portal',
    email: 'portal.test@coffeebi.com',
    pass: 'Pass@123456',
    accent: '#d4955a',
    icon: '☕',
  },
  {
    role: 'SUPPLIER',
    label: 'Supplier Demo',
    subtitle: 'Purchasing Requests & Payments',
    email: 'demo.supplier@flavorcoffee.et',
    pass: 'supplier123',
    accent: '#8b5cf6',
    icon: '🏭',
  },
  {
    role: 'DELIVERY_DRIVER',
    label: 'Driver Demo (Yonas)',
    subtitle: 'Custody Handover & POD',
    email: 'driver@coffeeerp.com',
    pass: 'Driver@123456',
    accent: '#06b6d4',
    icon: '🚚',
  },
];

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  bootstrapping: boolean;
  loading: boolean;
  unreadCount: number;
  bootstrap: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setUnreadCount: (count: number) => void;
}

export const useAuthStore = create<AuthState>((set, get) => {
  setUnauthorizedHandler(() => {
    set({ user: null, token: null, unreadCount: 0 });
  });

  return {
    user: null,
    token: null,
    bootstrapping: true,
    loading: false,
    unreadCount: 0,

    bootstrap: async () => {
      set({ bootstrapping: true });
      try {
        await initApiBaseUrl();
        const storedToken = await getAccessToken();
        if (!storedToken) {
          set({ token: null, user: null, bootstrapping: false });
          return;
        }
        set({ token: storedToken });
        const { data } = await api.get('/auth/me');
        const user = data?.data ?? data;
        set({ user, token: storedToken, bootstrapping: false });
        get().refreshUnreadCount();
      } catch {
        await clearAccessToken();
        set({ token: null, user: null, bootstrapping: false, unreadCount: 0 });
      }
    },

    login: async (identifier: string, password: string) => {
      set({ loading: true });
      try {
        const { data } = await api.post('/auth/login', {
          identifier: identifier.trim(),
          password,
        });
        const payload = data?.data ?? data;
        const accessToken: string = payload.accessToken;
        const user: AuthUser = payload.user;
        await saveAccessToken(accessToken);
        set({ token: accessToken, user, loading: false });
        get().refreshUnreadCount();
        return user;
      } catch (err) {
        set({ loading: false });
        throw err;
      }
    },

    logout: async () => {
      try {
        await api.post('/auth/logout');
      } catch {}
      await clearAccessToken();
      set({ user: null, token: null, unreadCount: 0 });
    },

    refreshUnreadCount: async () => {
      if (!get().token) return;
      try {
        const res = await api.get('/notifications/count');
        const count = Number(res.data?.data?.count ?? res.data?.data?.unread ?? 0);
        set({ unreadCount: Number.isFinite(count) ? count : 0 });
      } catch {}
    },

    setUnreadCount: (count: number) => {
      set({ unreadCount: Math.max(0, count) });
    },
  };
});

