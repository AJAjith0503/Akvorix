# AKVORIX Node-by-Node Documentation

> **Purpose:** Complete reference for every node in the AKVORIX AI Email Support n8n workflow. Covers configuration, data flow, and input/output examples for all 24 nodes.

---

## Workflow Overview

The workflow processes inbound customer emails through a structured pipeline:

```
Email Received → Extract & Validate → Deduplicate → Customer Lookup
→ History Retrieval → AI Classification → AI Reply Generation
→ Safety Check → Send Reply → Log to Sheets → Update Customer Profile
```

**Total Nodes:** 24 (18 main pipeline + 6 branch/error nodes)

---

## NODE 01 — Gmail Trigger

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.gmailTrigger` |
| **Type Version** | 1 |
| **Purpose** | Poll `support@akvorix.com` inbox every minute for new unread emails |
| **Input From** | _(trigger — no input node)_ |
| **Output To** | NODE 02 — Extract Incoming Email |
| **Credential** | `Gmail OAuth2 — AKVORIX Support` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Poll Times | Every Minute |
| Read Status Filter | `unread` |
| Label IDs Filter | `INBOX` |
| Download Attachments | Off |
| Return Only Body Text | On |

**Output JSON Example:**

```json
{
  "id": "18c3a1f2d4e5b6c7",
  "threadId": "18c3a1f2d4e5b6c0",
  "from": "\"Jane Smith\" <jane.smith@example.com>",
  "to": "support@akvorix.com",
  "subject": "Cannot access my account",
  "text": "Hi, I've been trying to log in for the past hour but keep getting an error. Please help.",
  "date": "2024-11-20T12:00:00.000Z",
  "labelIds": ["INBOX", "UNREAD"]
}
```

---

## NODE 02 — Extract Incoming Email

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.set` |
| **Type Version** | 3 |
| **Purpose** | Parse raw Gmail fields into clean, normalized variables |
| **Input From** | NODE 01 — Gmail Trigger |
| **Output To** | NODE 03 — Normalize Email Data |

**Configuration — Expressions:**

| Output Field | Expression |
|--------------|------------|
| `message_id` | `={{ $json.id }}` |
| `thread_id` | `={{ $json.threadId }}` |
| `sender_name` | `={{ $json.from.includes('<') ? $json.from.split('<')[0].trim().replace(/"/g, '') : $json.from.split('@')[0] }}` |
| `sender_email` | `={{ ($json.from.match(/<(.+?)>/) ? $json.from.match(/<(.+?)>/)[1] : $json.from).trim().toLowerCase() }}` |
| `email_subject` | `={{ $json.subject || '(No Subject)' }}` |
| `original_message` | `={{ ($json.text || '').substring(0, 5000) }}` |
| `received_at` | `={{ $json.date }}` |

**Output JSON Example:**

```json
{
  "message_id": "18c3a1f2d4e5b6c7",
  "thread_id": "18c3a1f2d4e5b6c0",
  "sender_name": "Jane Smith",
  "sender_email": "jane.smith@example.com",
  "email_subject": "Cannot access my account",
  "original_message": "Hi, I've been trying to log in for the past hour but keep getting an error. Please help.",
  "received_at": "2024-11-20T12:00:00.000Z"
}
```

---

## NODE 03 — Normalize Email Data

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.set` |
| **Type Version** | 3 |
| **Purpose** | Add workflow metadata fields; keep all existing fields |
| **Input From** | NODE 02 — Extract Incoming Email |
| **Output To** | NODE 04 — Validate Incoming Email |

**Configuration — Added Fields:**

| Field | Value |
|-------|-------|
| `source` | `"Gmail"` (static string) |
| `processing_status` | `"Received"` (static string) |
| `customer_id` | `null` (will be populated later) |
| `inquiry_id` | `={{ 'INQ-' + $now.format('yyyyMMdd') + '-' + Math.random().toString(36).substring(2,8).toUpperCase() }}` |

**Mode:** Keep all existing fields (`keepAllExistingFields: true`)

---

## NODE 04 — Validate Incoming Email

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.if` |
| **Type Version** | 2 |
| **Purpose** | Reject invalid, empty, or self-sent emails before processing |
| **Input From** | NODE 03 — Normalize Email Data |
| **Output To (True)** | NODE 05 — Check Duplicate Message ID |
| **Output To (False)** | NODE 04B — Log Invalid Email |

**Conditions (ALL must be true):**

