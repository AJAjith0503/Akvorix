# AKVORIX Gmail Configuration Guide

> **Purpose:** This guide covers the complete Gmail setup for the AKVORIX AI Email Support workflow — from creating OAuth2 credentials in Google Cloud to configuring n8n nodes for receiving and replying to customer emails.

---

## Prerequisites

Before starting, ensure the following are in place:

| Requirement | Details |
|-------------|---------|
| Google Cloud Project | An existing or new project at [console.cloud.google.com](https://console.cloud.google.com) |
| Gmail API | Must be enabled in the Google Cloud Project |
| Gmail Account | Must be `support@akvorix.com` |
| n8n Instance | Running and accessible (cloud or self-hosted) |
| n8n Admin Access | Ability to add credentials in n8n |

---

## Step 1: Enable the Gmail API in Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com).
2. Select your project from the top project dropdown.
3. In the left sidebar: **APIs & Services** → **Library**.
4. Search for **"Gmail API"**.
5. Click on **Gmail API** in the results.
6. Click **Enable**.
7. Wait for confirmation that the API is enabled.

---

## Step 2: Create OAuth2 Credentials in Google Cloud Console

### 2.1 Configure the OAuth Consent Screen (First-Time Only)

If you haven't configured the OAuth consent screen for this project:

1. Go to **APIs & Services** → **OAuth consent screen**.
2. Select **Internal** (if the Google Workspace org owns the account) or **External**.
3. Fill in:
   - **App name:** `AKVORIX Support Automation`
   - **User support email:** `support@akvorix.com`
   - **Developer contact information:** your admin email
4. Click **Save and Continue**.
5. On the **Scopes** page, click **Add or Remove Scopes** and add:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/gmail.modify`
6. Click **Save and Continue** through the remaining steps.

### 2.2 Create OAuth2 Client ID

1. Go to **APIs & Services** → **Credentials**.
2. Click **+ Create Credentials** → **OAuth client ID**.
3. For **Application type**, select **Web application**.
4. Set **Name:** `n8n AKVORIX Gmail`
5. Under **Authorized redirect URIs**, click **+ Add URI** and enter your n8n OAuth callback URL:

   ```
   https://your-n8n-instance.com/rest/oauth2-credential/callback
   ```

   > [!IMPORTANT]
   > Replace `your-n8n-instance.com` with your actual n8n domain. For local development, this is typically `http://localhost:5678/rest/oauth2-credential/callback`.

6. Click **Create**.
7. A dialog will show your **Client ID** and **Client Secret**. Click **Download JSON** or copy both values now — you'll need them in the next step.

---

## Step 3: Configure the Gmail OAuth2 Credential in n8n

### 3.1 Add a New Credential

1. In n8n, click the **Settings** icon (bottom-left) → **Credentials**.
2. Click **+ Add Credential**.
3. Search for **"Gmail OAuth2"** and select it.
4. The credential form will open.

### 3.2 Fill in the Credential Fields

| Field | Value |
|-------|-------|
| **Credential Name** | `Gmail OAuth2 — AKVORIX Support` |
| **Client ID** | Paste from Google Cloud Console |
| **Client Secret** | Paste from Google Cloud Console |
| **Scope** | `https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.modify` |

### 3.3 Authorize the Credential

1. After filling in the fields, click **Sign in with Google** (or **Connect**).
2. A Google sign-in popup will appear.

   > [!IMPORTANT]
   > You **must** sign in with `support@akvorix.com`. Do NOT sign in with a personal or admin account. The workflow sends and receives email from this address.

3. Grant all requested permissions when prompted.
4. After authorization, you'll be redirected back to n8n.
5. The credential status should show a **green checkmark** or **"Connected"**.
6. Click **Save**.

---

## Step 4: Test the Gmail Credential

1. In n8n, go to your workflow and find any Gmail node.
2. Open the node settings.
3. In the **Credential** dropdown, select `Gmail OAuth2 — AKVORIX Support`.
4. Click **Test credential** (if available) or run the node manually.
5. Confirm that the test returns without errors.

Alternatively:
1. Create a temporary **Gmail** node (not Trigger, but the standard Gmail node).
2. Set **Operation** to **Get Many** messages.
3. Run the node — if it returns emails or an empty list (not an error), the credential is working.

---

## Step 5: Configure the Gmail Trigger Node (NODE 01)

The Gmail Trigger is the entry point of the entire workflow. It polls the inbox for new emails.

### 5.1 Node Settings

Open **NODE 01 — Gmail Trigger** and configure:

| Setting | Value |
|---------|-------|
| **Credential** | `Gmail OAuth2 — AKVORIX Support` |
| **Poll Times** | Every Minute |
| **Filters → Read Status** | Unread |
| **Filters → Label IDs** | `INBOX` |
| **Options → Download Attachments** | Off (disabled) |
| **Options → Return Only Body Text** | On (enabled) |

### 5.2 How the Gmail Trigger Works

- n8n polls `support@akvorix.com` every minute.
- It retrieves only **unread** emails in the **INBOX** label.
- Each unread email triggers one workflow execution.
- If multiple emails arrive between polls, each is processed sequentially.
- The trigger marks emails as "read" after processing (or passes them through — verify your Gmail node version behavior).

> [!NOTE]
> The trigger checks for emails every 60 seconds. There is an inherent delay of up to 1 minute between email receipt and workflow execution. This is normal behavior for polling-based triggers.

---

## Step 6: Configure the Gmail Reply Node (NODE 16)

The Gmail Reply node sends AI-generated responses back to customers **in the same email thread**.

### 6.1 Node Settings

Open **NODE 16 — Gmail Reply** and configure:

| Setting | Value |
|---------|-------|
| **Credential** | `Gmail OAuth2 — AKVORIX Support` |
| **Operation** | Reply |
| **Thread ID** | `={{ $('NODE 03 — Normalize Email Data').item.json.thread_id }}` |
| **Message ID** | `={{ $('NODE 03 — Normalize Email Data').item.json.message_id }}` |
| **Subject** | `={{ $('NODE 14 — Parse and Validate Email Response').item.json.response_subject }}` |
| **Email Type** | HTML |
| **Message** | `={{ $('NODE 14 — Parse and Validate Email Response').item.json.response_body }}` |

### 6.2 Thread Preservation (Critical)

For the reply to appear in the same Gmail thread as the original email:

- The **Thread ID** must come from the original email's `threadId` field (captured in NODE 02).
- The **Message ID** must reference the original email's `id` field.
- These values flow through the workflow via NODE 03's normalized data.

> [!CAUTION]
> Never hardcode a Thread ID or Message ID. Always use the expression references shown above. If the thread_id is missing or wrong, Gmail will create a new thread instead of replying in the original conversation.

### 6.3 Verifying Thread Reply Works

After a test run:
1. Open Gmail (`support@akvorix.com` inbox).
2. Find the original test email.
3. The AI reply should appear as a reply **inside the same conversation thread**, not as a separate email.

---

## Step 7: Troubleshooting Common Gmail Auth Issues

### Issue 1: "OAuth2 Error — invalid_grant"

**Cause:** The token has expired and cannot be refreshed, or the token was revoked.

**Solution:**
1. Go to n8n → **Credentials** → `Gmail OAuth2 — AKVORIX Support`.
2. Click **Reconnect** or **Re-authorize**.
3. Sign in again with `support@akvorix.com`.
4. Save the credential.

---

### Issue 2: "Insufficient Permission" or 403 Error

**Cause:** The OAuth scopes do not include the required Gmail permissions.

**Solution:**
1. In Google Cloud Console → **APIs & Services** → **OAuth consent screen**.
2. Verify the scopes include `gmail.readonly`, `gmail.send`, and `gmail.modify`.
3. In n8n, delete the credential and re-create it with all three scopes.
4. Re-authorize.

---

### Issue 3: Gmail Trigger Not Firing

**Cause:** Multiple possible reasons.

**Checklist:**
- [ ] Workflow is **activated** (the toggle at the top of the workflow must be ON).
- [ ] The credential is authorized and shows "Connected".
- [ ] Filter is set to **Unread** and label is **INBOX** (not All Mail or another label).
- [ ] The email sent to `support@akvorix.com` is **unread** in the inbox (not auto-read by another filter or rule).
- [ ] The Gmail account is not filtering/routing emails away from INBOX with Gmail filters.
- [ ] Check n8n execution logs for trigger errors.

---

### Issue 4: Redirect URI Mismatch

**Cause:** The redirect URI in Google Cloud Console doesn't match n8n's actual callback URL.

**Solution:**
1. In n8n, go to the credential and copy the shown **OAuth Redirect URL**.
2. In Google Cloud Console → **Credentials** → your OAuth client → **Edit**.
3. Under **Authorized redirect URIs**, remove any old URIs and add the exact URL from n8n.
4. Save and wait 5 minutes for Google to propagate the change.
5. Try authorizing again.

---

### Issue 5: Emails are Processed Multiple Times (Duplicate Triggers)

**Cause:** The email was not marked as read after the first trigger, so it fires again on the next poll.

**Solution:**
- The workflow has a **duplicate message_id check** (NODE 05/06) that prevents duplicate processing.
- If you're seeing duplicate entries in Google Sheets, check the Email_History sheet for the same `message_id` appearing twice.
- If the deduplication node is configured correctly, duplicate triggers are silently stopped without sending a second reply.

---

### Issue 6: "The caller does not have permission" on Gmail Reply

**Cause:** The signed-in account doesn't have Send permission, or the Gmail API scope is missing `gmail.send`.

**Solution:**
1. Confirm the OAuth2 credential was authorized with `support@akvorix.com`, not a different account.
2. Confirm the scope includes `https://www.googleapis.com/auth/gmail.send`.
3. Re-authorize if needed.

---

## Summary Checklist

- [ ] Gmail API enabled in Google Cloud Console
- [ ] OAuth consent screen configured with correct scopes
- [ ] OAuth2 Client ID and Secret created
- [ ] n8n credential `Gmail OAuth2 — AKVORIX Support` created and authorized with `support@akvorix.com`
- [ ] Gmail Trigger (NODE 01) uses correct credential, polls every minute, filters for unread INBOX
- [ ] Gmail Reply (NODE 16) uses `thread_id` and `message_id` from NODE 03 output
- [ ] Tested end-to-end: email arrives → workflow fires → reply appears in same thread
