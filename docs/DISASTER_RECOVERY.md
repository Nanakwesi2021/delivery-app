# Disaster recovery

What to do when something is badly wrong, and what has to be in place before that day.

## If it is happening now

1. **Stop new orders.** Admin › close the kitchen. If the API is down this has already happened.
2. **Do not delete or "reset" anything**, even if it looks broken. Take a snapshot first if the provider still can.
3. Find your case below and follow it.
4. Write down the time each thing happened. You will need it to find payments (step 5 of case A).

## Targets

| | Target | What it rests on |
| --- | --- | --- |
| **RPO**: how much we can lose | 6 hours | Our own backups (`BACKUP_EVERY_HOURS`). With point-in-time recovery at the database provider: minutes. |
| **RTO**: how long until we are open | 1 hour | Making a new database and changing settings is nearly all of it. The restore itself took 1.2 seconds for 5,000 orders in a drill. |

These are proposals. Whoever runs the business should agree to them.

## Set up once

| Done | What | Why |
| --- | --- | --- |
| ☐ | **Our backups.** Make a private bucket at a different company than the database (Cloudflare R2, Backblaze B2...). Run `npm run setup-backups` in `server/`: it tests the bucket and makes the key. Then copy the lines of `server/.env.backup` into the settings of the host that runs the API. Admin › Settings must show **Backups: Every 6 hours**. | A provider's own snapshots are lost with the account: unpaid bill, hacked login, provider failure. |
| ☐ | **`BACKUP_ENCRYPTION_KEY` in a password manager**, with a second person able to reach it. | Without it no backup can ever be opened. |
| ☐ | **Versioning or object lock on the bucket**, 30 days. | Someone who breaks into the API cannot destroy the backups too. |
| ☐ | **Provider snapshots, daily**, and **point-in-time recovery** if the plan has it. | The quickest way back after a mistake, and the smallest loss. |
| ☐ | **`BACKUP_PING_URL`** at a monitor such as healthchecks.io, and an uptime monitor on `/api/health`. | Somebody is told when backups stop, even if the whole server is gone. |
| ☐ | **All settings in the password manager**: `DATABASE_URL`, `JWT_SECRET`, Paystack, Arkesel, bucket keys, domain login. | A new server is useless without them. |
| ☐ | **Two people** with access to the hosting, database, domain, Paystack and GitHub accounts, with two-step sign-in. | One lost phone should not close the shop. |

## Every month: the restore drill

A backup nobody has restored is only a hope. On a laptop where `npm run setup-backups` was done:

```
cd server
npm run restore-drill
```

It restores the newest backup into a throwaway database, checks every count and the money, and says how much a disaster now would lose. No real database is opened. Write the date and result here:

| Date | Who | Result | Seconds |
| --- | --- | --- | --- |
| | | | |

Once a year, do case A for real with a spare database and a copy of the API.

## Case A: the database is gone or damaged

1. Make a new, empty Postgres (14 or newer), in another region if the old one is down.
2. If the provider offers point-in-time recovery or a recent snapshot and it works, use that: it loses less. Then go to step 5.
3. Otherwise, on a laptop with the backup settings:
   ```
   cd server
   DATABASE_URL='<the new one>' npm run restore -- latest
   ```
   `npm run backups` lists older ones, for when the newest already holds the damage. It refuses a database that is in use, and undoes everything if a check fails.
4. Set the new `DATABASE_URL` on the API and start it. The kitchen is closed and staff are signed out; their passwords still work.
5. **Find payments made after the backup.** Those customers paid for orders we no longer know:
   ```
   DATABASE_URL='<the new one>' npm run find-payments -- 2026-12-26
   ```
   Needs the live `PAYSTACK_SECRET_KEY`. Refund each in the Paystack dashboard, or call and cook it. Cash orders since the backup cannot be found this way: ask the kitchen and riders.
6. Call the customers of the open orders that the restore listed.
7. Place one test order, then open the kitchen in Admin.

People who deleted their account after the backup stay deleted: their ids are kept next to the backups.

## Case B: somebody deleted or changed the wrong thing

The rest of the data is fine, so do not restore over it. Restore a backup from before the mistake into a **second** database (case A, steps 1 and 3), look up what is missing, and put only that back.

## Case C: the API is down, the database is fine

Roll back to the last working deploy at the host. If the host itself is down, start `server/` anywhere that runs Node 22 with the same settings, then point the website at it (`VITE_API_BASE`) and add the website to `CORS_ORIGIN`. Move the Paystack webhook too.

## Case D: secrets leaked or somebody broke in

1. New `JWT_SECRET` (signs everyone out), Paystack keys, Arkesel key, bucket keys and database password.
2. New staff passwords: `npm run set-password -- <email>`.
3. Personal data involved: Ghana's Data Protection Act (Act 843) asks you to tell the Data Protection Commission and the people affected as soon as you can. Get legal advice.

## Case E: the website is down

Vercel: promote the previous deployment. Nothing is stored there.

## What is kept, and for how long

| Data | Kept |
| --- | --- |
| Orders, payments, wallet, gift cards | Not deleted automatically. See below. |
| Inbox messages | 12 months |
| Expired rider offers, old group checkouts | 90 days |
| SMS code records, sign-in counters | 48 hours |
| Our backups | All from 2 days, then one a day for 30 days (`BACKUP_KEEP_DAYS`) |

The privacy notice in the app says the same. Change both together.

**How long orders must be kept.** The Revenue Administration Act, 2016 (Act 915), section 27, asks for records behind tax returns to be kept at least six years, counted from the end of the tax year (income tax) or accounting period (VAT) they belong to, and longer while an objection, application, refund or investigation is open. It also says they are to be kept *within the country*. The Act has been amended since; this was read from the 2016 text on gra.gov.gh. For an order from 2026 that means the end of 2032 at the earliest, so nothing is removed automatically yet. To ask an accountant:

1. Is six years from the end of the tax year still right for us today?
2. After that, may we remove names, phone numbers and addresses but keep the amounts?
3. Our database and backups may be hosted outside Ghana. Do we need to keep a copy in Ghana as well?

## What we do not have, on purpose

- **A standby database (replication, failover).** Many providers sell this as "high availability": one switch, about double the price, and the API reconnects by itself. Worth it once an hour closed costs more than that.
- **Several regions.** There is one kitchen, in Accra. If it has no power, a second data centre does not help.
