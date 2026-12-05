# আপনজন ই-শপ (Aponjon E-Shop)

A complete rebuild of the Aponjon E-Shop storefront and admin panel: React 19 + Vite + Tailwind CSS on the front end, Node.js + Express + SQLite on the back end. All customer, catalog, order and settings data is persisted server-side; there is no front-end-only storage of admin state.

## What is included

**Storefront**
- Bengali storefront with the original branding, banners, categories, 8 seeded products, notices, flash sale and countdown.
- Product modal with image, colors, quantity, specs and direct order.
- Persistent cart, coupon validation, Dhaka/outside delivery fees and free-delivery products.
- Checkout with COD, bKash, Nagad, Rocket and card options; wallet sender/TrxID verification flow.
- Order success screen, order tracking with masked customer data, customer accounts and order history.
- Login/registration with hashed passwords, complaint form, about section, WhatsApp button and mobile navigation.
- Optional Meta Pixel events and live visitor/live-sale toasts.

**Admin panel** at `/#admin`
- Dashboard with sales chart, order status donut, recent orders and quick actions.
- Product upload/edit/delete, image upload, stock, sold count and per-product free delivery.
- Order management with status/payment updates, history, search and deletion.
- Category, coupon, user and complaint management.
- Website settings, payment toggles, delivery fees, flash-sale timer, ntfy mobile notifications and Meta Pixel.
- Banner upload/reorder/activation and visitor reporting.
- Security settings with PIN change and JSON backup download/restore.
- Live updates over Server-Sent Events, notification bell and responsive mobile layout.

## Requirements

- **Node.js 24 or newer** (the server uses the built-in `node:sqlite` module).
- npm 10 or newer.
- A persistent disk/directory for the SQLite database in production.

## Quick start

```bash
npm install
npm run build
npm start
```

Open:

- Storefront: `http://localhost:3000`
- Admin panel: `http://localhost:3000/#admin`
- Default admin PIN: **1234** — change it immediately in **নিরাপত্তা সেটিংস**.

For development with Vite hot reload:

```bash
npm run dev
```

The storefront runs on `http://localhost:5173` and proxies `/api` to `http://localhost:3000`.

Optional: copy `.env.example` to `.env`. Both `npm start` and `npm run dev:server` load it automatically with Node's `--env-file-if-exists`.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. |
| `HOST` | `0.0.0.0` | Bind address. |
| `DATA_DIR` | `server/data` | Directory containing `aponjon.db`. Use a persistent volume in production. |
| `ADMIN_PIN` | `1234` | PIN used **only when the database is first created**. Change it later in the admin panel. |
| `NTFY_TOPIC` | random per install | Initial ntfy.sh topic. A random topic is generated if omitted; use the value shown in Site Settings. |
| `SHOP_TIMEZONE` | `Asia/Dhaka` | Timezone for dashboard/report date buckets. |
| `COOKIE_SECURE` | `0` | Set to `1` when the site is served over HTTPS. |
| `TRUST_PROXY` | `0` | Set to `1` behind Nginx/Cloudflare/a load balancer so rate limits use the real client IP. |

The default admin PIN is deliberately simple; it is only a seed value. Set a strong PIN from the admin panel after the first login.

## Production deployment

1. Provision Node.js 24+ and a persistent disk.
2. Set `DATA_DIR` to the mounted persistent directory and `PORT` to the port your platform expects.
3. Install dependencies and build:

   ```bash
   npm ci
   npm run build
   npm start
   ```

4. Serve over HTTPS and set `COOKIE_SECURE=1`.
5. If a reverse proxy is used, set `TRUST_PROXY=1` and disable response buffering for `/api/events` so live updates work. Example Nginx location:

   ```nginx
   location / {
     proxy_pass http://127.0.0.1:3000;
     proxy_http_version 1.1;
     proxy_set_header Host $host;
     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
     proxy_set_header X-Forwarded-Proto $scheme;
     proxy_buffering off;
     proxy_read_timeout 1h;
   }
   ```

6. Health check: `GET /api/health`.

The process is a single Node service. SQLite is stored in one file plus WAL files, so do not run multiple instances against the same database without an external database migration.

### First-run checklist

- Log in at `/#admin` with the PIN and change it under **নিরাপত্তা সেটিংস**.
- Review **সাইট সেটিংস** (delivery fees, payment methods, wallet numbers, notice text, WhatsApp, Meta Pixel).
- Confirm products, categories and banners in the admin panel.
- Open **সাইট সেটিংস** → mobile notifications, copy the generated ntfy topic, subscribe in the ntfy app and send a test notification.
- Download a JSON backup after the initial configuration.

## Data, backup and restore

- The database lives at `$DATA_DIR/aponjon.db` (default `server/data/aponjon.db`). Keep the whole data directory, including `-wal` and `-shm` files, on persistent storage.
- **নিরাপত্তা সেটিংস → ব্যাকআপ ডাউনলোড** exports products, categories, banners, coupons, users, orders, complaints, visitors, notifications and settings.
- **ব্যাকআপ রিস্টোর করুন** replaces store data from a backup. The admin PIN is intentionally not part of the restore and is never overwritten by a backup file.
- Backups contain customer names, phone numbers, addresses and password hashes. Store them like production data, not in a public repository.
- Uploaded images are compressed in the browser and stored as data URLs in SQLite, so backups can be large.

## Mobile notifications (ntfy)

1. Install the [ntfy](https://ntfy.sh/) app on the shop owner's phone.
2. In **সাইট সেটিংস → মোবাইল নোটিফিকেশন**, enable notifications and copy the topic.
3. Subscribe to that exact topic in the ntfy app and press **টেস্ট নোটিফিকেশন**.
4. New orders and order status changes are also placed in the admin notification bell.

ntfy.sh topics are public by default. Keep the generated random topic private; do not use a guessable topic because notification messages include customer order details.

## Project structure

```text
client/                 React + Vite front end
  src/components/       storefront pages and modals
  src/admin/            admin shell and all admin tabs
  src/lib/              API client, constants and utilities
  public/assets/        logos, banners and product images
server/
  src/index.js          Express entry, static build, SSE
  src/db.js             SQLite schema, seed data and mappers
  src/auth.js           signed HttpOnly sessions and rate limiting
  src/api/public.js     storefront/order/complaint APIs
  src/api/auth.js       customer accounts
  src/api/admin.js      authenticated admin APIs
  src/api/helpers.js    store data, dashboard, backup/restore
  src/defaults.js       seeded catalog, settings and statuses
  src/notify.js         ntfy push delivery
  data/                 local SQLite data (not committed)
tools/                  local Playwright QA scripts
```

## Verification scripts

With the site running and Google Chrome installed, the local QA scripts can exercise the production build:

```bash
node tools/smoke.js           # storefront + checkout + tracking
node tools/account-smoke.js   # customer account, login and account orders
node tools/admin-actions.js   # admin CRUD/status/settings/backup/logout
node tools/admin-extras.js    # banners, notifications, restore, PIN rotation
node tools/admin-smoke.js     # admin screenshots for every tab
```

These scripts use `http://localhost:3000` by default. Override with `BASE_URL=http://localhost:5173` when testing the Vite dev server. They create test records; use a test `DATA_DIR` or reset the database afterwards.

## Notes

- `node:sqlite` prints an `ExperimentalWarning` on Node 24. This is expected and does not affect data integrity.
- `npm run build` emits a Vite warning when the main JavaScript chunk exceeds 500 kB; the production build still completes and is served correctly.
- Set a real Meta Pixel ID only after the site is on its final HTTPS domain.
