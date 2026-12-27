# Integration Setup Guide & Operational Checklist

This document provides step-by-step instructions for configuring sandbox JazzCash payments, Zoom Server-to-Server OAuth meeting rooms, and SMTP email delivery for Business Craft Guide.

---

## Local setup on macOS

Open [Connect JazzCash and Zoom](../scripts/Connect%20JazzCash%20and%20Zoom.command) once per service. Choose **1** for Zoom or **2** for JazzCash Sandbox. Enter the values from the relevant developer portal in order. Input is hidden. Press Enter at an empty prompt to cancel. Keep wallet PINs, account passwords and verification codes out of this tool.

The helper saves the selected settings in the private server file. It refuses to overwrite existing credentials, switch an existing gateway or enable paid bookings. Restart the server after setup. The helper makes no external requests. Verify the callback address, provider access and booking policy separately.

## 1. JazzCash Hosted Payment Gateway Setup

Business Craft Guide uses JazzCash Hosted Checkout with HMAC-SHA256 integrity salt hashing.

### Step 1: Create a Sandbox Merchant Account
1. Visit the [JazzCash Sandbox Developer Portal](https://sandbox.jazzcash.com.pk/).
2. Register for a merchant test account.
3. Access your Merchant Admin Portal to retrieve your credentials:
   - **Merchant ID (`pp_MerchantID`):** e.g. `MC12345`
   - **Password (`pp_Password`):** e.g. `abcdef1234`
   - **Integrity Salt:** use the exact value issued for the sandbox merchant.

### Step 2: Configure Environment Variables in `server/.env`
```env
JAZZCASH_MERCHANT_ID=MC12345
JAZZCASH_PASSWORD=your_merchant_password
JAZZCASH_INTEGRITY_SALT=your_32_char_hex_salt
JAZZCASH_PAYMENT_URL=https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform
JAZZCASH_VERSION=1.1
JAZZCASH_TXN_TYPE=MWALLET
PUBLIC_API_URL=https://api.yourdomain.com
```

### Step 3: Register Return URL in Merchant Portal
Register the return URL with JazzCash support / portal:
`https://api.yourdomain.com/api/mentors/jazzcash/return`

### Step 4: Sandbox Test Instruments
JazzCash provides test mobile wallet numbers and debit cards in the sandbox portal documentation. Never use real financial cards in sandbox mode.

---

## 2. Zoom Server-to-Server OAuth Setup

Business Craft Guide provisions authenticated, waiting-room protected Zoom meetings for confirmed consultations without requiring user-delegated authorization.

### Step 1: Create a Server-to-Server OAuth App
1. Navigate to the [Zoom App Marketplace](https://marketplace.zoom.us/).
2. Sign in with a Zoom account with permission to create [Server-to-Server OAuth apps](https://developers.zoom.us/docs/internal-apps/create/).
3. Open the developer area and select **Build an app**.
4. Choose **Server-to-Server OAuth** as the application type.
5. Provide an application name (e.g. `Business Craft Guide Mentorship Integration`).

### Step 2: Grant Granular Meeting Scopes
In the **Scopes** tab of your Zoom app, add the following permission:
- [Create a meeting](https://developers.zoom.us/docs/api/meetings/#tag/meetings/post/users/{userId}/meetings) — `meeting:write:meeting:admin` for account-level meeting creation. Complete the app information and activate the app.

### Step 3: Retrieve Credentials & Host User ID
In the **App Credentials** tab:
- Copy the **Account ID**.
- Copy the **Client ID**.
- Copy the **Client Secret**.

Retrieve the Host User ID:
- Use your Zoom account administrator email address, or the specific user ID obtained from the Zoom Users Management dashboard.

### Step 4: Configure Environment Variables in `server/.env`
```env
ZOOM_ACCOUNT_ID=your_zoom_account_id
ZOOM_CLIENT_ID=your_zoom_client_id
ZOOM_CLIENT_SECRET=your_zoom_client_secret
ZOOM_HOST_USER_ID=host@yourdomain.com
```

---

## 3. Transactional Email & OTP Delivery (Gmail API OAuth2 or SMTP)

Used for transactional verification OTPs, password reset codes, email-change codes, account deletion codes, booking confirmation receipts, 24-hour pre-call briefs, and statutory compliance reminders.

### Option A (Recommended): Gmail REST API v1 (OAuth2 over HTTPS)

Using the Gmail API avoids SMTP port blocks (ports 25/587) on cloud VPS providers and uses the least-privilege `https://www.googleapis.com/auth/gmail.send` scope.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **APIs & Services > Library**, search for **Gmail API**, and click **Enable**.
3. Go to **APIs & Services > OAuth consent screen**:
   - Configure app name and support email.
   - Add the scope `https://www.googleapis.com/auth/gmail.send`.
   - Under **Audience**, publish to **Production** (or add your sender Gmail under **Test users** — note that Testing-mode refresh tokens expire after 7 days, whereas Production-mode tokens persist).
4. Go to **APIs & Services > Credentials > Create Credentials > OAuth client ID**:
   - Choose **Web application**.
   - Add `https://developers.google.com/oauthplayground` as an **Authorized redirect URI**.
   - Copy the **Client ID** and **Client Secret**.
5. Generate a Refresh Token in [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground/):
   - Click the gear icon (top right), check **Use your own OAuth credentials**, and paste your Client ID & Client Secret.
   - In Step 1, enter `https://www.googleapis.com/auth/gmail.send` and click **Authorize APIs** using the Gmail account that will send OTPs.
   - In Step 2, click **Exchange authorization code for tokens** and copy the **Refresh token**.
6. Configure `server/.env`:

```env
EMAIL_PROVIDER=gmail
GMAIL_CLIENT_ID=your-client-id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=GOCSPX-your-client-secret
GMAIL_REFRESH_TOKEN=1//your-refresh-token
GMAIL_USER=your-sender@gmail.com
EMAIL_FROM="Business Craft Guide" <your-sender@gmail.com>
```

7. Verify live OAuth2 connectivity:
   - Run `npm run check:env --prefix server`
   - As Admin, call `GET /api/health/email` — should return `{ ok: true, provider: "gmail-api", connected: true }`.

### Option B: Standard SMTP (SendGrid, Postmark, AWS SES)
```env
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your_sendgrid_api_key
EMAIL_FROM="Business Craft Guide" <no-reply@businesscraftguide.com>
```

### Option C: Gmail SMTP App Password (Fallback for Staging / Development)
1. Enable 2-Step Verification on your Google Account.
2. Generate a dedicated 16-character [App Password](https://myaccount.google.com/apppasswords).
```env
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_16_char_app_password
EMAIL_FROM="Business Craft Guide" <your_email@gmail.com>
```

*Note:* With `EMAIL_PROVIDER=auto` (default), Gmail API is automatically used whenever all four `GMAIL_*` variables are set, falling back to SMTP otherwise. If neither is configured, the application runs in offline database logging mode and safely logs redacted notifications to `NotificationLog` in MongoDB.

---

## 4. Platform Policy & Payout Confirmation

Set `CLIENT_ORIGIN` and `PUBLIC_API_URL` to your actual HTTPS website and API origins. Confirm the public terms page is reachable. Only confirm manual payouts once the administrator has agreed to reconcile them. Keep payments paused during local development.

```env
# 1. Stable, published HTTPS URL for cancellation and refund terms
BOOKING_TERMS_URL=https://yourdomain.com/terms

# 2. Explicit administrator acknowledgment that mentor payouts are manually audited
MENTOR_PAYOUTS_MANUAL=true
```

---

## 5. Pre-Flight Verification Checklist

Before toggling `MENTOR_PAYOUTS_MANUAL=true` in production, verify:
- [ ] Run `npm run check:env --prefix server` and verify all core and integration keys show GREEN.
- [ ] Sign in as an administrator and open **Integration Status** at `/app/admin`. Expect booking to stay paused until all prerequisites are satisfied. Only test the enabled workflow on an isolated staging deployment with sandbox credentials.
- [ ] Test booking creation in sandbox mode:
  1. Founder selects a mentor and slot.
  2. Submits checkout redirect to JazzCash Sandbox form.
  3. Enters test credentials and completes transaction.
  4. JazzCash redirects to `/api/mentors/jazzcash/return`.
  5. Booking transitions to `CONFIRMED`.
  6. Authenticated Zoom meeting room link is provisioned.
  7. Email confirmation entry is saved in `NotificationLog`.
- [ ] Test refund workflow in Admin panel:
  1. Request a refund on a completed or cancelled booking.
  2. Issue refund in JazzCash Merchant Portal.
  3. Click **Record Refund** in `/app/admin` and enter the external bank transaction reference.
