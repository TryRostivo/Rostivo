import { useState } from 'react';
import { ChevronDown, ArrowUpRight } from 'lucide-react';
import { Modal } from './ui';
import { topics, formats } from './guide';
import './rulebook.css';

export function Rulebook({ close, dashboard = false }: { close: () => void; dashboard?: boolean }) {
  const [active, pick] = useState(0);
  const category = topics[active];
  return (
    <Modal close={close} klass="manual" title="Rostivo rulebook">
      <span className="eyebrow">Rostivo · Weekly fantasy league</span>
      <h2>Rulebook</h2>
      <div className="rule-tabs" role="group" aria-label="Rulebook topics">
        {topics.map((t, i) => (
          <button key={t.title} aria-pressed={active === i} onClick={() => pick(i)}>
            {['League', 'Scoring', 'Protocol', 'Tap-in'][i]}
          </button>
        ))}
      </div>
      <div key={active} className="rule-items">
        <h3>{category.title}</h3>
        {category.items.map(([title, body]) => (
          <details name="rostivo-guides" key={title}>
            <summary>
              {title}
              <ChevronDown size={16} />
            </summary>
            <p>{body}</p>
          </details>
        ))}
        {active === 0 && (
          <>
            <h3>Draft formats</h3>
            {formats.map(([title, body, tab]) => (
              <details key={title} name="rostivo-guides">
                <summary>
                  {title}
                  <ChevronDown size={16} />
                </summary>
                <p>{body}</p>
                <a onClick={close} href={(dashboard ? '' : '/dashboard') + '#' + tab}>
                  Open {title} <ArrowUpRight size={15} />
                </a>
              </details>
            ))}
          </>
        )}
      </div>
      {!dashboard && (
        <a className="gold" href="/dashboard">
          Open dashboard <ArrowUpRight size={16} />
        </a>
      )}
    </Modal>
  );
}