| Condition | Type | Value |
|-----------|------|-------|
| `sender_email` is not empty | String | — |
| `sender_email` matches regex | Regex | `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| `message_id` is not empty | String | — |
| `thread_id` is not empty | String | — |
| `email_subject` OR `original_message` not empty | String | — |
| `sender_email` does not equal | String | `support@akvorix.com` |

---

## NODE 04B — Log Invalid Email

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.set` |
| **Type Version** | 3 |
| **Purpose** | Record reason for rejection; terminal node (workflow stops here) |
| **Input From** | NODE 04 — Validate Incoming Email (False branch) |
| **Output To** | _(terminal — no output)_ |

**Configuration:**

| Field | Value |
|-------|-------|
| `validation_error` | `"Invalid email: missing required fields or self-sent."` |
| `processing_status` | `"Rejected"` |

---

## NODE 05 — Check Duplicate Message ID

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.googleSheets` |
| **Type Version** | 4 |
| **Purpose** | Query Email_History to check if this message_id has already been processed |
| **Input From** | NODE 04 — Validate Incoming Email (True branch) |
| **Output To** | NODE 06 — IF Duplicate Check |
| **Credential** | `Google Sheets OAuth2 — AKVORIX` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Operation | `getAll` |
| Spreadsheet ID | `YOUR_GOOGLE_SHEETS_ID_HERE` |
| Sheet Name | `Email_History` |
| Filter Column | `message_id` |
| Filter Value | `={{ $json.message_id }}` |
| Return All Matches | true |

---

## NODE 06 — IF Duplicate Check

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.if` |
| **Type Version** | 2 |
| **Purpose** | Branch based on whether the message was already processed |
| **Input From** | NODE 05 — Check Duplicate Message ID |
| **Output To (True)** | NODE 07 — Customer Lookup _(no duplicate found)_ |
| **Output To (False)** | _(terminal — duplicate, stop processing)_ |

**Condition:**

| Expression | Operator | Value |
|------------|----------|-------|
| `={{ $input.all().length }}` | equals (number) | `0` |

> **Logic:** If NODE 05 returns 0 rows, the message is new → continue. If it returns any rows → duplicate → stop silently.

---

## NODE 07 — Customer Lookup

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.googleSheets` |
| **Type Version** | 4 |
| **Purpose** | Find customer record by email address in the Customers sheet |
| **Input From** | NODE 06 — IF Duplicate Check (True branch) |
| **Output To** | NODE 08 — IF Existing or New Customer |
| **Credential** | `Google Sheets OAuth2 — AKVORIX` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Operation | `getAll` |
| Spreadsheet ID | `YOUR_GOOGLE_SHEETS_ID_HERE` |
| Sheet Name | `Customers` |
| Filter Column | `email` |
| Filter Value | `={{ $('NODE 03 — Normalize Email Data').item.json.sender_email }}` |
| Return All Matches | false _(first match only)_ |

---

## NODE 08 — IF Existing or New Customer

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.if` |
| **Type Version** | 2 |
| **Purpose** | Route to history retrieval (existing) or new profile preparation (new) |
| **Input From** | NODE 07 — Customer Lookup |
| **Output To (True)** | NODE 09A — Retrieve Customer History |
| **Output To (False)** | NODE 09B — Prepare New Customer Profile |

**Condition:**

| Expression | Operator |
|------------|----------|
| `={{ $json.customer_id }}` | is not empty (string) |

---

## NODE 09A — Retrieve Customer History

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.googleSheets` |
| **Type Version** | 4 |
| **Purpose** | Fetch the last N email interactions for this customer (for AI context) |
| **Input From** | NODE 08 — IF Existing or New Customer (True branch) |
| **Output To** | NODE 10 — Merge Customer and Inquiry Data |
| **Credential** | `Google Sheets OAuth2 — AKVORIX` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Operation | `getAll` |
| Spreadsheet ID | `YOUR_GOOGLE_SHEETS_ID_HERE` |
| Sheet Name | `Email_History` |
| Filter Column | `customer_id` |
| Filter Value | `={{ $json.customer_id }}` |
| Return All Matches | true |

---

## NODE 09B — Prepare New Customer Profile

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.set` |
| **Type Version** | 3 |
| **Purpose** | Build an in-memory new customer object (not saved to Sheets yet) |
| **Input From** | NODE 08 — IF Existing or New Customer (False branch) |
| **Output To** | NODE 10 — Merge Customer and Inquiry Data |

**Configuration — Fields Set:**

