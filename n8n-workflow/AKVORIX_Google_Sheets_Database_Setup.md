# AKVORIX — Google Sheets Database Setup
## Complete Column Definitions & Data Pipeline Mapping

---

## HOW TO CREATE THE SHEETS

1. Go to [sheets.new](https://sheets.new) → rename the spreadsheet to:
   **`AKVORIX_Customer_Support_Database`**
2. Create **Sheet 1** → rename tab to: **`Customers`**
3. Create **Sheet 2** → rename tab to: **`Email_History`**
4. Paste the exact headers below into Row 1 of each sheet
5. Copy the Spreadsheet ID from the URL and paste it into the n8n workflow

> **Spreadsheet ID** is the long string in your URL:
> `https://docs.google.com/spreadsheets/d/ >>>SPREADSHEET_ID<<< /edit`

---

## SHEET 1 — `Customers`

### Purpose
One row per unique sender email. Tracks whether a customer is new or returning.

### Exact Headers — Row 1 (paste exactly as shown)

| Cell | Column Header | Data Type | Source Node | Description |
|------|--------------|-----------|-------------|-------------|
| A1 | `customer_id` | Text | Node 05 — Determine New or Existing | Auto-generated: `CUS-YYYYMMDD-XXXXX` |
| B1 | `customer_name` | Text | Node 02 — Extract Email Data | Parsed from Gmail `from` field display name |
| C1 | `email` | Text | Node 02 — Extract Email Data | **Primary key** — sender's email address (lowercase) |
| D1 | `first_contact_at` | Text (ISO) | Node 02 — Extract Email Data | Timestamp of very first email from this address |
| E1 | `last_contact_at` | Text (ISO) | Node 12b — Update Existing | Timestamp updated on every new email |
| F1 | `total_inquiries` | Number | Node 05 — Code | Increments by 1 on every inbound email |
| G1 | `total_replies` | Number | Node 10 — Send Gmail Reply | Increments by 1 only when Gmail confirms send |
| H1 | `status` | Text | Node 12a — Create New | Always `Active` (can be manually set to `Inactive`) |

### Example Data Row

| customer_id | customer_name | email | first_contact_at | last_contact_at | total_inquiries | total_replies | status |
|---|---|---|---|---|---|---|---|
| CUS-20261120-AB3XY | Rahul Kumar | rahul@example.com | 2026-11-20T10:00:00Z | 2026-11-20T18:00:00Z | 3 | 3 | Active |

---

## SHEET 2 — `Email_History`

### Purpose
One row per email interaction. Never overwritten — append only. Full audit trail.

### Exact Headers — Row 1 (paste exactly as shown)

| Cell | Column Header | Data Type | Source Node | Description |
|------|--------------|-----------|-------------|-------------|
| A1 | `inquiry_id` | Text | Node 09 — Build HTML Email | Auto-generated: `INQ-YYYYMMDD-XXXXX` |
| B1 | `customer_id` | Text | Node 05 — Determine New or Existing | FK → Customers.customer_id |
| C1 | `message_id` | Text | Node 02 — Extract Email Data | Gmail message ID (`$json.id`) — used for duplicate detection |
| D1 | `thread_id` | Text | Node 02 — Extract Email Data | Gmail thread ID (`$json.threadId`) — used for reply threading |
| E1 | `sender_email` | Text | Node 02 — Extract Email Data | Customer email address |
| F1 | `sender_name` | Text | Node 02 — Extract Email Data | Customer display name parsed from `from` field |
| G1 | `subject` | Text | Node 02 — Extract Email Data | Original email subject line |
| H1 | `original_message` | Text | Node 02 — Extract Email Data | Full email body (truncated to 4000 chars) |
| I1 | `user_type` | Text | Node 05 — Code | `new` or `existing` |
| J1 | `reply_subject` | Text | Node 09 — Build HTML Email | Auto-generated reply subject: `Re: {subject} — AKVORIX Support` |
| K1 | `received_at` | Text (ISO) | Gmail Trigger (`$json.date`) | When the inbound email arrived |
| L1 | `replied_at` | Text (ISO) | Node 13 — Log to Email History | When the auto-reply was sent (`new Date().toISOString()`) |
| M1 | `status` | Text | Node 10 — Send Gmail Reply | `Sent` if Gmail returned a message ID, `Failed` otherwise |
| N1 | `gmail_reply_id` | Text | Node 10 — Send Gmail Reply | Gmail's message ID for the sent reply (`$json.id`) |
| O1 | `error_message` | Text | Node 10 — Send Gmail Reply | Error text if reply failed, empty if successful |

### Example Data Row

| inquiry_id | customer_id | message_id | thread_id | sender_email | sender_name | subject | original_message | user_type | reply_subject | received_at | replied_at | status | gmail_reply_id | error_message |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| INQ-20261120-K7PQR | CUS-20261120-AB3XY | 193a4b5c6d7e8f | 193a4b5c0000001 | rahul@example.com | Rahul Kumar | Need AI automation help | I want to automate my customer support process using AI... | new | Re: Need AI automation help — AKVORIX Support | 2026-11-20T10:00:00Z | 2026-11-20T10:00:04Z | Sent | 193a4b5c9999999 | |

---

## COMPLETE DATA PIPELINE MAP

This shows exactly what data exists at each node in the workflow and what gets written to Sheets.

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 01 — Gmail Trigger
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
RAW OUTPUT from Gmail API:
  id          → "193a4b5c6d7e8f"
  threadId    → "193a4b5c0000001"
  from        → "Rahul Kumar <rahul@example.com>"
  to          → "support@akvorix.com"
  subject     → "Need AI automation help"
  text        → "I want to automate my customer support..."
  snippet     → "I want to automate my customer support..."
  date        → "2026-11-20T10:00:00Z"
  labelIds    → ["INBOX", "UNREAD"]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 02 — Extract Email Data  (Set node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TRANSFORMATION: Parses raw Gmail fields into clean named fields
OUTPUT:
  message_id   → "193a4b5c6d7e8f"           (← $json.id)
  thread_id    → "193a4b5c0000001"           (← $json.threadId)
  sender_name  → "Rahul Kumar"               (← split $json.from on "<")
  sender_email → "rahul@example.com"         (← regex extract from $json.from)
  subject      → "Need AI automation help"   (← $json.subject)
  body         → "I want to automate..."     (← $json.text, max 4000 chars)
  received_at  → "2026-11-20T10:00:00Z"      (← $json.date)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 03 — Validate Sender  (IF node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHECKS (all must pass):
  ✓ sender_email is not empty
  ✓ sender_email matches regex ^[^\s@]+@[^\s@]+\.[^\s@]+$
  ✓ sender_email ≠ support@akvorix.com (no self-replies)
DATA: passes through unchanged if valid, stops if invalid

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 04 — Lookup Email in Google Sheets
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
READS: Customers sheet, filters WHERE email = sender_email
OUTPUT (if found):
  customer_id      → "CUS-20261120-AB3XY"
  customer_name    → "Rahul Kumar"
  email            → "rahul@example.com"
  first_contact_at → "2026-11-20T10:00:00Z"
  last_contact_at  → "2026-11-20T16:00:00Z"
  total_inquiries  → "2"
  total_replies    → "2"
  status           → "Active"
OUTPUT (if not found):
  empty array — 0 rows returned

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 05 — Determine New or Existing  (Code node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
LOGIC:
  IF sheets returned a row with email → user_type = "existing"
  ELSE                                → user_type = "new", generate customer_id

OUTPUT (existing customer):
  message_id      → "193a4b5c6d7e8f"
  thread_id       → "193a4b5c0000001"
  sender_name     → "Rahul Kumar"
  sender_email    → "rahul@example.com"
  subject         → "Need AI automation help"
  body            → "I want to automate..."
  received_at     → "2026-11-20T10:00:00Z"
  user_type       → "existing"
  customer_id     → "CUS-20261120-AB3XY"       (from Sheets)
  customer_name   → "Rahul Kumar"               (from Sheets)
  total_inquiries → 3                            (previous 2 + 1)
  total_replies   → 2                            (from Sheets)
  first_contact_at→ "2026-11-20T10:00:00Z"      (from Sheets)
  greeting_type   → "Welcome back"

OUTPUT (new customer):
  ...same email fields...
  user_type       → "new"
  customer_id     → "CUS-20261120-K9PQR"        (auto-generated)
  customer_name   → "Rahul Kumar"               (from sender_name)
  total_inquiries → 1
  total_replies   → 0
  first_contact_at→ "2026-11-20T10:00:00Z"      (= received_at)
  greeting_type   → "Welcome"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 06 — IF Existing or New Customer  (IF node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONDITION: user_type == "existing"
  TRUE  → Set Returning Customer Context
  FALSE → Set New Customer Context
DATA: passes through unchanged, just routes

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 07a — Set Returning Customer Context  (Set node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ADDS to output:
  agent_prompt → (full prompt string sent to Gemini LLM):
    "You are replying to a RETURNING customer of AKVORIX.
     Customer Name: Rahul Kumar
     User Type: EXISTING (has contacted AKVORIX before)
     Subject of their email: Need AI automation help
     Their message:
     I want to automate my customer support process using AI...
     Write a warm, professional 2-3 sentence reply paragraph.
     Start with: 'Welcome back, Rahul Kumar!'..."

ALSO PASSES THROUGH (explicitly re-set):
  message_id, thread_id, sender_name, sender_email,
  subject, body, user_type, customer_id,
  total_inquiries, total_replies, first_contact_at, received_at

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 07b — Set New Customer Context  (Set node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ADDS to output:
  agent_prompt → (full prompt string sent to Gemini LLM):
    "You are replying to a NEW customer of AKVORIX.
     Customer Name: Rahul Kumar
     User Type: NEW (first time contacting AKVORIX)
     Subject of their email: Need AI automation help
     Their message:
     I want to automate my customer support process using AI...
     Write a warm, professional 2-3 sentence reply paragraph.
     Start with: 'Welcome, Rahul Kumar!'
     Then briefly introduce AKVORIX as an AI automation and
     technology company..."

ALSO PASSES THROUGH (same fields as 07a)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 08 — Google Gemini Chat Model  (LLM sub-node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODEL: gemini-1.5-flash
TEMPERATURE: 0.7
MAX TOKENS: 512
INPUT: agent_prompt field (from Node 07a or 07b)
Connected to Node 09 (LangChain AI Agent) via ai_languageModel

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 09 — LangChain AI Agent  (@n8n/n8n-nodes-langchain.agent)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
INPUT: agent_prompt (from Set node)
SYSTEM MESSAGE: "You are the AKVORIX email support assistant.
  Write professional, warm, concise email reply paragraphs.
  Never invent pricing. Never promise specific timelines.
  Output only the reply paragraph text."
LLM: Google Gemini (via sub-node connection)

OUTPUT:
  output → "Welcome back, Rahul! We are glad to hear from you
            again. Your interest in AI automation for customer
            support aligns perfectly with what we specialize in
            at AKVORIX."
  + all input fields passed through

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 10 — Build Branded HTML Email  (Code node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
INPUTS USED:
  $input.first().json.output     → LLM paragraph
  $input.first().json.sender_name → for greeting
  $input.first().json.user_type   → for badge color (new/returning)
  $input.first().json.subject     → for reply subject
  $input.first().json.received_at → for timestamp display

GENERATES:
  inquiry_id   → "INQ-20261120-K7PQR"
  reply_subject → "Re: Need AI automation help — AKVORIX Support"
  reply_html   → Full branded HTML email with:
                  - AKVORIX purple gradient header
                  - New/Returning customer badge
                  - LLM-generated paragraph
                  - 24-hour promise box (purple accent)
                  - 6-service grid (AI Automation, Workflow, etc.)
                  - CTA button → akvorix.com
                  - Dark footer with support hours
                  - IST timestamp and inquiry reference

PASSES THROUGH:
  All previous fields + inquiry_id + reply_subject + reply_html

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 11 — Send Gmail Reply  (Gmail node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OPERATION: reply
INPUTS USED:
  message_id    → $json.message_id  (which message to reply to)
  thread_id     → $json.thread_id   (which thread to stay in)
  subject       → $json.reply_subject
  message       → $json.reply_html  (HTML email body)
  emailType     → "html"

OUTPUT (success):
  id            → "193a4b5c9999999"  (Gmail reply message ID)
  threadId      → "193a4b5c0000001"
  labelIds      → ["SENT"]

OUTPUT (failure):
  error         → error message string

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 12 — IF New Customer  (IF node)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONDITION: $('Build Branded HTML Email').item.json.user_type == "new"
  TRUE  → Create New Customer in Sheets (append)
  FALSE → Update Existing Customer in Sheets (update)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 12a — Create New Customer in Sheets  (WRITES to Customers)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OPERATION: append (new row)
SHEET: Customers
WRITES:
  customer_id    ← $('Build Branded HTML Email').item.json.customer_id
  customer_name  ← $('Build Branded HTML Email').item.json.sender_name
  email          ← $('Build Branded HTML Email').item.json.sender_email
  first_contact_at ← $('Build Branded HTML Email').item.json.received_at
  last_contact_at  ← new Date().toISOString()
  total_inquiries  ← "1"
  total_replies    ← "1" if Gmail sent OK, "0" if failed
  status           ← "Active"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 12b — Update Existing Customer in Sheets  (UPDATES Customers)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OPERATION: update (find row WHERE email = sender_email)
SHEET: Customers
UPDATES:
  last_contact_at  ← new Date().toISOString()
  total_inquiries  ← incremented count from Node 05
  total_replies    ← previous count + 1 if Gmail sent OK

NOT CHANGED (preserved):
  customer_id, customer_name, email, first_contact_at, status

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NODE 13 — Log to Email History  (WRITES to Email_History)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OPERATION: append (always a new row — never update)
SHEET: Email_History
WRITES:
  inquiry_id    ← $('Build Branded HTML Email').item.json.inquiry_id
  customer_id   ← $('Build Branded HTML Email').item.json.customer_id
  message_id    ← $('Build Branded HTML Email').item.json.message_id
  thread_id     ← $('Build Branded HTML Email').item.json.thread_id
  sender_email  ← $('Build Branded HTML Email').item.json.sender_email
  sender_name   ← $('Build Branded HTML Email').item.json.sender_name
  subject       ← $('Build Branded HTML Email').item.json.subject
  original_message ← $('Build Branded HTML Email').item.json.body
  user_type     ← $('Build Branded HTML Email').item.json.user_type
  reply_subject ← $('Build Branded HTML Email').item.json.reply_subject
  received_at   ← $('Build Branded HTML Email').item.json.received_at
  replied_at    ← new Date().toISOString()
  status        ← "Sent" if $('Send Gmail Reply').item.json.id exists, else "Failed"
  gmail_reply_id← $('Send Gmail Reply').item.json.id  (or empty)
  error_message ← $('Send Gmail Reply').item.json.error (or empty)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## EXACT HEADER STRINGS TO COPY

### Sheet: `Customers` — paste into A1:H1

```
customer_id	customer_name	email	first_contact_at	last_contact_at	total_inquiries	total_replies	status
```

### Sheet: `Email_History` — paste into A1:O1

```
inquiry_id	customer_id	message_id	thread_id	sender_email	sender_name	subject	original_message	user_type	reply_subject	received_at	replied_at	status	gmail_reply_id	error_message
```

> **Important:** These are tab-separated. Copy the entire line and paste into cell A1 of the respective sheet — Google Sheets will automatically spread each value across columns A through H / A through O.

---

## GOOGLE APPS SCRIPT — Auto-Create Both Sheets

Open your Google Spreadsheet → **Extensions → Apps Script** → paste this → click **Run**:

```javascript
function setupAKVORIXDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setName('AKVORIX_Customer_Support_Database');

  // ── SHEET 1: Customers ──────────────────────────────────────
  let customers = ss.getSheetByName('Customers');
  if (!customers) customers = ss.insertSheet('Customers');
  customers.clearContents();

  const customerHeaders = [
    'customer_id', 'customer_name', 'email',
    'first_contact_at', 'last_contact_at',
    'total_inquiries', 'total_replies', 'status'
  ];
  customers.getRange(1, 1, 1, customerHeaders.length)
    .setValues([customerHeaders])
    .setBackground('#7C3AED')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setFontSize(11);

  // Column widths
  customers.setColumnWidth(1, 180);  // customer_id
  customers.setColumnWidth(2, 160);  // customer_name
  customers.setColumnWidth(3, 220);  // email
  customers.setColumnWidth(4, 180);  // first_contact_at
  customers.setColumnWidth(5, 180);  // last_contact_at
  customers.setColumnWidth(6, 130);  // total_inquiries
  customers.setColumnWidth(7, 110);  // total_replies
  customers.setColumnWidth(8, 90);   // status

  customers.setFrozenRows(1);
  customers.getRange('F2:G1000').setNumberFormat('0');

  // ── SHEET 2: Email_History ──────────────────────────────────
  let history = ss.getSheetByName('Email_History');
  if (!history) history = ss.insertSheet('Email_History');
  history.clearContents();

  const historyHeaders = [
    'inquiry_id', 'customer_id', 'message_id', 'thread_id',
    'sender_email', 'sender_name', 'subject', 'original_message',
    'user_type', 'reply_subject', 'received_at', 'replied_at',
    'status', 'gmail_reply_id', 'error_message'
  ];
  history.getRange(1, 1, 1, historyHeaders.length)
    .setValues([historyHeaders])
    .setBackground('#4338CA')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setFontSize(11);

  // Column widths
  history.setColumnWidth(1, 180);   // inquiry_id
  history.setColumnWidth(2, 180);   // customer_id
  history.setColumnWidth(3, 180);   // message_id
  history.setColumnWidth(4, 180);   // thread_id
  history.setColumnWidth(5, 220);   // sender_email
  history.setColumnWidth(6, 150);   // sender_name
  history.setColumnWidth(7, 220);   // subject
  history.setColumnWidth(8, 300);   // original_message
  history.setColumnWidth(9, 90);    // user_type
  history.setColumnWidth(10, 240);  // reply_subject
  history.setColumnWidth(11, 170);  // received_at
  history.setColumnWidth(12, 170);  // replied_at
  history.setColumnWidth(13, 80);   // status
  history.setColumnWidth(14, 180);  // gmail_reply_id
  history.setColumnWidth(15, 200);  // error_message

  history.setFrozenRows(1);

  // Conditional formatting on 'status' column (M)
  const statusRange = history.getRange('M2:M1000');
  const sentRule = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo('Sent')
    .setBackground('#d1fae5').setFontColor('#065f46')
    .setRanges([statusRange]).build();
  const failRule = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo('Failed')
    .setBackground('#fee2e2').setFontColor('#991b1b')
    .setRanges([statusRange]).build();
  history.setConditionalFormatRules([sentRule, failRule]);

  // Delete the default "Sheet1" if it exists
  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet) ss.deleteSheet(defaultSheet);

  SpreadsheetApp.getUi().alert(
    '✅ AKVORIX Database Setup Complete!\n\n' +
    'Sheets created:\n' +
    '• Customers (8 columns)\n' +
    '• Email_History (15 columns)\n\n' +
    'Copy the Spreadsheet ID from the URL and paste it into your n8n workflow nodes.'
  );
}
```

---

## FIELD-BY-FIELD: WHAT THE LLM RECEIVES

The LangChain AI Agent (Node 09) receives these fields in its prompt:

| Prompt Variable | Source | Example Value |
|---|---|---|
| Customer Name | `sender_name` | `Rahul Kumar` |
| User Type | `user_type` | `EXISTING` / `NEW` |
| Subject | `subject` | `Need AI automation help` |
| Message Body | `body` | `I want to automate my customer support...` |
| Greeting instruction | computed in Set node | `Start with: "Welcome back, Rahul Kumar!"` |

**What the LLM outputs** (`$json.output`):
```
"Welcome back, Rahul! We are glad to hear from you again.
 Your interest in AI automation for customer support aligns
 perfectly with what we specialize in at AKVORIX — and we
 would love to show you what is possible."
```

This output is then injected into the HTML template in Node 10.

---

## CREDENTIALS REQUIRED IN n8n

| n8n Credential | Type | Purpose |
|---|---|---|
| `GMAIL_CREDENTIAL_ID` | Gmail OAuth2 | Trigger + Reply |
| `GSHEETS_CREDENTIAL_ID` | Google Sheets OAuth2 | Read/Write Sheets |
| `GEMINI_CREDENTIAL_ID` | Google Gemini API | LangChain LLM |

**Replace in workflow JSON:**
- `YOUR_GOOGLE_SHEETS_ID_HERE` — appears **3 times** (nodes 04, 12a, 12b, 13)
