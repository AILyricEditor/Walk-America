# Privacy & security setup

The Privacy & Security screen works with the existing Supabase schema, but two
server-side pieces need to be configured in the hosted project.

## 1. Deploy the account deletion function

`supabase/functions/delete-account/index.ts` deletes the calling user's auth
account after verifying their JWT. Database rows are removed by the existing
`on delete cascade` foreign keys, and avatar files are removed from the
`avatars` bucket first.

Deploy it with the Supabase CLI:

```bash
supabase functions deploy delete-account
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are provided
to Edge Functions by Supabase. Optionally set `APP_ORIGIN` to the web origin
allowed to call it:

```bash
supabase secrets set APP_ORIGIN=https://your-app.example
```

Without the deployed function the Delete account action fails with a clear
message instead of pretending the account was removed.

## 2. Email change template

Changing an email address uses Supabase's built-in email-change process:

- `supabase.auth.updateUser({ email })` starts the change.
- Supabase emails confirmation instructions before the address is replaced.
- `supabase.auth.verifyOtp({ email, token, type: 'email_change' })` confirms a
  six-digit code.

In **Authentication → Emails → Change email address**, include the numeric
token when you want the in-app code confirmation to work:

```html
<h2>Confirm your new email for Walk Across America</h2>
<p>Your six-digit confirmation code is:</p>
<p style="font-size: 28px; font-weight: 700; letter-spacing: 6px">{{ .Token }}</p>
<p>Enter it in the app to finish changing your address. If you did not request this, you can ignore this email.</p>
```

If **Secure email change** is enabled, both the current and the new address
must confirm. The app explains this on the Change email address screen.

## What the app does not do

- It does not list connected devices. Supabase exposes only the current
  session to the client, so the screen shows this device and offers
  "Sign out everywhere" (`signOut({ scope: 'global' })`) instead of inventing a
  device list.
- It does not export Health Connect history. Step data stays on the device in
  Health Connect and is never stored in the app's Supabase database.
