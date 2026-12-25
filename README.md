# My 365: transformation tracker

React + Vite + Supabase. Hosted on Vercel.

## Set up (one time)
1. **Make a NEW Supabase project.** Do not reuse the project of another app.
2. Supabase > SQL Editor: paste all of `supabase/schema.sql` and press Run. Then do the same with `supabase/002_plans.sql`.
   (Already ran `schema.sql` before? Run only `002_plans.sql`, then deploy the new code.)
3. Supabase > Authentication > Users > **Add user**: your email and a long password. Tick auto-confirm.
4. Supabase > Authentication > Sign In / Providers: turn **off** "Allow new users to sign up".
5. Copy the Project URL and the anon (or publishable) key. **Never use the service_role or secret key.**
6. Put this folder in a private GitHub repo. In Vercel, import it and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
7. Deploy. Sign in with your email and password, then make your PIN.

On your phone, open the site and choose "Add to Home screen".

## How the lock works
- Email and password: needed once on each device.
- PIN: needed each time you open the app again. The database checks it, not the browser.
- Without the PIN, the database returns no records.
- 5 wrong PINs lock it for 15 minutes. The wait grows each time.
- The app locks after 30 minutes without use, and always after 12 hours.

**Forgot your PIN?** In the SQL Editor, then open the app and make a new one:

    delete from app_pins where user_id = (select id from auth.users where email = 'you@example.com');

## Good to know
- If the internet drops while the app is open, changes wait on the device and are sent later.
  The app does not open from zero without internet.
- If two devices change the same field, the last one to sync wins.
- Download a backup from Settings once a month.

## Run on your computer
    cp .env.example .env    # fill in your two values
    npm install
    npm run dev
    npm test                # database security tests

## My Plans
- The January plan (from 25 Dec 2026) is added the first time you open the app.
- End of each month: My Plans > Import > **Copy request**, give it to your AI, paste the answer back, check, publish.
- Publishing again for the same month makes a new version. Old versions stay in History.
- Small edits on a week page change the current version only and do not make a new one.
- My Plans opens on today's date. "Add to calendar" downloads an .ics file (one way, not a live sync).
- Import format: see `plan-template.json`.
