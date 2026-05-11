// ============================================================
// APP.JS — Orchestrator for the 3-step mini-agent
//
// Flow:
//   1. User clicks "Start New Deal" → enters company name
//   2. Lead Agent runs (Apollo enrich → HubSpot deal)
//   3. HUMAN CHECKPOINT: Review enriched lead → Approve/Reject
//   4. Underwriting Agent runs (CreditSafe credit check)
//   5. Invoice Agent runs (CIN7 product → Xero invoice)
//   6. Deal complete → confetti + banner
// ============================================================

const App = (() => {
  // ---- STATE -----------------------------------------------
  let state = {
    deal: null,
    enriched: null,
    credit: null,
  };
  let apiEntries = [];

  // ---- API INSPECTOR ---------------------------------------
  function addApiEntry(method, endpoint, data, latencyMs) {
    apiEntries.unshift({ method, endpoint, data, latencyMs, id: Date.now() });
    renderApiInspector();
    const badge = document.getElementById('api-count-badge');
    if (badge) badge.textContent = apiEntries.length + ' call' + (apiEntries.length !== 1 ? 's' : '');
  }

  function renderApiInspector() {
    const list = document.getElementById('api-inspector-list');
    if (!list) return;
    const entry = apiEntries[0];
    const methodClass = entry.method === 'GET' ? 'method-GET' : 'method-POST';
    const json = syntaxHighlight(JSON.stringify(entry.data, null, 2));

    const row = document.createElement('div');
    row.className = 'api-row';
    row.innerHTML = `
      <span class="api-method ${methodClass}">${entry.method}</span>
      <span class="api-endpoint truncate">${entry.endpoint}</span>
      <span class="api-status">200</span>
      <span class="api-latency">${entry.latencyMs}ms</span>`;
    row.onclick = () => {
      const body = row.nextElementSibling;
      if (body && body.classList.contains('api-body')) {
        body.classList.toggle('show');
        row.classList.toggle('expanded');
      }
    };

    const body = document.createElement('div');
    body.className = 'api-body';
    body.innerHTML = `<div class="api-json">${json}</div>`;

    list.insertBefore(body, list.firstChild);
    list.insertBefore(row, body);

    // Remove placeholder text
    const placeholder = list.querySelector('[data-placeholder]');
    if (placeholder) placeholder.remove();
  }

  function syntaxHighlight(json) {
    return json
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"([\w_]+)":/g, '<span class="json-key">"$1"</span>:')
      .replace(/: "(.*?)"/g, ': <span class="json-str">"$1"</span>')
      .replace(/: (\d+\.?\d*)/g, ': <span class="json-num">$1</span>')
      .replace(/: (true|false|null)/g, ': <span class="json-bool">$1</span>');
  }

  // ---- PIPELINE --------------------------------------------
  const STAGES = ['lead', 'qualified', 'underwriting', 'invoiced'];

  function updateDealStage(stage) {
    if (!state.deal) return;
    const targetCol = document.querySelector(`.col-${stage} .pipeline-cards`);
    const dealCard = document.getElementById('active-deal-card');
    if (targetCol && dealCard) {
      // Remove from current column
      document.querySelectorAll('.pipeline-cards').forEach(col => {
        if (col.contains(dealCard)) col.removeChild(dealCard);
      });
      targetCol.appendChild(dealCard);
      // Update agent tag
      const agentNames = { lead:'Lead', qualified:'Lead', underwriting:'Underwriting', invoiced:'Invoice' };
      const tagEl = dealCard.querySelector('.deal-agent-tag');
      if (tagEl) tagEl.textContent = agentNames[stage] || stage;
    }
    updateColumnCounts();
  }

  function updateColumnCounts() {
    STAGES.forEach(stage => {
      const col = document.querySelector(`.col-${stage}`);
      if (!col) return;
      const count = col.querySelectorAll('.deal-card').length;
      const countEl = col.querySelector('.pipeline-col-count');
      if (countEl) countEl.textContent = count;
    });
  }

  function updateDealCard(data) {
    const card = document.getElementById('active-deal-card');
    if (!card) return;

    // Update Risk Badge
    if (data.riskScore !== undefined) {
      const badge = card.querySelector('.deal-risk-badge');
      if (badge) {
        badge.textContent = data.riskScore;
        const cls = data.riskBand === 'LOW' ? 'badge-success' : data.riskBand === 'MEDIUM' ? 'badge-warning' : 'badge-danger';
        badge.className = `deal-risk-badge badge ${cls}`;
        badge.style.display = 'inline-flex'; // Ensure it's visible
      }
    }

    // Update Detailed Financials on the card
    if (data.financials) {
      const rev = (data.financials.annual_revenue_gbp / 1e6).toFixed(1);
      const profit = (data.financials.net_profit_margin * 100).toFixed(0);
      
      const statsHtml = `
        <div class="deal-stats-grid">
          <div class="deal-stat"><span>REV</span><strong>£${rev}M</strong></div>
          <div class="deal-stat"><span>PRFT</span><strong>${profit}%</strong></div>
        </div>
        <div class="deal-reg-status">
          <span class="dot ${data.regStatus === 'Active' ? 'success' : 'warn'}"></span>
          Companies House: ${data.regStatus}
        </div>
      `;
      
      // Append or replace stats container
      let statsContainer = card.querySelector('.deal-detailed-stats');
      if (!statsContainer) {
        statsContainer = document.createElement('div');
        statsContainer.className = 'deal-detailed-stats';
        card.insertBefore(statsContainer, card.querySelector('.deal-agent-tag'));
      }
      statsContainer.innerHTML = statsHtml;
    }
  }

  function createDealCard(company) {
    const color = '#00d4ff';
    const initial = company.substring(0, 2).toUpperCase();
    const card = document.createElement('div');
    card.className = 'deal-card active-deal';
    card.id = 'active-deal-card';
    card.innerHTML = `
      <div class="deal-avatar" style="background:${color}22;color:${color}">${initial}</div>
      <div class="deal-company">${company}</div>
      <div class="deal-value">Buy £10,000 → Sell £12,000</div>
      <span class="deal-agent-tag">Lead</span>
      <span class="deal-risk-badge badge badge-dim">—</span>`;
    return card;
  }

  // ---- STEP TRACKER ----------------------------------------
  function setStep(n, status) {
    // status: 'active' | 'done'
    const pill = document.getElementById(`step-${n}`);
    if (pill) pill.className = `step-pill ${status}`;
    // Mark connectors before this step as done
    if (status === 'done' || status === 'active') {
      const connector = document.getElementById(`conn-${n-1}`);
      if (connector) connector.className = 'step-connector done';
    }
  }

  // ---- DEAL COMPLETE ---------------------------------------
  function onDealComplete() {
    const banner = document.getElementById('complete-banner');
    if (banner) { banner.classList.add('show'); setTimeout(() => banner.classList.remove('show'), 6000); }
    launchConfetti();
    const btn = document.getElementById('btn-start-deal');
    if (btn) { btn.textContent = '▶ New Deal'; btn.disabled = false; }
  }

  function launchConfetti() {
    const colors = ['#00d4ff','#10b981','#f59e0b','#8b5cf6','#ef4444','#fff'];
    for (let i = 0; i < 60; i++) {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'confetti-piece';
        el.style.cssText = `
          left:${Math.random()*100}vw;top:-10px;
          background:${colors[Math.floor(Math.random()*colors.length)]};
          width:${Math.random()*10+6}px;height:${Math.random()*10+6}px;
          border-radius:${Math.random()>0.5?'50%':'2px'};
          animation-duration:${Math.random()*1.5+1.5}s;
          animation-delay:${Math.random()*0.5}s;`;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 3000);
      }, i * 30);
    }
  }

  // ---- HUMAN CHECKPOINT MODAL ------------------------------
  function showModal(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return Promise.resolve(false);
    overlay.classList.add('open');
    overlay.style.visibility = 'visible';
    overlay.style.opacity = '1';
    overlay.style.pointerEvents = 'all';
    return new Promise(resolve => {
      const handler = (e) => {
        if (e.target.classList.contains('btn-modal-approve')) {
          cleanup(); resolve(true);
        } else if (e.target.classList.contains('btn-modal-reject')) {
          cleanup(); resolve(false);
        }
      };
      const cleanup = () => {
        overlay.removeEventListener('click', handler);
        overlay.classList.remove('open');
        overlay.style.visibility = '';
        overlay.style.opacity = '';
        overlay.style.pointerEvents = '';
      };
      overlay.addEventListener('click', handler);
    });
  }

  function populateMeetingModal(enriched, hubspotDeal) {
    const m = document.getElementById('modal-meeting');
    if (!m) return;
    const set = (sel, val) => { const el = m.querySelector(sel); if (el) el.textContent = val; };
    set('#m-contact', enriched.contact.name);
    set('#m-title', enriched.contact.title);
    set('#m-email', enriched.contact.email);
    set('#m-company', enriched.company.name);
    set('#m-revenue', '£' + (enriched.company.revenue_gbp / 1e6).toFixed(1) + 'M');
    set('#m-employees', enriched.company.employees);
    set('#m-meeting', hubspotDeal.meeting_time);
    set('#m-dealid', hubspotDeal.deal_id);

    // Preliminary Risk Calculation
    const revenue = enriched.company.revenue_gbp;
    const risk = revenue > 10000000 ? 'LOW' : revenue > 2000000 ? 'MEDIUM' : 'HIGH';
    const riskEl = m.querySelector('#m-riskband');
    if (riskEl) {
      riskEl.textContent = risk;
      riskEl.className = 'modal-data-value ' + (risk === 'LOW' ? 'success' : risk === 'MEDIUM' ? 'warning' : 'danger');
    }
  }

  // ---- START MODAL -----------------------------------------
  function showStartModal() {
    const m = document.getElementById('start-modal');
    if (!m) return;
    m.classList.add('open');
    m.style.visibility = 'visible';
    m.style.opacity = '1';
    m.style.pointerEvents = 'all';
    document.getElementById('deal-company-input')?.focus();
  }

  function hideStartModal() {
    const m = document.getElementById('start-modal');
    if (!m) return;
    m.classList.remove('open');
    m.style.visibility = '';
    m.style.opacity = '';
    m.style.pointerEvents = '';
  }

  // ---- MAIN FLOW -------------------------------------------
  async function startDeal(company) {
    if (!company) return;
    state.deal = { company };

    const btn = document.getElementById('btn-start-deal');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Running…'; }

    // Place deal card in lead column
    const leadCards = document.querySelector('.col-lead .pipeline-cards');
    if (leadCards) leadCards.appendChild(createDealCard(company));
    updateColumnCounts();

    SupervisorAgent.setState('active');
    Supervisor.log('system', 'Supervisor', `🚀 New deal initiated: <span class="hl-accent">${company}</span>`);
    Supervisor.log('info', 'Supervisor', `3 agents standing by · 1 human checkpoint configured`);

    // ====== STEP 1: Lead Generation ======
    setStep(1, 'active');
    Supervisor.log('system', 'Supervisor', `▶ Step 1/3: <span class="hl-accent">Lead Generation</span>`);
    const { enriched, deal: hubspotDeal } = await LeadAgent.run(state.deal);
    state.enriched = enriched;
    setStep(1, 'done');

    // ====== HUMAN CHECKPOINT ======
    Supervisor.log('warn', 'Supervisor', `⚠ <span class="hl-warning">HUMAN CHECKPOINT</span> — Meeting approval required`);
    populateMeetingModal(enriched, hubspotDeal);
    const approved = await showModal('modal-meeting');
    if (!approved) {
      Supervisor.log('warn', 'Supervisor', `Deal <span class="hl-warning">rejected</span> at human checkpoint`);
      SupervisorAgent.setState('idle');
      if (btn) { btn.disabled = false; btn.textContent = '▶ Start New Deal'; }
      return;
    }
    Supervisor.log('success', 'Supervisor', `✅ Human approved — continuing automation`);

    // ====== STEP 2: Underwriting ======
    setStep(2, 'active');
    Supervisor.log('system', 'Supervisor', `▶ Step 2/3: <span class="hl-accent">Credit Underwriting</span>`);
    state.credit = await UnderwritingAgent.run(state.deal);
    setStep(2, 'done');

    // ====== STEP 3: Invoice Creation ======
    setStep(3, 'active');
    Supervisor.log('system', 'Supervisor', `▶ Step 3/3: <span class="hl-accent">Invoice Creation</span>`);
    await InvoiceAgent.run(state.deal, enriched.contact);
    setStep(3, 'done');

    // ====== COMPLETE ======
    SupervisorAgent.setState('complete');
    Supervisor.log('success', 'Supervisor', `🎉 <span class="hl-success">All 3 steps COMPLETE</span> — Lead enriched, credit approved, invoice created.`);
    Supervisor.log('info', 'Supervisor', `Human actions: 1 of 3 steps · ${apiEntries.length} API calls made`);
    onDealComplete();
  }

  // ---- INIT ------------------------------------------------
  function init() {
    // Welcome overlay dismiss
    document.getElementById('btn-welcome-start')?.addEventListener('click', () => {
      const overlay = document.getElementById('welcome-overlay');
      if (overlay) {
        overlay.classList.add('hidden');
        setTimeout(() => overlay.remove(), 600);
      }
    });

    // Start deal button
    document.getElementById('btn-start-deal')?.addEventListener('click', showStartModal);

    // Start modal submit
    document.getElementById('btn-deal-submit')?.addEventListener('click', () => {
      const company = document.getElementById('deal-company-input')?.value?.trim();
      if (!company) return;
      hideStartModal();
      startDeal(company);
    });
    document.getElementById('deal-company-input')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-deal-submit')?.click();
    });
    document.getElementById('btn-deal-cancel')?.addEventListener('click', hideStartModal);

    updateColumnCounts();

    // Boot log
    setTimeout(() => {
      Supervisor.log('system', 'Supervisor', `TradeFlow AI <span class="hl-accent">v1.0</span> — Mini-Agent Demo online`);
      Supervisor.log('info', 'Supervisor', `3 agents initialised · Awaiting deal input`);
      Supervisor.log('info', 'Lead Agent', `Apollo + HubSpot connected`);
      Supervisor.log('info', 'Underwriting', `CreditSafe + Companies House connected`);
      Supervisor.log('info', 'Invoice', `CIN7 + Xero connected`);
    }, 400);
  }

  return {
    init, addApiEntry, updateDealStage, updateDealCard, onDealComplete
  };
})();

document.addEventListener('DOMContentLoaded', App.init);
