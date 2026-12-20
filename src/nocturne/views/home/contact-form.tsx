import { Select } from '../../../Select';
import { useState } from 'react';
import { HudSubmit } from '@/components/ui/hud-submit';
import { read, storeKey } from '../../../league';
import { CONTACT } from '@/data/contact';
export type ContactData = { name: string; path: string };
export const ContactForm = ({
  onFill,
  onSent,
}: {
  onFill: (v: number) => void;
  onSent: (v: ContactData) => void;
}) => {
  const [team] = useState(read);
  const [name, setName] = useState(team.entry || team.name !== 'Olympus' ? team.name : '');
  const [path, setPath] = useState('draft');
  const [error, fail] = useState('');
  return (
    <form
      aria-labelledby="contact-title"
      className="contact-form"
      onSubmit={(e) => {
        e.preventDefault();
        const next = read(),
          value = name.trim();
        if (!value) return fail('Enter a team name.');
        if (next.entry && value !== next.name)
          return fail('Your team name is locked. Open your dashboard to review your lineup.');
        try {
          localStorage.setItem(storeKey, JSON.stringify({ ...next, name: value }));
          onSent({ name: value, path });
        } catch {
          fail('Enable browser storage to keep your changes.');
        }
      }}
    >
      <label className="contact-field">
        <span>Team name</span>
        <input
          className="contact-input"
          readOnly={!!team.entry}
          value={name}
          required
          maxLength={18}
          placeholder="Your team"
          onChange={(e) => {
            setName(e.target.value);
            onFill(e.target.value.trim() ? 2 : 0);
            fail('');
          }}
        />
      </label>
      <div className="contact-field">
        <span>Format</span>
        <Select
          label="Format"
          variant="paper"
          options={['Pick Five', 'Snake draft', 'Head-to-head']}
          value={path === 'draft' ? 'Pick Five' : path === 'leagues' ? 'Snake draft' : 'Head-to-head'}
          onChange={(format) => {
            setPath(
              format === 'Pick Five'
                ? 'draft'
                : format === 'Snake draft'
                  ? 'leagues'
                  : 'leagues/head-to-head',
            );
            onFill(name ? 3 : 1);
          }}
        />
      </div>
      <p className="contact-wide">
        Your team stays in this browser.{' '}
        {team.entry ? 'Your lineup is locked.' : 'You can change your name until you lock your lineup.'}
      </p>
      <HudSubmit label={CONTACT.submit} className="contact-wide contact-submit" />
      {error && (
        <p role="alert" className="contact-wide contact-note">
          {error}
        </p>
      )}
    </form>
  );
};
