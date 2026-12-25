import React, { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { LANGUAGES, setLanguage, useLanguage } from '../../../i18n';
import { APP_ICONS, AppIconId, getAppIcon, iconUrl, setAppIcon } from '../../../services/appIcon';
import { isNative } from '../../../services/native';
import { Button, Card, ErrorBox, FaqList, Row, RowList, SectionTitle, SubScreen } from './ui';
import { FAQ } from './faq';
import type { AccountView, ScreenProps } from './types';

export const AppIconsScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const [chosen, setChosen] = useState<AppIconId>(getAppIcon);
  const [error, setError] = useState(false);

  const choose = async (id: AppIconId) => {
    setError(false);
    try {
      await setAppIcon(id);
      setChosen(id);
    } catch {
      setError(true);
    }
  };

  return (
    <SubScreen title="App Icons" onBack={onBack}>
      <p className="text-[14px] text-[#6E6E73] leading-relaxed">
        {isNative
          ? 'Pick how FreshBite looks on your home screen.'
          : 'Pick how FreshBite looks in your browser tab. To see it on your phone, choose an icon first, then add FreshBite to your home screen.'}
      </p>
      {error && <ErrorBox message="Your phone didn't let us change the icon. Please try again." />}
      <div className="grid grid-cols-3 gap-x-4 gap-y-6" role="radiogroup" aria-label="App icon">
        {APP_ICONS.map((i) => (
          <button key={i.id} type="button" role="radio" aria-checked={chosen === i.id} onClick={() => choose(i.id)} className="flex flex-col items-center gap-2.5 apple-press">
            <span className={`relative rounded-[22px] ${chosen === i.id ? 'ring-[3px] ring-forest ring-offset-2' : ''}`}>
              <img src={iconUrl(i.id)} alt="" width={76} height={76} className="w-[76px] h-[76px] rounded-[20px] border border-black/10" />
              {chosen === i.id && (
                <span className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-forest text-white border-2 border-white flex items-center justify-center">
                  <Check className="w-3 h-3" aria-hidden />
                </span>
              )}
            </span>
            <span className="text-[13px] font-semibold text-black">{i.name}</span>
          </button>
        ))}
      </div>
    </SubScreen>
  );
};

export const LanguageScreen: React.FC<ScreenProps> = ({ onBack }) => {
  const current = useLanguage();
  return (
    <SubScreen title="Language" onBack={onBack}>
      <Card className="px-4">
        <div role="radiogroup" aria-label="Language" className="divide-y divide-black/[0.06]">
          {LANGUAGES.map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={current === l.id} onClick={() => setLanguage(l.id)} className="w-full min-h-[60px] flex items-center gap-4 text-left">
              <span className="flex-1">
                <span className="block text-[15px] font-semibold text-black">{l.name}</span>
                {l.id !== 'en' && <span className="block text-[13px] text-[#6E6E73]">{l.english}</span>}
              </span>
              {current === l.id && <Check className="w-5 h-5 text-[#058F4C]" aria-hidden />}
            </button>
          ))}
        </div>
      </Card>
      <p className="text-[13px] text-[#6E6E73] leading-relaxed">
        This changes the tabs and your profile menus. Dish names, checkout and messages are still in English for now.
      </p>
    </SubScreen>
  );
};

export const FaqsScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const found = FAQ.filter((f) => !needle || `${f.q} ${f.a}`.toLowerCase().includes(needle));
  const topics = [...new Set(found.map((f) => f.topic))];
  return (
    <SubScreen title="FAQs" onBack={onBack}>
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6E73]" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search questions"
          placeholder="Search questions"
          className="w-full text-base pl-10 pr-3.5 py-3 rounded-[12px] bg-[#F6F6F8] border border-black/[0.06] text-black focus:outline-none focus:border-forest"
        />
      </div>
      {topics.map((topic) => (
        <section key={topic}>
          <SectionTitle>{topic}</SectionTitle>
          <FaqList items={found.filter((f) => f.topic === topic)} />
        </section>
      ))}
      <div className="text-center space-y-3 pt-2">
        <p className="text-[14px] text-[#6E6E73]">{found.length ? 'Still need help?' : `Nothing matches “${q.trim()}”. Our team can help.`}</p>
        <Button variant="secondary" onClick={() => go('help')}>
          Contact support
        </Button>
      </div>
    </SubScreen>
  );
};

