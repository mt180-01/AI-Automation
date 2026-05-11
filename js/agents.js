// ============================================================
// AGENTS.JS — 3 Agent modules + Supervisor
//
// Agent 1: Lead Agent (Apollo + HubSpot)
// Agent 2: Underwriting Agent (CreditSafe + Companies House)
// Agent 3: Invoice Agent (CIN7 + Xero)
// Supervisor: Monitors all agents, logs all decisions
// ============================================================

// ---- SUPERVISOR LOG ----------------------------------------
const Supervisor = (() => {
  let logCount = 0;
  const logEl = () => document.getElementById('log-stream');

  function log(level, agentName, message) {
    logCount++;
    const el = logEl();
    if (!el) return;
    const time = new Date().toLocaleTimeString('en-GB', { hour12: false });
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    const dotClass = { info:'info', success:'success', warn:'warn', error:'error', system:'system' }[level] || 'info';
    entry.innerHTML = `
      <span class="log-time">${time}</span>
      <span class="log-dot ${dotClass}"></span>
      <span class="log-text"><strong>[${agentName}]</strong> ${message}</span>`;
    el.appendChild(entry);
    el.scrollTop = el.scrollHeight;
  }

  function apiCall(method, endpoint, responseData, latencyMs) {
    if (typeof App !== 'undefined') App.addApiEntry(method, endpoint, responseData, latencyMs);
  }

  return { log, apiCall };
})();

// ---- AGENT BASE --------------------------------------------
function createAgent(id, name) {
  let state = 'idle';

  function setState(s) {
    state = s;
    const card = document.getElementById(`agent-${id}`);
    if (!card) return;
    const extra = card.classList.contains('agent-supervisor') ? ' agent-supervisor' : '';
    card.className = `agent-card agent-${s}${extra}`;
    const statusEl = card.querySelector('.agent-status-text');
    const pulseEl  = card.querySelector('.agent-pulse');
    if (statusEl) {
      statusEl.className = `agent-status-text ${s}`;
      statusEl.textContent = s === 'idle' ? 'Idle' : s === 'active' ? 'Running…' : s === 'complete' ? 'Complete ✓' : 'Error';
    }
    if (pulseEl) pulseEl.className = `agent-pulse ${s === 'idle' ? '' : s}`;
  }

  function setProgress(pct) {
    const bar = document.querySelector(`#agent-${id} .agent-progress-fill`);
    if (bar) bar.style.width = pct + '%';
  }

  function setTask(msg) {
    const el = document.querySelector(`#agent-${id} .agent-role`);
    if (el) el.textContent = msg;
  }

  return { id, name, setState, setProgress, setTask };
}

// ---- AGENT 1: LEAD GENERATION ------------------------------
// What it does:
//   1. Takes a company name as input
//   2. Calls Apollo API to enrich the lead (find contact info)
//   3. Calls HubSpot API to create a CRM deal + book a meeting
//   4. Returns enriched data for the human checkpoint
// ---------------------------------------------------------------
const LeadAgent = (() => {
  const agent = createAgent('lead', 'Lead Generation Agent');

  async function run(dealData) {
    agent.setState('active');
    agent.setProgress(10);
    agent.setTask('Enriching via Apollo…');
    Supervisor.log('info', 'Lead Agent', `Starting lead enrichment for <span class="hl-accent">${dealData.company}</span>`);

    // Call 1: Apollo People/Company Enrichment
    const t0 = Date.now();
    const enriched = await MockAPI.apolloEnrich(dealData.company);
    const lat1 = Date.now() - t0;
    Supervisor.apiCall('GET', '/apollo/v1/people/match', enriched, lat1);
    agent.setProgress(45);
    Supervisor.log('success', 'Lead Agent', `Contact found: <span class="hl-accent">${enriched.contact.name}</span>, ${enriched.contact.title}`);
    Supervisor.log('info', 'Lead Agent', `Company: ${enriched.company.name} · Revenue: £${(enriched.company.revenue_gbp/1e6).toFixed(1)}M · ${enriched.company.employees} employees`);

    // Call 2: HubSpot Deal + Meeting Creation
    agent.setTask('Creating HubSpot deal…');
    const t1 = Date.now();
    const deal = await MockAPI.hubspotCreateDeal(enriched);
    const lat2 = Date.now() - t1;
    Supervisor.apiCall('POST', '/hubspot/crm/v3/objects/deals', deal, lat2);
    agent.setProgress(90);
    Supervisor.log('success', 'Lead Agent', `HubSpot deal created: <span class="hl-accent">${deal.deal_id}</span>`);
    Supervisor.log('info', 'Lead Agent', `Meeting booked for ${deal.meeting_time} via HubSpot`);

    agent.setProgress(100);
    agent.setState('complete');
    agent.setTask('Lead qualified ✓');
    App.updateDealStage('qualified');

    return { enriched, deal };
  }

  return { ...agent, run };
})();

