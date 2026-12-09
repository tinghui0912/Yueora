# Yueora Customer Support & Feedback Architecture

> **Status Summary:**
> - **Frontend Routes & UI:** Implemented (`/help`, `/help/:slug`, `/feedback`, `/support/new`, `/support/access`, `/support/requests`, `/support/requests/:id`)
> - **Frontend Service Contracts:** Implemented (`src/lib/feedbackService.js`, `src/lib/supportService.js`)
> - **Feedback API Backend:** Pending (`VITE_FEEDBACK_API_BASE` / `POST /api/feedback`)
> - **Support Ticket API & Admin Backend:** Pending (`VITE_SUPPORT_API_BASE` / `/api/support/*`)
> - **Email Notifications & File Attachment Storage:** Pending (server email dispatch + authenticated file upload bucket)

---

## 1. Three-Pillar Separation

Yueora cleanly separates self-service documentation, lightweight public feedback, and tracked support tickets, retiring the legacy `ContactSupportDialog` modal and standalone `Report a problem` menu concept:

| Concept | Route(s) | Auth Requirement | Purpose | Persistence / Backend |
|---|---|---|---|---|
| **Help Center** | `/help`, `/help/:slug` | Public (`HelpCenterShell`) | Guides, FAQs, Troubleshooting articles, Global Search, Popular Questions, Browse by Topic | Static catalog (`mockData.js`) + client search (`help.js`) |
| **Feedback** | `/feedback` | Public — anonymous allowed (`HelpCenterShell`) | Documentation corrections, typos, product suggestions, general feedback | `feedbackService.js` -> `POST /api/feedback` (fails closed when unconfigured) |
| **Customer Support** | `/support/new`, `/support/requests`, `/support/requests/:id`, `/support/access` | Auth required for tickets; dedicated guest gate + recovery intake `/support/access` | Account access, login issues, import failures, bugs, data loss, subscription/payment problems, refunds | `supportService.js` -> `/api/support/tickets*` & `/access-recovery` (fails closed when unconfigured) |

---

## 2. Feedback Lifecycle (`/feedback` & `src/lib/feedbackService.js`)

- Accepts `{ type: 'doc_correction' | 'typo' | 'suggestion' | 'general', description, email? }`.
- Automatically attaches page context (`sourceUrl`, `pageTitle`, `submittedAt`, `appVersion`) when triggered from a Help Article (`Found an error in this article? → Send feedback`) or anywhere else.
- Rejects whitespace-only descriptions and malformed non-empty emails while permitting omitted email cleanly.
- Confirmation messaging thanks the user without falsely promising a direct support agent reply.

---

## 3. Support Ticket Lifecycle (`src/lib/supportService.js`)

### Categories
`account_access`, `login_issues`, `import_failures`, `product_bugs`, `data_loss`, `subscription_problems`, `payment_failures`, `refund_requests`.

### Server-Controlled Ticket Statuses
1. `submitted` — **Submitted**
2. `in_progress` — **In Progress**
3. `waiting_for_user` — **Waiting for your reply**
4. `resolved` — **Resolved**
5. `closed` — **Closed**

Frontend clients cannot mutate ticket statuses; `SupportRequestDetail.jsx` only displays server status badges and appends user replies via `replyTicket`. Ticket ownership (`ownerId === currentUser.id`) is enforced before displaying any ticket.

### Privacy & Attachment Rules
- Automatically attaches safe context (`userId`, `accountEmail`, `currentPlan`, `appVersion`, `currentUrl`, optional `relatedImportId` / `relatedScoreId`) and explicitly excludes private repertoire files or practice recordings.
- Attachments validate type (images, PDF, MusicXML, TXT, JSON) and size (`<= 10 MB`, max 3 files) before upload.

### Guest Fallback (`/support/access`)
Unauthenticated visitors reaching `/support/new` see a clear sign-in prompt alongside **Account access & sign-in help** (`/support/access`), preventing disclosure of private account/billing details without identity verification.

### Notification Events Ready (`SUPPORT_NOTIFICATION_EVENTS`)
`ticket_created`, `support_replied`, `waiting_for_user`, `ticket_resolved`.

---

## 4. Help Center Escalation Consolidation

- `Help.jsx` hosts one `Contact Support` CTA (`/support/new`) + subtle `Send feedback` link (`/feedback`).
- `HelpArticle.jsx` hosts `Was this article helpful?` (`Yes`/`No` session state), `Found an error in this article?` (`Send feedback` with auto-populated source URL/title), and **at most one** `Contact Support` CTA (`/support/new`), avoiding duplicate buttons across troubleshooting sections.
