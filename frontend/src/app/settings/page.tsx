'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { useAudioStore } from '@/store/audioStore';
import { useSettingsStore } from '@/store/settingsStore';
import { setTelegramBackButton } from '@/lib/telegram';
import { quranApi, publicApi } from '@/lib/api';

interface Option { id: number; name: string; sub?: string }

export default function SettingsPage() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { reciterId, reciterName, setReciter, stop } = useAudioStore();
  const {
    translationId, translationName, setTranslation,
    tafseerId, tafseerName, setTafseer,
    theme, setTheme,
  } = useSettingsStore();

  const [reciters, setReciters]       = useState<Option[]>([]);
  const [translations, setTranslations] = useState<Option[]>([]);
  const [tafseers, setTafseers]       = useState<Option[]>([]);
  const [loading, setLoading]         = useState(true);

  // Bottom sheet state
  const [sheet, setSheet] = useState<null | 'reciter' | 'translation' | 'tafseer'>(null);

  useEffect(() => {
    setTelegramBackButton(true, () => router.push('/'));
    return () => setTelegramBackButton(false);
  }, [router]);

  useEffect(() => {
    const load = async () => {
      try {
        const [r1, r2, r3] = await Promise.allSettled([
          quranApi.getReciters(),
          quranApi.getSurahAudio(0, 0).catch(() => null), // unused, just parallel
          quranApi.getTafseerList(),
        ]);

        if (r1.status === 'fulfilled') {
          setReciters(
            (r1.value.data.recitations ?? []).map((r: any) => ({
              id: r.id,
              name: r.reciter_name,
              sub: r.style?.name,
            }))
          );
        }

        if (r3.status === 'fulfilled') {
          setTafseers(
            (r3.value.data.tafsirs ?? []).map((t: any) => ({
              id: t.id,
              name: t.name ?? t.author_name ?? `Tafseer #${t.id}`,
              sub: t.language_name,
            }))
          );
        }

        // Translations — fetch full list from quran.com + Ethiopian from quranenc
        try {
          const [tr, eth] = await Promise.allSettled([
            publicApi.get('/quran/translations'),
            quranApi.getEthiopianTranslations(),
          ]);

          const mainList = tr.status === 'fulfilled'
            ? (tr.value.data.translations ?? []).map((t: any) => ({
                id:   t.id,
                name: t.name ?? t.author_name ?? `Translation #${t.id}`,
                sub:  t.language_name ?? '',
              }))
            : [];

          const ethList = eth.status === 'fulfilled'
            ? (eth.value.data.translations ?? []).map((t: any) => ({
                id:   `qe:${t.key}`,   // prefix flags quranenc source
                name: t.name,
                sub:  t.language,
              }))
            : [];

          const fallback = [
            { id: 131, name: 'Sahih International', sub: 'english' },
            { id: 203, name: 'Dr. Mustafa Khattab', sub: 'english' },
          ];

          // Ethiopian first, then main list
          setTranslations([
            ...ethList,
            ...(mainList.length > 0 ? mainList : fallback),
          ]);
        } catch {
          setTranslations([
            { id: 131, name: 'Sahih International', sub: 'english' },
          ]);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleLogout = () => {
    stop();
    logout();
    router.push('/');
  };

  return (
    <>
      <div className="min-h-screen flex flex-col pb-10">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800/60 px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/')} className="text-slate-400 hover:text-slate-200 text-lg">←</button>
            <h1 className="text-sm font-semibold text-slate-100">Settings</h1>
          </div>
        </div>

        <div className="px-4 mt-5 space-y-6">

          {/* Account */}
          <Section title="Account">
            {user ? (
              <>
                <Row label="Signed in as" value={`${user.first_name}${user.id < 0 ? ' (Guest)' : ''}`} icon="👤" />
                <button
                  onClick={handleLogout}
                  className="w-full mt-2 py-2.5 text-sm rounded-xl bg-red-950/40 border border-red-900/40 text-red-400 hover:bg-red-950/60 transition-colors"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="py-2">
                <p className="text-sm text-slate-400 mb-3">Sign in to unlock audio, AI explanations, and saved preferences.</p>
                <a
                  href={`https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'smartquran_bot'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#2481cc] hover:bg-[#1a6aaa] text-white text-sm font-medium transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.12l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.833.941z"/>
                  </svg>
                  Continue with Telegram
                </a>
              </div>
            )}
          </Section>

          {/* Reading */}
          <Section title="Reading">
            <SettingRow
              label="Translation"
              value={translationName}
              icon="🌐"
              loading={loading}
              onClick={() => setSheet('translation')}
            />
          </Section>

          {/* Audio */}
          <Section title="Audio">
            <SettingRow
              label="Reciter"
              value={reciterName}
              icon="🎙️"
              loading={loading}
              onClick={() => setSheet('reciter')}
            />
          </Section>

          {/* Tafseer */}
          <Section title="Tafseer">
            <SettingRow
              label="Default Source"
              value={tafseerName}
              icon="📚"
              loading={loading}
              onClick={() => setSheet('tafseer')}
            />
          </Section>

          {/* Appearance */}
          <Section title="Appearance">
            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-3">
                <span className="text-base">🎨</span>
                <span className="text-sm text-slate-300">Theme</span>
              </div>
              <div className="flex gap-2">
                {(['dark', 'light'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTheme(t)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-colors capitalize ${
                      theme === t
                        ? 'bg-emerald-900/60 border-emerald-700 text-emerald-400'
                        : 'bg-slate-800/60 border-slate-700 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {t === 'dark' ? '🌙 Dark' : '☀️ Light'}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          {/* About */}
          <Section title="About">
            <Row label="App"           value="Smart Quran v1.0"        icon="📖" />
            <Row label="Quran data"    value="Quran MCP · quran.com"   icon="🌐" />
            <Row label="Verse Insights" value="Powered by Quran MCP"   icon="✨" />
            <Row label="Audio"         value="verses.quran.com"        icon="🎙️" />
          </Section>

        </div>
      </div>

      {/* Bottom sheets */}
      {sheet && (
        <SheetWithSearch
          title={sheet === 'reciter' ? 'Select Reciter' : sheet === 'translation' ? 'Select Translation' : 'Select Tafseer'}
          options={sheet === 'reciter' ? reciters : sheet === 'translation' ? translations : tafseers}
          selectedId={sheet === 'reciter' ? reciterId : sheet === 'translation' ? translationId : tafseerId}
          onSelect={(opt) => {
            if (sheet === 'reciter') { setReciter(opt.id, opt.name); stop(); }
            else if (sheet === 'translation') setTranslation(opt.id, opt.name);
            else setTafseer(opt.id, opt.name);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
          searchable={sheet === 'translation'}
        />
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-800 transition-colors ${
                      isSelected ? 'text-emerald-400' : 'text-slate-300'
                    }`}
                  >
                    <span className="text-sm flex-1">{opt.name}</span>
                    {opt.sub && (
                      <span className="text-xs text-slate-600 bg-slate-800 px-2 py-0.5 rounded-full capitalize">
                        {opt.sub}
                      </span>
                    )}
                    {isSelected && <span className="text-emerald-400 text-xs">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        />
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-slate-500 uppercase tracking-widest mb-2 font-medium">{title}</p>
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl px-4 py-2 space-y-1 divide-y divide-slate-800/60">
        {children}
      </div>
    </div>
  );
}

function Row({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="text-base">{icon}</span>
      <span className="text-sm text-slate-400 flex-1">{label}</span>
      <span className="text-xs text-slate-500">{value}</span>
    </div>
  );
}

function SettingRow({ label, value, icon, onClick, loading }: {
  label: string; value: string; icon: string; onClick: () => void; loading: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 py-2.5 hover:opacity-80 transition-opacity text-left"
    >
      <span className="text-base">{icon}</span>
      <span className="text-sm text-slate-300 flex-1">{label}</span>
      {loading
        ? <span className="text-xs text-slate-600">Loading…</span>
        : <span className="text-xs text-emerald-400">{value} ›</span>
      }
    </button>
  );
}

function SheetWithSearch({
  title, options, selectedId, onSelect, onClose, searchable = false,
}: {
  title: string;
  options: Option[];
  selectedId: number;
  onSelect: (opt: Option) => void;
  onClose: () => void;
  searchable?: boolean;
}) {
  const [q, setQ] = useState('');
  const filtered = searchable && q.trim()
    ? options.filter((o) =>
        o.name.toLowerCase().includes(q.toLowerCase()) ||
        (o.sub ?? '').toLowerCase().includes(q.toLowerCase())
      )
    : options;

  return (
    <div className="fixed inset-0 z-50 flex items-end" onClick={onClose}>
      <div
        className="w-full bg-slate-900 border-t border-slate-700 rounded-t-2xl max-h-[75vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-slate-700 rounded-full" />
        </div>
        <div className="px-4 py-3 border-b border-slate-800 flex justify-between items-center">
          <p className="text-sm font-semibold text-slate-200">{title}</p>
          <button onClick={onClose} className="text-slate-500 text-sm">✕</button>
        </div>

        {searchable && (
          <div className="px-4 py-2 border-b border-slate-800">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search language or translator…"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-emerald-600"
              autoFocus
            />
            <p className="text-[10px] text-slate-600 mt-1.5">{filtered.length} of {options.length} translations</p>
          </div>
        )}

        <div className="overflow-y-auto flex-1 py-2">
          {filtered.map((opt) => (
            <button
              key={opt.id}
              onClick={() => onSelect(opt)}
              className={`w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-800 transition-colors ${
                opt.id === selectedId ? 'text-emerald-400' : 'text-slate-300'
              }`}
            >
              <span className="text-sm flex-1">{opt.name}</span>
              {opt.sub && (
                <span className="text-xs text-slate-600 bg-slate-800 px-2 py-0.5 rounded-full capitalize flex-shrink-0">
                  {opt.sub}
                </span>
              )}
              {opt.id === selectedId && <span className="text-emerald-400 text-xs">✓</span>}
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-slate-600 text-sm py-8">No results for &ldquo;{q}&rdquo;</p>
          )}
        </div>
      </div>
    </div>
  );
}
