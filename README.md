# FixConnect AI – integrated website

Homepage (`Index.html`) + Customer Portal + Technician Portal, served by a small Node/SQLite backend.
No npm packages to install.

## Run

Requires **Node.js 22.5 or newer** (uses the built-in `node:sqlite`).

```bash
npm start                # http://localhost:3000
npm run seed             # optional, dev only: demo accounts (password demo1234)
npm test                 # API tests (7)
python3 tests/e2e.py     # optional browser test (needs: pip install playwright && playwright install chromium)
```

Optional settings: copy `.env.example` to `.env` (port, database path, HTTPS cookie flag).
The database file is created automatically at `data/fixconnect.db`; the schema is `db/schema.sql`.

## How it fits together

| URL | What |
|---|---|
| `/` | Original homepage. Its existing Login / Sign Up panels (Customer / Technician tabs) now talk to the server. |
| `/customer` | Customer Portal – customer session required |
| `/technician` | Technician Portal – technician session required |
| `/api/...` | JSON API (auth, bookings, jobs, chat, availability) |

Navigation: Homepage → portal (log in / sign up on the existing panels, or the nav link which becomes **My Portal** when signed in);
portal → homepage (logo); Logout (ends the server session).
A signed-out visit to a portal URL goes to `/?login=customer|technician`, which opens the existing login panel on the right tab.
A customer cannot open the technician portal or its API, and vice versa (403).

### Why the portals are separate pages and not pasted into Index.html
Both portals are complete single-page apps that define the same globals (`mount`, `S`, `go`, `Q`, `toast`, `modal`…), the same
element ids (`#bar`, `#tb`, `#sb`, `#mn`) and fixed full-screen layouts. Putting them in one document would make them overwrite each
other and cover the homepage, and would require rewriting them. Separate role-protected routes keep every original line intact.

## Changes to your files (all additive, nothing removed or altered)

| File | Change |
|---|---|
| `Index.html` | **1 line added** before `</body>`: `<script src="/assets/home-auth.js"></script>` |
| `Customer.html` | **1 line added** after `var C={…}`: copies the signed-in user's real name/phone/email/id over the hard-coded demo profile |
| `Technician_.html` | **1 line added** after `var Tn={…}`: same, for the technician profile |

Reason for the two portal lines: the demo identity lives in a closure variable, so it cannot be set from outside; without it every
user would be shown as "Anita Rao" / "Arjun Reddy". Verify with `diff` against your originals.

Added files: `server.js`, `db/schema.sql`, `public/assets/home-auth.js` (connects the `fixconnect:login` / `fixconnect:signup`
events your homepage already dispatches), `public/assets/portal-bridge.js` (injected by the server into the portals at serve time,
so the portal files on disk stay as they are), `seed.js`, `tests/`, `package.json`, `.env.example`.

## What is connected (tested)

- Sign-up / login / logout for customers and technicians (scrypt password hashes, HttpOnly SameSite session cookie, login throttling, CSRF origin check, input validation).
- Customer requests a technician (Services → Request) → stored in the database → appears in every online technician's **New Requests**.
- Technician Accept (atomic, only one can win) / Decline; status updates (On the way → … → Completed); reschedule; cancel (a technician cancel returns the request to the pool).
- Customer sees assignment and status changes live (portal polls every 6 s), can cancel/reschedule until the technician is on the way.
- Chat between customer and technician per booking.
- Technician Online/Offline toggle (offline technicians are offered no requests).
- Technicians see only a coarse area before accepting; full address, name and a masked phone only after accepting.

## What is NOT connected (still the portals' original front-end demo behaviour)

These need your decisions or external services and were left exactly as they are:

- **Payments / invoices / payouts** – needs a payment gateway (Razorpay, Stripe, …).
- **Reviews, complaints/support tickets, documents & verification, warranty, equipment, saved addresses, profile / password / settings edits, delete account, notifications persistence, file attachments in chat, technician service areas / selected skills.** Their buttons work in the page but are not saved. Technician verification needs an admin tool.
- **Password reset ("Forgot password?")** and email/SMS/WhatsApp notifications – need an email/SMS provider.
- **Maps, live tracking, "Call via FixConnect" masked calling, AI matching** – need external services. Technician matching is currently "any online technician" (no skill/distance filter), and customer-side technician lists are still the portal's sample data.
- **Emergency SOS flow and the pages `service.html`, `about.html`, `contact.html`, `emergency.html`, `terms.html`, `privacy.html`, `login.html`, `signup.html`** – linked from your homepage but not among the supplied files, so they show a "Page not found" page (login/signup links open your existing in-page panels).
- **Sample data remains** in each portal (e.g. demo service SV-3041, demo requests). Real records are added alongside it. Removing the samples means editing the portals' state objects.

## Production notes

Use HTTPS (set `NODE_ENV=production` or `COOKIE_SECURE=true`), run one server process (login throttling is in memory), back up `data/`.
Dates/times are the portals' display strings ("Tomorrow", "10:00 AM"), not real timestamps – fine for this sync, not for calendars/reminders.
Observation about the original portals (not changed): below 1000 px width their CSS hides the **Logout** button, so on phones users
can only log out from a desktop-width view; a one-line CSS fix is possible if you want it.

## Test status (what was actually run)

`npm test`: 7/7 API tests pass. `tests/e2e.py`: 44/44 browser checks pass in Chromium (signup/login for both roles, role denial,
booking → request → accept → status → chat → completion across two separate browser sessions, logout, persistence, mobile/tablet
overflow, no console errors or CSP violations). Not tested: Safari/Firefox, real phones, HTTPS deployment, load. In the sandbox there is
no internet, so Google Fonts and Unsplash images could not load; that was not exercised.
# fixconnect-ai
# fixconnect-ai
