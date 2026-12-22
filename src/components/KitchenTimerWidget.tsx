import { useCallback, useEffect, useState } from 'react';
import { Bell, Pause, Play, Timer, X } from 'lucide-react';

export interface ActiveTimer {
  id: string;
  label: string;
  stepNumber: number;
  secondsLeft: number;
  running: boolean;
  finished: boolean;
}

export function useCookTimers() {
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const hasRunning = timers.some((t) => t.running);

  useEffect(() => {
    if (!hasRunning) return;
    const id = window.setInterval(() => {
      let chimeTriggered = false;
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.running) return t;
          if (t.secondsLeft <= 1) {
            chimeTriggered = true;
            return { ...t, secondsLeft: 0, running: false, finished: true };
          }
          return { ...t, secondsLeft: t.secondsLeft - 1 };
        }),
      );
      if (chimeTriggered) playTimerChime();
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasRunning]);

  const startTimer = useCallback((stepNumber: number, seconds: number, label: string) => {
    const id = `${stepNumber}-${seconds}`;
    setTimers((prev) => {
      const existing = prev.find((t) => t.id === id);
      if (existing) {
        return prev.map((t) =>
          t.id === id ? { ...t, secondsLeft: seconds, running: true, finished: false } : t,
        );
      }
      return [...prev, { id, label, stepNumber, secondsLeft: seconds, running: true, finished: false }];
    });
  }, []);

  const togglePause = useCallback((id: string) => {
    setTimers((prev) => prev.map((t) => (t.id === id ? { ...t, running: !t.running } : t)));
  }, []);

  const addMinute = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, secondsLeft: t.secondsLeft + 60, running: true, finished: false } : t,
      ),
    );
  }, []);

  const dismiss = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { timers, startTimer, togglePause, addMinute, dismiss };
}

interface ActiveTimersBarProps {
  timers: ActiveTimer[];
  onTogglePause: (id: string) => void;
  onAddMinute: (id: string) => void;
  onDismiss: (id: string) => void;
}

export function playTimerChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    for (let pulse = 0; pulse < 4; pulse++) {
      const start = now + pulse * 0.36;
      [784, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, start + idx * 0.08);
        gain.gain.setValueAtTime(0.001, start + idx * 0.08);
        gain.gain.linearRampToValueAtTime(0.16, start + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + idx * 0.08 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start + idx * 0.08);
        osc.stop(start + idx * 0.08 + 0.26);
      });
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 2000);
  } catch {
    // AudioContext optional
  }
}

function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ActiveTimersBar({
  timers,
  onTogglePause,
  onAddMinute,
  onDismiss,
}: ActiveTimersBarProps) {
  if (timers.length === 0) return null;

  return (
    <div
      aria-label="Active cooking timers"
      className="flex flex-wrap items-center gap-2"
    >
      {timers.map((timer) => (
        <div
          key={timer.id}
          className={`inline-flex items-center gap-2 rounded-full border py-1 pl-3 pr-1.5 shadow-sm transition-colors ${
            timer.finished
              ? 'border-terracotta bg-terracotta text-white'
              : 'border-paper-border bg-paper-card text-espresso dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#FAF5ED]'
          }`}
        >
          {timer.finished ? (
            <Bell className="h-4 w-4 shrink-0 animate-bounce" aria-hidden="true" />
          ) : (
            <Timer
              className="h-4 w-4 shrink-0 text-terracotta dark:text-[#E59B84]"
              aria-hidden="true"
            />
          )}

          <span className="font-mono text-sm font-bold tracking-tight tabular-nums sm:text-base">
            {timer.finished ? 'Done!' : formatClock(timer.secondsLeft)}
          </span>

          <span
            className={`text-xs font-medium tabular-nums ${
              timer.finished
                ? 'text-white/90'
                : 'text-espresso-muted dark:text-[#C5B8AC]'
            }`}
          >
            Step {timer.stepNumber} · {timer.label}
          </span>

          <div className="ml-0.5 flex items-center gap-1">
            {!timer.finished && (
              <button
                type="button"
                onClick={() => onTogglePause(timer.id)}
                aria-label={timer.running ? `Pause ${timer.label} timer` : `Resume ${timer.label} timer`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-paper-border bg-paper-warm text-espresso transition-colors hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#FAF5ED]"
              >
                {timer.running ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onAddMinute(timer.id)}
              aria-label={`Add 1 minute to ${timer.label} timer`}
              className={`inline-flex h-8 items-center justify-center rounded-full px-2 text-xs font-semibold tabular-nums transition-colors ${
                timer.finished
                  ? 'bg-white/20 text-white hover:bg-white/30'
                  : 'border border-paper-border bg-paper-warm text-espresso hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#FAF5ED]'
              }`}
            >
              +1m
            </button>

            <button
              type="button"
              onClick={() => onDismiss(timer.id)}
              aria-label={`Dismiss ${timer.label} timer`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                timer.finished
                  ? 'text-white/90 hover:bg-white/20 hover:text-white'
                  : 'text-espresso-muted hover:bg-paper-warm hover:text-espresso dark:text-[#B5A89B] dark:hover:bg-charcoal-surface'
              }`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
