# AKVORIX Google Sheets Setup Guide

> **Purpose:** This guide walks you through creating and configuring the `AKVORIX_Customer_Support_Database` Google Spreadsheet that serves as the database for the AKVORIX AI Email Support workflow.

---

## Prerequisites

- A Google account with access to Google Sheets
- Access to the Google Cloud project used by the n8n workflow (for service account sharing, if applicable)
- The n8n workflow imported and ready to configure

---

## Step 1: Create the Google Spreadsheet

1. Open [Google Sheets](https://sheets.google.com) in your browser.
2. Click **+ Blank** to create a new spreadsheet.
3. Click on **"Untitled spreadsheet"** at the top-left and rename it exactly:

   ```
   AKVORIX_Customer_Support_Database
   ```

   > [!IMPORTANT]
   > The spreadsheet name must match exactly. The workflow references it by its Spreadsheet ID (from the URL), not by name, but keeping this name ensures you can identify it quickly.

---

## Step 2: Create Sheet 1 — "Customers"

The first sheet (Sheet1) will be renamed and configured for customer profile data.

### 2.1 Rename the Default Sheet

1. At the bottom of the screen, right-click on **"Sheet1"**.
2. Click **Rename**.
3. Type `Customers` and press **Enter**.

### 2.2 Add Column Headers

Click on cell **A1** and enter the following headers **exactly** as shown, one per column (A through K):

| Column | Header | Description |
|--------|--------|-------------|
| A | `customer_id` | Unique identifier (e.g., `CUS-20241120-AB1234`) |
| B | `customer_name` | Full name of the customer |
| C | `email` | Customer email address (primary key) |
| D | `company` | Company/organization name |
| E | `customer_type` | Type: `New`, `Returning`, `VIP` |
| F | `first_contact_at` | ISO timestamp of first email |
| G | `last_contact_at` | ISO timestamp of most recent email |
| H | `total_inquiries` | Count of emails received |
| I | `total_replies` | Count of replies sent |
| J | `last_category` | Last AI-classified category |
| K | `customer_status` | Active, Resolved, etc. |

**Quick entry method:**
1. Click cell **A1**.
2. Type `customer_id` → press **Tab** → type `customer_name` → press **Tab** → continue through all 11 columns.

---

## Step 3: Create Sheet 2 — "Email_History"

### 3.1 Add a New Sheet

1. Click the **+** icon at the bottom-left of the screen (next to the Customers tab).
2. A new sheet called "Sheet2" will appear.
3. Right-click on **"Sheet2"** → **Rename** → type `Email_History` → press **Enter**.

### 3.2 Add Column Headers

Click on cell **A1** in the **Email_History** sheet and enter the following headers, one per column (A through S):

| Column | Header | Description |
|--------|--------|-------------|
| A | `inquiry_id` | Unique inquiry ID (e.g., `INQ-20241120-XY789Z`) |
| B | `customer_id` | References the `customer_id` from Customers sheet |
| C | `message_id` | Gmail message ID (used for deduplication) |
| D | `thread_id` | Gmail thread ID (used to reply in same thread) |
| E | `sender_email` | Customer's email address |
| F | `sender_name` | Customer's display name |
| G | `email_subject` | Subject line of the original email |
| H | `original_message` | First 5000 characters of the email body |
| I | `ai_category` | AI-classified category (e.g., `Technical Support`) |
| J | `ai_intent` | AI-detected intent (e.g., `report_bug`) |
| K | `ai_summary` | One-sentence summary of the inquiry |
| L | `customer_type` | Duplicated from customer profile at time of inquiry |
| M | `ai_response_subject` | Subject line generated for the reply |
| N | `ai_response_body` | Full HTML/text body of the AI reply |
| O | `response_status` | `Sent`, `Failed`, `Flagged_for_Review` |
| P | `received_at` | Timestamp when email was received |
| Q | `replied_at` | Timestamp when reply was sent |
| R | `gmail_reply_message_id` | Gmail message ID of the sent reply |
| S | `error_message` | Error details if something failed |

**Quick entry:** Click A1 on the Email_History sheet and use Tab to move across columns, entering each header name.

---

## Step 4: Get the Spreadsheet ID from the URL

The **Spreadsheet ID** is required in every Google Sheets node in the n8n workflow.

1. With your spreadsheet open, look at the browser address bar. The URL will look like:

   ```
   https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms/edit#gid=0
   ```

2. The Spreadsheet ID is the long string of letters, numbers, and underscores/hyphens **between `/d/` and `/edit`**:

   ```
   1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms
   ```

3. Copy this ID and save it. You'll paste it into each Google Sheets node in n8n where you see `YOUR_GOOGLE_SHEETS_ID_HERE`.

---

## Step 5: Share the Sheet with the Google Service Account (Service Account Auth Only)

> [!NOTE]
> This step applies **only** if your n8n Google Sheets credential uses a **Service Account**. If you are using **OAuth2** (signing in with your personal Google account), skip to Step 6.

1. In your spreadsheet, click **Share** (top-right button).
2. In the "Add people and groups" field, paste the service account email address.
   - It looks like: `your-service-account@your-project.iam.gserviceaccount.com`
   - You can find this in Google Cloud Console → **IAM & Admin** → **Service Accounts**.
3. Set the role to **Editor**.
4. Uncheck "Notify people" (service accounts don't have inboxes).
5. Click **Share**.

---

## Step 6: Freeze Header Rows

Freezing the header row prevents accidental deletion and makes the sheet easier to navigate.

### For the "Customers" Sheet:
1. Click on the **Customers** tab.
2. Click on row number **1** (to select the entire row).
3. In the menu bar: **View** → **Freeze** → **1 row**.
4. A thick grey line will appear below row 1, indicating it is frozen.

### For the "Email_History" Sheet:
1. Click on the **Email_History** tab.
2. Repeat the same steps: **View** → **Freeze** → **1 row**.

---

## Step 7: Data Integrity Rules

> [!CAUTION]
> Violating these rules will break the workflow and may cause data loss or duplicate records.

### Rule 1: Never Delete or Modify the Header Row
- Row 1 of both sheets contains column headers that the workflow depends on.
- Deleting, renaming, or reordering headers will cause all Google Sheets nodes to fail.

### Rule 2: Email is the Primary Key for Customers
- The `email` column (Column C) in the **Customers** sheet is treated as the primary key.
- Each customer must have a unique email address.
- Do not manually add two rows with the same email address.
- Do not change a customer's email address in the sheet without also updating all corresponding rows in `Email_History`.

### Rule 3: Never Overwrite Existing Email_History Rows
- The **Email_History** sheet is append-only. Rows are added but never updated after creation.
- Do not manually edit, delete, or move rows in `Email_History`.
- If a row needs correction, add a new corrected row and note the reason in the `error_message` column of the old row.

### Rule 4: Keep Column Order Intact
- The workflow uses column names (not column positions) to read/write data.
- However, adding columns in the middle or reordering columns may break formulas or manual queries. Add any custom columns to the right of the last column only.

---

## Step 8: Verification Checklist

Before connecting n8n to this spreadsheet, verify the following:

- [ ] Spreadsheet is named `AKVORIX_Customer_Support_Database`
- [ ] Sheet 1 is named `Customers` (exact capitalization)
- [ ] Sheet 2 is named `Email_History` (exact capitalization, with underscore)
- [ ] `Customers` sheet has 11 columns: A (`customer_id`) through K (`customer_status`)
- [ ] `Email_History` sheet has 19 columns: A (`inquiry_id`) through S (`error_message`)
- [ ] Row 1 is frozen in both sheets
- [ ] Spreadsheet ID has been copied and is ready for pasting into n8n
- [ ] (If using service account) Service account email has Editor access

---

## Quick Reference: Column Summary

### Customers Sheet

```
A: customer_id    | B: customer_name   | C: email          | D: company
E: customer_type  | F: first_contact_at| G: last_contact_at| H: total_inquiries
I: total_replies  | J: last_category   | K: customer_status
```

### Email_History Sheet

```
A: inquiry_id         | B: customer_id    | C: message_id  | D: thread_id
E: sender_email       | F: sender_name    | G: email_subject| H: original_message
I: ai_category        | J: ai_intent      | K: ai_summary  | L: customer_type
M: ai_response_subject| N: ai_response_body| O: response_status | P: received_at
Q: replied_at         | R: gmail_reply_message_id | S: error_message
```
