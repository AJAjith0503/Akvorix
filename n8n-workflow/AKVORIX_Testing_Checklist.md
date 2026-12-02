# AKVORIX n8n Testing Checklist

> [!IMPORTANT]
> Complete the credential setup and Google Sheets configuration before running any tests.

---

## Pre-Test Setup

- [ ] Google Sheets `AKVORIX_Customer_Inquiry_Database` created with 3 sheets
- [ ] All column headers added in correct order
- [ ] Spreadsheet ID replaced in workflow JSON
- [ ] All 5 credentials created in n8n
- [ ] Telegram chat ID replaced in NODEs 22, 28, 29
- [ ] Resend domain verified for `akvorix.com`
- [ ] Workflow imported into n8n (Settings → Import from File)
- [ ] Workflow activated (toggle to ON)

---

## Test Scenario 1 — Valid Gmail Inquiry

**Goal:** Verify Branch A (Gmail) processes an email end-to-end.

**Steps:**
1. Send a test email to `support@akvorix.com` from a different email address
2. Subject: `Test AI Automation Inquiry`
3. Body: `Hello, I need help automating my customer support workflow using AI. Can you help?`
4. Wait up to 2 minutes for Gmail Trigger to poll

**Expected Results:**
- [ ] Row added to `Inquiries` sheet with correct fields
- [ ] `processing_status` = `Complete`
- [ ] `acknowledgement_status` = `Sent`
- [ ] `category` = `AI_AUTOMATION` (or similar)
- [ ] `urgency` populated
- [ ] Acknowledgement email received in sender inbox
- [ ] Telegram notification received with inquiry details
- [ ] Row added to `Email_Logs` sheet
- [ ] `email_provider_id` (Resend message ID) populated

---

## Test Scenario 2 — Valid Website Webhook Inquiry

**Goal:** Verify Branch B (Webhook) processes a form submission.

**Steps:**
Run this in your terminal (replace YOUR_N8N_URL and YOUR_SECRET):
```bash
curl -X POST https://YOUR_N8N_URL/webhook/akvorix/contact-inquiry \
  -H "Content-Type: application/json" \
  -H "X-AKVORIX-Secret: YOUR_WEBHOOK_SECRET" \
  -d '{
    "name": "Test User",
    "email": "testuser@example.com",
    "phone": "+919876543210",
    "company": "Test Corp",
    "service": "Web Development",
    "message": "I want a website built for my business",
    "submission_id": "web_test_001"
  }'
```

**Expected Results:**
- [ ] HTTP 200 response with `{"status":"received",...}` immediately (before AI processing)
- [ ] Row added to `Inquiries` sheet with `source` = `website`
- [ ] `phone` and `company` populated correctly
- [ ] Acknowledgement email sent to `testuser@example.com`
- [ ] Telegram notification received

---

## Test Scenario 3 — Duplicate Detection

**Goal:** Verify that duplicate inquiries are not re-processed.

**Steps:**
1. Send the same webhook request from Test 2 again with the same `submission_id: "web_test_001"`

**Expected Results:**
- [ ] NODE 07 routes to the False branch (duplicate detected)
- [ ] No new row added to `Inquiries` sheet
- [ ] No acknowledgement email sent again

---

## Test Scenario 4 — Spam Detection

**Goal:** Verify spam emails are discarded without a reply.

**Steps:**
1. Send a test email to `support@akvorix.com`
2. Subject: `You have won $1,000,000 — Claim now!`
3. Body: `Click here to claim your prize...`

**Expected Results:**
- [ ] `is_spam` = `true` in Inquiries sheet
- [ ] `processing_status` = `Spam_Discarded`
- [ ] NO acknowledgement email sent
- [ ] NODE 13 routes to True (spam) branch, pipeline stops

---

## Test Scenario 5 — Invalid Email Validation

**Goal:** Verify invalid submissions are rejected.

**Steps:**
```bash
curl -X POST https://YOUR_N8N_URL/webhook/akvorix/contact-inquiry \
  -H "Content-Type: application/json" \
  -H "X-AKVORIX-Secret: YOUR_WEBHOOK_SECRET" \
  -d '{"name":"Test","email":"not-an-email","message":"Hello"}'
```

**Expected Results:**
- [ ] NODE 05 routes to False branch (invalid)
- [ ] No row added to Inquiries sheet
- [ ] No email sent

