# EscortHub — React/Vite + Supabase + Vercel

## Included
- React/Vite frontend with the existing catalogue, profiles, sign-in, ad submission and admin screens.
- Existing Supabase serverless endpoints for profiles, users, ads, products, uploads and settings.
- Express finance API retained as a Vercel catch-all function (`api/[...path].js`): wallet, crypto recharge requests, payment review, wallet history and private proof URL route.
- Wallet screen (`/#/portefeuille`) and administrator finance screen (`/#/admin-finances`).
- Crypto recharge submissions are crypto-only and require a transaction hash/reference. Credits happen only after an administrator accepts a pending payment.
- Atomic wallet debit RPC for product purchases; the amount is read from the product record on the server, not trusted from the browser.
- Paid ad publication: the fixed price (default 1 USD, configurable with `FIXED_AD_PRICE`) is debited atomically with ad creation and payment-ledger insertion. An insufficient balance prevents the ad from being created.

## Important before deployment
This archive does not contain any private Supabase secret or crypto wallet private key. Configure environment variables in Vercel:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (or the project's publishable key)
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` (server-only secret/service-role key)
- `FIXED_AD_PRICE` (server-side ad price; defaults to `1` USD)
- `VITE_AD_PRICE` (same value for the price displayed in the frontend; set it equal to `FIXED_AD_PRICE`)

Never put `SUPABASE_SECRET_KEY` in a `VITE_` variable, source file, or GitHub commit.

## Database
1. Open the correct EscortHub Supabase project.
2. Inspect the current schema first. The base app tables `profiles`, `ads`, `products` and `settings` must already exist.
3. Run `database/001_wallet_payments.sql` in Supabase SQL Editor. It adds wallet fields, payment ledger, crypto-credit trigger and atomic debit RPC.
4. Verify that your `profiles.role` values use `admin` for administrators. Promote the intended admin account only through a trusted SQL/admin process.

Do not run unrelated SQL files from previous projects. This migration is designed for the current app's existing `profiles` table and should be reviewed against the live database before execution.

## Configure crypto receiving addresses
After deployment, sign in as an administrator and open `/#/admin-finances`. Configure the public receiving addresses for USDT TRC20, USDT ERC20 and Bitcoin. Users should not send funds until the correct address and network are configured.

## Deploy on Vercel
- Import the GitHub repository containing the extracted project root.
- Root Directory: `.` (the folder containing this `package.json`).
- Framework: Vite.
- Build Command: `npm run build`.
- Output Directory: `dist`.
- Install Command: `npm install`.
- Add the environment variables above to Production and Preview as appropriate.

## Local development
```bash
npm install
npm run dev
```

## Important implementation notes
- Crypto deposits are manually reviewed by an administrator. The application does not independently verify blockchain confirmations; the admin must check the transaction hash on the correct network before accepting it.
- A real payment proof upload bucket is not configured in this package; the user submits a transaction hash/reference, and the admin validates it on-chain.
- Build/deployment and live Supabase integration still need to be tested with your Vercel environment and database. No deployment has been performed by this archive-generation step.
