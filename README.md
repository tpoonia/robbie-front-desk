# Robbie & Co. Front Desk

A receptionist app for Robbie & Co. Men's Shop. Log a rental once. It then saves the customer and card to Square and the rental to Monday.com, texts and emails return reminders, calls on the due day, answers simple customer texts with AI, and works out late fees for one-click charging.

**It runs fully in demo mode with no accounts.** Each real service switches on when you add its keys to `.env.local`. All of them have free test options. Nothing here needs a paid plan.

## Run it (5 minutes)

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with **robbie-demo**.

On your phone, on the same Wi-Fi: open `http://<your-computer's-IP>:3000`. It works on phones, tablets, Mac and Windows, and can be added to the home screen.

## The 6-minute demo for Rob

The **Demo** bar at the top controls the clock, so the whole return cycle plays out in minutes.

1. **New rental**: log a rental for Rob with his phone number. Use test card `4111 1111 1111 1111`, any future date, any CVC. Set "Due back" 2 days from today. Open it and click **Customer picked up**.
2. **Run 10am reminders**: the Customer phone panel opens and shows the "due in 2 days" text and email.
3. **Customer phone**: choose Rob under Show, then tap *What are your hours?* The AI answers on its own. Then tap *Can my brother return it Saturday?* The AI flags it for staff with a drafted reply.
4. **Next day ›** twice, then **Run 3pm calls**: the due-day call appears.
5. **Inbox**: edit the drafted reply and send it.
6. **Next day ›** twice more. Open the rental, **Charge $80 late fee**, then **Mark returned**. Reminders stop and a thank-you goes out.
7. **Weddings** > Lee–Moreno: the whole party's progress, the groom's status link, and each groomsman's private measurement form.

**Reset** puts the sample data back.

## Connect the real services (free test accounts)

Do these in any order. Restart `npm run dev` after editing `.env.local`. The sidebar's **Connections** list shows which services are live.

### 1. Monday.com (free trial)
1. Sign up at monday.com. The trial needs no card.
2. Click your avatar > **Developers** > **My access tokens** > copy it into `MONDAY_API_TOKEN`.
3. Run `npm run setup:monday`. It creates the "Robbie & Co. Rentals" board and prints `MONDAY_RENTALS_BOARD_ID`.

Rentals now appear on the board. Every text, call and email is posted to the rental's Updates feed.

### 2. Square (Sandbox: test mode, no real money)
1. Sign up at developer.squareup.com and create an application.
2. Switch to **Sandbox**. Copy the *Sandbox Application ID* into `NEXT_PUBLIC_SQUARE_APP_ID` and the *Sandbox Access Token* into `SQUARE_ACCESS_TOKEN`.
3. Go to **Locations** and copy the sandbox location ID into `SQUARE_LOCATION_ID`.

The card step now uses Square's own secure card form, and charges show up in the Square Sandbox dashboard. Square's sandbox test card is `4111 1111 1111 1111`.

### 3. Twilio (trial with free credit)
1. Sign up at twilio.com and get a trial phone number.
2. Fill in `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`.
3. **Verify Rob's mobile number** in the Twilio console (Verified Caller IDs). Trial accounts can only text and call verified numbers.
4. For AI replies, the app must be online (deploy it, below). In Twilio, set the number's *A message comes in* webhook to `https://<your-app>/api/sms/inbound`, and set `PUBLIC_URL` to `https://<your-app>`.

Trial texts start with "Sent from your Twilio trial account". Going live later needs a paid account and US carrier registration for business texting, which takes days to weeks.

### 4. Email: Resend (free tier)
Add `RESEND_API_KEY`. With `EMAIL_FROM=onboarding@resend.dev`, Resend only delivers to your own Resend sign-up address until you verify a domain.

### 5. AI wording: Claude (optional)
The decision about what the AI may answer is made by fixed rules (`src/lib/domain/triage.ts`), so the demo works without a key. Adding `ANTHROPIC_API_KEY` makes the replies sound more natural. API usage is billed per use, but a demo costs pennies.

## Put it online (Vercel, free Hobby plan)

1. Push this folder to a GitHub repo, then import it at vercel.com.
2. Add your `.env.local` values under **Settings > Environment Variables**, including a `STAFF_PASSWORD`, a `SESSION_SECRET` and a `CRON_SECRET`.
3. `vercel.json` runs reminders at 15:00 UTC and calls at 20:00 UTC. That is 10am and 3pm in New York in winter, and 11am and 4pm in summer.

On Vercel, **demo-mode data is temporary**: serverless storage resets now and then. For the hosted version, connect Monday.com, which then holds the rentals. Messages and settings in this version are still stored per server instance. For production, add a small database such as Vercel Postgres.

## How it's built

| Part | Where |
| --- | --- |
| Rules: reminders, late fee, statuses, AI triage | `src/lib/domain/` (unit tested) |
| Square, Monday.com, Twilio, Resend, Claude | `src/lib/services/` (demo or live, chosen by env keys) |
| Actions: new rental, reminders, calls, replies, charges | `src/lib/ops.ts` (tested) |
| API routes and scheduler | `src/app/api/` |
| Screens | `src/app/(desk)/`, `src/components/` |

```bash
npm test        # 23 tests
npm run build   # production build
```

### Security
- **Card numbers never touch this app.** In live mode, Square's form sends the card straight to Square and the app gets back a one-time token. Only the last 4 digits are stored.
- Staff pages need a password. Sessions are signed and last 12 hours, and repeated wrong passwords are slowed down.
- The server works out every late fee and caps it at 10 days. A charge needs a staff click and is logged.
- The AI can't charge, refund, change dates or waive fees. Messages that try to make it do so are flagged for staff.
- Twilio webhooks are signature-checked, and the scheduler needs `CRON_SECRET` or a signed-in user.
- No message is sent to a customer who hasn't agreed to receive them.
