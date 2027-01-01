'use client';
import {useEffect,useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronDown} from 'lucide-react';

export type BatchOption = {lectureGroup:string; tutorialGroup:string; practicalBatch:string};

export const BATCH_EVENT = 'daybook:batch';

export function savedBatch() {
  try { return localStorage.getItem('daybook.batch') ?? ''; } catch { return ''; }
}

export function selectBatch(group: BatchOption) {
  try { localStorage.setItem('daybook.batch', group.tutorialGroup); } catch {}
  window.dispatchEvent(new CustomEvent<string>(BATCH_EVENT, {detail: group.tutorialGroup}));
}

const quick = [
  {id:'1B17', hint:'Pool B · Chem/EEE'},
  {id:'1A17', hint:'Pool A · Phy/ED'},
];

export default function BatchSwitcher({batches}:{batches:BatchOption[]}) {
  const [current,setCurrent] = useState('');
  const [open,setOpen] = useState(false);
  const [search,setSearch] = useState('');

  useEffect(() => {
    const sync = () => setCurrent(savedBatch());
    sync();
    window.addEventListener(BATCH_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BATCH_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    const unique = Array.from(new Map(batches.map(b => [b.tutorialGroup, b])).values());
    if (!q) return unique.slice(0, 36);
    return unique.filter(b =>
      b.tutorialGroup.includes(q) || b.lectureGroup.includes(q) || b.practicalBatch.includes(q)
    ).slice(0, 36);
  }, [batches, search]);

  function pick(group: BatchOption) {
    selectBatch(group);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className="batch-chip db-tap"
        onClick={() => { setSearch(''); setOpen(true); }}
        aria-label={current ? `Switch batch (${current})` : 'Pick a batch'}
      >
        <span className="dot" aria-hidden="true"/>
        <span>{current || 'Batch'}</span>
        <ChevronDown size={13} aria-hidden="true"/>
      </button>

      {open && createPortal(
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Switch batch"
          onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="sheet-panel">
            <div className="sheet-handle" aria-hidden="true"/>
            <div className="sheet-head">
              <h2>Switch batch</h2>
              <button type="button" className="sheet-close db-tap" onClick={() => setOpen(false)}>Close</button>
            </div>
            <p className="sheet-note">Quick picks, or search all {new Set(batches.map(b => b.tutorialGroup)).size} batches.</p>
            <div className="quick-grid">
              {quick.map(item => {
                const group = batches.find(b => b.tutorialGroup === item.id);
                if (!group) return null;
                const active = current === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`quick-batch db-tap${active ? ' is-active' : ''}`}
                    onClick={() => pick(group)}
                  >
                    <span className="quick-batch-id">{item.id}</span>
                    <span className="quick-batch-hint">{item.hint}</span>
                  </button>
                );
              })}
            </div>
            <div className="entry">
              <input
                type="search"
                placeholder="Search batch (e.g. 1B17, 1A17)"
                value={search}
                onChange={e => setSearch(e.target.value)}
                autoCapitalize="characters"
                spellCheck={false}
                aria-label="Search batch"
              />
            </div>
            <div className="batch-grid">
              {filtered.map(b => (
                <button
                  key={b.tutorialGroup}
                  type="button"
                  className={`batch-option db-tap${current === b.tutorialGroup ? ' is-active' : ''}`}
                  onClick={() => pick(b)}
                >
                  {b.tutorialGroup}
                </button>
              ))}
            </div>
            {!filtered.length && <p className="cover-date">No matching batches found.</p>}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