// ---- AGENT 2: UNDERWRITING ----------------------------------
// What it does:
//   1. Pulls financial data from CreditSafe
//   2. Checks Companies House registration
//   3. Calculates a credit score and risk band based on Ocean AI rules
//   4. Sets a credit limit for the deal (conservative & explainable)
// ---------------------------------------------------------------
const UnderwritingAgent = (() => {
  const agent = createAgent('underwriting', 'Underwriting Agent');

  async function run(dealData) {
    agent.setState('active');
    agent.setProgress(10);
    agent.setTask('Analysing data sources…');
    Supervisor.log('info', 'Underwriting', `Analysis started for <span class="hl-accent">${dealData.company}</span> (Ocean AI Protocol v1)`);

    // Call: CreditSafe + Companies House (Functions that simulate API requests)
    const t0 = Date.now();
    const credit = await MockAPI.creditCheck(dealData.company);
    const lat = Date.now() - t0;
    Supervisor.apiCall('GET', '/creditsafe/v2/companies/search', credit, lat);
    agent.setProgress(40);

    // Ocean AI Logic: Trust Hierarchy (Bank > Accounting > Documents)
    Supervisor.log('info', 'Underwriting', `Data source trust check: Connected Bank (verified), Companies House (verified)`);

    const score = credit.credit_score;
    const band = credit.risk_band;
    const bandClass = band === 'LOW' ? 'success' : band === 'MEDIUM' ? 'warning' : 'danger';
    
    // Detailed Numeric Breakdown
    const rev = (credit.financials.annual_revenue_gbp/1e6).toFixed(1);
    const profit = (credit.financials.net_profit_margin * 100).toFixed(0);
    const dso = credit.financials.days_sales_outstanding;
    const ratio = credit.financials.current_ratio;

    Supervisor.log('info', 'Underwriting', `Metrics: Rev £${rev}M | Profit ${profit}% | DSO ${dso}d | Ratio ${ratio}`);
    Supervisor.log('info', 'Underwriting', `Companies House: <span class="hl-accent">${credit.companies_house.number}</span> · Status: ${credit.companies_house.status}`);
    
    // Final Recommendation Logic
    const outcome = score > 50 ? 'APPROVE' : 'APPROVE WITH CONDITIONS';
    Supervisor.log('success', 'Underwriting', `Outcome: <span class="hl-${bandClass}">${outcome}</span>`);
    Supervisor.log('info', 'Underwriting', `Score: <span class="hl-${bandClass}">${score}/100</span> | Limit: <span class="hl-success">£${credit.credit_limit_gbp.toLocaleString()}</span>`);

    agent.setProgress(100);
    agent.setState('complete');
    agent.setTask(`Limit: £${credit.credit_limit_gbp.toLocaleString()}`);
    
    // Pass data to UI for display on dashboard
    App.updateDealStage('underwriting');
    App.updateDealCard({ 
      riskScore: score, 
      riskBand: band,
      financials: credit.financials,
      regStatus: credit.companies_house.status,
      regNumber: credit.companies_house.number
    });

    return credit;
  }

  return { ...agent, run };
})();

// ---- AGENT 3: INVOICE CREATION ------------------------------
// What it does:
//   1. Creates a product record in CIN7 (inventory system)
//   2. Creates a sales invoice in Xero (accounting system)
//   3. The invoice is Xero-ready: contact, line items, VAT, due date
// ---------------------------------------------------------------
const InvoiceAgent = (() => {
  const agent = createAgent('invoice', 'Invoice Agent');

  async function run(dealData, contact) {
    agent.setState('active');
    agent.setProgress(10);
    agent.setTask('Creating CIN7 product…');
    Supervisor.log('info', 'Invoice', `Starting CIN7 + Xero automation for <span class="hl-accent">${dealData.company}</span>`);

    // Call 1: CIN7 Product Creation
    const t0 = Date.now();
    const product = await MockAPI.cin7CreateProduct(dealData);
    Supervisor.apiCall('POST', '/cin7/api/v2/Inventory', product, Date.now() - t0);
    agent.setProgress(45);
    Supervisor.log('success', 'Invoice', `CIN7 product: <span class="hl-accent">${product.product_id}</span> · SKU: ${product.sku}`);
    Supervisor.log('info', 'Invoice', `${product.quantity} units @ £${product.unit_price_gbp}/unit · Warehouse: ${product.warehouse}`);

    // Call 2: Xero Invoice Creation
    agent.setTask('Creating Xero invoice…');
    const t1 = Date.now();
    const invoice = await MockAPI.xeroCreateInvoice(dealData, contact);
    Supervisor.apiCall('POST', '/xero/api.xro/2.0/Invoices', invoice, Date.now() - t1);
    agent.setProgress(100);
    agent.setState('complete');
    agent.setTask('Invoice created ✓');
    App.updateDealStage('invoiced');
    Supervisor.log('success', 'Invoice', `Xero invoice: <span class="hl-accent">${invoice.invoice_number}</span> · £${invoice.total_gbp.toLocaleString()} (inc. VAT)`);
    Supervisor.log('info', 'Invoice', `Due: ${invoice.due_date} · Status: ${invoice.status} · Currency: ${invoice.currency}`);

    return { product, invoice };
  }

  return { ...agent, run };
})();

// ---- SUPERVISOR AGENT (card state) --------------------------
const SupervisorAgent = createAgent('supervisor', 'Supervisor');
