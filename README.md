# 🍔 FreshBite • Ghost Kitchen & Delivery Platform (Accra, Ghana)

> A modern, real-time multi-portal food delivery and ghost kitchen management platform built for Accra, Ghana. Powered by React, TypeScript, Tailwind CSS, Vite, Express, and Socket.io with Ghana-specific localization (MTN Mobile Money, Telecel Cash, GhIPSS, Paystack, and Greater Accra road routing).

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Socket.io](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://socket.io/)

---

## 🌟 Platform Architecture & 4 Integrated Role Portals

FreshBite connects all 4 operational stakeholders in real-time with instant cross-window sync and WebSocket telemetry:

```
                  ┌─────────────────────────────────┐
                  │   🌐 Express + Socket.io Server │
                  │      (Port 5185 / REST API)     │
                  └───────────────┬─────────────────┘
                                  │
      ┌───────────────────────────┼───────────────────────────┐
      │                           │                           │
┌─────▼───────────────┐ ┌─────────▼─────────────┐ ┌───────────▼───────────┐ ┌──────────▼──────────────┐
│  👤 Customer Mobile │ │  👨‍🍳 Kitchen KDS App    │ │  🏍️ Courier Radar App │ │  📊 Admin Operations Hub  │
│   (?app=customer)   │ │    (?app=kitchen)     │ │     (?app=driver)     │ │      (?app=admin)        │
└─────────────────────┘ └───────────────────────┘ └───────────────────────┘ └─────────────────────────┘
```

### 1. 👤 Customer Mobile App (`?app=customer`)
- **Home**: address bar, filter, banners, picture tiles for each kind of food, vouchers, group order, and Featured dishes.
- **Accra Menu & Customizer**: Charcoal Jollof, Kelewele, Suya wraps with protein/size add-ons.
- **Live GPS Tracking**: Turn-by-turn route polyline from Osu Ghost Kitchen to customer dropoff with live driver beacon drift.
- **Profile**: details, addresses, wallet, vouchers, gift cards, group checkout, shopping lists, app icons, language, preferences, FAQs and support.

### 2. 👨‍🍳 Kitchen KDS Display (`?app=kitchen`)
- **Real-Time Order Pipeline**: Automated incoming orders audio alarm, interactive ingredient checklist, and seconds timer ticker.
- **1-Tap Kitchen Workflow**: `Pending` $\rightarrow$ `Start Preparing` $\rightarrow$ `Ready for Driver Pickup`.
- **Chef Profile & Hub Shift Metrics**: Completed tickets count, average prep time (12.4 mins), and kitchen availability toggle.

### 3. 🏍️ Courier Radar App (`?app=driver`)
- **Light map view** with the rider's position, the kitchen and the route.
- **Live Dispatch Telemetry**: GPS coordinates ticker (`5.5560° N, 0.1821° W`), active shift timer, and neighboring fleet markers.
- **Synthetic Web Audio Dispatch Chime**: 30-second offer countdown with guaranteed payout and distance.
- **Step-by-Step Delivery Action Sequence**: Navigate to Kitchen $\rightarrow$ Pick up sealed bag $\rightarrow$ Customer handover with MoMo auto-settlement.

### 4. 📊 Admin Fleet Command & Enterprise Settings (`?app=admin`)
- **Accra Live Fleet Command Canvas**: Vector road network (Liberation Rd, Ring Rd, Oxford St, Coastline) with real-time moving couriers.
- **Menu Catalog CRUD**: Add dishes, upload photos, set prices, and toggle out-of-stock items with instant customer sync.
- **Ghana Pricing & Surge Matrix**: Configurable base fee, per-km distance rate, and surge multipliers (1.0x to 2.0x).
- **Settings**: delivery fee, status of payments, SMS and storage, and a one-click data backup. (The investor demo shows illustrated settings.)

---

## 🚀 Quick Start

### Prerequisites
- Node.js (v18+)
- npm or yarn

### 1. Clone the Repository
```bash
git clone https://github.com/Nanakwesi2021/delivery-app.git
cd delivery-app
```

### 2. Install Dependencies
```bash
# Install frontend dependencies
npm install

# Install backend dependencies
cd server
npm install
cd ..
```

### 3. Start Frontend & Backend Development Servers
```bash
# Terminal 1: Start Vite Frontend (Runs on port 5180)
npm run dev

# Terminal 2: Start Backend Express + Socket.io Server (Runs on port 5185)
cd server
npm run dev
```

### 4. Access the Portals
Open your browser to test each portal:
- **Customer Mobile App**: [http://localhost:5180/?app=customer](http://localhost:5180/?app=customer)
- **Kitchen KDS Display**: [http://localhost:5180/?app=kitchen](http://localhost:5180/?app=kitchen)
- **Driver Courier App**: [http://localhost:5180/?app=driver](http://localhost:5180/?app=driver)
- **Admin Operations Portal**: [http://localhost:5180/?app=admin](http://localhost:5180/?app=admin)

---

## Testing

| What | Command | Needs |
| --- | --- | --- |
| Web unit and screen tests (mock API) | `npm test` | nothing |
| Server unit and HTTP integration tests | `npm --prefix server test` | nothing (built-in Postgres) |
| Server tests on a real Postgres | `npm --prefix server run test:postgres` | Postgres installed |
| End-to-end, in a real browser (Playwright) | `npm run test:e2e` | Google Chrome |
| Everything, with coverage | `npm run test:all` | Google Chrome |

`.github/workflows/ci.yml` runs all of it on every pull request and on `main`.

**Fixing a bug:** write the test first, see it fail, then fix the code. Bugs found this way live in the `audit.test` files so they cannot come back.
**Coverage** has a floor in each `vitest.config.ts`. Raise it when coverage rises; do not lower it.

---

## 🛠️ Tech Stack & Libraries

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Canvas API.
- **Backend**: Node.js, Express, TypeScript, Socket.io, RESTful API.
- **State & Real-time**: React Context API, WebSockets, HTML5 BroadcastChannel API, LocalStorage persistence.
- **Audio & Telemetry**: HTML5 Web Audio API (synthetic dispatch alerts), high-precision GPS coordinate simulation.

---

## 📄 License
MIT License © 2026 FreshBite Ghana.

---

## Going live checklist

**Database (Postgres 14 or newer)**
- Add a Postgres database next to the API (on Railway: New > Database > PostgreSQL) and turn on its automatic backups.
- Set up our own backups as well, at another company: `npm run setup-backups`, and see [docs/DISASTER_RECOVERY.md](docs/DISASTER_RECOVERY.md). Admin › Settings shows whether they work.
- Give the API its address as `DATABASE_URL`. Tables are created and updated by the API itself when it starts.
- Moving from the old JSON file: before the first start, set `DATA_DIR` to the folder holding `freshbite.json`. It is copied into the empty database, checked, and left as it was.
- Restoring: `npm run restore -- latest` (see the recovery plan). A file downloaded from Admin › Settings also works, with `npm run import-json -- file.json`, but holds no staff passwords.

**API (`server/`, e.g. Railway)**
- Start with one copy. To run more, see **Scaling** below: it needs `REDIS_URL`.
- Give it about 10 seconds to stop on a deploy (Railway calls this draining time), so orders under way can finish.
- Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` (`openssl rand -hex 32`), `CORS_ORIGIN` (the website address), `PAYSTACK_SECRET_KEY` (`sk_live_…`), `PAYSTACK_CALLBACK_URL`, `ARKESEL_API_KEY` and `ARKESEL_SENDER`. Leave `PAYSTACK_MOCK` unset.
- In Paystack, point the webhook at `https://<api>/api/payments/webhook`.
- Set staff passwords with `npm run set-password -- <email>`, run where `DATABASE_URL` is set.
- Watch `https://<api>/api/health` with an uptime monitor. It returns 503 when the database does not answer.

**Scaling**

One copy of the API is plenty for one kitchen: on a laptop, with the built-in database, it took about 100 orders and 500 menu views a second. Add a second copy to stay up when one crashes, or when the CPU stays above 70%.

| | How it works here |
| --- | --- |
| Stateless servers | Sign-in is a token. Orders, SMS codes, login limits and which riders are connected are in Postgres. |
| More copies | Add Redis, set `REDIS_URL` on every copy, then raise the number of copies. Without `REDIS_URL` a second copy works for orders, but live updates do not reach everyone, and the log says so. |
| Load balancer | Health check: `/api/health` (503 when the database is down or the copy is stopping). Turn on sticky sessions if it has them; without, phones on networks that block WebSockets fall back to asking every 30 seconds. |
| Proxies in front | `TRUST_PROXY_HOPS`: 1 behind a load balancer, 2 with a CDN such as Cloudflare in front of it. Wrong values break rate limiting. |
| CDN | Vercel serves the website. Only `/api/menu` and `/api/config` may be cached, for 10 seconds. Everything else says `no-store`. |
| Redis | Live updates between copies, shared rate limits, and a 30 second cache of the menu and shop settings. If it stops, orders still work. It holds nothing you need to back up. |
| Background work | One copy at a time re-offers deliveries, cancels unpaid orders and clears old rows. Another takes over within 40 seconds if it dies. |
| Message queue | None, on purpose. Paystack repeats a webhook until we answer, and the jobs above are safe to repeat. Consider one when sending bulk SMS or push messages. |
| Database | Each copy opens up to `DB_POOL_MAX` connections (10). Copies x that number must stay under what the database allows. Grow the database before adding read replicas. Changes run one at a time across all copies, which is what stops double spending. |

**Tests**
- With a Redis running, `TEST_REDIS_URL=redis://localhost:6379 npm --prefix server test` also runs the Redis tests. CI always does.
- `npm test` in `server/` uses a built-in Postgres. `npm run test:postgres` runs the same tests on a real, temporary Postgres server if one is installed.

**Website (Vercel)**
- Set `VITE_API_BASE=https://<api>/api`. Security headers are in `vercel.json`; `npm run preview` applies them locally.

**Day to day**
- Cancelled paid orders show **Refund** in Admin › Live Operations. Rider pay and cash are closed with **Settle up** in Admin › Drivers.
