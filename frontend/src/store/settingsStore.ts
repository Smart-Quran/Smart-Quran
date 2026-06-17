import { create } from 'zustand';

export interface SettingsStore {
  // Translation
  translationId: number | string;
  translationName: string;

  // Tafseer
  tafseerId: number;
  tafseerName: string;

  // Theme
  theme: 'dark' | 'light';

  // Actions
  setTranslation: (id: number, name: string) => void;
  setTafseer: (id: number, name: string) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  loadFromStorage: () => void;
}

const STORAGE_KEY = 'sq_settings';

function save(data: Partial<SettingsStore>) {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...existing, ...data }));
  } catch { /* ignore */ }
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch { return {}; }
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  translationId: 131,
  translationName: 'Sahih International',
  tafseerId: 169,
  tafseerName: 'Tafsir Ibn Kathir',
  theme: 'dark',

  setTranslation: (id, name) => {
    save({ translationId: id, translationName: name });
    set({ translationId: id, translationName: name });
  },

  setTafseer: (id, name) => {
    save({ tafseerId: id, tafseerName: name });
    set({ tafseerId: id, tafseerName: name });
  },

  setTheme: (theme) => {
    save({ theme });
    set({ theme });
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
      document.body.style.backgroundColor = theme === 'light' ? '#f8fafc' : '#020b18';
      document.body.style.color = theme === 'light' ? '#0f172a' : '#e2e8f0';
    }
  },

  loadFromStorage: () => {
    const s = load();
    if (s.translationId) set({ translationId: s.translationId, translationName: s.translationName });
    if (s.tafseerId)     set({ tafseerId: s.tafseerId, tafseerName: s.tafseerName });
    if (s.theme) {
      set({ theme: s.theme });
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', s.theme);
        document.body.style.backgroundColor = s.theme === 'light' ? '#f8fafc' : '#020b18';
        document.body.style.color = s.theme === 'light' ? '#0f172a' : '#e2e8f0';
      }
    }
  },
}));
