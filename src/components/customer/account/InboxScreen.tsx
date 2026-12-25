import React, { useEffect } from 'react';
import { Inbox, Package, Wallet, Gift, LifeBuoy, User, Megaphone, Trash2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { accountApi, InboxItem } from '../../../services/account';
import { SubScreen, EmptyState, ErrorBox, Loading, useLoad, timeAgo } from './ui';
import type { ScreenProps } from './types';
import type { Order } from '../../../types';

const KIND_ICON: Record<InboxItem['kind'], React.ReactNode> = {
  order: <Package className="w-5 h-5" />,
  wallet: <Wallet className="w-5 h-5" />,
  referral: <Gift className="w-5 h-5" />,
  support: <LifeBuoy className="w-5 h-5" />,
  account: <User className="w-5 h-5" />,
  promo: <Megaphone className="w-5 h-5" />
};

export const InboxScreen: React.FC<ScreenProps & { onOpenOrder?: (order: Order) => void }> = ({ onBack, go, onOpenOrder }) => {
  const { setInboxUnread, orders } = useApp();
  const inbox = useLoad(() => accountApi.inbox());

  // New messages appear while the screen is open.
  useEffect(() => {
    const onNew = (e: Event) => {
      const n = (e as CustomEvent<InboxItem>).detail;
      inbox.setData((prev) => (prev ? { notifications: [n, ...prev.notifications], unread: prev.unread + 1 } : prev));
    };
    window.addEventListener('freshbite:notification', onNew);
    return () => window.removeEventListener('freshbite:notification', onNew);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const markAll = async () => {
    const { unread } = await accountApi.markRead();
    setInboxUnread(unread);
    inbox.setData((prev) => (prev ? { unread, notifications: prev.notifications.map((n) => ({ ...n, read: true })) } : prev));
  };

  const openItem = async (n: InboxItem) => {
    if (!n.read) {
      accountApi.markRead([n.id]).then(({ unread }) => setInboxUnread(unread)).catch(() => undefined);
      inbox.setData((prev) =>
        prev ? { unread: Math.max(0, prev.unread - 1), notifications: prev.notifications.map((x) => (x.id === n.id ? { ...x, read: true } : x)) } : prev
      );
    }
    if (n.orderId && onOpenOrder) {
      const order = orders.find((o) => o.id === n.orderId);
      if (order) onOpenOrder(order);
    } else if (n.kind === 'support') go('help');
    else if (n.kind === 'wallet') go('wallet');
    else if (n.kind === 'referral') go('refer');
  };

  const remove = async (n: InboxItem) => {
    const { unread } = await accountApi.deleteInboxItem(n.id);
    setInboxUnread(unread);
    inbox.setData((prev) => (prev ? { unread, notifications: prev.notifications.filter((x) => x.id !== n.id) } : prev));
  };

  const list = inbox.data?.notifications || [];

  return (
    <SubScreen
      title="Inbox"
      onBack={onBack}
      action={
        inbox.data && inbox.data.unread > 0 ? (
          <button type="button" onClick={markAll} className="text-[14px] font-bold text-[#0062CC] px-2 min-h-[40px]">
            Mark all read
          </button>
        ) : undefined
      }
    >
      {inbox.loading && !inbox.data ? (
        <Loading />
      ) : inbox.error ? (
        <ErrorBox message={inbox.error} onRetry={inbox.reload} />
      ) : !list.length ? (
        <EmptyState icon={<Inbox className="w-6 h-6" />} title="You're all caught up" body="Order updates, rewards and replies from our team will land here." />
      ) : (
        <ul className="divide-y divide-black/[0.06] -mt-2">
          {list.map((n) => (
            <li key={n.id} className="flex items-start gap-3 py-3.5">
              <button type="button" onClick={() => openItem(n)} className="flex-1 min-w-0 flex items-start gap-3 text-left">
                <span
                  className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center ${n.read ? 'bg-[#F3F3F5] text-[#6E6E73]' : 'bg-forest text-white'}`}
                  aria-hidden
                >
                  {KIND_ICON[n.kind]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`text-[15px] leading-snug ${n.read ? 'font-semibold text-[#3A3A3C]' : 'font-bold text-black'}`}>{n.title}</span>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-[#34C759] shrink-0" aria-label="Unread" />}
                  </span>
                  <span className="block text-[13px] text-[#6E6E73] leading-snug mt-0.5">{n.body}</span>
                  <span className="block text-[12px] text-[#6E6E73] mt-1">{timeAgo(n.createdAt)}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => remove(n)}
                aria-label={`Delete “${n.title}”`}
                className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-[#AEAEB2] hover:text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </SubScreen>
  );
};
