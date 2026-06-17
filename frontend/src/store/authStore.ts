import { create } from 'zustand';
import { TelegramUser } from '@/types';
import { api } from '@/lib/api';

interface AuthStore {
  user: TelegramUser | null;
  token: string | null;
  isLoading: boolean;
  setUser: (user: TelegramUser, token: string) => void;
  logout: () => void;
  initFromStorage: () => void;
  loginWithTelegram: (initData: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,

  setUser: (user, token) => {
    try {
      localStorage.setItem('sq_token', token);
      localStorage.setItem('sq_user', JSON.stringify(user));
    } catch { /* localStorage may be unavailable in some Telegram contexts */ }
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    set({ user, token });
  },

  logout: () => {
    // Fire-and-forget revocation — backend adds JTI to revoked list
    const token = (() => { try { return localStorage.getItem('sq_token'); } catch { return null; } })();
    if (token) {
      api.post('/auth/logout').catch(() => { /* ignore — client clears regardless */ });
    }
    try {
      localStorage.removeItem('sq_token');
      localStorage.removeItem('sq_user');
    } catch { /* ignore */ }
    delete api.defaults.headers.common['Authorization'];
    set({ user: null, token: null });
  },

  initFromStorage: () => {
    try {
      const token = localStorage.getItem('sq_token');
      const userStr = localStorage.getItem('sq_user');
      if (token && userStr) {
        const user = JSON.parse(userStr) as TelegramUser;
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        set({ user, token, isLoading: false });
        return;
      }
    } catch { /* ignore parse/storage errors */ }
    set({ isLoading: false });
  },

  loginWithTelegram: async (initData: string) => {
    set({ isLoading: true });
    try {
      const response = await api.post('/auth/telegram', { init_data: initData });
      const { user, token } = response.data;
      get().setUser(user, token);
    } catch (e) {
      // Don't leave user stuck in loading on auth failure
      set({ isLoading: false });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },

  loginAsGuest: async () => {
    set({ isLoading: true });
    try {
      const response = await api.post('/auth/guest');
      const { user, token } = response.data;
      get().setUser(user, token);
    } catch (e) {
      set({ isLoading: false });
      throw e;
    } finally {
      set({ isLoading: false });
    }
  },
}));
