# Simple POS System

A local point-of-sale app for a small store, with staff login, POS billing, and a manager back office.

## Features

- Login with roles: **manager** and **cashier**
- POS: product search, categories, cart, cash/card payment, hold/recall, printable receipts
- Back Office: dashboard, products & stock, daily sales, void sale, bill template + logo, staff, settings
- Windows desktop installer with database in AppData

## Requirements

- Node.js 22+ to build (uses built-in `node:sqlite`)
- Shop PCs that only run the installed app do **not** need Node

## Setup

```bash
npm install
npm install --prefix server
npm install --prefix client
```

## Run (development)

```bash
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3001

## Desktop app (Windows)

```bash
npm run desktop
```

Build an installer:

```bash
npm run dist
```

Installer output: `release/POS-System-Setup-1.0.0.exe`

### Database location (desktop)

Installed app stores data here so reinstalling does not wipe sales:

```text
C:\Users\<name>\AppData\Roaming\POS System\pos.db
```

On first desktop launch, if that file is missing and `server/pos.db` exists, it is copied automatically.

Managers can also download a backup from **Back Office → Settings**.

## Default logins

| Role    | Username  | Password     |
|---------|-----------|--------------|
| Manager | `admin`   | `admin123`   |
| Cashier | `cashier` | `cashier123` |

Cashiers can use POS only. Managers can open Back Office.

## Web / production server

```bash
npm run build
npm start
```

Open http://localhost:3001

## Data (web mode)

SQLite database: `server/pos.db`
