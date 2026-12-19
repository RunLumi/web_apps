import { IconBookmark, IconCheck } from '@tabler/icons-react';
import type { ControlsUi } from '../lib/i18n/ui';
import { useSaved } from '../lib/preferences';

export function Bookmark({
  common,
  name,
  active,
  onClick,
  label = false,
}: {
  common: ControlsUi;
  name: string;
  active: boolean;
  onClick: () => void;
  label?: boolean;
}) {
  const title = active ? common.removeFromSaved : common.saveApp;
  const Icon = active ? IconCheck : IconBookmark;
  return (
    <button
      className={label ? 'btn bookmark' : 'icon-btn bookmark'}
      onClick={onClick}
      aria-label={title + ' – ' + name}
      title={title}
      aria-pressed={active}
    >
      <Icon size={20} aria-hidden />
      {label && <span>{active ? common.saved : common.save}</span>}
    </button>
  );
}

export function SaveError({ common }: { common: ControlsUi }) {
  return <p role="alert">{common.saveError}</p>;
}

export default function Save({
  common,
  slug,
  name,
}: {
  common: ControlsUi;
  slug: string;
  name: string;
}) {
  const { saved, toggle, failed } = useSaved();
  return (
    <div>
      <Bookmark
        common={common}
        name={name}
        active={saved.has(slug)}
        onClick={() => toggle(slug)}
        label
      />
      {failed && <SaveError common={common} />}
    </div>
  );
}
