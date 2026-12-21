import { useEffect, useState, type ReactNode } from 'react';
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconLink,
  IconPlayerPause,
  IconPlayerPlay,
  IconRestore,
} from '@tabler/icons-react';
import type { ControlsUi } from '../lib/i18n/ui';

export function Copy({
  text,
  common,
  link = false,
  children,
}: {
  text: string;
  common: ControlsUi;
  link?: boolean;
  children?: ReactNode;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    setState('idle');
  }, [text]);
  useEffect(() => {
    if (state !== 'copied') return;
    const id = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(id);
  }, [state]);
  const Icon = state === 'copied' ? IconCheck : link ? IconLink : IconCopy;
  const value = () => (link ? location.origin + location.pathname + '#' + text : text);
  return (
    <>
      <button
        className="btn"
        disabled={!text}
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value());
            setState('copied');
          } catch {
            setState('failed');
          }
        }}
      >
        <Icon size={18} aria-hidden />
        {state === 'copied'
          ? common.copied
          : children || (link ? common.copySettingsLink : common.copy)}
      </button>
      {state === 'failed' && (
        <label>
          {common.copyManually}
          <textarea readOnly value={value()} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}

export function Download({
  common,
  text,
  name,
  type = 'text/plain',
}: {
  common: ControlsUi;
  text: string;
  name: string;
  type?: string;
}) {
  return (
    <button
      className="btn primary"
      disabled={!text}
      onClick={() => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }}
    >
      <IconDownload size={18} aria-hidden />
      {common.download} .{name.split('.').pop()}
    </button>
  );
}

export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  format = String,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="range">
      <span className="row">
        {label}
        <strong>
          {format(value)}
          {unit}
        </strong>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function ClockControls({
  common,
  running,
  done,
  toggle,
  reset,
}: {
  common: ControlsUi;
  running: boolean;
  done: boolean;
  toggle: () => void;
  reset: () => void;
}) {
  const Icon = running ? IconPlayerPause : IconPlayerPlay;
  return (
    <div className="actions">
      <button className="btn primary" onClick={toggle}>
        <Icon size={19} aria-hidden />
        {running ? common.pause : done ? common.startAgain : common.start}
      </button>
      <button className="btn" onClick={reset}>
        <IconRestore size={19} aria-hidden />
        {common.reset}
      </button>
    </div>
  );
}
