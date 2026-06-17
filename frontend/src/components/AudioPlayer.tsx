'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAudioStore } from '@/store/audioStore';

export function AudioPlayer() {
  const {
    track, isPlaying, isLoading,
    pause, resume, stop, next, prev,
    setLoading, setPlaying,
    queue,
  } = useAudioStore();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  // Create audio element once
  useEffect(() => {
    audioRef.current = new Audio();
    audioRef.current.preload = 'metadata';
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  // Sync src + play/pause with store state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!track) {
      audio.pause();
      audio.src = '';
      return;
    }

    if (audio.src !== track.url) {
      audio.src = track.url;
      audio.load();
      setLoading(true);
      setProgress(0);
      setDuration(0);
    }

    if (isPlaying) {
      audio.play().catch(() => {
        setPlaying(false);
        setLoading(false);
      });
    } else {
      audio.pause();
    }
  }, [track?.url, isPlaying]); // eslint-disable-line

  // Wire events once
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onCanPlay    = () => setLoading(false);
    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onDuration   = () => setDuration(audio.duration || 0);
    const onEnded      = () => {
      const { next: go, queue: q, track: t } = useAudioStore.getState();
      const idx = q.findIndex((x) => x.verseKey === t?.verseKey);
      if (idx < q.length - 1) go();
      else setPlaying(false);
    };
    const onError = () => { setLoading(false); setPlaying(false); };
    const onWaiting = () => setLoading(true);
    const onPlaying = () => setLoading(false);

    audio.addEventListener('canplay',        onCanPlay);
    audio.addEventListener('timeupdate',     onTimeUpdate);
    audio.addEventListener('durationchange', onDuration);
    audio.addEventListener('ended',          onEnded);
    audio.addEventListener('error',          onError);
    audio.addEventListener('waiting',        onWaiting);
    audio.addEventListener('playing',        onPlaying);

    return () => {
      audio.removeEventListener('canplay',        onCanPlay);
      audio.removeEventListener('timeupdate',     onTimeUpdate);
      audio.removeEventListener('durationchange', onDuration);
      audio.removeEventListener('ended',          onEnded);
      audio.removeEventListener('error',          onError);
      audio.removeEventListener('waiting',        onWaiting);
      audio.removeEventListener('playing',        onPlaying);
    };
  }, []); // eslint-disable-line

  if (!track) return null;

  const idx      = queue.findIndex((t) => t.verseKey === track.verseKey);
  const hasPrev  = idx > 0;
  const hasNext  = idx < queue.length - 1;
  const pct      = duration > 0 ? (progress / duration) * 100 : 0;

  const fmt = (s: number) => {
    if (!isFinite(s) || isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    audio.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-slate-900/98 backdrop-blur border-t border-slate-700/60 px-4 py-3 shadow-2xl">
      {/* Progress bar */}
      <div
        className="w-full h-1 bg-slate-700 rounded-full mb-3 cursor-pointer overflow-hidden"
        onClick={seek}
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-emerald-500 rounded-full transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center gap-3">
        <Link href={`/ayah/${track.verseKey}`} className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-emerald-400 truncate">{track.verseKey}</p>
          <p className="text-xs text-slate-500 mt-0.5">{fmt(progress)} / {fmt(duration)}</p>
        </Link>

        <div className="flex items-center gap-1">
          <Btn onClick={prev} disabled={!hasPrev} label="Previous">⏮</Btn>

          <button
            onClick={isPlaying ? pause : resume}
            disabled={isLoading}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 flex items-center justify-center transition-colors text-white text-sm shadow-lg"
          >
            {isLoading
              ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin block" />
              : isPlaying ? '⏸' : '▶'}
          </button>

          <Btn onClick={next} disabled={!hasNext} label="Next">⏭</Btn>
        </div>

        <button
          onClick={stop}
          aria-label="Stop"
          className="text-slate-600 hover:text-slate-400 transition-colors text-xs ml-1"
        >✕</button>
      </div>
    </div>
  );
}

function Btn({ onClick, disabled, children, label }: {
  onClick: () => void; disabled: boolean; children: React.ReactNode; label: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-200 disabled:opacity-30 transition-colors text-sm"
    >
      {children}
    </button>
  );
}
