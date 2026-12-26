import React, { useState } from 'react';
import { ListChecks, Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, errorText, ListItem, ShoppingList } from '../../../services/account';
import { buildLine, optionsText, toPick } from '../../../utils/cart';
import { onFoodImageError, sizedImage } from '../../../utils/image';
import type { SelectedCartItem } from '../../../types';
import { Button, Card, EmptyState, ErrorBox, Field, Loading, Row, RowList, Sheet, SubScreen, ghs, useLoad } from './ui';
import type { ScreenProps } from './types';

const toItem = (line: SelectedCartItem): ListItem => {
  const { specialInstructions: _note, quantity, ...pick } = toPick(line);
  return { ...pick, quantity: Math.min(20, quantity), name: line.product.name };
};

export const ShoppingListsScreen: React.FC<ScreenProps & { onBrowseMenu: () => void }> = ({ onBack, onBrowseMenu }) => {
  const { cart, products, addLinesToCart } = useApp();
  const lists = useLoad(() => accountApi.lists());
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = lists.data?.find((l) => l.id === openId);
  const replace = (l: ShoppingList) => lists.setData((prev) => (prev || []).map((x) => (x.id === l.id ? l : x)));

  if (open) {
    return (
      <ListDetail
        key={open.id}
        list={open}
        onBack={() => setOpenId(null)}
        onChange={replace}
        onRemoved={() => {
          lists.setData((prev) => (prev || []).filter((x) => x.id !== open.id));
          setOpenId(null);
        }}
        onAddToBag={(lines) => {
          addLinesToCart(lines);
          onBrowseMenu();
        }}
      />
    );
  }

  return (
    <SubScreen key="lists" title="Shopping lists" onBack={onBack} footer={lists.data?.length ? <Button onClick={() => setCreating(true)}>New list</Button> : undefined}>
      {lists.loading && !lists.data ? (
        <Loading />
      ) : lists.error ? (
        <ErrorBox message={lists.error} onRetry={lists.reload} />
      ) : !lists.data?.length ? (
        <EmptyState
          icon={<ListChecks className="w-6 h-6" />}
          title="No lists yet"
          body="Save the dishes you order often, then add them all to your bag in one tap."
          action={<Button onClick={() => setCreating(true)}>Create a list</Button>}
        />
      ) : (
        <Card className="px-4">
          <RowList>
            {lists.data.map((l) => {
              const total = l.items.reduce((s, i) => s + (buildLine(products, i)?.lineTotal || 0), 0);
              const n = l.items.reduce((s, i) => s + i.quantity, 0);
              return (
                <Row
                  key={l.id}
                  icon={<ListChecks className="w-6 h-6" />}
                  title={<span className="block truncate">{l.name}</span>}
                  subtitle={n ? `${n} ${n === 1 ? 'dish' : 'dishes'}, ${ghs(total)}` : 'Empty'}
                  onClick={() => setOpenId(l.id)}
                />
              );
            })}
          </RowList>
        </Card>
      )}
      {creating && (
        <NewListSheet
          bag={cart}
          onClose={() => setCreating(false)}
          onCreated={(l) => {
            lists.setData((prev) => [l, ...(prev || [])]);
            setCreating(false);
            setOpenId(l.id);
          }}
        />
      )}
    </SubScreen>
  );
};