| Field | Expression |
|-------|------------|
| `customer_id` | `={{ 'CUS-' + $now.format('yyyyMMdd') + '-' + Math.random().toString(36).substring(2,8).toUpperCase() }}` |
| `customer_name` | `={{ $('NODE 02 — Extract Incoming Email').item.json.sender_name }}` |
| `email` | `={{ $('NODE 03 — Normalize Email Data').item.json.sender_email }}` |
| `company` | `""` _(empty, to be enriched later)_ |
| `customer_type` | `"New"` |
| `first_contact_at` | `={{ $now.toISO() }}` |
| `last_contact_at` | `={{ $now.toISO() }}` |
| `total_inquiries` | `1` |
| `total_replies` | `0` |
| `customer_status` | `"Active"` |
| `history` | `[]` _(empty array)_ |

---

## NODE 10 — Merge Customer and Inquiry Data

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.code` |
| **Type Version** | 2 |
| **Purpose** | Combine inquiry data, customer profile, and history into one object; build Gemini prompts |
| **Input From** | NODE 09A (existing) OR NODE 09B (new) |
| **Output To** | NODE 11 — Gemini Classification |

**Input JSON Example (Existing Customer Path):**

```json
{
  "customer_id": "CUS-20241115-AB1234",
  "customer_name": "Jane Smith",
  "email": "jane.smith@example.com",
  "customer_type": "Returning",
  "total_inquiries": 3,
  "total_replies": 3,
  "history": [
    {
      "ai_category": "Technical Support",
      "ai_summary": "Password reset issue",
      "replied_at": "2024-11-15T10:00:00Z"
    }
  ]
}
```

**Output JSON Example:**

```json
{
  "customer_id": "CUS-20241115-AB1234",
  "customer_name": "Jane Smith",
  "sender_email": "jane.smith@example.com",
  "customer_type": "Returning",
  "total_inquiries": 3,
  "email_subject": "Cannot access my account",
  "original_message": "Hi, I've been trying to log in...",
  "classificationPrompt": "You are an AI assistant for AKVORIX...",
  "emailGenerationPrompt": "You are a professional customer support AI...",
  "is_new_customer": false,
  "history_summary": "Previous: Technical Support - Password reset issue (2024-11-15)"
}
```

> See `AKVORIX_Data_Flow_Documentation.md` Section 4 for the full JavaScript code.

---

## NODE 11 — Gemini Classification

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.httpRequest` |
| **Type Version** | 4 |
| **Purpose** | Call Gemini API to classify the email category, intent, priority, and sentiment |
| **Input From** | NODE 10 — Merge Customer and Inquiry Data |
| **Output To** | NODE 12 — Parse and Validate AI Classification |
| **Credential** | `Gemini API Key — AKVORIX` (HTTP Query Auth) |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Method | POST |
| URL | `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent` |
| Authentication | predefinedCredentialType → httpQueryAuth |
| Content-Type Header | `application/json` |
| Body: `contents` | `={{ JSON.stringify([{parts:[{text:$json.classificationPrompt}]}]) }}` |
| Body: `generationConfig` | `={{ JSON.stringify({temperature:0.2,maxOutputTokens:512,responseMimeType:'application/json'}) }}` |

**Output JSON Example (Raw Gemini Response):**

```json
{
  "candidates": [
    {
      "content": {
        "parts": [
          {
            "text": "{\"category\":\"Technical Support\",\"intent\":\"report_login_issue\",\"summary\":\"Customer cannot access their account due to a login error.\",\"priority\":\"High\",\"sentiment\":\"Frustrated\",\"is_spam\":false,\"requires_human\":false,\"language\":\"en\"}"
          }
        ]
      }
    }
  ]
}
```

---

## NODE 12 — Parse and Validate AI Classification

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.code` |
| **Type Version** | 2 |
| **Purpose** | Extract and validate JSON from Gemini response; apply fallbacks if invalid |
| **Input From** | NODE 11 — Gemini Classification |
| **Output To** | NODE 13 — Gemini Email Generator |

**Output JSON Example:**

```json
{
  "ai_category": "Technical Support",
  "ai_intent": "report_login_issue",
  "ai_summary": "Customer cannot access their account due to a login error.",
  "priority": "High",
  "sentiment": "Frustrated",
  "is_spam": false,
  "requires_human": false,
  "language": "en",
  "classification_valid": true
}
```

> See `AKVORIX_Data_Flow_Documentation.md` Section 4 for the full JavaScript code.

---

## NODE 13 — Gemini Email Generator

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.httpRequest` |
| **Type Version** | 4 |
| **Purpose** | Call Gemini API to generate a professional reply email |
| **Input From** | NODE 12 — Parse and Validate AI Classification |
| **Output To** | NODE 14 — Parse and Validate Email Response |
| **Credential** | `Gemini API Key — AKVORIX` (HTTP Query Auth) |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Method | POST |
| URL | `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent` |
| Temperature | `0.7` |
| Max Output Tokens | `1024` |
| Body: `contents` | `={{ JSON.stringify([{parts:[{text:$json.emailGenerationPrompt}]}]) }}` |

