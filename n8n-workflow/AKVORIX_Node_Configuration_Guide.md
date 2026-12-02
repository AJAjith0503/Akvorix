# AKVORIX n8n Node Configuration Guide

Complete reference for all 31 nodes in the unified workflow.

---

## BRANCH A — Gmail Intake

### NODE 01 — Gmail Trigger
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.gmailTrigger` |
| **Purpose** | Poll AKVORIX support inbox every minute for new emails |
| **Credential** | Gmail OAuth2 — AKVORIX Support |
| **Mailbox** | INBOX |
| **Event** | New Email |
| **Poll Interval** | Every 1 minute |
| **Return Body Text** | ✅ Enabled |
| **Download Attachments** | ❌ Disabled |
| **Output** | Raw Gmail message object |

---

### NODE 02 — Extract Email Information
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.set` (Edit Fields) |
| **Purpose** | Parse sender name/email from raw Gmail `from` field |
| **Key Expressions** | `sender_name`: split `from` on `<`, strip quotes |
| | `sender_email`: regex `/<(.+)>/`, lowercase, trim |
| | `original_message`: `$json.text` first 5000 chars |
| | `received_at`: `$json.date` or `new Date().toISOString()` |
| **Output** | Normalized inquiry object |

---

## BRANCH B — Website Webhook Intake

### NODE 03 — Website Webhook
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.webhook` |
| **Purpose** | Receive POST from akvorix.com contact form |
| **HTTP Method** | POST |
| **Path** | `akvorix/contact-inquiry` |
| **Full URL** | `https://YOUR_N8N_DOMAIN/webhook/akvorix/contact-inquiry` |
| **Authentication** | Header Auth (`X-AKVORIX-Secret`) |
| **Response Mode** | `responseNode` (immediate response via NODE 03B) |
| **Output** | Webhook body in `$json.body` |

---

### NODE 03B — Respond to Webhook
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.respondToWebhook` |
| **Purpose** | Send immediate HTTP 200 to website (before AI runs) |
| **Response Code** | 200 |
| **Response Body** | `{"status":"received","message":"Thank you...","timestamp":"..."}` |
| **Connected from** | NODE 03 (parallel with NODE 04) |

---

### NODE 04 — Normalize Website Data
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.set` |
| **Purpose** | Convert webhook payload to same format as Gmail branch |
| **Key Mappings** | `sender_name` ← `$json.body.name` |
| | `sender_email` ← `$json.body.email` lowercase |
| | `subject` ← `"Website Inquiry — " + $json.body.service` |
| | `message_id` ← `$json.body.submission_id` or `"web_" + Date.now()` |
| | `source` ← `"website"` |

---

## COMMON VALIDATION PIPELINE

### NODE 05 — Validate Inquiry
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.if` |
| **Purpose** | Reject invalid/self-sent inquiries before processing |
| **Combinator** | AND (all conditions must pass) |
| **Condition 1** | `sender_email` is not empty |
| **Condition 2** | `sender_email` matches regex `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| **Condition 3** | `original_message` is not empty |
| **Condition 4** | `sender_email` ≠ `support@akvorix.com` |
| **True Branch** | → NODE 06 (proceed) |
| **False Branch** | → NODE 05B (log & stop) |

---

### NODE 05B — Log Invalid Inquiry
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.set` |
| **Purpose** | Record reason for rejection (terminal node) |
| **Sets** | `validation_error` = descriptive message |

---

### NODE 06 — Duplicate Detection
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `getAll` with filter |
| **Sheet** | Inquiries |
| **Filter** | `message_id` = `$json.message_id` |
| **Purpose** | Check if this message was already processed |
| **Output** | Array of matching rows (empty = new inquiry) |

---

### NODE 07 — Is New Inquiry?
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.if` |
| **Condition** | `$json.length` = 0 (no duplicates found) |
| **True Branch** | → NODE 08 (new inquiry, proceed) |
| **False Branch** | → Stop (duplicate, discard silently) |

---

