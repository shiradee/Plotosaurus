# Plotosaurus

A free date-planning web app for San Diego County. One person plans; their date can add preferences from a link with a response deadline, or choose "I trust the planner". Claude turns the answers into three plans with real places, booking links and calendar invites.

v1 slice: Romance mode, single-day plans. Friends & family mode, accounts, notifications and live venue data come next.

## Run locally

```
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for real plans
npm run dev
```

Without `ANTHROPIC_API_KEY`, the app shows sample plans so the whole flow can be clicked through. Without `DATABASE_URL`, data is stored in `.data/` on disk.

## Deploy (Vercel)

Set these environment variables:

- `ANTHROPIC_API_KEY`: Claude is called only from the server.
- Storage, one of:
  - A **private** Vercel Blob store connected to the project (simplest). Vercel adds `BLOB_STORE_ID` (OIDC) or `BLOB_READ_WRITE_TOKEN` when you connect it.
  - `DATABASE_URL`: a Neon Postgres database (Vercel Marketplace). The table is created on first use.
- `PLANNER_INVITE_CODE` (optional): planners must enter this code to start, which keeps a friends test private and protects the API budget.

## How it works

- `app/plan/new`: the planner stepper.
- `app/p/[token]`: the planner's private page (waiting, plan options, confirmed).
- `app/i/[token]`: the partner's link. It never shows the planner's budget or answers.
- `lib/merge.ts`: combines both people's answers (the more cautious setting wins, any "No" to alcohol makes the plan alcohol-free, budgets follow the payer).
- `lib/generate.ts`: the Claude call, with structured output.

## Rotating the Anthropic API key

1. Create a new key in the Claude Console (Settings, API keys).
2. In Vercel, edit `ANTHROPIC_API_KEY` and paste the new key.
3. Redeploy (env changes only apply to new deployments), test a plan, then delete the old key in the Console.

## Planner sign-in

Planners sign in with a one-time email link (no password). Partners never need an account.

- `RESEND_API_KEY` and `EMAIL_FROM` turn on email. Verify the sender domain in Resend first (plotosaur.us DNS records live in Vercel DNS). Redeploy after changing either one.
- Accounts, sign-in links and sessions are stored with the same backend as dates (`kv` table, `kv/` in Blob, or `.data/kv/`).
- Dates are also remembered in the browser, and get saved to the account when the planner signs in.
- Emails sent: sign-in link, a copy of the planner link when a signed-in planner creates a date, and a note when the partner responds.

To test email without sending to a real person, sign in with `delivered@resend.dev` (Resend's test inbox).

## Brand art

- `public/plottie.svg`: Plottie, with the built-in heart removed so each screen adds its own badge.
- `public/scenes/beach.svg`: San Diego beach at sunset, used behind Plottie on the homepage.

## Feedback

`/feedback` collects test feedback (linked from the homepage footer, the booked screen, the partner's closing screen and My dates). Each response is saved in app storage and, when `FEEDBACK_SHEET_URL` is set, appended to the "Plotosaurus feedback" Google Sheet by the Apps Script in `docs/feedback-apps-script.gs`, which also emails the sheet owner.
