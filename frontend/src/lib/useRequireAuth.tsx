'use client';

import { useState, useCallback } from 'react';
import { useAuthStore } from '@/store/authStore';
import { LoginPrompt } from '@/components/LoginPrompt';

interface Options {
  feature: string;
  icon: string;
}

export function useRequireAuth({ feature, icon }: Options) {
  const { user } = useAuthStore();
  const [showPrompt, setShowPrompt] = useState(false);

  const guard = useCallback(
    (action: () => void) => {
      if (user) {
        action();
      } else {
        setShowPrompt(true);
      }
    },
    [user]
  );

  const Prompt = showPrompt
    ? () => <LoginPrompt feature={feature} icon={icon} onClose={() => setShowPrompt(false)} />
    : null;

  return { guard, Prompt, isAuthed: !!user };
}
