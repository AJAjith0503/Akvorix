# AKVORIX Gemini Prompt Configuration Guide

> **Purpose:** Complete reference for configuring Google Gemini AI in the AKVORIX Email Support workflow — including API setup, the classification prompt, the email generation prompt, and customization guidelines.

---

## Step 1: Get a Google Gemini API Key

1. Go to [Google AI Studio](https://aistudio.google.com/).
2. Sign in with your Google account.
3. Click **Get API Key** (top-right or in the left sidebar).
4. Click **Create API Key**.
5. Select your Google Cloud project (or create a new one).
6. Copy the generated API key — it will look like: `AIzaSy...`

> [!IMPORTANT]
> Store this API key securely. Never commit it to version control, share it in Slack, or put it in the workflow JSON directly. Use n8n's credential system instead.

---

## Step 2: Configure the Gemini Credential in n8n

The workflow uses an **HTTP Query Auth** credential to pass the API key to Gemini.

### 2.1 Add the Credential

1. In n8n, go to **Settings** → **Credentials**.
2. Click **+ Add Credential**.
3. Search for **"Header Auth"** or **"HTTP Query Auth"** — select **HTTP Query Auth**.
4. Configure the credential:

| Field | Value |
|-------|-------|
| **Credential Name** | `Gemini API Key — AKVORIX` |
| **Name** | `key` |
| **Value** | Paste your Gemini API key here |

5. Click **Save**.

### 2.2 Verify the Credential Works

You can test it manually with a quick curl command:

```bash
curl -X POST \
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"Say hello"}]}]}'
```

A successful response will include a `candidates` array with the AI's response text.

---

## Step 3: Gemini API Endpoint Reference

Both Gemini nodes in the workflow use the same base endpoint format:

```
https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
```

### Models Used

| Node | Model | Endpoint |
|------|-------|----------|
| NODE 11 — Classification | `gemini-1.5-flash` | `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent` |
| NODE 13 — Email Generation | `gemini-1.5-flash` | `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent` |

The API key is appended as a query parameter: `?key=YOUR_API_KEY` (handled automatically by the HTTP Query Auth credential).

---

## Step 4: Classification Prompt — NODE 11

### 4.1 Purpose

NODE 11 sends the incoming customer email to Gemini for analysis. It returns a structured JSON object identifying the email's category, intent, and a summary. This data drives routing decisions and personalizes the reply.

### 4.2 HTTP Request Configuration (NODE 11)

```json
{
  "method": "POST",
  "url": "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
  "authentication": "predefinedCredentialType",
  "nodeCredentialType": "httpQueryAuth",
  "sendHeaders": true,
  "headerParameters": {
    "parameters": [
      { "name": "Content-Type", "value": "application/json" }
    ]
  },
  "sendBody": true,
  "contentType": "json",
  "bodyParameters": {
    "parameters": [
      {
        "name": "contents",
        "value": "={{ JSON.stringify([{ parts: [{ text: $json.classificationPrompt }] }]) }}"
      },
      {
        "name": "generationConfig",
        "value": "={{ JSON.stringify({ temperature: 0.2, maxOutputTokens: 512, responseMimeType: 'application/json' }) }}"
      }
    ]
  }
}
```

### 4.3 Full Classification Prompt

The prompt is constructed in NODE 10 (Merge) and stored in `classificationPrompt`. The template is:

```
You are an AI assistant for AKVORIX customer support. Your task is to analyze an incoming customer email and classify it.

CUSTOMER INFORMATION:
- Name: {{customer_name}}
- Email: {{sender_email}}
- Customer Type: {{customer_type}}
- Total Previous Inquiries: {{total_inquiries}}

EMAIL DETAILS:
- Subject: {{email_subject}}
- Message: {{original_message}}

RECENT HISTORY (last 3 interactions):
{{history_summary}}

INSTRUCTIONS:
Analyze the email and return a valid JSON object with EXACTLY these fields. No other text, no markdown, no explanation — ONLY the JSON object.

{
  "category": "<one of: Technical Support, Billing & Payments, Product Information, Account Management, Partnership & Sales, Feedback & Suggestions, Spam or Automated, Other>",
  "intent": "<a short snake_case intent label, e.g.: report_bug, request_refund, ask_pricing, cancel_account, general_inquiry>",
  "summary": "<one sentence describing what the customer needs>",
  "priority": "<one of: High, Medium, Low>",
  "sentiment": "<one of: Positive, Neutral, Negative, Frustrated>",
  "is_spam": <true or false>,
  "requires_human": <true or false>,
  "language": "<ISO 639-1 language code, e.g.: en, es, fr>"
}

RULES:
- is_spam must be true if the email is automated, promotional, or not a genuine customer inquiry
- requires_human must be true if the issue is complex, legal, or requires account-level access you don't have
- Priority: High = urgent/angry customer or service outage; Medium = standard inquiry; Low = feedback or general question
- Always return valid JSON. Never include comments, trailing commas, or extra fields.
```

### 4.4 Field Explanations

| Field | Type | Allowed Values | Description |
|-------|------|----------------|-------------|
| `category` | string | 8 specific values | High-level classification for routing/reporting |
| `intent` | string | snake_case | Specific action the customer wants |
| `summary` | string | 1 sentence | Human-readable summary for logs |
| `priority` | string | High, Medium, Low | Urgency level |
| `sentiment` | string | 4 values | Customer emotional state |
| `is_spam` | boolean | true/false | Whether to skip AI reply |
| `requires_human` | boolean | true/false | Whether to flag for human review |
| `language` | string | ISO 639-1 | Detected language |

### 4.5 Temperature Setting

| Parameter | Value | Reason |
|-----------|-------|--------|
| `temperature` | `0.2` | Low temperature = more deterministic, consistent JSON output. Classification tasks need reliability over creativity. |
| `maxOutputTokens` | `512` | Classification JSON is small; cap at 512 to prevent runaway output. |

---

## Step 5: Email Generation Prompt — NODE 13

### 5.1 Purpose

NODE 13 generates a professional, context-aware reply email based on the classification results and customer history. It outputs a JSON object containing the reply subject and body.

### 5.2 HTTP Request Configuration (NODE 13)

Same endpoint and credential as NODE 11, but with different temperature:

```json
{
  "generationConfig": {
    "temperature": 0.7,
    "maxOutputTokens": 1024,
    "responseMimeType": "application/json"
  }
}
```

### 5.3 Full Email Generation Prompt

The prompt is constructed in NODE 10 and stored in `emailGenerationPrompt`:

```
You are a professional customer support AI for AKVORIX, a technology company. Write a helpful, professional email reply to the customer.

CUSTOMER PROFILE:
- Name: {{customer_name}}
- Customer Type: {{customer_type}}
- Previous Interactions: {{total_inquiries}}

INQUIRY ANALYSIS:
- Category: {{ai_category}}
- Intent: {{ai_intent}}
- Priority: {{priority}}
- Customer Sentiment: {{sentiment}}
- Summary: {{ai_summary}}

ORIGINAL EMAIL:
Subject: {{email_subject}}
Message: {{original_message}}

CONVERSATION HISTORY:
{{history_summary}}

INSTRUCTIONS:
Write a professional reply and return it as a valid JSON object with EXACTLY these two fields:
{
  "subject": "<reply subject line, starting with Re: if replying>",
  "body": "<full email body in plain text, properly formatted with line breaks>"
}

REPLY GUIDELINES:
- Address the customer by their first name
- Acknowledge their specific concern
- Provide a helpful, accurate response based on the inquiry category
- Keep the tone professional but warm
- If customer_type is "VIP", prioritize and escalate language accordingly
- If sentiment is "Frustrated" or "Negative", lead with empathy
- For Technical Support: acknowledge the issue, provide steps if possible, offer escalation
- For Billing & Payments: be precise about process, timelines, and next steps
- For Product Information: be enthusiastic but accurate
- End with a clear next step or offer for further assistance
- Sign off as "AKVORIX Support Team"
- Do NOT include: HTML tags, markdown, or special formatting in the body
- Do NOT promise specific SLAs or pricing unless you know them
- Return ONLY the JSON object. No other text.
```

### 5.4 Temperature Setting

| Parameter | Value | Reason |
|-----------|-------|--------|
| `temperature` | `0.7` | Moderate temperature = natural, varied language while still being coherent. Email responses benefit from some creativity. |
| `maxOutputTokens` | `1024` | Emails may be longer than classification JSON; allow up to 1024 tokens. |

---

## Step 6: Output Format Validation Rules

After each Gemini node, there is a **Parse and Validate** code node (NODE 12 and NODE 14) that enforces the output format.

### Classification Validation (NODE 12)

The code node checks:

```javascript
// Required fields
const required = ['category', 'intent', 'summary', 'priority', 'sentiment', 'is_spam', 'requires_human', 'language'];

// Allowed values
const allowedCategories = [
  'Technical Support', 'Billing & Payments', 'Product Information',
  'Account Management', 'Partnership & Sales', 'Feedback & Suggestions',
  'Spam or Automated', 'Other'
];
const allowedPriorities = ['High', 'Medium', 'Low'];
const allowedSentiments = ['Positive', 'Neutral', 'Negative', 'Frustrated'];
```

If validation fails, the node throws and the workflow routes to NODE 15B (Flag for Human Review).

### Email Response Validation (NODE 14)

The code node checks:

```javascript
// Required fields
const required = ['subject', 'body'];

// Minimum lengths
// subject: at least 3 characters
// body: at least 50 characters
```

---

## Step 7: Customizing Categories for AKVORIX

The 8 default categories can be customized to fit AKVORIX's specific business lines. To change categories:

### 7.1 Update the Classification Prompt

In NODE 10 (Merge), find the `classificationPrompt` construction. Locate the category list:

```
"category": "<one of: Technical Support, Billing & Payments, Product Information, Account Management, Partnership & Sales, Feedback & Suggestions, Spam or Automated, Other>"
```

Replace with your custom categories. Example for a SaaS product:

```
"category": "<one of: Bug Report, Feature Request, Onboarding Help, Subscription Management, Integration Support, Enterprise Sales, Automated Notification, Other>"
```

### 7.2 Update NODE 12 Validation

In NODE 12 (Parse and Validate AI Classification), update the `allowedCategories` array to match your new list:

```javascript
const allowedCategories = [
  'Bug Report', 'Feature Request', 'Onboarding Help',
  'Subscription Management', 'Integration Support', 'Enterprise Sales',
  'Automated Notification', 'Other'
];
```

### 7.3 Update the Email Generation Prompt

In NODE 13's prompt, update the category-specific guidelines section to match your new categories.

---

## Step 8: Upgrading to gemini-1.5-pro

If the default `gemini-1.5-flash` model is not producing sufficiently detailed responses for complex technical inquiries, you can upgrade to `gemini-1.5-pro`.

### Trade-offs

| Model | Speed | Quality | Cost | Recommendation |
|-------|-------|---------|------|----------------|
| `gemini-1.5-flash` | Fast | Good | Lower | Default; suitable for most support emails |
| `gemini-1.5-pro` | Slower | Excellent | Higher | Use for high-volume VIP or technical accounts |

### How to Upgrade

1. In NODE 11 (Gemini Classification), change the URL:

   ```
   https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent
   ```

2. In NODE 13 (Gemini Email Generator), change the URL to the same.

3. Test thoroughly — `gemini-1.5-pro` responses are more verbose; ensure the validation code handles longer outputs.

> [!TIP]
> You can also run a hybrid setup: use `gemini-1.5-flash` for classification (NODE 11) and `gemini-1.5-pro` for email generation (NODE 13) to balance speed and quality.

---

## Quick Reference Card

| Item | Value |
|------|-------|
| Classification Model | `gemini-1.5-flash` |
| Generation Model | `gemini-1.5-flash` |
| API Endpoint (both) | `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent` |
| Credential Type | HTTP Query Auth |
| Credential Name | `Gemini API Key — AKVORIX` |
| Query Param Name | `key` |
| Classification Temperature | `0.2` |
| Generation Temperature | `0.7` |
| Classification Max Tokens | `512` |
| Generation Max Tokens | `1024` |
| Response MIME Type | `application/json` |
| API Key Source | [Google AI Studio](https://aistudio.google.com/) |
