# TradeFlow AI — Multi-Step Mini-Agent Demo

> **Assignment Option 9: Multi-step mini-agent (2-3 steps combined)**

---

## What This Is

This is a browser-based demo of a **multi-step AI agent** that automates trade finance operations. It chains **3 specialised agents** into a sequential pipeline, where each agent completes its task and hands off to the next. There is **1 human checkpoint** between Step 1 and Step 2 where the user must approve the lead before automation continues.

**The 3 steps combined are:**

| Step | Agent | What It Automates | API Tools Used |
|------|-------|-------------------|----------------|
| **Step 1** | Lead Generation Agent | Finds a contact at the company, enriches their data, creates a CRM deal, and books a meeting | **Apollo** (lead enrichment) + **HubSpot** (CRM deal creation) |
| **Step 2** | Underwriting Agent | Pulls the company's financial data, checks Companies House registration, calculates a credit score, and sets a credit limit | **CreditSafe** (financials + credit score) + **Companies House** (registration check) |
| **Step 3** | Invoice Agent | Creates a product record in the inventory system and generates a Xero-ready sales invoice with line items, VAT, and due date | **CIN7** (inventory/product record) + **Xero** (accounting invoice) |

---

## How to Run

```
1. Open index.html in any modern browser (Chrome, Firefox, Safari, Edge)
2. That's it — no server, no npm install, no API keys needed
```

All API calls are **simulated with mock functions** that return realistic JSON responses with randomised latency (500–1500ms per call) to mimic real HTTP requests.

---

## Step-by-Step Demo Guide

### Step 0: Welcome Screen

When you open `index.html`, you'll see a **welcome overlay** that explains:
- This is Assignment Option 9: Multi-step mini-agent
- The 3 steps: Lead Generation → Credit Underwriting → Invoice Creation
- Click **"▶ Enter Dashboard"** to proceed

### Step 1: Start a Deal

1. Click the **"▶ Start New Deal"** button (top-right, teal button)
2. A modal appears — type a company name (e.g. **"Apex Trading Ltd"**)
3. Click **"▶ Launch Agents"**

**What happens automatically:**
- A deal card appears in the "Lead" column of the pipeline
- The **Lead Generation Agent** activates (left sidebar turns blue)
- It calls the **Apollo API** to find a contact at that company
- It calls the **HubSpot API** to create a CRM deal and book a meeting
- Both API calls appear in the **API Inspector** panel (bottom centre)
- All actions are logged in the **Supervisor Log** (right panel)
- The deal card moves from "Lead" to "Qualified"
- The step tracker shows Step 1 as complete (green)

### Step 2: Human Checkpoint

After Step 1 completes, a **modal dialog** appears:

- Title: **"Customer Meeting Approval"**
- Shows all the enriched data: contact name, title, email, company, revenue, employee count, meeting date, deal ID
- You must choose:
  - **"✓ Approve"** → continues to Step 2 automatically
  - **"✕ Reject"** → stops the pipeline

**This is the ONLY manual step.** Everything else is fully automated.

### Step 3: Underwriting (Automatic)

After you approve, the **Underwriting Agent** activates:

- Calls the **CreditSafe API** to pull financial data
- Checks **Companies House** registration status
- Calculates a credit score (0–100) and risk band (LOW/MEDIUM/HIGH)
- Sets a credit limit based on the score
- The deal card moves to "Underwritten" column
- A risk badge appears on the deal card (green/yellow/red)
- The step tracker shows Step 2 as complete

### Step 4: Invoice Creation (Automatic)

Immediately after, the **Invoice Agent** activates:

- Calls the **CIN7 API** to create a product record (SKU, quantity, warehouse)
- Calls the **Xero API** to create a sales invoice (line items, subtotal, VAT, total, due date)
- The deal card moves to "Invoiced ✓" column
- The step tracker shows Step 3 as complete

### Step 5: Celebration

When all 3 steps complete:
- **Confetti animation** fills the screen
- A **"All 3 Steps Complete!"** banner appears
- The supervisor log shows the final summary
- The button resets to "▶ New Deal" so you can run it again

---

## What the UI Shows

| Panel | Location | What It Displays |
|-------|----------|-----------------|
| **Nav Bar** | Top | Agent count (3), API calls (5), human steps (1), system status |
| **Agent Cards** | Left sidebar | Each of the 3 agents with real-time status: Idle → Running → Complete, progress bars |
| **Deal Pipeline** | Centre top | 4-stage Kanban board: Lead → Qualified → Underwritten → Invoiced. Deal card moves automatically. |
| **Step Tracker** | Centre, above pipeline | Numbered pills (1, 2, 3) showing which step is currently active/complete |
| **API Inspector** | Centre bottom | Every API call: method (GET/POST), endpoint, HTTP status (200), latency. Click any row to expand the full JSON response. |
| **Supervisor Log** | Right panel | Timestamped, colour-coded log of every action taken by every agent |

---

## File Structure

```
AI-Automation/
├── index.html          # Single-page dashboard with welcome overlay + modals
├── css/
│   ├── main.css        # Design system: colours, typography, layout grid, buttons
│   └── agents.css      # Components: agent cards, pipeline, modals, step tracker
├── js/
│   ├── mock-apis.js    # 5 mock API functions (Apollo, HubSpot, CreditSafe, CIN7, Xero)
│   ├── agents.js       # 3 agent modules + supervisor (each agent calls mock APIs)
│   └── app.js          # Orchestrator: chains agents, manages UI, handles checkpoint
└── README.md           # This file
```

---

## Technical Details

- **No frameworks** — built with vanilla HTML, CSS, JavaScript (ES6+)
- **No server needed** — runs entirely in the browser from `file://`
- **No real API keys** — all external service calls are simulated with mock functions
- **Async/await** — each agent is an `async` function; the orchestrator `await`s each step sequentially
- **Promise-based checkpoint** — the human approval modal returns a `Promise` that only resolves when the user clicks Approve or Reject
- **5 simulated API endpoints:**
  - `GET /apollo/v1/people/match` — lead enrichment
  - `POST /hubspot/crm/v3/objects/deals` — CRM deal creation
  - `GET /creditsafe/v2/companies/search` — credit data
  - `POST /cin7/api/v2/Inventory` — product record
  - `POST /xero/api.xro/2.0/Invoices` — sales invoice
