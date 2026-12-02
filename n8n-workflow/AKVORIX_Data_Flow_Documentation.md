# AKVORIX n8n Data Flow Documentation

## Overview

This document maps every data field through the entire workflow — from source (Gmail inbox / website form) to destination (Google Sheets, email, Telegram).

---

## Branch A — Email Intake Data Flow

```
Gmail Raw Data → Extract Email → Validate → Duplicate Check → Sheets Append → AI Pipeline
```

### Gmail Trigger → Extract Email Information (NODE 01 → 02)

| Gmail Field | Extracted As | Transformation |
|-------------|-------------|----------------|
| `from` | `sender_name` | Split on `<`, take left part, strip quotes |
| `from` | `sender_email` | Regex match `<email>`, lowercase, trim |
| `subject` | `subject` | Direct, fallback to `(No Subject)` |
| `text` or `snippet` | `original_message` | First 5000 chars |
| `id` | `message_id` | Direct |
| `threadId` | `thread_id` | Direct |
| `date` | `received_at` | Direct ISO string |
| *(hardcoded)* | `source` | `"email"` |
| *(empty)* | `phone` | `""` |
| *(empty)* | `company` | `""` |

---

## Branch B — Website Intake Data Flow

```
Webhook POST body → Normalize → Validate → Duplicate Check → Sheets Append → AI Pipeline
```

### Webhook → Normalize Website Data (NODE 03 → 04)

| Webhook Body Field | Normalized As | Transformation |
|-------------------|--------------|----------------|
| `name` | `sender_name` | Direct |
| `email` | `sender_email` | Lowercase, trim |
| `phone` | `phone` | Direct |
| `company` | `company` | Direct |
| `service` | `subject` | Prefixed: `"Website Inquiry — {service}"` |
| `message` | `original_message` | First 5000 chars |
| `submission_id` | `message_id` | Direct or `"web_{Date.now()}"` |
| *(empty)* | `thread_id` | `""` |
| *(generated)* | `received_at` | `new Date().toISOString()` |
| *(hardcoded)* | `source` | `"website"` |

---

## Common Validation & Dedup Data Flow

### Validate Inquiry (NODE 05) — IF Conditions

