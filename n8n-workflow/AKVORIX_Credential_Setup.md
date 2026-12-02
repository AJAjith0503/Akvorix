# AKVORIX Credential Setup Guide

> [!IMPORTANT]
> Never hardcode API keys directly in n8n nodes. Always create named credentials in n8n Settings → Credentials and reference them by name.

---

## 1. Gmail OAuth2 (Incoming Email — Branch A)

**Credential name in workflow:** `Gmail OAuth2 — AKVORIX Support`
**Used by:** NODE 01 — Gmail Trigger

### Steps
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select your existing one
3. Enable the **Gmail API**: APIs & Services → Enable APIs → Search "Gmail API" → Enable
4. Create OAuth 2.0 credentials: APIs & Services → Credentials → Create Credentials → OAuth client ID
5. Application type: **Web application**
6. Add Authorized redirect URI: `https://YOUR_N8N_DOMAIN/rest/oauth2-credential/callback`
7. Copy the **Client ID** and **Client Secret**
8. In n8n: Settings → Credentials → Add Credential → **Google OAuth2 API**
   - Scope: `https://www.googleapis.com/auth/gmail.readonly`
   - Client ID: *paste*
   - Client Secret: *paste*
   - Click **Connect My Account** and authorize with the AKVORIX support Gmail account
9. Name it: `Gmail OAuth2 — AKVORIX Support`

---

## 2. Google Sheets OAuth2 (Database)

**Credential name in workflow:** `Google Sheets OAuth2 — AKVORIX`
**Used by:** NODEs 06, 09, 10, 14, 20, 21, 23, 25, 30, 31

### Steps
1. Same Google Cloud project as above
2. Enable **Google Sheets API**: APIs & Services → Enable APIs → Search "Google Sheets API" → Enable
3. Use the same OAuth 2.0 client (or create a new one)
4. In n8n: Settings → Credentials → Add Credential → **Google Sheets OAuth2 API**
   - Scope: `https://www.googleapis.com/auth/spreadsheets`
   - Client ID and Secret: same as Gmail credential
   - Click **Connect My Account** and authorize
5. Name it: `Google Sheets OAuth2 — AKVORIX`

> [!TIP]
> You can combine Gmail and Sheets into one Google OAuth2 credential in n8n by adding both scopes. Create one credential with both scopes and name it appropriately for each node.

---

## 3. Google Gemini API (AI Classification & Email Generation)

**Credential name in workflow:** `Google Gemini API — AKVORIX`
**Used by:** NODEs 11, 15

### Steps
1. Go to [Google AI Studio](https://aistudio.google.com/)
2. Click **Get API Key** → Create API Key
3. Select your Google Cloud project
4. Copy the generated API key
5. In n8n: Settings → Credentials → Add Credential → **Google Gemini(PaLM) Api**
   - API Key: *paste*
6. Name it: `Google Gemini API — AKVORIX`

> [!NOTE]
> The workflow uses `gemini-1.5-flash` model. This is fast and cost-effective for classification and email generation. Upgrade to `gemini-1.5-pro` if you need higher accuracy.

---

## 4. Resend API (Outgoing Email)

**Credential name in workflow:** `Resend API — AKVORIX`
**Used by:** NODE 18 — Send Acknowledgement Email

### Steps
1. Go to [resend.com](https://resend.com) → Sign up / Log in
2. Navigate to **API Keys** → Create API Key
   - Name: `AKVORIX n8n Automation`
   - Permission: **Sending access**
3. Copy the API key (starts with `re_`)
4. **Verify your domain** (required to send from `support@akvorix.com`):
   - Resend Dashboard → Domains → Add Domain → `akvorix.com`
   - Add the displayed DNS records to your domain registrar
   - Wait for verification (usually 5–15 minutes)
5. In n8n: Settings → Credentials → Add Credential → **HTTP Header Auth**
   - Name: `Resend API — AKVORIX`
   - Header Name: `Authorization`
   - Header Value: `Bearer re_YOUR_API_KEY_HERE`
6. Name it: `Resend API — AKVORIX`

> [!WARNING]
> Until your domain is verified in Resend, emails will fail or be sent from a Resend test domain. Complete domain verification before activating the workflow.

---

## 5. Telegram Bot (Internal Notifications)

**Credential name in workflow:** `Telegram Bot — AKVORIX`
**Used by:** NODEs 22, 28, 29

### Steps

#### Create the Bot
1. Open Telegram → Search for **@BotFather**
2. Send: `/newbot`
3. Name: `AKVORIX Support Monitor`
4. Username: `akvorix_support_bot` (must be unique, add numbers if taken)
5. BotFather gives you an API token: `1234567890:ABCdef...`
6. Copy this token

#### Get Your Chat ID
1. Start a conversation with your new bot (search its username, hit Start)
2. Send any message to the bot
3. Visit: `https://api.telegram.org/bot{YOUR_BOT_TOKEN}/getUpdates`
4. Find the `"chat"` object in the response → copy the `"id"` value
5. This is your `YOUR_TELEGRAM_CHAT_ID`

#### n8n Credential
1. In n8n: Settings → Credentials → Add Credential → **Telegram API**
   - Access Token: *paste your bot token*
2. Name it: `Telegram Bot — AKVORIX`

#### Update Workflow
- Replace `YOUR_TELEGRAM_CHAT_ID` in NODEs 22, 28, 29 with your actual chat ID
- For group notifications: add the bot to a Telegram group, get the group's negative chat ID

---

## 6. Webhook Authentication (Branch B)

**Used by:** NODE 03 — Website Webhook

The webhook is protected with header authentication. Configure your AKVORIX website contact form to send this header with every POST:

```
X-AKVORIX-Secret: YOUR_WEBHOOK_SECRET_KEY_HERE
```

### Steps
1. Generate a secure random secret: use a password generator, minimum 32 characters
2. In n8n: NODE 03 → Authentication → Header Auth
   - Header Name: `X-AKVORIX-Secret`
   - Header Value: `YOUR_WEBHOOK_SECRET_KEY_HERE`
3. In your Next.js contact form API route (`src/app/api/contact/route.ts`), add this header to the fetch call that posts to n8n

---

## Configuration Checklist

After setting up all credentials, replace these placeholders in `AKVORIX_Unified_Customer_Support.json`:

| Placeholder | Replace With |
|-------------|-------------|
| `YOUR_GOOGLE_SHEETS_ID_HERE` | Your Google Sheets document ID |
| `YOUR_TELEGRAM_CHAT_ID` | Your Telegram chat/group ID |
| `GMAIL_CREDENTIAL_ID` | n8n credential ID for Gmail OAuth2 |
| `GSHEETS_CREDENTIAL_ID` | n8n credential ID for Google Sheets |
| `GEMINI_CREDENTIAL_ID` | n8n credential ID for Gemini API |
| `RESEND_CREDENTIAL_ID` | n8n credential ID for Resend |
| `TELEGRAM_CREDENTIAL_ID` | n8n credential ID for Telegram Bot |

> [!NOTE]
> When you import the JSON into n8n, it will prompt you to map each credential name to an existing credential in your n8n instance. The IDs above are placeholders — n8n handles the actual credential linkage during import.
