'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAudioStore } from '@/store/audioStore';

const tabs = [
  { href: '/',           icon: '📖', label: 'Browse'    },
  { href: '/search',     icon: '🔍', label: 'Search'    },
  { href: '/bookmarks',  icon: '🔖', label: 'Saved'     },
  { href: '/settings',   icon: '⚙️', label: 'Settings'  },
];

export function BottomNav() {
  const pathname  = usePathname();
  const { track } = useAudioStore();

  // Hide when audio player is visible (it occupies the same space)
  const extraPb = track ? 'pb-24' : 'pb-16';

  const active = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <>
      {/* Spacer so content doesn't hide behind the bar */}
      <div className={extraPb} />

      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/98 backdrop-blur border-t border-slate-800 flex">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs transition-colors ${
              active(t.href)
                ? 'text-emerald-400'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className="text-base leading-none">{t.icon}</span>
            <span className="leading-none">{t.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
