# Yueora Help Center & Unified Contact Architecture

> **Status Summary:**
> - **Frontend Routes & UI:** Implemented (`/help`, `/help/:slug`, `/contact`)
> - **Legacy Redirects:** Implemented (`/support/new`, `/feedback`, `/support/access`, `/support/requests`, `/support/requests/:id` -> `/contact`)
> - **Frontend Service Contract:** Implemented (`src/lib/contactService.js` -> `POST /api/contact`)
> - **Contact API & Email Delivery Backend:** Pending (`VITE_CONTACT_API_BASE` / server `POST /api/contact` dispatch & email notifications)

---

## 1. Two-Pillar Architecture

Yueora maintains a flat, calm Help Center paired with a single public Contact Us intake, replacing the previous multi-type help taxonomy, standalone Feedback page, Support Access fallback page, and My Support Requests ticket center:

| Concept | Route(s) | Access | Purpose | Backend Contract |
|---|---|---|---|---|
| **Help Center** | `/help`, `/help/:slug` | Public (`HelpCenterShell`) | Search-first knowledge base, clean category-grouped article link index, unified article reader | Static catalog (`src/lib/mockData.js`) + full-text search & category grouping (`src/lib/help.js`) |
| **Contact Us** | `/contact` | Public & Authenticated (`HelpCenterShell`) | Single form for Account & Sign-in, Subscription & Billing, Technical Issue, Product Feedback, Documentation Issue, and Other | `contactService.js` -> `POST /api/contact` (fails closed with `not_configured` when disconnected) |

---

## 2. Simplified Help Center (`/help`, `/help/:slug`)

- **Editorial Categories, Zero Type Badges:** Articles keep their 7 editorial categories (`Getting Started`, `Repertoire`, `Imports & Recognition`, `Practice`, `Preserved Takes`, `Account & Billing`, `Troubleshooting`) rendered directly on `/help` as clean vertical category sections with underlined title links — without Topic Cards, `FilterTabs`, `?topic=` routing, or `Guide`/`FAQ`/`Troubleshooting` badges.
- **Search-First + Category Index:** `searchHelpArticles()` searches `title`, `category`, `excerpt`, `summary`, `keywords`, section headings, `paragraphs`, `bullets`, and `steps`, ranking strictly by text match relevance.
- **Unified Article Structure:** Every article in `helpArticles` uses a uniform schema (`slug`, `category`, `title`, `updated`, `excerpt`, `keywords`, optional `summary`, `sections[]`, `related[]`). `HelpArticle.jsx` iterates `sections[]` uniformly, auto-generates an **On this page** outline when 3+ populated sections exist, links clean **Related Articles** (without type badges), and provides an honest session-scoped **Was this helpful?** prompt (without claiming persistent feedback analytics or repeating Contact Us buttons inside article bodies).

---

## 3. Unified Contact Us (`/contact` & `src/lib/contactService.js`)

- **Open Access for Everyone:** Unauthenticated visitors and signed-in users open the exact same `/contact` form inside `HelpCenterShell` with all six topic categories enabled (`account_signin`, `subscription_billing`, `technical_issue`, `product_feedback`, `documentation_issue`, `other`).
- **Autofill & Verification:** Signed-in users get their account email prefilled (editable); guests enter a valid email directly. Server-side session verification identifies authenticated senders without trusting client-supplied `userId` values, and unauthenticated visitors cannot query or modify private account/billing records without backend verification.
- **No Unbacked Attachments or Fake Persistence:** Binary file uploads and local `localStorage` submission mocks are omitted. Confirmation renders only when the backend returns `{ ok: true }`; unconfigured environments surface a clear `not_configured` notice and preserve user inputs.

---

## 4. Navigation Consistency

- `UserAccountMenu`: flat top-level links for **Help Center** (`/help`) and **Contact Us** (`/contact`) available to both signed-in users and guests (no nested submenu).
- `HelpCenterHeader`: shows **Contact Us** (`/contact`) visibly on both desktop and mobile across signed-in and guest states.
- `HelpCenterFooter`, `PublicFooter`, `CheckoutShell`, `Copyright`, and `SearchPalette`: standardized on **Contact Us** (`/contact`).
