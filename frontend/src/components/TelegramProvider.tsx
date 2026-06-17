'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { getTelegramInitData, isTelegramEnvironment, expandTelegramApp } from '@/lib/telegram';

export function TelegramProvider({ children }: { children: React.ReactNode }) {
  const { initFromStorage, loginWithTelegram } = useAuthStore();
  const { loadFromStorage } = useSettingsStore();

  useEffect(() => {
    let cancelled = false;
    // Load persisted settings immediately
    loadFromStorage();

    const attemptTelegramAuth = async () => {
      if (isTelegramEnvironment()) {
        const initData = getTelegramInitData();
        if (initData) {
          try { await loginWithTelegram(initData); return; } catch { /* fall through */ }
        }
      }
      if (!cancelled) initFromStorage();
    };

    const init = async () => {
      if (typeof window === 'undefined') return;
      if (!(window as any).Telegram?.WebApp) {
        const script = document.createElement('script');
        script.src = 'https://telegram.org/js/telegram-web-app.js';
        script.async = true;
        script.onload = async () => { if (!cancelled) { expandTelegramApp(); await attemptTelegramAuth(); } };
        script.onerror = () => { if (!cancelled) initFromStorage(); };
        document.head.appendChild(script);
      } else {
        expandTelegramApp();
        await attemptTelegramAuth();
      }
    };

    init();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <>{children}</>;
}