const GUIDES: { title: string; sub: string; steps: string[]; action?: { label: string; view: AccountView } }[] = [
  {
    title: 'Place your first order',
    sub: 'From menu to your door',
    steps: [
      'On Home, tap a dish. Choose the size and extras, then tap Add to Order.',
      'Tap View Order, and drop a pin on the map where you want your food.',
      'Choose Mobile Money, card or cash, then place the order.',
      'Follow it in the Orders tab. Your rider shows on the map after pickup.'
    ]
  },
  {
    title: 'Order together with a group',
    sub: 'Everyone picks, one person pays',
    steps: [
      'Start a group and give it a name, like “Friday lunch”.',
      'Share the link. Each person adds dishes from their own phone.',
      'When everyone is done, the host taps Check out for everyone.',
      'The host pays once. Each dish is labelled with the name of who it is for.'
    ],
    action: { label: 'Open Group checkout', view: 'group_checkout' }
  },
  {
    title: 'Send a gift card',
    sub: 'A meal for someone you care about',
    steps: [
      'Choose an amount, add their name and a short message.',
      'Pay with Mobile Money or card.',
      'Share the code with them privately. Whoever enters it gets the money.',
      'They enter it under Gift Cards and it becomes FreshBite Cash.'
    ],
    action: { label: 'Open Gift Cards', view: 'gift_cards' }
  },
  {
    title: 'Reorder your favourites in one tap',
    sub: 'With shopping lists',
    steps: ['Fill your bag with the dishes you order often.', 'In Shopping lists, create a list from your bag.', 'Next time, open the list and tap Add all to bag.', 'You always pay today’s menu price. Sold-out dishes are left out.'],
    action: { label: 'Open Shopping lists', view: 'lists' }
  },
  {
    title: 'Save money with vouchers',
    sub: 'And FreshBite Cash',
    steps: [
      'Open Vouchers and tap Use on the one you want.',
      'It is taken off at checkout. Each voucher works once.',
      'If you have FreshBite Cash, switch it on at checkout too.',
      'Invite friends to earn more.'
    ],
    action: { label: 'Open Vouchers', view: 'vouchers' }
  },
  {
    title: 'Tell the kitchen about allergies',
    sub: 'Once, for every order',
    steps: ['Open Preferences and fill in Allergies & diet.', 'Tap Save changes.', 'Your note is printed on every kitchen ticket.', 'For one dish only, use Special Instructions when you add it.'],
    action: { label: 'Open Preferences', view: 'preferences' }
  }
];

export const HowTosScreen: React.FC<ScreenProps & { canOpen: (view: AccountView) => boolean; onSignIn: () => void }> = ({ onBack, go, canOpen, onSignIn }) => {
  const [index, setIndex] = useState<number | null>(null);
  const guide = index === null ? null : GUIDES[index];

  if (guide) {
    const { action } = guide;
    return (
      <SubScreen
        key={guide.title}
        title={guide.title}
        onBack={() => setIndex(null)}
        footer={action && <Button onClick={() => (canOpen(action.view) ? go(action.view) : onSignIn())}>{action.label}</Button>}
      >
        <ol className="space-y-5">
          {guide.steps.map((s, i) => (
            <li key={s} className="flex gap-4">
              <span className="w-8 h-8 shrink-0 rounded-full bg-forest text-white text-[14px] font-bold flex items-center justify-center" aria-hidden>
                {i + 1}
              </span>
              <p className="pt-1 text-[15px] text-black leading-relaxed">{s}</p>
            </li>
          ))}
        </ol>
      </SubScreen>
    );
  }
  return (
    <SubScreen key="guides" title="How-Tos" onBack={onBack}>
      <Card className="px-4">
        <RowList>
          {GUIDES.map((g, i) => (
            <Row key={g.title} title={g.title} subtitle={g.sub} onClick={() => setIndex(i)} />
          ))}
        </RowList>
      </Card>
    </SubScreen>
  );
};
