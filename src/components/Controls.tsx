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
import { local, type Lang } from '../lib/model';

export function Copy({
  text,
  lang,
  link = false,
  children,
}: {
  text: string;
  lang: Lang;
  link?: boolean;
  children?: ReactNode;
}) {
  const tr = local(lang);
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
          ? tr('Copied', 'Đã chép')
          : children ||
            (link ? tr('Copy settings link', 'Chép liên kết cấu hình') : tr('Copy', 'Sao chép'))}
      </button>
      {state === 'failed' && (
        <label>
          {tr('Copy manually', 'Sao chép thủ công')}
          <textarea readOnly value={value()} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}
export function Download({
  lang,
  text,
  name,
  type = 'text/plain',
}: {
  lang: Lang;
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
      {local(lang)('Download', 'Tải xuống')} .{name.split('.').pop()}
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
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="range">
      <span className="row">
        {label}
        <strong>
          {value}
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
  lang,
  running,
  done,
  toggle,
  reset,
}: {
  lang: Lang;
  running: boolean;
  done: boolean;
  toggle: () => void;
  reset: () => void;
}) {
  const tr = local(lang);
  const Icon = running ? IconPlayerPause : IconPlayerPlay;
  return (
    <div className="actions">
      <button className="btn primary" onClick={toggle}>
        <Icon size={19} aria-hidden />
        {running
          ? tr('Pause', 'Tạm dừng')
          : done
            ? tr('Start again', 'Bắt đầu lại')
            : tr('Start', 'Bắt đầu')}
      </button>
      <button className="btn" onClick={reset}>
        <IconRestore size={19} aria-hidden />
        {tr('Reset', 'Đặt lại')}
      </button>
    </div>
  );
}