const NewListSheet: React.FC<{ bag: SelectedCartItem[]; onClose: () => void; onCreated: (l: ShoppingList) => void }> = ({ bag, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [fromBag, setFromBag] = useState(bag.length > 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onCreated(await accountApi.createList({ name: name.trim(), items: fromBag ? bag.slice(0, 50).map(toItem) : [] }));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Sheet title="New list" onClose={onClose} footer={<Button onClick={save} busy={busy} disabled={!name.trim()}>Create list</Button>}>
      <Field label="List name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Weekday lunches" error={error} autoFocus />
      {bag.length > 0 && (
        <label className="flex items-center justify-between gap-3 min-h-[48px] cursor-pointer">
          <span className="text-[15px] font-semibold text-black">Start with what's in my bag ({bag.length})</span>
          <input type="checkbox" className="w-5 h-5 accent-forest" checked={fromBag} onChange={(e) => setFromBag(e.target.checked)} />
        </label>
      )}
    </Sheet>
  );
};

const ListDetail: React.FC<{
  list: ShoppingList;
  onBack: () => void;
  onChange: (l: ShoppingList) => void;
  onRemoved: () => void;
  onAddToBag: (lines: SelectedCartItem[]) => void;
}> = ({ list, onBack, onChange, onRemoved, onAddToBag }) => {
  const { products } = useApp();
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows = list.items.map((item) => ({ item, line: buildLine(products, item) }));
  const available = rows.flatMap((r) => (r.line ? [r.line] : []));
  const total = available.reduce((s, l) => s + l.lineTotal, 0);

  /** Shows the change at once and puts it back if it could not be saved. */
  const save = async (items: ListItem[]) => {
    setError(null);
    onChange({ ...list, items });
    try {
      await accountApi.updateList(list.id, { items });
    } catch (e) {
      onChange(list);
      setError(errorText(e));
    }
  };
  const setQty = (i: number, quantity: number) =>
    save(quantity < 1 ? list.items.filter((_, x) => x !== i) : list.items.map((it, x) => (x === i ? { ...it, quantity } : it)));

  const remove = async () => {
    try {
      await accountApi.removeList(list.id);
      onRemoved();
    } catch (e) {
      setConfirming(false);
      setError(errorText(e));
    }
  };

  return (
    <SubScreen
      title={list.name}
      onBack={onBack}
      action={
        <button type="button" onClick={() => setConfirming(true)} aria-label="Delete list" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/[0.05]">
          <Trash2 className="w-5 h-5" aria-hidden />
        </button>
      }
      footer={
        available.length ? (
          <Button onClick={() => onAddToBag(available)}>
            <ShoppingBag className="w-4 h-4" aria-hidden /> Add all to bag, {ghs(total)}
          </Button>
        ) : undefined
      }
    >
      {error && <ErrorBox message={error} />}
      {rows.length > 0 && (
        <Card className="px-4">
          <RowList>
            {rows.map(({ item, line }, i) => (
              <div key={`${item.productId}-${i}`} className="py-3 flex items-center gap-3">
                <span className="flex-1 min-w-0">
                  <span className={`block text-[15px] font-semibold truncate ${line ? 'text-black' : 'text-[#6E6E73] line-through'}`}>{line?.product.name || item.name}</span>
                  <span className="block text-[13px] text-[#6E6E73] truncate">{line ? `${optionsText(line)}, ${ghs(line.lineTotal)}` : 'Not available right now'}</span>
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setQty(i, item.quantity - 1)}
                    aria-label={item.quantity === 1 ? `Remove ${item.name}` : `Fewer ${item.name}`}
                    className="w-9 h-9 rounded-full bg-white border border-black/10 flex items-center justify-center"
                  >
                    {item.quantity === 1 ? <Trash2 className="w-3.5 h-3.5" aria-hidden /> : <Minus className="w-3.5 h-3.5" aria-hidden />}
                  </button>
                  <span className="w-6 text-center text-[15px] font-bold" aria-label={`Quantity ${item.quantity}`}>
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty(i, item.quantity + 1)}
                    disabled={item.quantity >= 20}
                    aria-label={`More ${item.name}`}
                    className="w-9 h-9 rounded-full bg-white border border-black/10 flex items-center justify-center disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden />
                  </button>
                </span>
              </div>
            ))}
          </RowList>
        </Card>
      )}
      {!rows.length && <EmptyState icon={<ListChecks className="w-6 h-6" />} title="This list is empty" body="Add dishes from the menu to get started." />}
      {list.items.length < 50 && (
        <Button variant="secondary" onClick={() => setAdding(true)}>
          <Plus className="w-4 h-4" aria-hidden /> Add dishes
        </Button>
      )}

      {adding && (
        <AddDishesSheet
          onClose={() => setAdding(false)}
          onAdd={(items) => {
            setAdding(false);
            const next = [...list.items];
            for (const it of items) {
              const same = next.findIndex((x) => x.productId === it.productId && x.sizeId === it.sizeId && !x.addonIds.length);
              if (same >= 0) next[same] = { ...next[same], quantity: Math.min(20, next[same].quantity + 1) };
              else next.push(it);
            }
            save(next.slice(0, 50));
          }}
        />
      )}
      {confirming && (
        <Sheet
          title="Delete this list?"
          onClose={() => setConfirming(false)}
          footer={
            <Button variant="danger" onClick={remove}>
              Delete list
            </Button>
          }
        >
          <p className="text-[14px] text-[#3A3A3C]">“{list.name}” will be removed. This doesn't affect any orders.</p>
        </Sheet>
      )}
    </SubScreen>
  );
};

const AddDishesSheet: React.FC<{ onClose: () => void; onAdd: (items: ListItem[]) => void }> = ({ onClose, onAdd }) => {
  const { products } = useApp();
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const found = products.filter((p) => p.isAvailable && p.name.toLowerCase().includes(q.trim().toLowerCase()));

  const add = () =>
    onAdd(
      chosen.flatMap((id) => {
        const line = buildLine(products, { productId: id, addonIds: [], quantity: 1 });
        return line ? [toItem(line)] : [];
      })
    );

  return (
    <Sheet
      title="Add dishes"
      onClose={onClose}
      footer={
        <Button onClick={add} disabled={!chosen.length}>
          {chosen.length ? `Add ${chosen.length} to list` : 'Add to list'}
        </Button>
      }
    >
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6E73]" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search dishes"
          placeholder="Search dishes"
          className="w-full text-base pl-10 pr-3.5 py-3 rounded-[12px] bg-[#F6F6F8] border border-black/[0.06] focus:outline-none focus:border-forest"
        />
      </div>
      <RowList>
        {found.map((p) => (
          <label key={p.id} className="py-2.5 flex items-center gap-3 cursor-pointer">
            <img src={sizedImage(p.imageUrl, 120)} alt="" onError={onFoodImageError} className="w-12 h-12 rounded-[12px] object-cover bg-black/[0.04]" />
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-black truncate">{p.name}</span>
              <span className="block text-[13px] text-[#6E6E73]">{ghs(p.price)}</span>
            </span>
            <input
              type="checkbox"
              className="w-5 h-5 accent-forest"
              checked={chosen.includes(p.id)}
              onChange={(e) => setChosen(e.target.checked ? [...chosen, p.id] : chosen.filter((x) => x !== p.id))}
            />
          </label>
        ))}
      </RowList>
      {!found.length && <p className="text-[14px] text-[#6E6E73] text-center py-4">No dishes found.</p>}
      <p className="text-[12px] text-[#6E6E73]">Dishes are added in the standard size. To save a size or extras, put the dish in your bag and create a list from it.</p>
    </Sheet>
  );
};
