# BizPoint email integration

## What this integration does

BizPoint uses Supabase Auth's **Send Email Hook** with Resend as the delivery provider.

- Supabase Auth remains responsible for deciding when a verification, password recovery, invitation, or other authentication email is required.
- The Edge Function sends the user's one-time verification code through Resend.
- On the `signup` email action, it also sends a best-effort new-registration alert to `ADMIN_NOTIFICATION_EMAIL`.
- A failure to send the admin alert does not block the user's verification email.

## Required accounts and values

Create/verify a sending domain in Resend, then configure these Supabase Edge Function secrets:

| Secret | Purpose |
|---|---|
| `RESEND_API_KEY` | Resend API credential |
| `SEND_EMAIL_HOOK_SECRET` | Secret generated when creating the Supabase Auth Send Email Hook |
| `BIZPOINT_FROM_EMAIL` | Verified sender, e.g. `BizPoint <no-reply@your-domain.com>` |
| `ADMIN_NOTIFICATION_EMAIL` | Inbox that receives new-account alerts |

Never commit these values to GitHub or expose them in browser code.

## Deploy the Edge Function

From a trusted local environment with the Supabase CLI authenticated and linked to the correct project:

```bash
supabase secrets set RESEND_API_KEY=... SEND_EMAIL_HOOK_SECRET=... BIZPOINT_FROM_EMAIL=... ADMIN_NOTIFICATION_EMAIL=...
supabase functions deploy send-email --no-verify-jwt
```

The Auth Hook uses Standard Webhooks signature verification, so the function is deployed without platform JWT verification and validates the signed webhook itself.

## Enable the hook in Supabase

1. Open the BizPoint Supabase project.
2. Go to **Authentication → Hooks**.
3. Add an **Send Email** HTTP hook.
4. Set the endpoint to `https://iplukbvayfodybduvnal.supabase.co/functions/v1/send-email`.
5. Generate/copy the hook secret and store it as `SEND_EMAIL_HOOK_SECRET` in Edge Function secrets.
6. Enable the hook and ensure email signups are enabled.

## Test checklist

- Register using an inbox you control.
- Confirm the user receives the verification code email.
- Confirm the admin inbox receives the new-registration alert.
- Complete verification and sign in.
- Test password recovery.
- Check Supabase Edge Function logs and Resend email logs for delivery/errors.

## Important

This repository change only adds the function and setup guide. It does not deploy the Edge Function, create a Resend account, verify a sending domain, set secrets, or enable the Auth Hook. Those steps require access to the Resend account and Supabase project dashboard/CLI.
