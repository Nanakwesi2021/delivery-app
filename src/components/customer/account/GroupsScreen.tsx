import React, { useState } from 'react';
import { Layers, Plus, MapPin, UtensilsCrossed, Share2, Check, Trash2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, errorText, Person, SavedGroup } from '../../../services/account';
import { SubScreen, Sheet, Card, Field, Button, EmptyState, ErrorBox, Loading, useLoad, shareOrCopy } from './ui';
import type { ScreenProps } from './types';

const EMOJI = ['👥', '🏢', '🏡', '🎉', '⚽', '⛪', '🎓', '❤️'];

export const GroupsScreen: React.FC<ScreenProps & { onBrowseMenu: () => void }> = ({ onBack, go, onBrowseMenu }) => {
  const { setOrderFor, customerProfile, refreshAccount } = useApp();
  const data = useLoad(async () => {
    const [groups, people] = await Promise.all([accountApi.groups(), accountApi.people()]);
    return { groups, people };
  });
  const [editing, setEditing] = useState<Partial<SavedGroup> | null>(null);
  const [shared, setShared] = useState<string | null>(null);

  const people = data.data?.people || [];
  const byId = new Map(people.map((p) => [p.id, p]));

  const orderFor = (g: SavedGroup) => {
    setOrderFor({
      label: `${g.emoji} ${g.name}`,
      place: g.place?.address ? { address: g.place.address, lat: g.place.lat, lng: g.place.lng } : undefined,
      note: [g.note, g.memberIds.length ? `Group order for ${g.memberIds.length + 1} people` : ''].filter(Boolean).join(' • ') || undefined
    });
    onBrowseMenu();
  };

  const invite = async (g: SavedGroup) => {
    const names = g.memberIds.map((id) => byId.get(id)?.name.split(' ')[0]).filter(Boolean);
    const result = await shareOrCopy({
      title: `${g.name} on FreshBite`,
      text: `${names.length ? `${names.join(', ')}: ` : ''}I'm ordering for ${g.name} on FreshBite. Have a look at the menu and tell me what you'd like:`,
      url: location.origin
    });
    setShared(result === 'copied' ? 'Message copied — paste it in your group chat.' : null);
  };

  return (
    <SubScreen
      title="Saved groups"
      onBack={onBack}
      action={
        <button type="button" onClick={() => setEditing({ emoji: '👥', memberIds: [] })} aria-label="New group" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/[0.05]">
          <Plus className="w-5 h-5" aria-hidden />
        </button>
      }
    >
      <p className="text-[14px] text-[#6E6E73] leading-relaxed">
        Save your office, family or team with where they eat. Start an order for them in one tap — the address and a note for the kitchen are filled in for you.
      </p>
      {shared && <p className="text-[13px] text-[#0B7A4B] font-semibold" role="status">{shared}</p>}

      {data.loading && !data.data ? (
        <Loading />
      ) : data.error ? (
        <ErrorBox message={data.error} onRetry={data.reload} />
      ) : !data.data?.groups.length ? (
        <EmptyState
          icon={<Layers className="w-6 h-6" />}
          title="No groups yet"
          body="Create a group like “Office lunch” or “Sunday family dinner”."
          action={<Button onClick={() => setEditing({ emoji: '👥', memberIds: [] })}>Create a group</Button>}
        />
      ) : (
        <div className="space-y-3">
          {data.data.groups.map((g) => (
            <Card key={g.id} className="p-4 space-y-3">
              <button type="button" onClick={() => setEditing(g)} className="w-full flex items-start gap-3 text-left">
                <span className="w-11 h-11 shrink-0 rounded-[14px] bg-white border border-black/[0.06] flex items-center justify-center text-[22px]" aria-hidden>
                  {g.emoji}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-bold text-black">{g.name}</span>
                  <span className="block text-[13px] text-[#6E6E73] mt-0.5">
                    You{g.memberIds.length ? ` + ${g.memberIds.map((id) => byId.get(id)?.name.split(' ')[0]).filter(Boolean).join(', ')}` : ''}
                  </span>
                  {g.place && (
                    <span className="flex items-center gap-1 text-[13px] text-[#6E6E73] mt-0.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{g.place.address}</span>
                    </span>
                  )}
                </span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => orderFor(g)} className="min-h-[44px] rounded-[12px] bg-forest text-white text-[14px] font-bold flex items-center justify-center gap-1.5 apple-press">
                  <UtensilsCrossed className="w-4 h-4" aria-hidden /> Start order
                </button>
                <button type="button" onClick={() => invite(g)} className="min-h-[44px] rounded-[12px] bg-white border border-black/10 text-black text-[14px] font-bold flex items-center justify-center gap-1.5 apple-press">
                  <Share2 className="w-4 h-4" aria-hidden /> Ask for picks
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <GroupSheet
          group={editing}
          people={people}
          places={customerProfile.savedAddresses}
          onClose={() => setEditing(null)}
          onManagePeople={() => go('people')}
          onSaved={(g) => {
            data.setData((prev) => (prev ? { ...prev, groups: prev.groups.some((x) => x.id === g.id) ? prev.groups.map((x) => (x.id === g.id ? g : x)) : [g, ...prev.groups] } : prev));
            refreshAccount();
            setEditing(null);
          }}
          onRemoved={(id) => {
            data.setData((prev) => (prev ? { ...prev, groups: prev.groups.filter((x) => x.id !== id) } : prev));
            refreshAccount();
            setEditing(null);
          }}
        />
      )}
    </SubScreen>
  );
};

const GroupSheet: React.FC<{
  group: Partial<SavedGroup>;
  people: Person[];
  places: { id: string; label: string; address: string; lat?: number; lng?: number }[];
  onClose: () => void;
  onSaved: (g: SavedGroup) => void;
  onRemoved: (id: string) => void;
  onManagePeople: () => void;
}> = ({ group, people, places, onClose, onSaved, onRemoved, onManagePeople }) => {
  const [name, setName] = useState(group.name || '');
  const [emoji, setEmoji] = useState(group.emoji || '👥');
  const [members, setMembers] = useState<string[]>(group.memberIds || []);
  const [placeAddress, setPlaceAddress] = useState(group.place?.address || '');
  const [note, setNote] = useState(group.note || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const savedMatch = places.find((p) => p.address === placeAddress);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = {
        name: name.trim(),
        emoji,
        memberIds: members,
        note: note.trim(),
        place: placeAddress.trim()
          ? { label: savedMatch?.label, address: placeAddress.trim(), ...(savedMatch?.lat !== undefined ? { lat: savedMatch.lat, lng: savedMatch.lng } : {}) }
          : null
      };
      onSaved(group.id ? await accountApi.updateGroup(group.id, body) : await accountApi.createGroup(body));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!group.id) return;
    setBusy(true);
    try {
      await accountApi.removeGroup(group.id);
      onRemoved(group.id);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={group.id ? 'Edit group' : 'New group'}
      onClose={onClose}
      footer={
        <div className="space-y-2">
          {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}
          <Button onClick={save} busy={busy} disabled={!name.trim()}>
            Save group
          </Button>
          {group.id && (
            <button type="button" onClick={remove} disabled={busy} className="w-full text-[14px] font-bold text-red-600 py-2 flex items-center justify-center gap-1.5">
              <Trash2 className="w-4 h-4" aria-hidden /> Delete group
            </button>
          )}
        </div>
      }
    >
      <div className="flex gap-2 overflow-x-auto no-scrollbar" role="radiogroup" aria-label="Group icon">
        {EMOJI.map((e) => (
          <button
            key={e}
            type="button"
            role="radio"
            aria-checked={emoji === e}
            onClick={() => setEmoji(e)}
            className={`w-11 h-11 shrink-0 rounded-[12px] text-[22px] flex items-center justify-center border ${emoji === e ? 'border-forest bg-[#F3F3F5]' : 'border-black/10'}`}
          >
            {e}
          </button>
        ))}
      </div>
      <Field label="Group name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Office lunch" />

      <div className="space-y-1.5">
        <span className="flex items-center justify-between">
          <span className="text-[13px] font-bold text-[#3A3A3C]">Who's in it</span>
          <button type="button" onClick={onManagePeople} className="text-[13px] font-bold text-[#0062CC]">
            Manage People
          </button>
        </span>
        {people.length === 0 ? (
          <p className="text-[13px] text-[#6E6E73]">Add people in People first, then pick them here.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {people.map((p) => {
              const on = members.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMembers(on ? members.filter((m) => m !== p.id) : [...members, p.id])}
                  className={`px-3 min-h-[40px] rounded-full text-[14px] font-semibold border flex items-center gap-1.5 ${
                    on ? 'bg-forest text-white border-forest' : 'bg-white text-black border-black/15'
                  }`}
                >
                  {on && <Check className="w-3.5 h-3.5" aria-hidden />}
                  {p.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <span className="block text-[13px] font-bold text-[#3A3A3C]">Where you eat</span>
        {places.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {places.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={placeAddress === p.address}
                onClick={() => setPlaceAddress(placeAddress === p.address ? '' : p.address)}
                className={`px-3 min-h-[40px] rounded-full text-[14px] font-semibold border ${
                  placeAddress === p.address ? 'bg-forest text-white border-forest' : 'bg-white text-black border-black/15'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
        <input
          value={placeAddress}
          onChange={(e) => setPlaceAddress(e.target.value)}
          placeholder="Address (optional)"
          aria-label="Group address"
          maxLength={300}
          className="w-full text-base px-3.5 py-3 rounded-[12px] bg-[#F6F6F8] border border-black/[0.06] text-black focus:outline-none focus:border-forest"
        />
      </div>

      <Field label="Note for the kitchen (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Label each pack with a name" />
    </Sheet>
  );
};
