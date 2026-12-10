# Deploying Aponjon E-Shop on Fly.io Free

This setup runs one always-on Machine with 512 MB RAM, 2 shared CPUs and a
5 GB persistent volume for SQLite. Do not add a second Machine: SQLite must have
a single writer.

## 1. Account

1. Sign up at <https://fly.io/app/sign-up> and verify your email.
2. Add a payment method under **Billing**. The Free plan includes **$5 of usage
   each month**; a card is required to receive it. Without a card you only get a
   one-time $1 credit that expires after 7 days.
3. Stay on the **Free** plan. Do not upgrade to Pay As You Go unless you are
   willing to be billed for usage above $5.
4. Set a **spend alert** for **$4.50** in the Billing area. The $5 is a usage
   credit, not a hard cap: crossing it moves the account to Pay As You Go and
   bills the whole month.

## 2. Install flyctl and log in

In PowerShell:

```powershell
iwr https://fly.io/install.ps1 -useb | iex
```

Open a new terminal, then:

```powershell
flyctl version
flyctl auth login
```

## 3. Create the app and volume

Choose a globally unique app name. The default in `fly.toml` is
`aponjon-eshop`; change it in the first line of `fly.toml` if it is taken.

```powershell
cd E:\Client1
flyctl apps create aponjon-eshop --org personal
flyctl volumes create aponjon_data --region sin --size 5 --yes
```

## 4. Set the admin PIN before the first deploy

The PIN is only used when the database is created for the first time.

```powershell
flyctl secrets set ADMIN_PIN="replace-with-a-strong-pin"
```

## 5. Deploy

```powershell
flyctl deploy --ha=false
flyctl scale count 1 --region sin
flyctl status
flyctl logs
```

`--ha=false` is important. It keeps one Machine so the SQLite volume is only
mounted by one process.

The first build can take several minutes because Fly builds the Vite frontend
and the Node server in a remote builder.

## 6. First-run checklist

Open:

- Storefront: `https://YOUR-APP.fly.dev`
- Admin: `https://YOUR-APP.fly.dev/#admin`
- Health: `https://YOUR-APP.fly.dev/api/health`

Then:

1. Log in with the PIN and change it under **নিরাপত্তা সেটিংস**.
2. Review **সাইট সেটিংস**: delivery fees, payment methods, wallet numbers,
   notice text, WhatsApp number and Meta Pixel.
3. Confirm products, categories and banners.
4. Place a test order and track it.
5. Open the admin panel in one tab and place an order in another; confirm live
   updates arrive over SSE.
6. Download a JSON backup from **নিরাপত্তা সেটিংস**.

## 7. Backups

SQLite must be backed up with its online backup command, not by copying the
database file while the app is running.

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
flyctl ssh console -C "sqlite3 /data/aponjon.db \".backup '/data/aponjon-$stamp.db'\""
flyctl sftp get "/data/aponjon-$stamp.db" ".\backups\aponjon-$stamp.db"
flyctl ssh console -C "rm /data/aponjon-$stamp.db"
```

Store backups outside Fly, for example in Cloudflare R2 (10 GB free) or the
admin JSON backup downloaded from the site. Test a restore before relying on
the backup.

## 8. Monitoring

Create a free HTTP monitor at <https://uptimerobot.com> for:

```text
https://YOUR-APP.fly.dev/api/health
```

Use a 5-minute interval and enable email alerts.

## 9. Updating the site

From `E:\Client1`:

```powershell
flyctl deploy --ha=false
```

Deploys briefly restart the Machine, so the site has a short downtime window.

## Limits to watch

- **RAM:** 512 MB. The app idles around 65-100 MB; the extra headroom helps with
  large admin image uploads and backup restores.
- **Cost:** `shared-cpu-2x` with 512 MB is roughly $4.39/month before the region
  multiplier and 5 GB volume storage. In `sin` this can exceed the $5 monthly
  credit, so check **Billing** and set a spend alert. If you need to stay under
  the credit, use `shared-cpu-1x` with 512 MB instead.
- **Volume:** 5 GB maximum on the Free plan. Uploaded images are stored as data
  URLs in SQLite, so monitor database growth.
- **Bandwidth:** the remaining credit covers roughly 50-100 GB per month.
  Cloudflare caching can reduce origin traffic if you connect a custom domain.
- **One Machine:** no horizontal scaling, no high availability, and brief
  downtime during deploys.
- **No SLA:** Fly's free plan is suitable for a small shop, not for a business
  that cannot tolerate any downtime.

## Performance notes

- **Load balancing:** Fly's anycast edge proxy is already the load balancer in
  front of the app. Keep exactly one Machine because SQLite, SSE and the
  in-process rate limiter require a single writer. A second proxy/load balancer
  would add a hop without making SQLite safer.
- **SQLite connection model:** `node:sqlite` is an embedded synchronous
  database. A connection pool would not add parallelism and would make write
  ordering harder. The app uses one WAL connection with `busy_timeout`, normal
  synchronous mode, a 16 MB page cache and indexes for the hot queries.
- **API cache:** `/api/store` is cached in process, invalidated by SSE changes,
  compressed with gzip/brotli, and served with an ETag plus a short
  `stale-while-revalidate` window. SSE refreshes bypass the browser cache.
- **Media endpoint:** uploaded product and banner images stay in SQLite as the
  source of truth, but the public store returns versioned `/media/...` URLs
  instead of inline base64. Those responses are compressed WebP with a
  one-year immutable cache, so the store JSON stays small and a changed image
  automatically gets a new URL.
- **Static cache:** Vite hashed JS/CSS files are served as
  `public, max-age=31536000, immutable`; images use a one-week cache with
  stale-while-revalidate. `index.html` stays `no-cache` so new releases are
  picked up immediately.
- **CDN:** the app is CDN-ready but DNS was not moved to a third-party CDN.
  Fly's edge proxy is not a full caching CDN. If you later put Cloudflare in
  front, cache `/assets/*` only and bypass `/api/*` (especially
  `/api/events`) so SSE and admin mutations keep working. Moving DNS can also
  affect Fly's certificate validation, so do it as a separate, tested change.
