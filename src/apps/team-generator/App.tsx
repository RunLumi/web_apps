import { useState } from 'react';
import { IconArrowsShuffle } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { local, type AppProps } from '../../lib/model';
import { teams } from './teams';

export default function App({ lang }: AppProps) {
  const tr = local(lang);
  const [source, setSource] = useState('');
  const [count, setCount] = useState('2');
  const [result, setResult] = useState<string[][]>([]);
  const names = source
    .split(/\r?\n/)
    .map((n) => n.trim())
    .filter(Boolean);
  const valid =
    names.length <= 1000 &&
    Number.isInteger(+count) &&
    +count >= 2 &&
    +count <= Math.min(names.length, 50);
  const name = (i: number) => tr('Team ', 'Đội ') + (i + 1);
  const text = result.map((group, i) => name(i) + '\n' + group.join('\n')).join('\n\n');
  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>
            {tr('People', 'Thành viên')} ({names.length})
          </h2>
          <button
            className="btn"
            onClick={() => {
              setSource(source ? '' : 'An\nSam\nLan\nTú\nJo\nMinh\nVy');
              setResult([]);
            }}
          >
            {source ? tr('Clear', 'Xóa') : tr('Try example', 'Dùng ví dụ')}
          </button>
        </div>
        <label>
          {tr('One name per line', 'Mỗi người một dòng')}
          <textarea
            rows={7}
            maxLength={100000}
            value={source}
            autoComplete="off"
            spellCheck={false}
            placeholder={'An\nSam\nLan\nTú'}
            onChange={(e) => {
              setSource(e.target.value);
              setResult([]);
            }}
          />
        </label>
        {names.length !== new Set(names).size && (
          <p>{tr('Repeated names count separately.', 'Mỗi dòng trùng tên được tính riêng.')}</p>
        )}
        <label>
          {tr('Number of teams', 'Số đội')}
          <input
            type="number"
            min={2}
            max={Math.min(50, Math.max(2, names.length))}
            value={count}
            onChange={(e) => {
              setCount(e.target.value);
              setResult([]);
            }}
          />
        </label>
        {!valid && names.length > 0 && (
          <p role="alert">
            {tr(
              'Use 2–1,000 people and 2–50 teams. Each team needs at least one person.',
              'Cần 2–1.000 người và 2–50 đội. Mỗi đội cần ít nhất một người.',
            )}
          </p>
        )}
        <button
          className="btn primary"
          disabled={!valid}
          onClick={() => setResult(teams(names, +count))}
        >
          <IconArrowsShuffle size={20} />
          {result.length ? tr('Shuffle again', 'Trộn lại') : tr('Generate teams', 'Chia đội')}
        </button>
      </div>
      <div className="stack panel">
        <h2>{tr('Teams', 'Danh sách đội')}</h2>
        {result.length ? (
          <>
            <div className="stack table-scroll" aria-live="polite">
              {result.map((g, i) => (
                <section key={i}>
                  <h3>
                    {name(i)} ({g.length})
                  </h3>
                  <p>{g.join(' · ')}</p>
                </section>
              ))}
            </div>
            <div className="actions">
              <Copy lang={lang} text={text} />
              <Download lang={lang} text={text} name="teams.txt" />
            </div>
          </>
        ) : (
          <p>
            {tr(
              'Enter names or try the example. Nothing is saved when you close this tab.',
              'Nhập tên hoặc dùng ví dụ. Danh sách sẽ mất khi bạn đóng thẻ.',
            )}
          </p>
        )}
      </div>
    </div>
  );
}
