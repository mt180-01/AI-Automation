// ============================================================
// MOCK APIs — Simulates responses from Apollo, HubSpot,
// CreditSafe, CIN7, and Xero.
// Each function returns a Promise with realistic latency.
// ============================================================

const MockAPI = (() => {
  const delay = (ms) => new Promise(r => setTimeout(r, ms));
  const rand  = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const id    = (pre) => `${pre}-${Date.now().toString(36).toUpperCase()}-${rand(100,999)}`;

  // ---------- STEP 1: Lead Generation -----------------------

  // ---------- MOCK DATABASE ---------------------------------
  // Simulates Apollo's database of 250M+ contacts
  const DATABASE = {
    'Apex Trading Ltd': {
      contact: { name: 'James Thornton', title: 'Head of Procurement', email: 'j.thornton@apex-trading-ltd.co.uk', phone: '+44 20 7946 0958' },
      company: { revenue_gbp: 7400000, employees: 53, industry: 'Industrial Supplies', founded: 2012 }
    },
    'Global Logistics Corp': {
      contact: { name: 'Sarah Jenkins', title: 'Director of Operations', email: 's.jenkins@globallogistics.com', phone: '+44 20 8344 1234' },
      company: { revenue_gbp: 42000000, employees: 120, industry: 'Logistics', founded: 1998 }
    },
    'Swift Retail Solutions': {
      contact: { name: 'Mark Wu', title: 'Chief Financial Officer', email: 'm.wu@swiftretail.co.uk', phone: '+44 20 5566 7788' },
      company: { revenue_gbp: 1500000, employees: 12, industry: 'Retail Technology', founded: 2021 }
    }
  };

  // ---------- STEP 1: Lead Generation -----------------------

  async function apolloEnrich(companyName) {
    await delay(rand(600, 1200));

    // Check if company exists in our "database"
    const match = DATABASE[companyName];

    if (match) {
      return {
        contact: { ...match.contact, linkedin: `linkedin.com/in/${match.contact.name.toLowerCase().replace(' ', '-')}-${rand(1000,9999)}` },
        company: {
          name: companyName,
          domain: `${companyName.toLowerCase().replace(/\s+/g, '-')}.co.uk`,
          country: 'United Kingdom',
          ...match.company
        }
      };
    }

    // Fallback to random generation if not in database
    return {
      contact: {
        name: 'Alex Rivera',
        title: 'Senior Buyer',
        email: `a.rivera@${companyName.toLowerCase().replace(/\s+/g, '-')}.co.uk`,
        phone: `+44 20 ${rand(7000, 7999)} ${rand(1000, 9999)}`,
        linkedin: `linkedin.com/in/alex-rivera-${rand(1000,9999)}`
      },
      company: {
        name: companyName,
        domain: `${companyName.toLowerCase().replace(/\s+/g, '-')}.co.uk`,
        industry: 'General Trading',
        employees: rand(18, 250),
        revenue_gbp: rand(3, 15) * 1e6,
        country: 'United Kingdom',
        founded: rand(2005, 2019)
      }
    };
  }

  async function hubspotCreateDeal(enrichedData) {
    await delay(rand(400, 900));
    const now = new Date();
    const meetDate = new Date(now.getTime() + 2 * 86400000);
    return {
      deal_id: id('HS-DEAL'),
      pipeline: 'trade-finance',
      stage: 'qualified',
      amount_gbp: 12000,
      contact_email: enrichedData.contact.email,
      meeting_time: meetDate.toLocaleDateString('en-GB') + ', ' +
                    now.toLocaleTimeString('en-GB', { hour12: false }),
      created_at: now.toISOString()
    };
  }

  // ---------- STEP 2: Underwriting --------------------------

  async function creditCheck(companyName) {
    await delay(rand(800, 1500));
    const score = rand(55, 92);
    const band  = score >= 75 ? 'LOW' : score >= 55 ? 'MEDIUM' : 'HIGH';
    return {
      company: companyName,
      credit_score: score,
      risk_band: band,
      credit_limit_gbp: score >= 75 ? 75000 : score >= 55 ? 40000 : 15000,
      financials: {
        annual_revenue_gbp: rand(3, 15) * 1e6,
        net_profit_margin: (rand(5, 20) / 100).toFixed(2),
        days_sales_outstanding: rand(25, 75),
        current_ratio: (rand(12, 30) / 10).toFixed(1)
      },
      companies_house: {
        number: `0${rand(1000000, 9999999)}`,
        status: 'Active',
        incorporation_date: `${rand(2005, 2019)}-${String(rand(1,12)).padStart(2,'0')}-01`
      },
      checked_at: new Date().toISOString()
    };
  }

  // ---------- STEP 3: Invoice Creation ----------------------

  async function cin7CreateProduct(dealData) {
    await delay(rand(500, 1000));
    return {
      product_id: id('CIN7-PRD'),
      sku: `APEX-GOODS-${rand(1000, 9999)}`,
      name: `Trade Goods — ${dealData.company}`,
      category: 'Trade Finance Inventory',
      unit_price_gbp: 20,
      quantity: 500,
      warehouse: 'Tilbury-WH-01',
      status: 'Active',
      created_at: new Date().toISOString()
    };
  }

  async function xeroCreateInvoice(dealData, contact) {
    await delay(rand(500, 1000));
    return {
      invoice_id: id('XERO-INV'),
      invoice_number: `INV-${new Date().getFullYear()}-${rand(1000, 9999)}`,
      contact_name: contact.name,
      contact_email: contact.email,
      line_items: [
        { description: `Trade Goods — ${dealData.company}`, qty: 500, unit_price: 24, total: 12000 }
      ],
      subtotal_gbp: 12000,
      vat_gbp: 2400,
      total_gbp: 14400,
      due_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      status: 'AUTHORISED',
      currency: 'GBP',
      created_at: new Date().toISOString()
    };
  }

  return {
    apolloEnrich,
    hubspotCreateDeal,
    creditCheck,
    cin7CreateProduct,
    xeroCreateInvoice
  };
})();
