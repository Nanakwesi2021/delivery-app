import React, { useState } from 'react';
import { Phone, Siren, Flame, Ambulance, Share2, ShieldAlert, Lock, ShieldCheck, EyeOff, MapPin } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { SubScreen, SectionTitle, Card, Row, RowList, shareOrCopy } from './ui';
import type { ScreenProps } from './types';

// Ghana emergency numbers.
const EMERGENCY = [
  { label: 'Emergency (all services)', number: '112', icon: <Siren className="w-6 h-6 text-red-600" /> },
  { label: 'Police', number: '191', icon: <ShieldAlert className="w-6 h-6" /> },
  { label: 'Fire service', number: '192', icon: <Flame className="w-6 h-6" /> },
  { label: 'Ambulance', number: '193', icon: <Ambulance className="w-6 h-6" /> }
];

const ACTIVE = ['pending', 'accepted', 'preparing', 'ready', 'picked_up', 'en_route'];

export const SafetyScreen: React.FC<ScreenProps> = ({ onBack, go }) => {
  const { orders, activeOrder, authStatus, isDemo, requestSignIn } = useApp();
  const [shared, setShared] = useState<string | null>(null);
  const live = activeOrder && ACTIVE.includes(activeOrder.status) ? activeOrder : orders.find((o) => ACTIVE.includes(o.status));

  const shareDelivery = async () => {
    if (!live) return;
    const rider = live.driver ? `${live.driver.name} (${live.driver.vehiclePlate})` : 'a FreshBite rider (not assigned yet)';
    const result = await shareOrCopy({
      title: `FreshBite order ${live.orderNumber}`,
      text: `I'm expecting FreshBite order ${live.orderNumber} at ${live.deliveryAddress.street}. Rider: ${rider}. Status: ${live.status.replace('_', ' ')}.`
    });
    setShared(result === 'copied' ? 'Details copied — paste them in a message.' : result === 'shared' ? 'Shared.' : null);
  };

  return (
    <SubScreen title="Safety" onBack={onBack}>
      <section>
        <SectionTitle>In an emergency</SectionTitle>
        <Card className="px-4">
          <RowList>
            {EMERGENCY.map((e) => (
              <Row key={e.number} icon={e.icon} title={e.label} subtitle={`Call ${e.number}`} href={`tel:${e.number}`} trailing={<Phone className="w-5 h-5 text-[#6E6E73]" aria-hidden />} />
            ))}
          </RowList>
        </Card>
      </section>

      <section>
        <SectionTitle>During a delivery</SectionTitle>
        <Card className="px-4">
          <RowList>
            <Row
              icon={<Share2 className="w-6 h-6" />}
              title="Share my delivery details"
              subtitle={live ? `Send order ${live.orderNumber}, your rider and plate to someone you trust` : 'Available while an order is on its way'}
              onClick={live ? shareDelivery : undefined}
              chevron={!!live}
            />
            <Row
              icon={<ShieldAlert className="w-6 h-6" />}
              title="Report a safety issue"
              subtitle="A rider, a delivery or food safety. We review every report."
              onClick={() => (isDemo || authStatus === 'signedIn' ? go('help', { helpCategory: 'safety', helpSubject: 'Safety report' }) : requestSignIn())}
            />
          </RowList>
        </Card>
        {shared && <p className="text-[13px] text-[#0B7A4B] font-semibold mt-2" role="status">{shared}</p>}
      </section>

      <section>
        <SectionTitle>How we keep you safe</SectionTitle>
        <div className="space-y-3">
          {[
            { icon: <ShieldCheck className="w-6 h-6 text-[#34C759]" />, title: 'Checked riders', body: 'Every rider gives their Ghana Card, licence and plate number and is approved by our team before they can take orders.' },
            { icon: <MapPin className="w-6 h-6" />, title: 'Live tracking', body: 'You see the rider on the map from pickup to your door. Their location is only shared during your delivery.' },
            { icon: <Lock className="w-6 h-6" />, title: 'Sealed bags', body: 'Orders leave the kitchen sealed. If a seal is broken, don’t eat it — report it to us here.' },
            { icon: <EyeOff className="w-6 h-6" />, title: 'Allergies on every ticket', body: 'Allergies you save in Preferences are printed on the kitchen ticket for every order.' }
          ].map((x) => (
            <Card key={x.title} className="p-4 flex gap-4">
              <span className="w-6 shrink-0 flex justify-center">{x.icon}</span>
              <span>
                <span className="block text-[15px] font-bold text-black">{x.title}</span>
                <span className="block text-[13px] text-[#6E6E73] mt-0.5 leading-snug">{x.body}</span>
              </span>
            </Card>
          ))}
        </div>
      </section>
    </SubScreen>
  );
};
