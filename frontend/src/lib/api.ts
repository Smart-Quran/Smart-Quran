import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Clear auth on 401
api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (error.response?.status === 401) {
      try {
        localStorage.removeItem('sq_token');
        localStorage.removeItem('sq_user');
      } catch { /* ignore */ }
      delete api.defaults.headers.common['Authorization'];
    }
    return Promise.reject(error);
  }
);

// Public client — no auth header, for open endpoints
export const publicApi = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

export const quranApi = {
  // ── Public (no auth) ──────────────────────────────────────────────────────
  getSurahs:      ()                            => publicApi.get('/quran/surahs'),
  getSurah:       (id: number)                  => publicApi.get(`/quran/surahs/${id}`),
  getAyahs:       (surahId: number, page = 1, translationId = 131) =>
                    publicApi.get(`/quran/surahs/${surahId}/ayahs`, { params: { page, translation_id: translationId } }),
  getAyah:        (verseKey: string, translationId = 131) =>
                    publicApi.get(`/quran/ayahs/${verseKey}`, { params: { translation_id: translationId } }),
  search:         (q: string, page = 1)         => publicApi.get('/quran/search', { params: { q, page } }),
  getJuzs:        ()                            => publicApi.get('/quran/juzs'),
  getJuzAyahs:    (juzId: number, page = 1, translationId = 131) =>
                    publicApi.get(`/quran/juzs/${juzId}/ayahs`, { params: { page, translation_id: translationId } }),
  getVerseWords:  (verseKey: string)            => publicApi.get(`/quran/words/${verseKey}`),
  getEthiopianTranslations: ()             => publicApi.get('/quran/translations/ethiopian'),
  getExternalTranslation:   (key: string, verseKey: string) =>
                              publicApi.get(`/quran/translations/external/${key}/${verseKey}`),
  getTafseer:     (verseKey: string, tafseerId: number) =>
                    publicApi.get(`/quran/tafseer/${tafseerId}/${verseKey}`),

  // ── Auth-required ─────────────────────────────────────────────────────────
  getReciters:    ()                            => api.get('/quran/reciters'),
  getAyahAudio:   (recitationId: number, verseKey: string) =>
                    api.get(`/quran/audio/${recitationId}/ayah/${verseKey}`),
  getSurahAudio:  (recitationId: number, surahId: number) =>
                    api.get(`/quran/audio/${recitationId}/surah/${surahId}`),
  getAIExplanation: (verseKey: string, context?: string) =>
                    api.post('/ai/explain', { verse_key: verseKey, context }),
};
