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
- **Apple iOS 18 Design Aesthetics**: Floating glass tab capsule, non-wrapping address headers, and haptic feedback.
- **Accra Menu & Customizer**: Charcoal Jollof, Kelewele, Suya wraps with protein/size add-ons.
- **Live GPS Tracking**: Turn-by-turn route polyline from Osu Ghost Kitchen to customer dropoff with live driver beacon drift.
- **Uber-Standard Account Suite**: Top 2x2 Action Tiles (Help, Wallet, Safety, Inbox), Refer & Earn modal, and in-app Settings sheet.

### 2. 👨‍🍳 Kitchen KDS Display (`?app=kitchen`)
- **Real-Time Order Pipeline**: Automated incoming orders audio alarm, interactive ingredient checklist, and seconds timer ticker.
- **1-Tap Kitchen Workflow**: `Pending` $\rightarrow$ `Start Preparing` $\rightarrow$ `Ready for Driver Pickup`.
- **Chef Profile & Hub Shift Metrics**: Completed tickets count, average prep time (12.4 mins), and kitchen availability toggle.

### 3. 🏍️ Courier Radar App (`?app=driver`)
- **360° Conical Radar Sweep**: Live radar beam searching for nearby orders in Osu and Airport City.
- **Live Dispatch Telemetry**: GPS coordinates ticker (`5.5560° N, 0.1821° W`), active shift timer, and neighboring fleet markers.
- **Synthetic Web Audio Dispatch Chime**: 30-second offer countdown with guaranteed payout and distance.
- **Step-by-Step Delivery Action Sequence**: Navigate to Kitchen $\rightarrow$ Pick up sealed bag $\rightarrow$ Customer handover with MoMo auto-settlement.

### 4. 📊 Admin Fleet Command & Enterprise Settings (`?app=admin`)
- **Accra Live Fleet Command Canvas**: Vector road network (Liberation Rd, Ring Rd, Oxford St, Coastline) with real-time moving couriers.
- **Menu Catalog CRUD**: Add dishes, upload photos, set prices, and toggle out-of-stock items with instant customer sync.
- **Ghana Pricing & Surge Matrix**: Configurable base fee, per-km distance rate, and surge multipliers (1.0x to 2.0x).
- **Paystack & MoMo Escrow**: Webhook management, daily driver wallet auto-settlement, and 1-click JSON database snapshot backup.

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

## 🛠️ Tech Stack & Libraries

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Canvas API.
- **Backend**: Node.js, Express, TypeScript, Socket.io, RESTful API.
- **State & Real-time**: React Context API, WebSockets, HTML5 BroadcastChannel API, LocalStorage persistence.
- **Audio & Telemetry**: HTML5 Web Audio API (synthetic dispatch alerts), high-precision GPS coordinate simulation.

---

## 📄 License
MIT License © 2026 FreshBite Ghana.
