# AKVORIX n8n Troubleshooting Guide

---

## Common Issues & Fixes

### 1. Gmail Trigger Not Firing

**Symptom:** No new executions when emails arrive at `support@akvorix.com`.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| Gmail OAuth2 token expired | Re-authenticate: n8n → Credentials → Gmail OAuth2 → Reconnect |
| Gmail API quota exceeded | Check Google Cloud Console → APIs → Gmail API → Quotas |
| Filter labels misconfigured | Ensure label filter is `INBOX` only; remove custom labels |
| Workflow not active | Toggle workflow to **Active** in n8n |
| Gmail polling interval | n8n Cloud free tier may only allow 5-minute intervals |

**Test:** Use n8n's "Test Workflow" button to manually trigger NODE 01 and inspect the output.

---

### 2. Webhook Returns 404 or Cannot Connect

**Symptom:** curl to webhook URL returns 404 or connection refused.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| Workflow not active | Activate the workflow — webhooks only work when active |
| Wrong webhook path | Path must be exactly `akvorix/contact-inquiry` (no leading `/`) |
| n8n URL incorrect | Use production URL, not localhost (unless tunneled) |
| Auth header missing | Add `X-AKVORIX-Secret` header to your request |
| Wrong auth value | Verify the secret matches what's configured in NODE 03 |

**Test webhook URL format:** `https://YOUR_N8N_DOMAIN/webhook/akvorix/contact-inquiry`

---

### 3. Google Sheets Permission Denied

**Symptom:** Sheets nodes fail with `403 Forbidden` or `The caller does not have permission`.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| Wrong Google account authorized | Re-auth with the account that owns the spreadsheet |
| Spreadsheet not shared | Share the spreadsheet with the OAuth service account email |
| Wrong spreadsheet ID | Copy ID from URL bar between `/d/` and `/edit` |
| Sheet name mismatch | Names are case-sensitive: `Inquiries`, `Email_Logs`, `System_Logs` |
| Missing Sheets API scope | Recreate credential with `spreadsheets` scope |

---

### 4. Gemini API Returns Empty or Malformed JSON

**Symptom:** NODE 12 or NODE 16 (Code nodes) catch parse errors; `requires_human_review` becomes `true`.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| Model returned markdown fences | The Code nodes strip ` ```json ` — verify regex in Code node |
| Temperature too high | Lower temperature to 0.1–0.3 for classification (NODE 11) |
| Token limit exceeded | Increase `maxOutputTokens` in Gemini nodes |
| Gemini API quota | Check Google AI Studio → API Keys → Usage |
| Long customer message | Input truncated to 5000 chars — verify truncation in NODE 02 |

**Fallback:** Both Code nodes have try/catch with safe default values — the pipeline continues.

---

### 5. Resend Email Delivery Fails

**Symptom:** NODE 18 returns error; `acknowledgement_status` = `Failed`.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| Domain not verified | Complete DNS verification for `akvorix.com` in Resend dashboard |
| Invalid API key | Re-create Resend credential with fresh API key |
| `from` address rejected | From must be `name@verified-domain.com` |
| Rate limit hit | Resend free tier: 100 emails/day; upgrade if needed |
| Recipient inbox full | Customer's mailbox issue — log and move on |

**Check:** Resend Dashboard → Emails → Look for failed deliveries with error reasons.

---

### 6. Telegram Notifications Not Received

**Symptom:** Telegram nodes execute successfully but no message appears.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| Wrong chat ID | Verify ID using `getUpdates` API — group IDs are negative |
| Bot not started | Send `/start` to the bot from your Telegram account |
| Bot removed from group | Re-add the bot to the notification group |
| Parse mode error | Markdown special chars in customer name — escape them |
| Bot token expired | Revoke and re-create bot token in BotFather |

**Test:** Manually execute NODE 22 from n8n — if it fails, check the error response from Telegram's API.

---

### 7. Duplicate Inquiries Being Processed

**Symptom:** Same inquiry creates multiple rows in the Inquiries sheet.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| `message_id` not unique | For website submissions, ensure `submission_id` is unique per form |
| Sheet filter not working | Verify NODE 06 filter condition references `message_id` column exactly |
| Race condition | Two triggers fired within seconds for the same message — Gmail deduplication issue |
| Column name mismatch | Ensure column `message_id` in sheet matches NODE 06 filter key exactly |

---

### 8. Follow-up Monitor Not Sending Reminders

**Symptom:** Schedule Trigger fires but no Telegram reminders received.

**Causes & Fixes:**

| Cause | Fix |
|-------|-----|
| `followup_deadline` format wrong | Must be ISO 8601: `2026-11-20T10:00:00.000Z` |
| `human_followup_status` not `Pending` | Only `Pending` rows are fetched in NODE 25 |
| `is_spam` = `true` | Spam rows are excluded from monitoring |
| NODE 26 logic issue | Test by manually running NODE 26 with mock data |
| All deadlines are `ok` | No rows qualify — expected behavior if all are on time |

---

### 9. Workflow Execution Errors (Generic)

**Check:** n8n → Executions tab → Click the failed execution → Find the red node

**Common fixes:**
- Review the Input and Output panels of each node in the execution
- Check `Error` tab for the specific error message
- For credential errors: re-authenticate in Settings → Credentials
- For timeout errors: increase `options.timeout` in HTTP Request nodes
- For memory errors: reduce `maxOutputTokens` in Gemini nodes

---

### 10. n8n Server Goes Down (Self-Hosted)

**Prevention:**
- Run n8n as a systemd service or Docker container with `restart: always`
- Set up health checks: `GET https://YOUR_N8N_URL/healthz`
- Use n8n Cloud to avoid server management

**Recovery:**
- Restart n8n service
- Check execution logs for any in-flight executions that were interrupted
- Gmail Trigger will re-poll from last successful state
- Webhook requests during downtime are lost — no way to recover without a queue

---

## Debug Mode

To debug specific nodes:

1. Deactivate the workflow
2. Open the workflow editor
3. Right-click any trigger node → **Execute Node**
4. Inspect the output data
5. Continue manually through subsequent nodes

---

## Useful n8n Expressions for Debugging

```javascript
// In a Code node — log all input data
console.log(JSON.stringify($input.all(), null, 2));
return $input.all();

// Check previous node's output
console.log(JSON.stringify($('NODE 12 — Parse Classification JSON').first().json));
```

---

## Support Contacts

| Issue Type | Contact |
|-----------|---------|
| n8n platform | [community.n8n.io](https://community.n8n.io) |
| Google Gemini API | [Google AI Support](https://support.google.com/googleai) |
| Resend email | [resend.com/docs](https://resend.com/docs) |
| Telegram Bot API | [core.telegram.org/bots](https://core.telegram.org/bots) |
| AKVORIX workflow | support@akvorix.com |
