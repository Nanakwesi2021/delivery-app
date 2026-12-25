import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Plus, Share2, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, clearGroupCode, errorText, GroupCart, pendingGroupCode } from '../../../services/account';
import { buildLine, GROUP_LINE, isGroupLine, optionsText, toPick } from '../../../utils/cart';
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Loading, Row, RowList, SectionTitle, Sheet, SubScreen, ghs, shareOrCopy, useLoad } from './ui';
import type { ScreenProps } from './types';

const STATUS: Record<GroupCart['status'], React.ReactNode> = {
  open: <Badge tone="green">Open</Badge>,
  locked: <Badge tone="amber">Paying</Badge>,
  ordered: <Badge tone="gray">Ordered</Badge>,
  cancelled: <Badge tone="gray">Closed</Badge>
};

interface Props extends ScreenProps {
  groupId?: string;
  onBrowseMenu: () => void;
  onOpenCart: () => void;
}

export const GroupCheckoutScreen: React.FC<Props> = ({ onBack, groupId, onBrowseMenu, onOpenCart }) => {
  const [openId, setOpenId] = useState<string | null>(groupId || null);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const groups = useLoad(() => accountApi.groupCarts());

  const put = (g: GroupCart) =>
    groups.setData((prev) => (g.status === 'cancelled' ? (prev || []).filter((x) => x.id !== g.id) : prev?.some((x) => x.id === g.id) ? prev.map((x) => (x.id === g.id ? g : x)) : [g, ...(prev || [])]));

  // Friends' picks arrive while the page is open.
  useEffect(() => {
    const onChange = (e: Event) => put((e as CustomEvent<GroupCart>).detail);
    window.addEventListener('freshbite:group-cart', onChange);
    return () => window.removeEventListener('freshbite:group-cart', onChange);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const enter = async (get: () => Promise<GroupCart>) => {
    setBusy(true);
    setError(null);
    try {
      const g = await get();
      put(g);
      setOpenId(g.id);
      setNaming(false);
      setCode('');
      setName('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  // Opened from a shared link, once the list is in (so it cannot overwrite the new group).
  const ready = !!groups.data;
  useEffect(() => {
    const linked = pendingGroupCode();
    if (!ready || !linked) return;
    clearGroupCode();
    enter(() => accountApi.joinGroupCart(linked));
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = groups.data?.find((g) => g.id === openId);
  if (open) {
    return <GroupDetail key={open.id} group={open} onBack={() => setOpenId(null)} onChange={put} onGone={() => { setOpenId(null); groups.reload(); }} onBrowseMenu={onBrowseMenu} onOpenCart={onOpenCart} />;
  }

  return (
    <SubScreen key="groups" title="Group checkout" onBack={onBack} footer={groups.data?.length ? <Button onClick={() => setNaming(true)}>Start a group</Button> : undefined}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enter(() => accountApi.joinGroupCart(code));
        }}
        className="space-y-3"
      >
        <Field
          label="Join with a code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. K7PM4XWQ"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
          className="font-mono"
          error={naming ? null : error}
        />
        <Button type="submit" variant="secondary" busy={busy && !naming} disabled={code.trim().length < 4}>
          Join group
        </Button>
      </form>

      <section>
        <SectionTitle>Your groups</SectionTitle>
        {groups.loading && !groups.data ? (
          <Loading />
        ) : groups.error ? (
          <ErrorBox message={groups.error} onRetry={groups.reload} />
        ) : !groups.data?.length ? (
          <EmptyState
            icon={<UserPlus className="w-6 h-6" />}
            title="Order together"
            body="Share a link, let everyone add their own dishes, then pay once for the whole group."
            action={<Button onClick={() => setNaming(true)}>Start a group</Button>}
          />
        ) : (
          <Card className="px-4">
            <RowList>
              {groups.data.map((g) => (
                <Row
                  key={g.id}
                  icon={<UserPlus className="w-6 h-6" />}
                  title={
                    <span className="flex items-center gap-2">
                      <span className="truncate">{g.name}</span>
                      {STATUS[g.status]}
                    </span>
                  }
                  subtitle={`${g.members.length} ${g.members.length === 1 ? 'person' : 'people'}${g.isHost ? ', you pay' : ''}`}
                  onClick={() => setOpenId(g.id)}
                />
              ))}
            </RowList>
          </Card>
        )}
      </section>

      {naming && (
        <Sheet
          title="Start a group"
          onClose={() => {
            setNaming(false);
            setError(null);
          }}
          footer={
            <Button busy={busy} disabled={!name.trim()} onClick={() => enter(() => accountApi.createGroupCart(name.trim()))}>
              Start group
            </Button>
          }
        >
          <Field label="Group name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Friday lunch" error={error} autoFocus />
          <p className="text-[13px] text-[#6E6E73] leading-relaxed">You pay for everyone's dishes in one order. The group stays open for 24 hours.</p>
        </Sheet>
      )}
    </SubScreen>
  );
};

const GroupDetail: React.FC<{
  group: GroupCart;
  onBack: () => void;
  onChange: (g: GroupCart) => void;
  onGone: () => void;
  onBrowseMenu: () => void;
  onOpenCart: () => void;
}> = ({ group, onBack, onChange, onGone, onBrowseMenu, onOpenCart }) => {
  const { products, cart, addLinesToCart, removeFromCart, groupTask, setGroupTask } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const isOpen = group.status === 'open';
  const me = group.members.find((m) => m.isMe);
  const people = group.members.map((m) => ({
    ...m,
    // Named on the ticket so the food can be handed round.
    lines: m.items.map((i) => buildLine(products, { ...i, specialInstructions: [`For ${m.name}`, i.specialInstructions].filter(Boolean).join('. ') }, GROUP_LINE))
  }));
  const lines = people.flatMap((p) => p.lines.filter((l) => l !== null));
  const missing = people.reduce((n, p) => n + p.lines.filter((l) => l === null).length, 0);
  const total = lines.reduce((s, l) => s + l.lineTotal, 0);
  const myBag = cart.filter((l) => !isGroupLine(l));

  const attempt = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const emptyGroupLines = () => cart.filter(isGroupLine).forEach((l) => removeFromCart(l.cartItemId));

  const share = async () => {
    const result = await shareOrCopy({
      title: `${group.name} on FreshBite`,
      text: `Add your dishes to “${group.name}” on FreshBite. Open the link, or enter the code ${group.code} in Profile › Group checkout.`,
      url: `${location.origin}/?group=${group.code}`
    });
    setCopied(result === 'copied');
  };

  const addBag = () =>
    attempt(async () => {
      onChange(await accountApi.setGroupPicks(group.id, [...(me?.items || []), ...myBag.map(toPick)]));
      myBag.forEach((l) => removeFromCart(l.cartItemId));
      setGroupTask(null);
    });

  const removePick = (index: number) =>
    attempt(async () => onChange(await accountApi.setGroupPicks(group.id, (me?.items || []).filter((_, i) => i !== index))));

  const checkOut = () =>
    attempt(async () => {
      // Closed first, then read: nobody's late change can be missed.
      const locked = await accountApi.setGroupStatus(group.id, 'locked');
      onChange(locked);
      emptyGroupLines();
      addLinesToCart(
        locked.members.flatMap((m) =>
          m.items.flatMap((i) => buildLine(products, { ...i, specialInstructions: [`For ${m.name}`, i.specialInstructions].filter(Boolean).join('. ') }, GROUP_LINE) || [])
        )
      );
      setGroupTask({ id: group.id, name: group.name, step: 'paying' });
      onOpenCart();
    });

  const reopen = () =>
    attempt(async () => {
      onChange(await accountApi.setGroupStatus(group.id, 'open'));
      emptyGroupLines();
      if (groupTask?.id === group.id) setGroupTask(null);
    });

  const leave = () =>
    attempt(async () => {
      if (group.isHost) await accountApi.setGroupStatus(group.id, 'cancelled');
      else await accountApi.leaveGroupCart(group.id);
      emptyGroupLines();
      if (groupTask?.id === group.id) setGroupTask(null);
      onGone();
    });

  return (
    <SubScreen
      title={group.name}
      onBack={onBack}
      footer={
        group.isHost && isOpen && lines.length ? (
          <Button busy={busy} onClick={checkOut}>
            Check out for everyone, {ghs(total)}
          </Button>
        ) : group.isHost && group.status === 'locked' ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" busy={busy} onClick={reopen}>
              Reopen group
            </Button>
            <Button onClick={checkOut} disabled={busy || !lines.length}>
              Go to checkout
            </Button>
          </div>
        ) : undefined
      }
    >
      {group.status === 'ordered' && (
        <div role="status" className="rounded-[18px] bg-[#06C167]/10 p-4 flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#057A41] shrink-0" aria-hidden />
          <p className="text-[14px] font-semibold text-black">Ordered{group.orderNumber ? ` as ${group.orderNumber}` : ''}. {group.isHost ? 'Track it in the Orders tab.' : 'The host is tracking the delivery.'}</p>
        </div>
      )}
      {group.status === 'locked' && (
        <div role="status" className="rounded-[18px] bg-amber-50 p-4 flex items-center gap-3">
          <Lock className="w-5 h-5 text-amber-800 shrink-0" aria-hidden />
          <p className="text-[14px] font-semibold text-black">{group.isHost ? 'Picks are closed while you pay.' : 'The host is checking out, so picks are closed.'}</p>
        </div>
      )}
      {isOpen && (
        <div className="rounded-[22px] bg-forest text-white p-5 space-y-4">
          <div>
            <p className="text-[13px] text-white/70">Group code</p>
            <p className="text-[30px] font-mono font-bold leading-tight tracking-wider select-all">{group.code}</p>
          </div>
          <button type="button" onClick={share} className="w-full min-h-[48px] rounded-[14px] bg-white text-black text-[15px] font-bold flex items-center justify-center gap-2 apple-press">
            <Share2 className="w-4 h-4" aria-hidden /> Invite people
          </button>
          {copied && <p role="status" className="text-[13px] font-semibold">Invite copied. Paste it in your group chat.</p>}
        </div>
      )}
      {error && <ErrorBox message={error} />}
      {missing > 0 && group.status !== 'ordered' && (
        <p className="text-[13px] font-semibold text-amber-800">
          {missing} {missing === 1 ? 'dish is' : 'dishes are'} sold out and won't be ordered.
        </p>
      )}

      {people.map((p) => (
        <section key={p.id}>
          <SectionTitle>
            {p.isMe ? 'Your picks' : p.name}
            {p.isHost && !p.isMe ? ' (host)' : ''}
          </SectionTitle>
          <Card className="px-4">
            {p.lines.length > 0 && (
              <RowList>
                {p.lines.map((line, i) => (
                  <div key={i} className="min-h-[60px] py-3 flex items-center gap-3">
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-semibold text-black truncate">{line ? `${line.quantity} × ${line.product.name}` : 'Sold out'}</span>
                      {line && <span className="block text-[13px] text-[#6E6E73] truncate">{[optionsText(line), p.items[i].specialInstructions].filter(Boolean).join(', ')}</span>}
                    </span>
                    {line && <span className="text-[14px] font-bold text-black shrink-0">{ghs(line.lineTotal)}</span>}
                    {p.isMe && isOpen && (
                      <button type="button" disabled={busy} onClick={() => removePick(i)} aria-label={`Remove ${line?.product.name || 'dish'}`} className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-[#6E6E73] hover:bg-black/[0.05]">
                        <Trash2 className="w-4 h-4" aria-hidden />
                      </button>
                    )}
                  </div>
                ))}
              </RowList>
            )}
            {!p.lines.length && <p className="py-4 text-[14px] text-[#6E6E73]">{p.isMe ? 'Nothing yet.' : 'Still choosing.'}</p>}
          </Card>
          {p.isMe && isOpen && (
            <div className="mt-3 space-y-2">
              {myBag.length > 0 && (
                <Button variant="secondary" busy={busy} onClick={addBag}>
                  Add my bag to the group ({myBag.length})
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  setGroupTask({ id: group.id, name: group.name, step: 'adding' });
                  onBrowseMenu();
                }}
              >
                <Plus className="w-4 h-4" aria-hidden /> Choose from the menu
              </Button>
            </div>
          )}
        </section>
      ))}

      {isOpen && (
        <button type="button" onClick={() => setLeaving(true)} className="w-full min-h-[44px] text-[14px] font-bold text-red-600">
          {group.isHost ? 'Close this group' : 'Leave this group'}
        </button>
      )}
      {leaving && (
        <Sheet title={group.isHost ? 'Close this group?' : 'Leave this group?'} onClose={() => setLeaving(false)} footer={<Button variant="danger" busy={busy} onClick={leave}>{group.isHost ? 'Close group' : 'Leave group'}</Button>}>
          <p className="text-[14px] text-[#3A3A3C]">{group.isHost ? "Everyone's picks will be removed and nothing is ordered." : 'Your picks will be removed.'}</p>
        </Sheet>
      )}
    </SubScreen>
  );
};
