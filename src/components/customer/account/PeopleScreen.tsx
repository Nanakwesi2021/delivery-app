import React, { useState } from 'react';
import { Users, Plus, Phone, Trash2, UtensilsCrossed, Contact } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, errorText, formatGhanaPhone, normalizeGhanaPhone, Person } from '../../../services/account';
import { SubScreen, Sheet, Card, Field, Button, EmptyState, ErrorBox, Loading, useLoad } from './ui';
import type { ScreenProps } from './types';

const RELATIONSHIPS = ['Family', 'Friend', 'Work', 'Other'];

/** Contact Picker API (Android Chrome). */
const canPickContacts = typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window;

export const PeopleScreen: React.FC<ScreenProps & { onBrowseMenu: () => void }> = ({ onBack, onBrowseMenu }) => {
  const { setOrderFor, refreshAccount } = useApp();
  const people = useLoad(() => accountApi.people());
  const [editing, setEditing] = useState<Partial<Person> | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<Person | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const upsert = (p: Person) => {
    people.setData((prev) => {
      const list = prev || [];
      const next = list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p];
      return next.sort((a, b) => a.name.localeCompare(b.name));
    });
    refreshAccount();
  };

  const importFromPhone = async () => {
    setImportMsg(null);
    try {
      const picked: { name?: string[]; tel?: string[] }[] = await (navigator as any).contacts.select(['name', 'tel'], { multiple: true });
      let added = 0;
      let skipped = 0;
      for (const c of picked) {
        const phone = (c.tel || []).map(normalizeGhanaPhone).find(Boolean);
        const name = (c.name || [])[0]?.trim();
        if (!phone || !name) {
          skipped++;
          continue;
        }
        try {
          upsert(await accountApi.addPerson({ name, phone }));
          added++;
        } catch {
          skipped++;
        }
      }
      setImportMsg(`Added ${added}${skipped ? `, skipped ${skipped} (already saved or not a Ghana mobile)` : ''}.`);
    } catch {
      /* user closed the picker */
    }
  };

  const sendFood = (p: Person) => {
    setOrderFor({ label: p.name, recipient: { name: p.name, phone: p.phone } });
    onBrowseMenu();
  };

  const list = people.data || [];

  return (
    <SubScreen
      title="People"
      onBack={onBack}
      action={
        <button type="button" onClick={() => setEditing({})} aria-label="Add person" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/[0.05]">
          <Plus className="w-5 h-5" aria-hidden />
        </button>
      }
    >
      <p className="text-[14px] text-[#6E6E73] leading-relaxed">
        Save the people you order for. Send them food and the rider calls them, not you. You can also add them to Saved groups.
      </p>

      {canPickContacts && (
        <Button variant="secondary" onClick={importFromPhone}>
          <Contact className="w-4 h-4" aria-hidden /> Add from my phone's contacts
        </Button>
      )}
      {importMsg && <p className="text-[13px] text-[#3A3A3C]" role="status">{importMsg}</p>}

      {people.loading && !people.data ? (
        <Loading />
      ) : people.error ? (
        <ErrorBox message={people.error} onRetry={people.reload} />
      ) : !list.length ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No one saved yet"
          body="Add family, friends or colleagues to send them meals in a couple of taps."
          action={<Button onClick={() => setEditing({})}>Add a person</Button>}
        />
      ) : (
        <ul className="divide-y divide-black/[0.06]">
          {list.map((p) => (
            <li key={p.id} className="py-3 flex items-center gap-3">
              <span className="w-11 h-11 shrink-0 rounded-full bg-[#F3F3F5] flex items-center justify-center text-[15px] font-black text-black" aria-hidden>
                {p.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </span>
              <button type="button" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} className="flex-1 min-w-0 text-left">
                <span className="block text-[15px] font-semibold text-black truncate">{p.name}</span>
                <span className="block text-[13px] text-[#6E6E73] truncate">
                  <span className="whitespace-nowrap">{formatGhanaPhone(p.phone)}</span>
                  {p.relationship ? ` • ${p.relationship}` : ''}
                </span>
              </button>
              <a href={`tel:${p.phone}`} aria-label={`Call ${p.name}`} className="w-10 h-10 rounded-full flex items-center justify-center text-black bg-[#F3F3F5] shrink-0">
                <Phone className="w-4 h-4" aria-hidden />
              </a>
              <button
                type="button"
                onClick={() => sendFood(p)}
                aria-label={`Send food to ${p.name}`}
                className="h-10 px-3 rounded-full bg-forest text-white text-[13px] font-bold flex items-center gap-1.5 shrink-0"
              >
                <UtensilsCrossed className="w-4 h-4" aria-hidden />
                <span className="hidden min-[400px]:inline">Send food</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <PersonSheet
          person={editing}
          onClose={() => setEditing(null)}
          onSaved={(p) => {
            upsert(p);
            setEditing(null);
          }}
          onRemove={editing.id ? () => setConfirmRemove(editing as Person) : undefined}
        />
      )}

      {confirmRemove && (
        <Sheet
          title={`Remove ${confirmRemove.name}?`}
          onClose={() => setConfirmRemove(null)}
          footer={
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setConfirmRemove(null)}>
                Keep
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await accountApi.removePerson(confirmRemove.id);
                  people.setData((prev) => (prev || []).filter((x) => x.id !== confirmRemove.id));
                  refreshAccount();
                  setConfirmRemove(null);
                  setEditing(null);
                }}
              >
                <Trash2 className="w-4 h-4" aria-hidden /> Remove
              </Button>
            </div>
          }
        >
          <p className="text-[14px] text-[#3A3A3C]">They'll also be taken out of any saved groups.</p>
        </Sheet>
      )}
    </SubScreen>
  );
};

const PersonSheet: React.FC<{ person: Partial<Person>; onClose: () => void; onSaved: (p: Person) => void; onRemove?: () => void }> = ({
  person,
  onClose,
  onSaved,
  onRemove
}) => {
  const [name, setName] = useState(person.name || '');
  const [phone, setPhone] = useState(person.phone ? formatGhanaPhone(person.phone) : '');
  const [relationship, setRelationship] = useState(person.relationship || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const phoneOk = !!normalizeGhanaPhone(phone);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = { name: name.trim(), phone, relationship };
      onSaved(person.id ? await accountApi.updatePerson(person.id, data) : await accountApi.addPerson(data));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={person.id ? 'Edit person' : 'Add a person'}
      onClose={onClose}
      footer={
        <div className="space-y-2">
          <Button onClick={save} busy={busy} disabled={!name.trim() || !phoneOk}>
            Save
          </Button>
          {onRemove && (
            <button type="button" onClick={onRemove} className="w-full text-[14px] font-bold text-red-600 py-2">
              Remove from People
            </button>
          )}
        </div>
      }
    >
      <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={80} autoFocus />
      <Field
        label="Ghana mobile number"
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="024 123 4567"
        error={phone && !phoneOk ? 'Enter a Ghana mobile number, e.g. 024 123 4567.' : error}
      />
      <div className="space-y-1.5">
        <span className="block text-[13px] font-bold text-[#3A3A3C]">Relationship</span>
        <div className="flex flex-wrap gap-2">
          {RELATIONSHIPS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={relationship === r}
              onClick={() => setRelationship(relationship === r ? '' : r)}
              className={`px-3.5 min-h-[40px] rounded-full text-[14px] font-semibold border ${
                relationship === r ? 'bg-forest text-white border-forest' : 'bg-white text-black border-black/15'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
};