### NODE 08 — Prepare Inquiry Record
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.set` |
| **Purpose** | Generate unique IDs and set initial status values |
| **Generated Fields** | `inquiry_id`: `INQ-{timestamp}-{random5}` |
| | `row_identifier`: `{message_id}_{source}` |
| | `followup_deadline`: `received_at + 24 hours` |
| **Initial Status** | `processing_status` = `Received` |
| | `acknowledgement_status` = `Pending` |
| | `human_followup_status` = `Pending` |
| | `reminder_status` = `None` |
| | `escalation_status` = `None` |

---

### NODE 09 — Google Sheets Append Inquiry
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `append` |
| **Sheet** | Inquiries |
| **Columns** | All 29 columns mapped (see Data Flow doc) |
| **Purpose** | Write the initial inquiry record to the database |

---

### NODE 10 — Mark Inquiry as Processing
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `update` |
| **Sheet** | Inquiries |
| **Filter** | `inquiry_id` = current inquiry ID |
| **Updates** | `processing_status` → `Processing` |
| **Purpose** | Signal that AI classification has started |

---

## COMMON AI PROCESSING PIPELINE

### NODE 11 — Gemini AI Inquiry Classification
| Field | Value |
|-------|-------|
| **Type** | `@n8n/n8n-nodes-langchain.lmChatGoogleGemini` |
| **Model** | `models/gemini-1.5-flash` |
| **Temperature** | `0.2` (low for consistency) |
| **Max Tokens** | `512` |
| **System Prompt** | Classifier role — returns JSON with 7 fields |
| **User Prompt** | From, Company, Subject, Message |
| **Output Categories** | AI_AUTOMATION, WEB_DEVELOPMENT, GENERAL_INQUIRY, PARTNERSHIP, SUPPORT, PRICING, SPAM, OTHER |
| **Output Urgency** | LOW, MEDIUM, HIGH, CRITICAL |

---

### NODE 12 — Parse Classification JSON
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.code` (JavaScript) |
| **Purpose** | Strip markdown fences, parse JSON, merge with inquiry data |
| **Error Handling** | try/catch — falls back to safe defaults with `requires_human_review: true` |
| **Output** | Merged object: inquiry fields + AI classification fields |

