'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAyah, useSurahs } from '@/lib/useQuran';
import { setTelegramBackButton } from '@/lib/telegram';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { LoginPrompt } from '@/components/LoginPrompt';
import { api } from '@/lib/api';

type Status = 'idle' | 'loading' | 'streaming' | 'done' | 'error';

export default function ExplainPage() {
  const params   = useParams();
  const router   = useRouter();
  const verseKey = decodeURIComponent(params.verseKey as string);
  const [surahNum, ayahNum] = verseKey.split(':').map(Number);

  const { user }          = useAuthStore();
  const { translationId } = useSettingsStore();
  const { data: ayah }    = useAyah(verseKey, translationId);
  const { data: surahs }  = useSurahs();
  const surah = surahs?.find((s) => s.id === surahNum);

  const [status, setStatus]           = useState<Status>('idle');
  const [content, setContent]         = useState('');
  const [error, setError]             = useState('');
  const [isMcp, setIsMcp]             = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setTelegramBackButton(true, () => router.push(`/ayah/${verseKey}`));
    return () => { setTelegramBackButton(false); abortRef.current?.abort(); };
  }, [router, verseKey]);

  useEffect(() => {
    if (ayah && user && status === 'idle') fetchInsights();
  }, [ayah, user]); // eslint-disable-line

  const fetchInsights = async () => {
    if (!ayah) return;
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setStatus('loading');
    setContent('');
    setError('');
    setIsMcp(false);

    try {
      let token = '';
      try { token = localStorage.getItem('sq_token') ?? ''; } catch { /* ignore */ }

      const resp = await fetch(`${api.defaults.baseURL}/ai/explain`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          verse_key:       verseKey,
          verse_text:      ayah.text_uthmani,
          translation:     ayah.translations?.[0]?.text ?? '',
          tafseer_context: '',
        }),
        signal: abortRef.current.signal,
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail ?? 'Service unavailable');
      }

      setStatus('streaming');
      const reader  = resp.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = decoder.decode(value, { stream: true }).split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6).trim();
          if (payload === '[DONE]') { setStatus('done'); return; }
          try {
            const parsed = JSON.parse(payload);
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.text) {
              setContent((p) => p + parsed.text);
              // Detect if MCP data is present (non-Claude path)
              if (parsed.text.includes('mcp.quran.ai')) setIsMcp(true);
            }
          } catch (e: any) {
            if (e?.message && !e.message.includes('JSON')) throw e;
          }
        }
      }
      setStatus('done');
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
      setError(e?.message ?? 'Failed to generate insights.');
      setStatus('error');
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800/60 px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push(`/ayah/${verseKey}`)} className="text-slate-400 hover:text-slate-200 text-lg">←</button>
            <h1 className="text-sm font-semibold text-slate-100">Verse Insights</h1>
          </div>
        </div>
        <LoginPrompt feature="Verse Insights" icon="✨" onClose={() => router.push(`/ayah/${verseKey}`)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push(`/ayah/${verseKey}`)} className="text-slate-400 hover:text-slate-200 text-lg">←</button>
          <div className="flex-1">
            <h1 className="text-sm font-semibold text-slate-100">Verse Insights</h1>
            <p className="text-xs text-slate-500">{surah?.name_simple ?? `Surah ${surahNum}`} · Verse {ayahNum}</p>
          </div>
          <span className="text-xs bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-1 rounded-lg">
            {isMcp ? '🌐 MCP' : '✨ AI'}
          </span>
        </div>
      </div>

      <main className="flex-1 px-4 pb-10">
        {/* Verse card */}
        {ayah && (
          <div className="mt-4 bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
            <p className="arabic-text text-xl text-right leading-loose text-slate-200">
              {ayah.text_uthmani}
            </p>
            {ayah.translations?.[0] && (
              <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-800 leading-relaxed italic">
                &ldquo;{ayah.translations[0].text}&rdquo;
              </p>
            )}
          </div>
        )}

        {/* Source badge */}
        <div className="mt-3 flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900/60 border border-slate-800 rounded-lg">
            <span className="text-xs text-slate-500">Source:</span>
            <span className="text-xs text-emerald-400 font-medium">Quran MCP (mcp.quran.ai)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900/60 border border-slate-800 rounded-lg">
            <span className="text-xs text-slate-500">Data:</span>
            <span className="text-xs text-slate-300">Word analysis · Tafseer · Translations</span>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-3 px-3 py-2 bg-amber-950/30 border border-amber-900/30 rounded-xl">
          <p className="text-xs text-amber-500/80">
            ⚠️ For educational purposes only. Not a religious ruling (fatwa).
          </p>
        </div>

        {/* Content */}
        <div className="mt-4">
          {status === 'loading' && (
            <div className="flex items-center gap-3 text-slate-500 text-sm py-8">
              <span className="w-4 h-4 border-2 border-slate-700 border-t-emerald-500 rounded-full animate-spin flex-shrink-0" />
              <span>Fetching verse insights from Quran MCP…</span>
            </div>
          )}

          {(status === 'streaming' || status === 'done') && content && (
            <div className="bg-slate-900/40 border border-slate-800/60 rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-3 pb-3 border-b border-slate-800">
                <span className="text-xs text-emerald-400 font-medium">✨ Verse Insights</span>
                {status === 'streaming' && (
                  <span className="w-1.5 h-4 bg-emerald-500 animate-pulse rounded-sm" />
                )}
              </div>
              {/* Render content — split on section markers for structure */}
              <div className="text-sm text-slate-300 leading-relaxed space-y-3">
                {content.split('\n\n').filter(Boolean).map((block, i) => {
                  // Section headers (lines starting with ━, 📖, 📚, 🌐)
                  const isHeader = /^(━|📖|📚|🌐)/.test(block.trim());
                  return isHeader ? (
                    <p key={i} className="text-xs text-emerald-400/80 font-semibold uppercase tracking-wide border-t border-slate-800 pt-3 mt-1">
                      {block.trim().replace(/^━+\s*/, '').replace(/\s*━+$/, '')}
                    </p>
                  ) : (
                    <p key={i} className="whitespace-pre-line">{block}</p>
                  );
                })}
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="bg-red-950/40 border border-red-900/40 rounded-xl p-4">
              <p className="text-red-400 text-sm mb-2">{error}</p>
              <button onClick={fetchInsights} className="text-xs text-red-300 underline">
                Try again
              </button>
            </div>
          )}

          {status === 'done' && (
            <button
              onClick={fetchInsights}
              className="mt-4 w-full py-2.5 text-xs rounded-xl bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
            >
              ↺ Refresh insights
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
