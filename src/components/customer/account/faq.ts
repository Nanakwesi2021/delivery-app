export interface Faq {
  topic: 'Orders' | 'Payment' | 'Gifts & groups' | 'Your account';
  q: string;
  a: string;
}

export const FAQ: Faq[] = [
  { topic: 'Orders', q: 'Where is my order?', a: 'Open the Orders tab and tap your order. Once a rider picks it up you can follow them live on the map.' },
  { topic: 'Orders', q: 'Can I cancel my order?', a: 'You can cancel from the tracking screen until the kitchen accepts it. After that, send us a request from the Support tab and we will help.' },
  { topic: 'Payment', q: 'I paid but the order says payment pending', a: 'Mobile Money can take a minute to confirm. If it still says pending after 10 minutes, send a payment request from the Support tab.' },
  { topic: 'Orders', q: 'How do I tell the kitchen about allergies?', a: 'Add them in Profile › Preferences. They are printed on every order ticket the kitchen sees.' },
  { topic: 'Orders', q: 'Where do you deliver?', a: 'Within about 12 km of our Osu kitchen. The map shows if your pin is too far.' },
  { topic: 'Orders', q: 'Can I send food to someone else?', a: 'Yes. At checkout, under “Who’s it for?”, choose a saved person or someone new. The rider calls them, not you.' },
  { topic: 'Payment', q: 'What is FreshBite Cash?', a: 'Credit in your Wallet from invites, refunds and gift cards. Switch it on at checkout to take it off your total. If an order is cancelled, the cash comes back.' },
  { topic: 'Payment', q: 'Why can’t I use my voucher?', a: 'Each voucher works once per customer, and one voucher can be used on each order. If the order is cancelled, you get the voucher back.' },
  { topic: 'Gifts & groups', q: 'How do gift cards work?', a: 'Buy one in Profile › Gift Cards and share the code. Whoever enters the code gets the full amount as FreshBite Cash. Each code works once, so only share it with the person it is for.' },
  { topic: 'Gifts & groups', q: 'Who pays in a group checkout?', a: 'The person who started the group pays for everyone’s dishes in one order, delivered to one address. A group closes after 24 hours.' },
  { topic: 'Your account', q: 'What is the star rating on my profile?', a: 'Riders can rate a delivery after handing over your food. You see the average once three riders have rated you. Being reachable by phone and having a clear pin helps most.' },
  { topic: 'Your account', q: 'How do I change my phone number?', a: 'Your number is how you sign in, so our team changes it for you. Send an account request from the Support tab.' },
  { topic: 'Your account', q: 'How do I delete my account?', a: 'Go to Profile › Manage account. You can also download a copy of your data there first.' }
];
