import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  Search,
  UsersRound,
  ArrowUpNarrowWide,
  ArrowDownWideNarrow,
  Trophy,
  ChartNoAxesCombined,
  ArrowLeftRight,
  Layers3,
  Shuffle,
} from 'lucide-react';
import './select.css';

type Props = {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  variant?: 'paper' | 'ink';
};
const symbols: Record<string, typeof Check> = {
  'Top score': Trophy,
  'Lowest cost': ArrowUpNarrowWide,
  'Highest cost': ArrowDownWideNarrow,
  'Least drawdown': ChartNoAxesCombined,
  'Pick Five': Layers3,
  'Snake draft': Shuffle,
  'Head-to-head': ArrowLeftRight,
};
export function Select({ label, value, options, onChange, variant = 'ink' }: Props) {
  const [open, show] = useState(false),
    [focus, setFocus] = useState(0),
    [query, search] = useState('');
  const trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const last = useRef({ text: '', tick: 0 });
  const id = useId(),
    grid = label === 'Managers',
    searchable = options.length > 15;
  const filtered = query
    ? options.filter((u) => u.toLowerCase().includes(query.trim().toLowerCase()))
    : options;
  const selected = Math.max(0, options.indexOf(value));
  const close = (restore = true) => {
    show(false);
    if (restore) trigger.current?.focus({ preventScroll: true });
  };
  function reveal(index = selected) {
    search('');
    setFocus(index);
    show(true);
  }
  function choose(n: number) {
    if (filtered[n] !== undefined) {
      onChange(filtered[n]);
      close();
    }
  }
  useLayoutEffect(() => {
    if (!open) return;
    const box = panel.current!,
      anchor = trigger.current!;
    if (box.showPopover && !box.matches(':popover-open')) box.showPopover();
    function position() {
      const r = anchor.getBoundingClientRect(),
        vv = window.visualViewport;
      const x = vv?.offsetLeft ?? 0,
        y = vv?.offsetTop ?? 0,
        w = vv?.width ?? window.innerWidth,
        h = vv?.height ?? window.innerHeight;
      if (r.bottom < y || r.top > y + h) {
        show(false);
        return;
      }
      const margin = 10,
        width = Math.max(0, Math.min(w - 2 * margin, Math.max(r.width, grid ? 252 : 222)));
      const left = Math.max(x + margin, Math.min(r.left, x + w - margin - width));
      const below = y + h - r.bottom - 17,
        above = r.top - y - 17;
      box.style.width = width + 'px';
      const desired = Math.min(searchable ? 350 : grid ? 230 : options.length * 45 + 63, h - margin * 2);
      const up = below < desired && above > below;
      const maxHeight = Math.min(desired, Math.max(up ? above : below, Math.min(h - 2 * margin, 156)));
      box.dataset.side = up ? 'up' : 'down';
      box.style.maxHeight = maxHeight + 'px';
      box.style.left = left + 'px';
      const top = up ? r.top - 7 - box.offsetHeight : r.bottom + 7;
      box.style.top = Math.max(y + margin, Math.min(y + h - margin - box.offsetHeight, top)) + 'px';
    }
    position();
    const vv = window.visualViewport;
    const ro = new ResizeObserver(position);
    ro.observe(anchor);
    ro.observe(box);
    window.addEventListener('resize', position);
    vv?.addEventListener('resize', position);
    vv?.addEventListener('scroll', position);
    const follow = (event: Event) => {
      if (!box.contains(event.target as Node)) position();
    };
    document.addEventListener('scroll', follow, true);
    if (searchable) input.current?.focus({ preventScroll: true });
    const remove = (event: Event) => {
      const el = event.target as Node;
      if (!box.contains(el) && !anchor.contains(el)) show(false);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    const focusAway = (event: FocusEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target !== document.body &&
        event.target !== document.documentElement
      )
        remove(event);
    };
    document.addEventListener('focusin', focusAway, true);
    document.addEventListener('keydown', escape, true);
    document.addEventListener('pointerdown', remove, true);

    return () => {
      document.removeEventListener('focusin', focusAway, true);
      ro.disconnect();
      window.removeEventListener('resize', position);
      vv?.removeEventListener('resize', position);
      vv?.removeEventListener('scroll', position);
      document.removeEventListener('scroll', follow, true);
      document.removeEventListener('pointerdown', remove, true);
      document.removeEventListener('keydown', escape, true);
      if (box.isConnected && box.hidePopover && box.matches(':popover-open')) box.hidePopover();
    };
  }, [open, grid, searchable, options.length]);
  useLayoutEffect(() => {
    if (!open) return;
    const el = panel.current?.querySelector<HTMLElement>('[data-index="' + focus + '"]');
    const list = el?.parentElement;
    if (!el || !list) return;
    if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight;
  }, [focus, query, open]);
  function keys(e: KeyboardEvent<HTMLElement>) {
    const key = e.key;
    if (key === 'Tab') {
      if (open) close(searchable);
      return;
    }
    if (key === 'Enter' || (key === ' ' && e.target !== input.current)) {
      e.preventDefault();
      if (open) choose(focus);
      else reveal();
      return;
    }
    const count = filtered.length;
    const step =
      key === 'ArrowDown'
        ? grid
          ? 3
          : 1
        : key === 'ArrowUp'
          ? grid
            ? -3
            : -1
          : grid && key === 'ArrowRight'
            ? 1
            : grid && key === 'ArrowLeft'
              ? -1
              : 0;
    if (step || key === 'Home' || key === 'End') {
      e.preventDefault();
      if (!open) {
        reveal(key === 'Home' ? 0 : key === 'End' ? options.length - 1 : selected);
        return;
      }
      if (count)
        setFocus(key === 'Home' ? 0 : key === 'End' ? count - 1 : (focus + step + count) % count);
    } else if (e.target !== input.current && key.length === 1 && !e.altKey && !e.metaKey && !e.ctrlKey) {
      const time = Date.now();
      last.current = {
        tick: time,
        text: (time - last.current.tick < 650 ? last.current.text : '') + key.toLowerCase(),
      };
      const n = options.findIndex((v) => v.toLowerCase().startsWith(last.current.text));
      if (n >= 0) {
        e.preventDefault();
        if (open) setFocus(n);
        else reveal(n);
      }
    }
  }
  const activeId = open && filtered[focus] !== undefined ? id + '-' + focus : undefined;
  const contents = open ? (
    <div
      ref={panel}
      className={'rv-options' + (grid ? ' rv-seats' : '')}
      popover="manual"
      data-lenis-prevent=""
      onKeyDown={keys}
    >
      <div className="rv-heading">
        <span>
          {grid
            ? 'Number of managers'
            : searchable
              ? 'Select trader'
              : label === 'Format'
                ? 'League format'
                : label}
        </span>
        <i aria-hidden="true" />
      </div>
      {searchable && (
        <div className="rv-query">
          <Search size={16} />
          <input
            ref={input}
            role="combobox"
            aria-autocomplete="list"
            aria-label="Find trader"
            aria-controls={id}
            aria-expanded="true"
            aria-activedescendant={activeId}
            value={query}
            placeholder="Find a trader"
            onChange={(e) => {
              search(e.target.value);
              setFocus(0);
            }}
          />
        </div>
      )}
      <div className="rv-list" role="listbox" id={id} aria-label={label}>
        {filtered.map((v, n) => {
          const Icon = symbols[v];
          return (
            <div
              key={v}
              role="option"
              data-index={n}
              id={id + '-' + n}
              aria-selected={v === value}
              data-active={focus === n}
              onPointerMove={(e) => {
                if (e.pointerType === 'mouse' && focus !== n) setFocus(n);
              }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(n)}
            >
              {Icon && <Icon size={17} strokeWidth={1.65} aria-hidden />}
              <span>{v}</span>
              {v === value && <Check aria-hidden size={grid ? 13 : 17} strokeWidth={2} />}
            </div>
          );
        })}
        {!filtered.length && (
          <div className="rv-none" role="status">
            No traders found
          </div>
        )}
      </div>
    </div>
  ) : null;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={'rv-select rv-' + variant}
        aria-label={label}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={!searchable ? activeId : undefined}
        onKeyDown={keys}
        onClick={() => (open ? close() : reveal())}
      >
        {grid && <UsersRound size={17} strokeWidth={1.7} aria-hidden />}
        <span>
          {value}
          {grid ? ' managers' : ''}
        </span>
        <i aria-hidden>
          <ChevronDown size={17} strokeWidth={1.8} />
        </i>
      </button>
      {contents && createPortal(contents, trigger.current?.closest('dialog') ?? document.body)}
    </>
  );
}
