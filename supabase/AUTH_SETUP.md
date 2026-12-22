# Authentication setup

The app code is complete, but these Supabase dashboard settings and the
database migration must be applied for the live flows to work.

## 1. Apply the database migration

Run `supabase/migrations/0005_profile_onboarding.sql` in the Supabase SQL
Editor (or with a linked Supabase CLI). The existing `public.profiles` table is
extended; no new profile table is created.

## 2. Email provider and OTP templates

In **Authentication → Providers → Email**:

- Enable the Email provider.
- Keep **Confirm email** enabled.
- Keep the password minimum length at 8. The app only requires 8 characters;
  extra character variety is reflected in the strength meter but is not
  required.

In **Authentication → Emails**, edit both templates so they deliver a numeric
code instead of a confirmation link.

> **If Supabase says you must set up SMTP before editing templates:** on the
> Free plan, projects created on or after June 3, 2026 cannot edit email
> templates while using the built-in email service. Choose one of:
>
> 1. **Custom SMTP (recommended):** go to **Authentication → SMTP Settings**
>    (sometimes under Project Settings), enable custom SMTP, and enter the
>    host, port, username, password, sender email, and sender name from an email
>    provider such as Resend, SendGrid, Postmark, Mailgun, Amazon SES, or your
>    own mail server. Verify the sender domain (SPF/DKIM) with the provider.
> 2. **Send Email Hook:** route auth emails through your own endpoint.
> 3. **Upgrade the Supabase project** to a paid plan.
>
> Once SMTP is configured, return to **Authentication → Emails** and apply the
> templates below. SMTP credentials belong only in the Supabase dashboard,
> never in this app or `.env`.

**Confirm signup** subject example:

```
Your Walk Across America verification code
```

**Confirm signup** body example:

```html
<h2>Welcome to Walk Across America</h2>
<p>Your six-digit verification code is:</p>
<p style="font-size: 28px; font-weight: 700; letter-spacing: 6px">{{ .Token }}</p>
<p>Enter it in the app to activate your account. If you did not sign up, you can ignore this email.</p>
```

**Reset password** body example:

```html
<h2>Reset your Walk Across America password</h2>
<p>Your six-digit recovery code is:</p>
<p style="font-size: 28px; font-weight: 700; letter-spacing: 6px">{{ .Token }}</p>
<p>Enter it in the app to choose a new password. If you did not request this, you can ignore this email.</p>
```

`{{ .Token }}` is the numeric OTP. Do not use `{{ .ConfirmationURL }}` for these
two templates if you want the code-only flow used by the app.

Recommended **Authentication → Rate Limits / OTP expiry**:

- Keep the email OTP length at **6 digits** (the app's OtpInput expects six).
- Keep an OTP expiry of about 10 minutes (the app handles expired codes).
- Keep the email send rate limit at the default or stricter. The verification
  screens enforce a 60-second resend cooldown, and Supabase enforces its own
  server-side limit as well.

## 3. Redirect URLs and Google OAuth

Existing Google OAuth configuration is intentionally unchanged. Make sure the
allowed redirect URLs still include:

- Your web origin (for example `https://your-app.example`), used by
  `googleAuth.web.js`.
- The native deep link `walkacrossamerica://auth-callback`, used by
  `googleAuth.native.js`.

Keep the Google provider client ID/secret configured in Supabase. The app does
not contain a service-role key or OAuth secret.

## 4. What is not automated

This repository cannot change your hosted Supabase dashboard. Until the
migration and email templates above are applied, email OTP delivery and
onboarding persistence will not work in a deployed environment.
