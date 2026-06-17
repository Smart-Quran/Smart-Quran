import { create } from 'zustand';
import { api } from '@/lib/api';

interface BookmarkStore {
  bookmarks: string[];           // verse_keys
  lastRead: { verseKey: string; surahId: number } | null;
  loaded: boolean;
  load: () => Promise<void>;
  toggle: (verseKey: string, surahId: number) => Promise<void>;
  isBookmarked: (verseKey: string) => boolean;
  saveLastRead: (verseKey: string, surahId: number) => Promise<void>;
}

export const useBookmarkStore = create<BookmarkStore>((set, get) => ({
  bookmarks: [],
  lastRead: null,
  loaded: false,

  load: async () => {
    if (get().loaded) return;
    // Ensure auth header is set from storage before firing requests
    try {
      const token = localStorage.getItem('sq_token');
      if (!token) { set({ loaded: true }); return; }
      // Set header directly in case store hasn't propagated yet
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } catch {
      set({ loaded: true });
      return;
    }
    try {
      const [b, lr] = await Promise.all([
        api.get('/user/bookmarks'),
        api.get('/user/last-read'),
      ]);
      set({
        bookmarks: (b.data as any[]).map((x) => x.verse_key),
        lastRead:  lr.data.verse_key
          ? { verseKey: lr.data.verse_key, surahId: lr.data.surah_id }
          : null,
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    }
  },

  toggle: async (verseKey, surahId) => {
    const isMarked = get().bookmarks.includes(verseKey);
    // Optimistic update
    set((s) => ({
      bookmarks: isMarked
        ? s.bookmarks.filter((k) => k !== verseKey)
        : [...s.bookmarks, verseKey],
    }));
    try {
      if (isMarked) {
        await api.delete(`/user/bookmarks/${verseKey}`);
      } else {
        await api.post('/user/bookmarks', { verse_key: verseKey, surah_id: surahId });
      }
    } catch {
      // Revert on failure
      set((s) => ({
        bookmarks: isMarked
          ? [...s.bookmarks, verseKey]
          : s.bookmarks.filter((k) => k !== verseKey),
      }));
    }
  },

  isBookmarked: (verseKey) => get().bookmarks.includes(verseKey),

  saveLastRead: async (verseKey, surahId) => {
    set({ lastRead: { verseKey, surahId } });
    try {
      await api.post('/user/last-read', { verse_key: verseKey, surah_id: surahId });
    } catch { /* silent */ }
  },
}));
