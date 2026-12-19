import { IconBookmark, IconCheck } from '@tabler/icons-react';
import { local, type Lang } from '../lib/model';
import { useSaved } from '../lib/preferences';

export function Bookmark({
  lang,
  name,
  active,
  onClick,
  label = false,
}: {
  lang: Lang;
  name: string;
  active: boolean;
  onClick: () => void;
  label?: boolean;
}) {
  const tr = local(lang);
  const title = active ? tr('Remove from saved', 'Bỏ lưu') : tr('Save app', 'Lưu tiện ích');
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
      {label && <span>{active ? tr('Saved', 'Đã lưu') : tr('Save', 'Lưu')}</span>}
    </button>
  );
}
export function SaveError({ lang }: { lang: Lang }) {
  return (
    <p role="alert">
      {local(lang)(
        'Could not save. Check your browser’s storage settings.',
        'Không lưu được. Hãy kiểm tra cài đặt lưu trữ của trình duyệt.',
      )}
    </p>
  );
}
export default function Save({ lang, slug, name }: { lang: Lang; slug: string; name: string }) {
  const { saved, toggle, failed } = useSaved();
  return (
    <div>
      <Bookmark lang={lang} name={name} active={saved.has(slug)} onClick={() => toggle(slug)} label />
      {failed && <SaveError lang={lang} />}
    </div>
  );
}