---

## NODE 14 — Parse and Validate Email Response

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.code` |
| **Type Version** | 2 |
| **Purpose** | Extract subject and body from Gemini response; validate minimum quality |
| **Input From** | NODE 13 — Gemini Email Generator |
| **Output To** | NODE 15 — Email Safety Validation |

**Output JSON Example:**

```json
{
  "response_subject": "Re: Cannot access my account",
  "response_body": "Hi Jane,\n\nThank you for reaching out to AKVORIX Support. I understand how frustrating it can be when you're unable to access your account.\n\nTo resolve this, please try the following steps:\n1. Clear your browser cache and cookies\n2. Try logging in with a different browser\n3. Use the 'Forgot Password' link to reset your credentials\n\nIf the issue persists after these steps, please reply to this email and we'll escalate to our technical team immediately.\n\nBest regards,\nAKVORIX Support Team",
  "response_valid": true
}
```

> See `AKVORIX_Data_Flow_Documentation.md` Section 4 for the full JavaScript code.

---

## NODE 15 — Email Safety Validation

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.if` |
| **Type Version** | 2 |
| **Purpose** | Final safety gate before sending — prevents sending spam replies, human-flagged cases, or invalid emails |
| **Input From** | NODE 14 — Parse and Validate Email Response |
| **Output To (True)** | NODE 16 — Gmail Reply |
| **Output To (False)** | NODE 15B — Flag for Human Review |

**Conditions (ALL must be true):**

| Condition | Operator | Value |
|-----------|----------|-------|
| `is_spam` | equals (boolean) | `false` |
| `requires_human` | equals (boolean) | `false` |
| `response_valid` | equals (boolean) | `true` |
| `classification_valid` | equals (boolean) | `true` |
| `response_body` length | greater than | `50` |
| `response_subject` length | greater than | `3` |

---

## NODE 15B — Flag for Human Review

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.set` |
| **Type Version** | 3 |
| **Purpose** | Mark inquiry as requiring human intervention; routes to logging without sending reply |
| **Input From** | NODE 15 — Email Safety Validation (False branch) |
| **Output To** | NODE 17B — Append Email History (Flagged) |

**Configuration:**

| Field | Value |
|-------|-------|
| `response_status` | `"Flagged_for_Review"` |
| `error_message` | `"Flagged: spam detected, human review required, or AI response invalid."` |

---

## NODE 16 — Gmail Reply

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.gmail` |
| **Type Version** | 2 |
| **Purpose** | Send the AI-generated reply via Gmail, in the same thread as the original email |
| **Input From** | NODE 15 — Email Safety Validation (True branch) |
| **Output To** | NODE 17 — Append Email History |
| **Credential** | `Gmail OAuth2 — AKVORIX Support` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Operation | Reply |
| Thread ID | `={{ $('NODE 03 — Normalize Email Data').item.json.thread_id }}` |
| Message ID | `={{ $('NODE 03 — Normalize Email Data').item.json.message_id }}` |
| Subject | `={{ $json.response_subject }}` |
| Email Type | HTML |
| Message | `={{ $json.response_body }}` |

**Output JSON Example:**

```json
{
  "id": "18c3a2b3c4d5e6f7",
  "threadId": "18c3a1f2d4e5b6c0",
  "labelIds": ["SENT"]
}
```

---

## NODE 17 — Append Email History

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.googleSheets` |
| **Type Version** | 4 |
| **Purpose** | Append a full record of this inquiry and reply to the Email_History sheet |
| **Input From** | NODE 16 — Gmail Reply |
| **Output To** | NODE 18A — IF New or Existing for Profile Update |
| **Credential** | `Google Sheets OAuth2 — AKVORIX` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Operation | `append` |
| Spreadsheet ID | `YOUR_GOOGLE_SHEETS_ID_HERE` |
| Sheet Name | `Email_History` |

**Columns Written:**

| Column | Value Expression |
|--------|-----------------|
| `inquiry_id` | `={{ $('NODE 03').item.json.inquiry_id }}` |
| `customer_id` | `={{ $json.customer_id }}` |
| `message_id` | `={{ $('NODE 03').item.json.message_id }}` |
| `thread_id` | `={{ $('NODE 03').item.json.thread_id }}` |
| `sender_email` | `={{ $('NODE 03').item.json.sender_email }}` |
| `sender_name` | `={{ $('NODE 03').item.json.sender_name }}` |
| `email_subject` | `={{ $('NODE 03').item.json.email_subject }}` |
| `original_message` | `={{ $('NODE 03').item.json.original_message }}` |
| `ai_category` | `={{ $json.ai_category }}` |
| `ai_intent` | `={{ $json.ai_intent }}` |
| `ai_summary` | `={{ $json.ai_summary }}` |
| `customer_type` | `={{ $json.customer_type }}` |
| `ai_response_subject` | `={{ $json.response_subject }}` |
| `ai_response_body` | `={{ $json.response_body }}` |
| `response_status` | `"Sent"` |
| `received_at` | `={{ $('NODE 03').item.json.received_at }}` |
| `replied_at` | `={{ $now.toISO() }}` |
| `gmail_reply_message_id` | `={{ $json.id }}` |
| `error_message` | `""` |

---

## NODE 17B — Append Email History (Flagged)

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.googleSheets` |
| **Type Version** | 4 |
| **Purpose** | Log flagged/failed inquiries to Email_History with Flagged_for_Review status |
| **Input From** | NODE 15B — Flag for Human Review |
| **Output To** | NODE 18A — IF New or Existing for Profile Update |
| **Credential** | `Google Sheets OAuth2 — AKVORIX` |