**Key code logic:**
```javascript
const raw = $input.first().json.text || $input.first().json.output || '{}';
const cleaned = raw.replace(/```json/gi,'').replace(/```/g,'').trim();
parsed = JSON.parse(cleaned);
// Merge with NODE 08 data
const incoming = $('NODE 08 — Prepare Inquiry Record').first().json;
return [{ json: { ...incoming, ...parsed } }];
```

---

### NODE 13 — Spam / Human Review Check
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.if` |
| **Condition** | `is_spam` = `true` |
| **True Branch** | → Stop (spam discarded, no reply) |
| **False Branch** | → NODE 14 (continue to email generation) |

---

### NODE 14 — Google Sheets Update Classification
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `update` |
| **Sheet** | Inquiries |
| **Filter** | `inquiry_id` = current |
| **Updates** | category, intent, ai_summary, urgency, is_spam, requires_human_review, processing_status |

---

### NODE 15 — Gemini AI Email Generation
| Field | Value |
|-------|-------|
| **Type** | `@n8n/n8n-nodes-langchain.lmChatGoogleGemini` |
| **Model** | `models/gemini-1.5-flash` |
| **Temperature** | `0.7` (higher for natural language) |
| **Max Tokens** | `2048` |
| **System Prompt** | Email writer role — NEVER sets `to` address, returns JSON with subject/body_html/body_text |
| **Brand Color** | `#7C3AED` AKVORIX purple in HTML emails |
| **CTA** | Link to `https://www.akvorix.com/contact` |
| **Sign-off** | "The AKVORIX Team" |

---

### NODE 16 — Parse Generated Email JSON
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.code` |
| **Purpose** | Strip fences, parse email JSON, merge all data |
| **Fallback** | Generic acknowledgement email if parse fails |
| **Output Fields Added** | `acknowledgement_subject`, `acknowledgement_body_html`, `acknowledgement_body_text` |

---

### NODE 17 — Validate Generated Email
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.if` |
| **Conditions** | `acknowledgement_subject` not empty AND `sender_email` valid regex |
| **True Branch** | → NODE 18 (send email) |
| **False Branch** | → Stop (cannot send safely) |

---

### NODE 18 — Send Acknowledgement Email (Resend)
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.httpRequest` |
| **Method** | POST |
| **URL** | `https://api.resend.com/emails` |
| **Auth** | HTTP Header Auth (Bearer token) |
| **From** | `AKVORIX Support <support@akvorix.com>` |
| **To** | `sender_email` (validated customer email — NEVER from AI) |
| **continueOnFail** | ✅ `true` — workflow continues even if delivery fails |
| **Timeout** | 30,000ms |

---

### NODE 19 — Check Email Delivery Result
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.if` |
| **Condition** | Resend response `id` field is not empty |
| **True Branch** | → NODE 20 (success path) |
| **False Branch** | → NODE 20 (failure path — both converge for logging) |

---

### NODE 20 — Update Google Sheets After Email
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `update` |
| **Sheet** | Inquiries |
| **Updates on success** | `acknowledgement_status` = `Sent`, `acknowledgement_sent_at`, `email_provider_id`, `processing_status` = `Acknowledged` |
| **Updates on failure** | `acknowledgement_status` = `Failed`, `processing_status` = `Email_Failed`, `last_error` = error JSON |

---

### NODE 21 — Append Email Log
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `append` |
| **Sheet** | Email_Logs |
| **Columns** | All 10 Email_Logs columns |
| **Purpose** | Audit trail for every email attempt |

---

### NODE 22 — Telegram Notification
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.telegram` |
| **Chat ID** | `YOUR_TELEGRAM_CHAT_ID` (replace with actual) |
| **Parse Mode** | Markdown |
| **Content** | Sender, company, category, urgency, intent, source, ack status, deadline, inquiry ID |
| **Credential** | Telegram Bot — AKVORIX |

---

### NODE 23 — Final Inquiry Status Update
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `update` |
| **Sheet** | Inquiries |
| **Updates** | `processing_status` → `Complete` |
| **Purpose** | Mark the full pipeline as finished |

---

## BRANCH C — Follow-up Monitor

### NODE 24 — Schedule Trigger
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.scheduleTrigger` |
| **Interval** | Every 30 minutes |
| **Timezone** | `Asia/Kolkata` (IST) |
| **Purpose** | Periodically check for overdue inquiries |

---

### NODE 25 — Get Pending Inquiries
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `getAll` |
| **Sheet** | Inquiries |
| **Filters** | `human_followup_status` = `Pending` AND `is_spam` = `false` |
| **Purpose** | Fetch all inquiries still awaiting human follow-up |

---

### NODE 26 — Filter & Calculate Follow-up Deadlines
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.code` |
| **Purpose** | Calculate time remaining for each pending inquiry |
| **Logic** | `overdue` if past deadline; `approaching` if < 2h; `upcoming` if 2–6h; `ok` if > 6h |
| **Output** | Only `overdue`, `approaching`, `upcoming` rows — `ok` rows filtered out |
| **Empty case** | Returns `{ no_pending: true }` if nothing qualifies |

---

### NODE 26B — No Pending Inquiries?
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.if` |
| **Condition** | `no_pending` = `true` |
| **True Branch** | → Stop (nothing to do) |
| **False Branch** | → NODE 27 (process pending items) |

---

### NODE 27 — Route: Overdue vs Reminder
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.if` |
| **Condition** | `followup_state` = `overdue` |
| **True Branch** | → NODE 28 (Escalation alert) |
| **False Branch** | → NODE 29 (Reminder) |

---

### NODE 28 — Telegram Escalation Alert
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.telegram` |
| **Chat ID** | `YOUR_TELEGRAM_CHAT_ID` |
| **Parse Mode** | Markdown |
| **Emoji** | 🚨 red siren — urgent visual cue |
| **Content** | Customer details, overdue hours, ACTION REQUIRED prompt |

---

### NODE 29 — Telegram Follow-up Reminder
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.telegram` |
| **Chat ID** | `YOUR_TELEGRAM_CHAT_ID` |
| **Parse Mode** | Markdown |
| **Emoji** | ⏰ clock — softer reminder |
| **Content** | Customer details, hours remaining, follow-up prompt |

---

### NODE 30 — Update Reminder Status
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `update` |
| **Sheet** | Inquiries |
| **Filter** | `inquiry_id` = current |
| **Updates for overdue** | `reminder_status` = `Escalated`, `escalation_status` = `Escalated` |
| **Updates for reminder** | `reminder_status` = `Reminded`, `escalation_status` = `None` |
| **Also sets** | `last_reminder_at` = current ISO timestamp |

---

### NODE 31 — Append System Log
| Field | Value |
|-------|-------|
| **Type** | `n8n-nodes-base.googleSheets` |
| **Operation** | `append` |
| **Sheet** | System_Logs |
| **Columns** | All 8 System_Logs columns |
| **event_type** | `ESCALATION` or `REMINDER` |
| **status** | `Success` |
| **Purpose** | Full audit trail of all monitoring actions |

---

## Node Connection Summary

```
NODE 01 (Gmail) ──────────────────────────────────────────────────────────┐
NODE 03 (Webhook) → NODE 03B (Respond)                                    │
NODE 03 (Webhook) → NODE 04 (Normalize Website) ──────────────────────────┤
NODE 02 (Extract Email) ──────────────────────────────────────────────────┤
                                                                           ▼
                                              NODE 05 (Validate)
                                                 │ True        │ False
                                             NODE 06        NODE 05B (stop)
                                             NODE 07 (Is New?)
                                                 │ True        │ False (stop)
                                             NODE 08 (Prepare)
                                             NODE 09 (Sheets Append)
                                             NODE 10 (Mark Processing)
                                             NODE 11 (Gemini Classify)
                                             NODE 12 (Parse JSON)
                                             NODE 13 (Spam Check)
                                                 │ Spam        │ Not Spam
                                              (stop)       NODE 14 (Update Classification)
                                                           NODE 15 (Gemini Email Gen)
                                                           NODE 16 (Parse Email JSON)
                                                           NODE 17 (Validate Email)
                                                           NODE 18 (Resend Email)
                                                           NODE 19 (Check Delivery)
                                                           NODE 20 (Update Sheets)
                                                           NODE 21 (Email Log)
                                                           NODE 22 (Telegram Notify)
                                                           NODE 23 (Final Status)

NODE 24 (Schedule) → NODE 25 (Get Pending) → NODE 26 (Calculate) → NODE 26B
                                                                     │ No pending (stop)
                                                                 NODE 27 (Route)
                                                              Overdue │  │ Upcoming
                                                           NODE 28    NODE 29
                                                                 ↘   ↙
                                                              NODE 30 (Update Status)
                                                              NODE 31 (System Log)
```
