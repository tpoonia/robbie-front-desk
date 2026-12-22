# Robbie & Co. Front Desk

A receptionist app for Robbie & Co. Men's Shop. Log a rental once, with price, deposit, late fee and men's or women's measurements. It then saves the customer and card to Square and the rental to Monday.com, texts and emails return reminders, calls on the due day, answers simple customer texts with AI, and works out late fees for one-click charging.

**It runs fully in demo mode with no accounts.** Each real service switches on when you add its keys to `.env.local`. All of them have free test options. Nothing here needs a paid plan.

## Run it (5 minutes)

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with **robbie-demo**.

On your phone, on the same Wi-Fi: open `http://<your-computer's-IP>:3000`. It works on phones, tablets, Mac and Windows, and can be added to the home screen.

## The pitch page

Open **http://localhost:3000/pitch** (no sign-in needed). It's a scroll story for Rob: a 3D hero, the problem, a 3D phone that walks through one rental, how card data stays with Square, cost and rollout. Open it full screen before the live demo.

- Put real numbers in `src/lib/pitch.ts`. `hoursSavedPerWeek` stays hidden until you fill it in from the receptionist.
- **Photos:** drop Robbie & Co. images (JPG, PNG or WebP) into `public/photos/`. They scroll across the pitch page automatically. Until then it shows original garment drawings. Use photos the shop owns or has permission to use.

## The 6-minute demo for Rob

The **Demo** bar at the top controls the clock, so the whole return cycle plays out in minutes.

1. **New rental**: log a rental for Rob with his phone number. Use test card `4111 1111 1111 1111`, any future date, any CVC. Set "Due back" 2 days from today. Open it and click **Customer picked up**.
2. **Run 10am reminders**: the Customer phone panel opens and shows the "due in 4 days" text and email. Reminders go out 4, 3, 2 and 1 days before and on the due day.
3. **Customer phone**: choose Rob under Show, then tap *What are your hours?* The AI answers on its own. Then tap *Can my brother return it Saturday?* The AI flags it for staff with a drafted reply.
4. Step **Next day ›** and **Run 10am reminders** until it's due tomorrow, then **Run 3pm calls**: the day-before call rings on the Customer phone. Tap **Press 1** (confirm) or **Press 2** (put through to the front desk).
5. **Inbox**: edit the drafted reply and send it.
6. **Next day ›** twice more. Open the rental, **Charge $80 late fee**, then **Mark returned**. Reminders stop and a thank-you goes out.
7. **Weddings** > Lee–Moreno: the whole party's progress, the groom's status link, and each groomsman's private measurement form.

**Reset** puts the sample data back.

## Connect the real services (free test accounts)

Do these in any order. Restart `npm run dev` after editing `.env.local`. The sidebar's **Connections** list shows which services are live.

### 1. Monday.com (free developer account)
1. Sign up for Monday's **free developer account** (made for testing integrations; no card): https://auth.monday.com/users/sign_up_new?developer=true
2. In Monday, click your profile picture > **Developers** > **My access tokens** > copy the token.
3. Double-click **Connect Monday.command** in this folder. Paste the token when it asks (it stays hidden on screen) and press Return. It saves the token privately, checks it, creates the "Robbie & Co. Rentals" board, saves the board ID, and can add 5 sample rentals.
4. Close the Start Front Desk window and open it again. The sidebar's **Connections** list shows Monday.com as Connected.

Rentals now live on the board. Texts, calls and notes are posted to each rental's Updates feed. The app caches reads for 2 minutes, so a free account stays well inside Monday's daily API limit; changes you make directly on the board show up within 2 minutes. Never share `.env.local`: it holds your token.

### 2. Square (Sandbox: test mode, no real money)
1. Sign up at developer.squareup.com and create an application.
2. Switch to **Sandbox**. Copy the *Sandbox Application ID* into `NEXT_PUBLIC_SQUARE_APP_ID` and the *Sandbox Access Token* into `SQUARE_ACCESS_TOKEN`.
3. Go to **Locations** and copy the sandbox location ID into `SQUARE_LOCATION_ID`.

The card step now uses Square's own secure card form, and charges show up in the Square Sandbox dashboard. Square's sandbox test card is `4111 1111 1111 1111`.

### 3. Twilio (trial with free credit)
1. Sign up at twilio.com and get a trial phone number.
2. Fill in `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`.
3. **Verify Rob's mobile number** in the Twilio console (Verified Caller IDs). Trial accounts can only text and call verified numbers.
4. For AI replies and the two-way call (press 1 to confirm, press 2 to reach the front desk), the app must be online (deploy it, below). Set `SHOP_PHONE_NUMBER` to the number calls are put through to. In Twilio, set the number's *A message comes in* webhook to `https://<your-app>/api/sms/inbound`, and set `PUBLIC_URL` to `https://<your-app>`.

Trial texts start with "Sent from your Twilio trial account". Going live later needs a paid account and US carrier registration for business texting, which takes days to weeks.

### 4. Email: Resend (free tier)
Add `RESEND_API_KEY`. With `EMAIL_FROM=onboarding@resend.dev`, Resend only delivers to your own Resend sign-up address until you verify a domain.

### 5. AI wording: Claude (optional)
The decision about what the AI may answer is made by fixed rules (`src/lib/domain/triage.ts`), so the demo works without a key. Adding `ANTHROPIC_API_KEY` makes the replies sound more natural. API usage is billed per use, but a demo costs pennies.

## Put it online (Vercel, free Hobby plan)

The free Hobby plan is for personal, non-commercial use: fine for the pitch, not for the shop's daily work (that needs Vercel Pro).

1. **Staff password:** double-click **Set Staff Password** (the live site refuses the demo password).
2. **Settings:** double-click **Copy Settings for Vercel**. It copies every setting Vercel needs to your clipboard, values hidden.
3. **vercel.com → Add New → Project → Import** the GitHub repo `robbie-front-desk`.
4. On the import screen, open **Environment Variables**, click the first **Key** box and press **Cmd+V**: Vercel splits the block into separate settings. Then **Deploy**.
5. **Database:** in the new project, **Storage → Create Database → Upstash (Redis)**, free plan, connect it to the project (all environments). It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` itself. Then **Deployments → ⋯ → Redeploy** so the app picks them up.
6. Open the site, sign in with the staff password.

What runs where online:
- Rentals live in Monday.com, cards and payments in Square, everything else (activity, weddings, alerts, stock counts) in Upstash Redis.
- Reminders run at 10am and calls at 3pm New York time from Vercel's daily schedule (`vercel.json`). Hobby runs each job once a day, at some point within the scheduled hour.
- Every push to the `main` branch on GitHub deploys a new version automatically.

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
- Staff pages need a password, plus a 6-digit authenticator code once you run `npm run setup:2fa` (two-step sign-in). Sessions are signed and last 12 hours, codes can't be reused, and repeated wrong tries are slowed down.
- The server works out every late fee and caps it at 10 days. A charge needs a staff click and is logged.
- The AI can't charge, refund, change dates or waive fees. Messages that try to make it do so are flagged for staff.
- Twilio webhooks are signature-checked, and the scheduler needs `CRON_SECRET` or a signed-in user.
- No message is sent to a customer who hasn't agreed to receive them.