Same columns as NODE 17, but `response_status` = `"Flagged_for_Review"` and `error_message` contains the reason.

---

## NODE 18A — IF New or Existing for Profile Update

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.if` |
| **Type Version** | 2 |
| **Purpose** | Route to either create a new Customers row or update the existing one |
| **Input From** | NODE 17 or NODE 17B |
| **Output To (True)** | NODE 18B — Create New Customer Profile |
| **Output To (False)** | NODE 18C — Update Existing Customer Profile |

**Condition:**

| Expression | Operator | Value |
|------------|----------|-------|
| `={{ $json.is_new_customer }}` | equals (boolean) | `true` |

---

## NODE 18B — Create New Customer Profile

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.googleSheets` |
| **Type Version** | 4 |
| **Purpose** | Append a new row to the Customers sheet for first-time customers |
| **Input From** | NODE 18A (True branch) |
| **Output To** | _(terminal)_ |
| **Credential** | `Google Sheets OAuth2 — AKVORIX` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Operation | `append` |
| Spreadsheet ID | `YOUR_GOOGLE_SHEETS_ID_HERE` |
| Sheet Name | `Customers` |

**Columns Written:** All 11 Customers columns using values from NODE 10's merged data.

---

## NODE 18C — Update Existing Customer Profile

| Field | Value |
|-------|-------|
| **Node Type** | `n8n-nodes-base.googleSheets` |
| **Type Version** | 4 |
| **Purpose** | Update counters and timestamps for returning customers |
| **Input From** | NODE 18A (False branch) |
| **Output To** | _(terminal)_ |
| **Credential** | `Google Sheets OAuth2 — AKVORIX` |

**Configuration:**

| Parameter | Value |
|-----------|-------|
| Operation | `update` |
| Spreadsheet ID | `YOUR_GOOGLE_SHEETS_ID_HERE` |
| Sheet Name | `Customers` |
| Row Identifier Column | `email` |
| Row Identifier Value | `={{ $('NODE 03 — Normalize Email Data').item.json.sender_email }}` |

**Columns Updated:**

| Column | Value |
|--------|-------|
| `last_contact_at` | `={{ $now.toISO() }}` |
| `total_inquiries` | `={{ ($json.total_inquiries || 0) + 1 }}` |
| `total_replies` | `={{ ($json.total_replies || 0) + 1 }}` |
| `last_category` | `={{ $json.ai_category }}` |
| `customer_type` | `"Returning"` |

---

## Connection Map Summary

```
NODE 01 → NODE 02 → NODE 03 → NODE 04
                                  ├─(True)→ NODE 05 → NODE 06
                                  │                      ├─(True, no dup)→ NODE 07 → NODE 08
                                  │                                             ├─(True, existing)→ NODE 09A ─┐
                                  │                                             └─(False, new)→ NODE 09B ────┘
                                  │                                                                           ↓
                                  │                                                                     NODE 10 → NODE 11 → NODE 12 → NODE 13 → NODE 14 → NODE 15
                                  │                                                                                                                         ├─(True, safe)→ NODE 16 → NODE 17 ──┐
                                  │                                                                                                                         └─(False)→ NODE 15B → NODE 17B ────┘
                                  │                                                                                                                                                           ↓
                                  │                                                                                                                                                     NODE 18A
                                  │                                                                                                                                                       ├─(True, new)→ NODE 18B
                                  │                                                                                                                                                       └─(False, existing)→ NODE 18C
                                  └─(False)→ NODE 04B
```