| Condition | Field Checked | Rule |
|-----------|--------------|------|
| Email exists | `sender_email` | Not empty |
| Email valid | `sender_email` | Regex: `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| Message exists | `original_message` | Not empty |
| Not self-sent | `sender_email` | ≠ `support@akvorix.com` |

**True branch** → NODE 06 (Duplicate Check)
**False branch** → NODE 05B (Log invalid, stop)

### Duplicate Detection (NODE 06 → 07)

| Check | Field | Action |
|-------|-------|--------|
| Duplicate filter | `message_id` on Inquiries sheet | If count > 0 → skip |
| New record | count = 0 | Proceed to NODE 08 |

---

## Inquiry Record Preparation (NODE 08)

| Generated Field | Value | Formula |
|----------------|-------|---------|
| `inquiry_id` | `INQ-{ts}-{rand}` | `'INQ-' + Date.now() + '-' + random(5)` |
| `row_identifier` | `{message_id}_{source}` | Concatenation |
| `acknowledgement_status` | `Pending` | Hardcoded |
| `human_followup_status` | `Pending` | Hardcoded |
| `processing_status` | `Received` | Hardcoded |
| `reminder_status` | `None` | Hardcoded |
| `escalation_status` | `None` | Hardcoded |
| `followup_deadline` | +24h from now | `new Date(Date.now() + 86400000).toISOString()` |

---

## Google Sheets Append (NODE 09)

All 29 Inquiries sheet columns written at this point:

| Column | Value Source | Node |
|--------|-------------|------|
| A: inquiry_id | NODE 08 generated | NODE 08 |
| B: message_id | NODE 02/04 | NODE 02/04 |
| C: source | NODE 02/04 | NODE 02/04 |
| D: sender_name | NODE 02/04 | NODE 02/04 |
| E: sender_email | NODE 02/04 | NODE 02/04 |
| F: phone | NODE 02/04 | NODE 02/04 |
| G: company | NODE 02/04 | NODE 02/04 |
| H: subject | NODE 02/04 | NODE 02/04 |
| I: original_message | NODE 02/04 | NODE 02/04 |
| J–N: AI fields | Empty at this stage | NODE 14 |
| O: acknowledgement_status | `Pending` | NODE 08 |
| Q–R: ack email | Empty at this stage | NODE 20 |
| S: received_at | NODE 02/04 | NODE 02/04 |
| T: acknowledgement_sent_at | Empty | NODE 20 |
| U: followup_deadline | NODE 08 | NODE 08 |
| V: human_followup_status | `Pending` | NODE 08 |
| W: processing_status | `Received` | NODE 08 |
| X–Y: reminder fields | `None` / empty | NODE 08 |
| Z: escalation_status | `None` | NODE 08 |
| AA: email_provider_id | Empty | NODE 20 |
| AB: last_error | Empty | NODE 20 |
| AC: row_identifier | NODE 08 | NODE 08 |

---

## AI Pipeline Data Flow

### Gemini Classification Input → Output (NODEs 11 → 12)

**Input to Gemini:**
```
From: {sender_name} <{sender_email}>
Company: {company}
Subject: {subject}
Message: {original_message}
```

**Expected Gemini JSON Output:**
```json
{
  "category": "AI_AUTOMATION",
  "intent": "Customer wants to automate customer support",
  "ai_summary": "2-3 sentence summary",
  "urgency": "MEDIUM",
  "is_spam": false,
  "requires_human_review": false,
  "suggested_reply_tone": "FRIENDLY_PROFESSIONAL"
}
```

**Merged Data After NODE 12:**
All fields from NODE 08 + all 7 Gemini classification fields combined.

### Spam Routing (NODE 13)

| is_spam value | Route | Next Node |
|--------------|-------|-----------|
| `true` | True branch | Stop (no email, no log) |
| `false` | False branch | NODE 14 (Update Sheets + Continue) |

### Sheets Update — Classification (NODE 14)

| Column | New Value |
|--------|-----------|
| J: category | From Gemini |
| K: intent | From Gemini |
| L: ai_summary | From Gemini |
| M: urgency | From Gemini |
| N: is_spam | `"true"` or `"false"` |
| O: requires_human_review | `"true"` or `"false"` |
| W: processing_status | `AI_Classified` / `Spam_Discarded` / `Needs_Human_Review` |

---

### Gemini Email Generation Input → Output (NODEs 15 → 16)

**Input to Gemini:**
```
Name: {sender_name}
Category: {category}
Intent: {intent}
Summary: {ai_summary}
Urgency: {urgency}
Tone: {suggested_reply_tone}
Original subject: {subject}
```

**Expected Gemini JSON Output:**
```json
{
  "subject": "Re: Your AI Automation Inquiry — AKVORIX",
  "body_html": "<full HTML email>",
  "body_text": "plain text version"
}
```

**Merged Data After NODE 16:**
All prior fields + `acknowledgement_subject`, `acknowledgement_body_html`, `acknowledgement_body_text`

---

### Email Send Data Flow (NODE 18 — Resend API)

| Resend Field | Value | Source |
|-------------|-------|--------|
| `from` | `AKVORIX Support <support@akvorix.com>` | Hardcoded |
| `to` | `[sender_email]` | Customer's validated email (never from AI) |
| `subject` | `acknowledgement_subject` | From Gemini (via NODE 16) |
| `html` | `acknowledgement_body_html` | From Gemini (via NODE 16) |
| `text` | `acknowledgement_body_text` | From Gemini (via NODE 16) |
| `reply_to` | `support@akvorix.com` | Hardcoded |

> [!CAUTION]
> The `to` field is **always** taken from `sender_email` (the original validated customer email). It is never generated by or influenced by Gemini's output. This is a critical security control.

**Resend API Response:**
```json
{ "id": "re_message_id_here" }
```

---

### Sheets Updates After Email (NODE 20)

| Column | Updated Value |
|--------|--------------|
| P: acknowledgement_status | `Sent` (if Resend returned `id`) or `Failed` |
| Q: acknowledgement_subject | From Gemini |
| R: acknowledgement_body | First 2000 chars (plain text) |
| T: acknowledgement_sent_at | Current ISO timestamp |
| AA: email_provider_id | Resend message ID |
| W: processing_status | `Acknowledged` or `Email_Failed` |
| AB: last_error | JSON error string if failed |

---

### Email Log Entry (NODE 21)

| Column | Value |
|--------|-------|
| A: log_id | `LOG-{timestamp}` |
| B: inquiry_id | From NODE 08 |
| C: recipient | `sender_email` |
| D: subject | `acknowledgement_subject` |
| E: email_provider | `"Resend"` |
| F: provider_message_id | Resend `id` |
| G: delivery_status | `Sent` or `Failed` |
| H: attempt_number | `1` |
| I: timestamp | Current ISO |
| J: error_message | Error JSON if failed |

---

### Telegram Notification Fields (NODE 22)

| Displayed | Source Field |
|-----------|-------------|
| Sender name & email | `sender_name`, `sender_email` |
| Company | `company` |
| Category | `category` (from Gemini) |
| Urgency | `urgency` (from Gemini) |
| Intent | `intent` (from Gemini) |
| Source | `source` (email/website) |
| Ack status | Resend response `id` check |
| Follow-up deadline | `followup_deadline` |
| Inquiry ID | `inquiry_id` |

---

## Branch C — Follow-up Monitor Data Flow

```
Schedule Trigger → Get Pending Rows → Calculate Deadlines → Route → Telegram → Update Sheets → System Log
```

### NODE 25 — Filter Conditions on Sheets

| Filter | Value |
|--------|-------|
| `human_followup_status` | `= Pending` |
| `is_spam` | `= false` |

### NODE 26 — Deadline Calculation Logic

| `msRemaining` | `hoursRemaining` | `followup_state` | Action |
|--------------|-----------------|-----------------|--------|
| < 0 | Negative | `overdue` | Escalation |
| ≥ 0, ≤ 2h | 0–2 | `approaching` | Reminder |
| > 2h, ≤ 6h | 2–6 | `upcoming` | Reminder |
| > 6h | > 6 | `ok` | Skip |

### NODE 30 — Reminder Status Updates

| `followup_state` | `reminder_status` | `escalation_status` |
|-----------------|-------------------|---------------------|
| `overdue` | `Escalated` | `Escalated` |
| `approaching` / `upcoming` | `Reminded` | `None` |

### NODE 31 — System Log Entry

| Column | Value |
|--------|-------|
| A: execution_id | `EXEC-{timestamp}` |
| B: inquiry_id | From pending row |
| C: workflow_name | Fixed string |
| D: node_name | `Follow-up Monitor` |
| E: event_type | `ESCALATION` or `REMINDER` |
| F: status | `Success` |
| H: timestamp | Current ISO |