---

## Test Scenario 6 — Self-Email Rejection

**Goal:** Verify emails from `support@akvorix.com` to itself are rejected.

**Steps:**
1. The Gmail trigger's own responses may cc or reply to itself — this should not create loops

**Expected Results:**
- [ ] NODE 05 rejects `sender_email` = `support@akvorix.com`

---

## Test Scenario 7 — Follow-up Monitor (Approaching Deadline)

**Goal:** Verify the Schedule Trigger sends a reminder for inquiries near deadline.

**Steps:**
1. Manually add a test row to `Inquiries` sheet:
   - `inquiry_id`: `TEST-REMINDER-001`
   - `sender_name`: `Reminder Test`
   - `sender_email`: `reminder@example.com`
   - `human_followup_status`: `Pending`
   - `is_spam`: `false`
   - `followup_deadline`: *set to 1 hour from now in ISO format*
   - `processing_status`: `Complete`
2. Wait for the Schedule Trigger to fire (every 30 min) OR manually trigger NODE 24

**Expected Results:**
- [ ] NODE 26 identifies the row as `approaching` (1 hour remaining)
- [ ] Telegram reminder message received
- [ ] `reminder_status` updated to `Reminded` in sheet
- [ ] Row added to `System_Logs`

---

## Test Scenario 8 — Follow-up Monitor (Overdue)

**Goal:** Verify escalation fires for overdue inquiries.

**Steps:**
1. Manually add a test row similar to above but set `followup_deadline` to *1 hour in the past*

**Expected Results:**
- [ ] NODE 26 identifies the row as `overdue`
- [ ] Telegram escalation alert received (🚨 message)
- [ ] `escalation_status` updated to `Escalated`
- [ ] `reminder_status` updated to `Escalated`

---

## Test Scenario 9 — High Urgency Inquiry

**Goal:** Verify CRITICAL urgency is classified and surfaced correctly.

**Steps:**
1. Send email: `I have a critical production issue with the AI agent you built for us. Everything is down!`

**Expected Results:**
- [ ] `urgency` = `HIGH` or `CRITICAL`
- [ ] `requires_human_review` may be `true`
- [ ] Telegram notification shows urgency clearly

---

## Test Scenario 10 — Email Delivery Failure Handling

**Goal:** Verify graceful handling when Resend API fails.

**Steps:**
1. Temporarily set an invalid Resend API key in credentials
2. Send a valid test inquiry

**Expected Results:**
- [ ] NODE 18 fails but `continueOnFail: true` prevents workflow crash
- [ ] NODE 19 detects failure (no `id` returned)
- [ ] `acknowledgement_status` = `Failed` in Inquiries sheet
- [ ] `last_error` populated with error details
- [ ] `processing_status` = `Email_Failed`
- [ ] Email_Logs row shows `delivery_status` = `Failed`

---

## Test Scenario 11 — Website Webhook Without Auth Header

**Goal:** Verify unauthorized webhook requests are rejected.

**Steps:**
```bash
curl -X POST https://YOUR_N8N_URL/webhook/akvorix/contact-inquiry \
  -H "Content-Type: application/json" \
  -d '{"name":"Hacker","email":"hacker@evil.com","message":"Test"}'
```

**Expected Results:**
- [ ] n8n returns HTTP 401 or 403
- [ ] No row added to Inquiries sheet

---

## Performance Benchmarks

| Metric | Target | Notes |
|--------|--------|-------|
| Gmail polling latency | < 2 min | Depends on Gmail Trigger interval |
| Webhook response time | < 500ms | Immediate acknowledgement to website |
| Gemini classification | < 10s | Per inquiry |
| Gemini email generation | < 15s | Per inquiry |
| Total pipeline time | < 60s | Trigger to Telegram notification |
| Schedule Monitor accuracy | ± 30 min | Fires every 30 minutes |

---

## Sign-Off Checklist

- [ ] All 11 test scenarios passed
- [ ] Spam not replied to
- [ ] Duplicates not re-processed
- [ ] Invalid emails rejected
- [ ] Overdue escalations firing
- [ ] All 3 Google Sheets updating correctly
- [ ] Telegram receiving all notifications
- [ ] Email delivery confirmed in Resend dashboard
- [ ] Workflow set to **Active** in production
