import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, Pause, Play, RotateCcw, Timer } from 'lucide-react';

export interface ExternalTimerTrigger {
  seconds: number;
  label: string;
  seq: number;
}

interface KitchenTimerWidgetProps {
  externalTrigger?: ExternalTimerTrigger | null;
}

const PRESETS = [
  { label: '3m', seconds: 180 },
  { label: '5m', seconds: 300 },
  { label: '10m', seconds: 600 },
  { label: '15m', seconds: 900 },
  { label: '30m', seconds: 1800 },
  { label: '45m', seconds: 2700 },
];

const ADJUSTMENTS = [
  { label: '-1m', delta: -60 },
  { label: '+1m', delta: 60 },
  { label: '+5m', delta: 300 },
];

function playChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    for (let pulse = 0; pulse < 4; pulse++) {
      const start = now + pulse * 0.36;
      const freqs = [784, 1046.5];
      freqs.forEach((freq, idx) => {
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

export function KitchenTimerWidget({ externalTrigger }: KitchenTimerWidgetProps) {
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [initialSeconds, setInitialSeconds] = useState(300);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!externalTrigger) return;
    setInitialSeconds(externalTrigger.seconds);
    setSecondsLeft(externalTrigger.seconds);
    setActiveLabel(externalTrigger.label);
    setFinished(false);
    setRunning(true);
  }, [externalTrigger]);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setFinished(true);
          playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    };
  }, [running]);

  const selectPreset = (sec: number) => {
    setRunning(false);
    setFinished(false);
    setActiveLabel(null);
    setInitialSeconds(sec);
    setSecondsLeft(sec);
    setShowPresets(false);
  };

  const adjustTime = (delta: number) => {
    setFinished(false);
    setSecondsLeft((prev) => {
      const next = Math.max(0, prev + delta);
      if (next === 0) setRunning(false);
      return next;
    });
    setInitialSeconds((prev) => Math.max(60, prev + delta));
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition-colors sm:gap-2.5 sm:px-3.5 sm:py-2 ${
        finished
          ? 'border-terracotta bg-terracotta/15 dark:bg-terracotta/25'
          : 'border-paper-border bg-paper-card dark:border-charcoal-border dark:bg-charcoal-elevated'
      }`}
    >
      <div className="flex items-center gap-1.5 sm:gap-2">
        {finished ? (
          <Bell className="h-4 w-4 animate-bounce text-terracotta sm:h-5 sm:w-5" aria-hidden="true" />
        ) : (
          <Timer className="h-4 w-4 text-terracotta dark:text-[#E59B84] sm:h-5 sm:w-5" aria-hidden="true" />
        )}
        <span className="font-mono text-lg font-bold tracking-tight tabular-nums text-espresso dark:text-[#FAF5ED] sm:text-2xl">
          {formatClock(secondsLeft)}
        </span>
        {activeLabel && (
          <span className="hidden rounded-full bg-terracotta-light px-2 py-0.5 text-xs font-semibold tabular-nums text-terracotta dark:bg-terracotta/25 dark:text-[#E59B84] sm:inline-flex">
            {activeLabel}
          </span>
        )}
      </div>

      <div className="flex flex-1 items-center justify-end gap-1 sm:flex-initial sm:justify-start sm:gap-1.5">
        <button
          type="button"
          onClick={() => {
            if (secondsLeft === 0) setSecondsLeft(initialSeconds);
            setFinished(false);
            setRunning((r) => !r);
          }}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-terracotta px-3 text-xs font-semibold text-white transition-colors hover:bg-terracotta-hover sm:min-h-[34px]"
        >
          {running ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{running ? 'Pause' : 'Start'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setFinished(false);
            setSecondsLeft(initialSeconds);
          }}
          aria-label="Reset timer"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-paper-border text-espresso-muted transition-colors hover:border-terracotta hover:text-espresso dark:border-charcoal-border dark:text-[#CFC3B8] sm:min-h-[34px] sm:min-w-[34px]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1 sm:ml-1 sm:border-l sm:border-paper-border sm:pl-2 sm:dark:border-charcoal-border">
          {ADJUSTMENTS.map((adj) => (
            <button
              key={adj.label}
              type="button"
              onClick={() => adjustTime(adj.delta)}
              className={`${
                adj.label === '+1m' ? 'inline-flex' : 'hidden sm:inline-flex'
              } min-h-[36px] items-center justify-center rounded-full border border-paper-border bg-paper-warm px-2.5 text-xs font-semibold tabular-nums text-espresso transition-colors hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#E2D7C8] sm:min-h-[34px]`}
            >
              {adj.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowPresets((v) => !v)}
          aria-expanded={showPresets}
          className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition-colors sm:hidden ${
            showPresets
              ? 'border-terracotta bg-terracotta-light text-terracotta dark:bg-terracotta/25 dark:text-[#E59B84]'
              : 'border-paper-border bg-paper-warm text-espresso-muted dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#C9BCB0]'
          }`}
        >
          <span>Presets</span>
          {showPresets ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div
        className={`${
          showPresets ? 'flex w-full pt-1' : 'hidden'
        } flex-wrap items-center gap-1 sm:flex sm:w-auto sm:pt-0`}
      >
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => selectPreset(p.seconds)}
            className={`inline-flex min-h-[36px] items-center justify-center rounded-full px-2.5 text-xs font-medium tabular-nums transition-colors sm:min-h-[34px] ${
              initialSeconds === p.seconds && !activeLabel
                ? 'bg-sage text-white'
                : 'bg-paper-warm text-espresso-muted hover:text-espresso dark:bg-charcoal-surface dark:text-[#C9BCB0]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
