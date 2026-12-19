(() => {
  'use strict';

  /* ---------------------------------- helpers --------------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Math.max(0, Math.round(n || 0)));
  const pct = (n) => `${Math.round(n || 0)}%`;
  const num = (id) => Math.max(0, Number(document.getElementById(id)?.value) || 0);
  const val = (id) => document.getElementById(id)?.value?.trim() || '';
  const PRIORITY_RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 };

  const PROFILE_IDS = ['org_name', 'contact_name', 'contact_email', 'sector', 'employees', 'revenue', 'records', 'availability'];
  const HISTORY_IDS = ['prior_incident', 'ransomware_history', 'declined_claim', 'current_limit', 'policy_expiry'];
  const DECISION_IDS = ['decision', 'suggested_limit', 'suggested_retention', 'advisor_name', 'conditions', 'final_notes'];
  const WORKFLOW_IDS = ['wf-stage', 'review_quarterly', 'review_renewal', 'review_post', 'review_notes'];
  const COORDINATION_IDS = ['coord_next_meeting', 'coord_commander', 'coord_board', 'coord_legal', 'coord_technical', 'coord_insurance'];
  const IMPACT_IDS = ['imp_type', 'imp_records', 'imp_notif', 'imp_monitor', 'imp_monitor_pct', 'imp_downtime', 'imp_revenue', 'imp_margin', 'imp_ir', 'imp_legal', 'imp_reg', 'imp_ransom', 'imp_thirdparty', 'imp_limit', 'imp_retention'];

  function getFields(ids) {
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) out[id] = el.value;
    }
    return out;
  }
  function setFields(obj) {
    if (!obj || typeof obj !== 'object') return;
    for (const [id, value] of Object.entries(obj)) {
      const el = document.getElementById(id);
      if (el) el.value = value;
    }
  }

  /* ----------------------------------- data ----------------------------------- */
  const SECTIONS = [
    {
      id: 'identity', title: 'Identity & Access', weight: 1.3,
      description: 'Most incidents start with stolen credentials. Insurers treat identity as the primary attack surface.',
      questions: [
        { id: 'mfa', title: 'MFA enforced on email, remote access and admin accounts', weight: 3, critical: true, rationale: 'MFA is a baseline in almost every cyber underwriting questionnaire and a common exclusion trigger when absent.', remediation: 'Enforce MFA (phishing-resistant where possible) on email, VPN/ZTNA, admin consoles and internet-facing systems; remove legacy auth.' },
        { id: 'pam', title: 'Privileged access managed with least privilege', weight: 2, rationale: 'Excessive admin rights widen the blast radius of any compromise.', remediation: 'Introduce PAM or separate admin accounts, just-in-time access and quarterly access reviews.' },
        { id: 'joiner', title: 'Joiner / mover / leaver process removes access promptly', weight: 1.5, rationale: 'Stale accounts from departed staff are a frequent root cause in claims.', remediation: 'Automate deprovisioning within 24 hours and review dormant accounts monthly.' },
        { id: 'sso', title: 'SSO and a strong password policy in place', weight: 1, rationale: 'Centralised authentication reduces credential sprawl and is easy to evidence.', remediation: 'Roll out SSO for business apps and a modern password policy with breach checks.' },
        { id: 'admin_sep', title: 'Admin accounts separated from day-to-day accounts', weight: 1.5, rationale: 'Admins browsing and reading email as admin is a common path to full compromise.', remediation: 'Use dedicated admin accounts and privileged access workstations for administrative tasks.' },
      ],
    },
    {
      id: 'endpoint', title: 'Endpoint & Vulnerability Management', weight: 1.1,
      description: 'Unpatched, unmonitored endpoints are the entry point for ransomware.',
      questions: [
        { id: 'edr', title: 'EDR / antivirus deployed on all endpoints and servers', weight: 3, critical: true, rationale: 'Insurers increasingly require EDR and ask for coverage evidence at renewal.', remediation: 'Deploy EDR with central management, alerting and full coverage reporting.' },
        { id: 'patching', title: 'Critical patches applied within 30 days', weight: 2, rationale: 'Exploited known vulnerabilities are a leading cause of loss.', remediation: 'Set a patch SLA (critical 14-30 days), track exceptions and report compliance monthly.' },
        { id: 'inventory', title: 'Complete hardware and software asset inventory', weight: 1.5, rationale: 'You cannot protect or evidence what you do not know you run.', remediation: 'Maintain an automated asset inventory including shadow IT and unmanaged devices.' },
        { id: 'pentest', title: 'Penetration test in the last 12 months', weight: 2, rationale: 'Underwriters often ask for the latest independent test and remediation evidence.', remediation: 'Commission at least an annual external and internal penetration test; track findings to closure.' },
        { id: 'vuln_scan', title: 'Regular vulnerability scanning with tracking', weight: 1.5, rationale: 'Shows a repeatable process rather than a one-off effort.', remediation: 'Scan continuously or at least monthly, triage findings and keep remediation records.' },
      ],
    },
    {
      id: 'backup', title: 'Backup & Recovery', weight: 1.4,
      description: 'Ransomware claims are decided by whether you can recover without paying.',
      questions: [
        { id: 'backup_cover', title: 'Backups cover all critical data and systems', weight: 3, critical: true, rationale: 'Backup coverage is a standard underwriting condition for ransomware cover.', remediation: 'Define critical systems with the business and back them all up on a documented schedule.' },
        { id: 'backup_isolated', title: 'Backups are immutable, offline or isolated', weight: 3, critical: true, rationale: 'Attackers target connected backups first; isolation is the control that saves the claim.', remediation: 'Keep an immutable or offline copy, separate credentials and network access for backup systems.' },
        { id: 'restore_test', title: 'Restore tested in the last 12 months', weight: 2.5, rationale: 'Untested backups are a common reason insurers see slow, expensive recoveries.', remediation: 'Run documented restore tests and keep the results as evidence.' },
        { id: 'rto', title: 'RTO / RPO defined and documented', weight: 1.5, rationale: 'Shows the business interruption exposure is understood.', remediation: 'Agree recovery objectives per system with business owners and test against them.' },
        { id: 'backup_321', title: '3-2-1 copies including an offsite copy', weight: 1.5, rationale: 'Reduces single-site loss from fire, theft or ransomware.', remediation: 'Maintain at least three copies, two media and one offsite or in another region.' },
      ],
    },
    {
      id: 'detection', title: 'Monitoring, Detection & Response', weight: 1.2,
      description: 'How fast you see and stop an incident drives both loss size and insurability.',
      questions: [
        { id: 'logging', title: 'Centralised logging across key systems', weight: 2, rationale: 'Without logs there is no investigation, no claim evidence and no root cause.', remediation: 'Centralise security logs with access control and alerting on high-value events.' },
        { id: 'soc', title: '24/7 monitoring (SOC / MDR)', weight: 2, rationale: 'Many insurers ask who monitors alerts and how fast they respond.', remediation: 'Engage an MDR/SOC provider or staff coverage; define response SLAs.' },
        { id: 'retention', title: 'Log retention of at least 90 days', weight: 1.5, rationale: 'Intrusions are often discovered late; short retention loses the evidence.', remediation: 'Set retention to 90-365 days based on cost and regulatory needs.' },
        { id: 'ir_plan', title: 'Documented incident response plan', weight: 2, rationale: 'A tested plan reduces claim cost and demonstrates readiness.', remediation: 'Write an IR plan with roles, contacts, decision rights and insurer notice steps.' },
        { id: 'ir_test', title: 'IR plan tested (tabletop) in the last 12 months', weight: 2, rationale: 'Underwriters increasingly ask when it was last exercised.', remediation: 'Run an annual tabletop including legal, board and technical leads; record lessons.' },
        { id: 'ir_retainer', title: 'Forensics / IR retainer in place', weight: 1.5, rationale: 'Fast expert response limits loss and supports the claim.', remediation: 'Retain an IR firm (or use the insurer panel) and pre-agree engagement terms.' },
      ],
    },
    {
      id: 'network', title: 'Network & Email Security', weight: 1.0,
      description: 'Phishing and flat networks turn one click into a whole-company event.',
      questions: [
        { id: 'segmentation', title: 'Network segmentation between critical systems', weight: 2, rationale: 'Segmentation limits lateral movement and ransomware spread.', remediation: 'Segment crown-jewel systems, OT/IT boundaries and guest networks; restrict east-west traffic.' },
        { id: 'email_filter', title: 'Email filtering and anti-phishing controls', weight: 2, rationale: 'Email remains the top initial access vector.', remediation: 'Enable DMARC, SPF and DKIM, plus attachment/link sandboxing and impersonation protection.' },
        { id: 'awareness', title: 'Security awareness training and phishing simulation', weight: 1.5, rationale: 'Evidence of a trained workforce is asked about in most questionnaires.', remediation: 'Run quarterly simulations with targeted training for repeat clickers.' },
        { id: 'ztna', title: 'Secure remote access (VPN / ZTNA) with MFA', weight: 2, rationale: 'Exposed remote access is a favourite entry point.', remediation: 'Patch remote access, enforce MFA and retire end-of-life VPN appliances.' },
        { id: 'perimeter', title: 'Firewall / IDS-IPS at the perimeter', weight: 1, rationale: 'Basic boundary control expected in any assessment.', remediation: 'Maintain supported perimeter controls with reviewed rule sets.' },
      ],
    },
    {
      id: 'data', title: 'Data Protection', weight: 1.0,
      description: 'Encryption and access control reduce breach impact and notification exposure.',
      questions: [
        { id: 'enc_rest', title: 'Encryption at rest for sensitive data', weight: 2, rationale: 'Encrypted data can reduce claim severity and notification duties in some regimes.', remediation: 'Encrypt databases, backups and endpoints; manage keys separately from data.' },
        { id: 'enc_transit', title: 'Encryption in transit (TLS) everywhere', weight: 2, rationale: 'Baseline expectation and easy to evidence.', remediation: 'Enforce TLS, remove weak protocols and monitor certificate expiry.' },
        { id: 'classification', title: 'Data classification and DLP', weight: 1, rationale: 'Shows you know where sensitive data lives.', remediation: 'Classify data, apply handling rules and pilot DLP on the highest-risk stores.' },
        { id: 'disposal', title: 'Secure disposal of media and devices', weight: 1, rationale: 'Breaches also come from decommissioned assets.', remediation: 'Use certified wiping or destruction and keep certificates of disposal.' },
        { id: 'data_access_log', title: 'Access logging to sensitive data', weight: 1.5, rationale: 'Needed to scope a breach and prove controls.', remediation: 'Log and alert on access to sensitive repositories with review of privileged access.' },
      ],
    },
    {
      id: 'vendor', title: 'Third-Party & Supply Chain', weight: 0.9,
      description: 'A large share of breaches originate with a vendor or managed service provider.',
      questions: [
        { id: 'vendor_inventory', title: 'Vendor inventory and risk assessments', weight: 2, rationale: 'Underwriters ask which third parties can access your data and how they are assessed.', remediation: 'Maintain a vendor register with data access, criticality and security ratings.' },
        { id: 'vendor_contracts', title: 'Security and breach-notification clauses in contracts', weight: 1.5, rationale: 'Contracts determine who pays and who must tell you when a vendor is breached.', remediation: 'Add security requirements, notification timelines and audit rights at renewal.' },
        { id: 'vendor_review', title: 'Critical vendors reviewed annually', weight: 1.5, rationale: 'Evidence of ongoing oversight, not a one-time questionnaire.', remediation: 'Review SOC 2 / ISO evidence or send targeted questionnaires annually.' },
        { id: 'msp', title: 'MSP / outsourced admin access controlled', weight: 1, rationale: 'Managed providers are a high-value path into many organisations.', remediation: 'Require MFA, least privilege, logging and a contract with clear incident duties for MSP access.' },
      ],
    },
    {
      id: 'governance', title: 'Governance, People & Compliance', weight: 1.1,
      description: 'Underwriters price evidence that someone owns the risk.',
      questions: [
        { id: 'policies', title: 'Written security policies reviewed annually', weight: 1.5, rationale: 'Basic evidence of governance and expected at every size.', remediation: 'Adopt a small policy set (acceptable use, access, backup, IR, vendor), approve annually.' },
        { id: 'board', title: 'Executive / board oversight of cyber risk', weight: 1.5, rationale: 'Board engagement correlates with program maturity and is increasingly asked.', remediation: 'Add cyber risk to board minutes with an owner, risk appetite and regular reporting.' },
        { id: 'training', title: 'Role-based security training', weight: 1.5, rationale: 'Demonstrates people controls beyond phishing awareness.', remediation: 'Train developers, admins and finance on their specific risks annually.' },
        { id: 'certs', title: 'Certification (ISO 27001 / SOC 2)', weight: 1, rationale: 'Independent evidence reduces underwriting friction.', remediation: 'Start with a gap assessment; pursue ISO 27001 or SOC 2 as the business requires.' },
        { id: 'regulation', title: 'Regulatory obligations mapped (NIS2, GDPR, local DP law)', weight: 1, rationale: 'Shows notification and compliance exposure is understood.', remediation: 'Map duties (e.g. GDPR 72h, NIS2, Uganda DPPA, Kenya DPA) to owners and procedures.' },
      ],
    },
  ];

  const TRANSFER_ROWS = [
    { id: 'ransom', exposure: 'Ransomware encryption, extortion & IR costs', line: 'Cyber first-party (extortion, incident response)', starter: 'partial' },
    { id: 'bi', exposure: 'Business interruption / downtime', line: 'Cyber first-party (business interruption)', starter: 'partial' },
    { id: 'breach_response', exposure: 'Breach response: forensics, notification, monitoring', line: 'Cyber first-party', starter: 'transferable' },
    { id: 'third_party_liability', exposure: 'Third-party liability from a breach', line: 'Cyber third-party liability', starter: 'transferable' },
    { id: 'legal_defense', exposure: 'Legal defence & regulator investigation', line: 'Cyber third-party / D&O', starter: 'transferable' },
    { id: 'fines', exposure: 'Regulatory fines & penalties', line: 'Limited or uninsurable where unlawful', starter: 'retained' },
    { id: 'bec', exposure: 'BEC / funds-transfer fraud', line: 'Crime or social-engineering endorsement', starter: 'partial' },
    { id: 'social_eng', exposure: 'Social engineering without funds loss', line: 'Cyber crime endorsement', starter: 'partial' },
    { id: 'dno', exposure: 'Board / shareholder oversight claims', line: 'D&O', starter: 'transferable' },
    { id: 'reputation', exposure: 'Reputational damage & customer loss', line: 'Not insurable', starter: 'retained' },
    { id: 'cloud', exposure: 'Cloud-provider outage (contingent BI)', line: 'Cyber dependent business interruption', starter: 'partial' },
    { id: 'supply_chain', exposure: 'Supply-chain compromise', line: 'Cyber plus contractual indemnities', starter: 'partial' },
    { id: 'insider', exposure: 'Insider misuse or theft', line: 'Cyber / crime', starter: 'partial' },
    { id: 'device', exposure: 'Lost or stolen device', line: 'Cyber / property', starter: 'partial' },
    { id: 'key_person', exposure: 'Key person / skills loss', line: 'Not insurable', starter: 'retained' },
    { id: 'contractual', exposure: 'Contractual penalties / SLA credits', line: 'Usually retained; check indemnities', starter: 'retained' },
  ];

  const INCIDENT_TYPES = [
    { id: 'ransomware', label: 'Ransomware' },
    { id: 'breach', label: 'Data breach' },
    { id: 'bec', label: 'BEC / funds transfer' },
    { id: 'thirdparty', label: 'Third-party / supply chain' },
    { id: 'ddos', label: 'DDoS / outage' },
    { id: 'insider', label: 'Insider misuse' },
    { id: 'device', label: 'Lost / stolen device' },
    { id: 'cloud', label: 'Cloud misconfiguration' },
    { id: 'extortion', label: 'Extortion (no encryption)' },
  ];

  const TYPE_STEPS = {
    ransomware: [
      { id: 'r1', text: 'Isolate affected hosts. Capture memory evidence before shutdown where feasible.', owner: 'Technical' },
      { id: 'r2', text: 'Verify immutable/offline backups and estimate restore time before any payment discussion.', owner: 'Technical' },
      { id: 'r3', text: 'Engage sanctions screening, counsel and the insurer before any ransom negotiation.', owner: 'Legal' },
      { id: 'r4', text: 'Report to the national CERT / police where required.', owner: 'Legal' },
    ],
    breach: [
      { id: 'b1', text: 'Scope the data: categories, record counts, systems and jurisdictions affected.', owner: 'Technical' },
      { id: 'b2', text: 'Engage forensics and outside counsel; direct the work under privilege where possible.', owner: 'Legal' },
      { id: 'b3', text: 'Draft notification letters and a call-centre script with legal and comms.', owner: 'Legal' },
    ],
    bec: [
      { id: 'f1', text: 'Call the bank immediately to stop or recall transfers and preserve transaction records.', owner: 'Finance' },
      { id: 'f2', text: 'Reset the affected mailbox: password, MFA, sessions, inbox rules and forwarding.', owner: 'Technical' },
      { id: 'f3', text: 'Check other mailboxes for the same rules and review 30 days of sent items.', owner: 'Technical' },
    ],
    thirdparty: [
      { id: 't1', text: 'List services and data shared with the vendor; identify your exposure.', owner: 'Technical' },
      { id: 't2', text: 'Request the vendor incident report, timeline and affected-customer list in writing.', owner: 'Legal' },
      { id: 't3', text: 'Check the contract: notification duties, audit rights and liability caps.', owner: 'Legal' },
    ],
    ddos: [
      { id: 'd1', text: 'Engage DDoS mitigation/scrubbing and validate failover and rate limits.', owner: 'Technical' },
      { id: 'd2', text: 'Contact the upstream ISP and hosting provider; keep customers informed.', owner: 'Comms' },
    ],
    insider: [
      { id: 'i1', text: 'Involve HR and legal early; restrict access quietly and preserve evidence lawfully.', owner: 'Legal' },
      { id: 'i2', text: 'Review access logs and data movement before confronting the individual.', owner: 'Technical' },
    ],
    device: [
      { id: 'v1', text: 'Remote wipe and revoke tokens/sessions; change the user\u2019s passwords.', owner: 'Technical' },
      { id: 'v2', text: 'Assess what data was on the device and whether full-disk encryption was enabled.', owner: 'Technical' },
    ],
    cloud: [
      { id: 'c1', text: 'Rotate exposed keys and review IAM changes and public bucket policies.', owner: 'Technical' },
      { id: 'c2', text: 'Check billing and logs for other activity from the same credentials.', owner: 'Technical' },
    ],
    extortion: [
      { id: 'e1', text: 'Do not respond or pay. Involve counsel, insurer and sanctions screening first.', owner: 'Legal' },
      { id: 'e2', text: 'Preserve the messages and report to law enforcement.', owner: 'Legal' },
    ],
  };

  const COMMON_STEPS = [
    { id: 'c1', phase: 'immediate', text: 'Activate the incident lead and open an incident log (who, what, when).', owner: 'All' },
    { id: 'c2', phase: 'immediate', text: 'Preserve evidence before changes: logs, disk images, email headers, screenshots.', owner: 'Technical' },
    { id: 'c3', phase: 'immediate', text: 'Engage legal counsel early; direct IR work under privilege where possible.', owner: 'Legal' },
    { id: 'c4', phase: 'immediate', text: 'Notify the cyber insurer / broker within the policy notice period; do not admit liability.', owner: 'Insurance' },
    { id: 'c5', phase: 'contain', text: 'Contain: isolate hosts, revoke sessions, reset credentials and block IOCs.', owner: 'Technical' },
    { id: 'c6', phase: 'notify', text: 'Assess notification duties (regulator, data subjects, partners) with legal.', owner: 'Legal' },
    { id: 'c7', phase: 'notify', text: 'Brief the board / executive sponsor; agree decision rights and communications.', owner: 'Board' },
    { id: 'c8', phase: 'recover', text: 'Restore from verified clean backups; validate integrity before reconnecting.', owner: 'Technical' },
    { id: 'c9', phase: 'recover', text: 'Track all costs by category for the claim (IR, legal, notification, downtime).', owner: 'Finance' },
    { id: 'c10', phase: 'after', text: 'Hold a post-incident review; update controls and set follow-ups.', owner: 'All' },
  ];

  const PHASES = [
    { id: 'immediate', label: 'Immediate (0–24h)' },
    { id: 'contain', label: 'Containment (24–72h)' },
    { id: 'notify', label: 'Notification & legal (72h+)' },
    { id: 'recover', label: 'Recovery' },
    { id: 'after', label: 'Post-incident' },
  ];

  const MARKETS = [
    { name: 'Jubilee Insurance', region: 'Kenya', type: 'Insurer', note: 'Regional insurer. Confirm current cyber product, capacity and claims contacts.' },
    { name: 'Britam', region: 'Kenya', type: 'Insurer', note: 'Regional insurer. Ask for cyber appetite and local admitted policy wording.' },
    { name: 'CIC Insurance Group', region: 'Kenya', type: 'Insurer', note: 'Regional insurer. Verify cyber cover and sublimits.' },
    { name: 'ICEA LION', region: 'Kenya', type: 'Insurer', note: 'Regional insurer. Confirm cyber underwriting appetite.' },
    { name: 'UAP Old Mutual', region: 'Kenya', type: 'Insurer', note: 'Regional insurer. Ask which entity writes cyber locally.' },
    { name: 'GA Insurance', region: 'Kenya', type: 'Insurer', note: 'Regional insurer. Confirm cyber availability.' },
    { name: 'Sanlam Kenya', region: 'Kenya', type: 'Insurer', note: 'Insurer. Confirm cyber appetite with the local office.' },
    { name: 'Jubilee Insurance Uganda', region: 'Uganda', type: 'Insurer', note: 'Local insurer. Confirm cyber appetite and claims process.' },
    { name: 'Britam Uganda', region: 'Uganda', type: 'Insurer', note: 'Local insurer. Confirm current cyber capacity.' },
    { name: 'Radiant Insurance', region: 'Rwanda', type: 'Insurer', note: 'Local insurer. Verify licensing and cyber appetite.' },
    { name: 'Prime Insurance', region: 'Rwanda', type: 'Insurer', note: 'Local insurer. Verify licensing and cyber appetite.' },
    { name: 'Sonarwa', region: 'Rwanda', type: 'Insurer', note: 'Local insurer. Verify licensing and cyber appetite.' },
    { name: 'Leadway Assurance', region: 'Nigeria', type: 'Insurer', note: 'Large insurer. Confirm cyber wording and capacity.' },
    { name: 'AXA Mansard', region: 'Nigeria', type: 'Insurer', note: 'Insurer. Confirm cyber product availability.' },
    { name: 'Custodian Insurance', region: 'Nigeria', type: 'Insurer', note: 'Insurer. Confirm cyber appetite.' },
    { name: 'Santam', region: 'South Africa', type: 'Insurer', note: 'Major insurer. Cyber products usually through brokers.' },
    { name: 'Hollard', region: 'South Africa', type: 'Insurer', note: 'Major insurer. Confirm cyber offering.' },
    { name: 'Discovery Insure', region: 'South Africa', type: 'Insurer', note: 'Insurer. Confirm commercial cyber appetite.' },
    { name: 'Old Mutual Insure', region: 'South Africa', type: 'Insurer', note: 'Insurer. Confirm cyber product and limits.' },
    { name: 'Africa Specialty Risks (ASR)', region: 'Africa-wide', type: 'Specialty / MGA', note: 'Specialist African risk MGA. Ask a broker about cyber appetite and local access.' },
    { name: 'Marsh', region: 'Africa-wide', type: 'Broker', note: 'Global broker with African presence. Can access local and international cyber markets.' },
    { name: 'Aon', region: 'Africa-wide', type: 'Broker', note: 'Global broker. Ask for cyber placement support in your country.' },
    { name: 'WTW', region: 'Africa-wide', type: 'Broker', note: 'Global broker. Confirm local office and cyber team.' },
    { name: 'Gallagher', region: 'Africa-wide', type: 'Broker', note: 'Global broker. Confirm local cyber capability.' },
    { name: 'Howden', region: 'Africa-wide', type: 'Broker', note: 'Global broker. Confirm local cyber capability.' },
    { name: 'Chubb', region: 'Global', type: 'Capacity / global insurer', note: 'Global insurer. May support local programs subject to admitted rules.' },
    { name: 'Beazley', region: 'Global', type: 'Capacity / global insurer', note: 'Specialist cyber insurer. Access is usually via a broker.' },
    { name: 'AIG', region: 'Global', type: 'Capacity / global insurer', note: 'Global insurer. Confirm local admitted/non-admitted options.' },
    { name: 'Allianz Commercial', region: 'Global', type: 'Capacity / global insurer', note: 'Global insurer. Confirm local fronting arrangements.' },
    { name: 'Munich Re', region: 'Global', type: 'Reinsurer', note: 'Reinsurer behind local capacity. Relevant when a local insurer needs treaty support.' },
    { name: 'Swiss Re', region: 'Global', type: 'Reinsurer', note: 'Reinsurer. Relevant for capacity behind local insurers.' },
  ];

  const REGULATORS = {
    Uganda: 'Uganda: Insurance Regulatory Authority (IRA) for insurers; the Personal Data Protection Office for data breaches.',
    Kenya: 'Kenya: Insurance Regulatory Authority (IRA) for insurers; Office of the Data Protection Commissioner (ODPC) for breaches.',
    Tanzania: 'Tanzania: Tanzania Insurance Regulatory Authority (TIRA); the Personal Data Protection Commission.',
    Rwanda: 'Rwanda: National Bank of Rwanda (BNR) supervises insurers; National Cyber Security Authority for cyber incidents.',
    Nigeria: 'Nigeria: National Insurance Commission (NAICOM); Nigeria Data Protection Commission (NDPC).',
    'South Africa': 'South Africa: FSCA and Prudential Authority; the Information Regulator for data breaches.',
    'Africa-wide': 'Multiple jurisdictions: confirm licensing, admitted/non-admitted rules and breach-notification duties locally.',
    Global: 'Global programs: coordinate local admitted policies with master placements and check sanctions rules.',
  };

  /* ---------------------------------- state ---------------------------------- */
  const state = {
    mode: 'client',
    answers: {},
    overrides: {},
    notes: {},
    transfer: Object.fromEntries(TRANSFER_ROWS.map((r) => [r.id, { status: r.starter, note: '' }])),
    incident: { type: 'ransomware', checked: {} },
    shortlist: {},
    followups: [],
  };

  /* -------------------------------- questionnaire ------------------------------ */
  function effectiveValue(q) {
    const override = state.overrides[q.id];
    const raw = override !== undefined && override !== '' ? override : state.answers[q.id];
    if (raw === undefined || raw === '') return { v: 0, answered: false };
    if (raw === 'na') return { v: null, answered: true };
    return { v: Number(raw), answered: true };
  }

  function answerOptions(selected, withUnset = true) {
    const opts = [
      ['1', 'In place'],
      ['0.5', 'Partially'],
      ['0', 'Not in place'],
      ['na', 'N/A'],
    ];
    return `${withUnset ? `<option value=""${selected === '' ? ' selected' : ''}>Select…</option>` : ''}` +
      opts.map(([v, label]) => `<option value="${v}"${selected === v ? ' selected' : ''}>${label}</option>`).join('');
  }

  function questionHTML(q) {
    const answer = state.answers[q.id] ?? '';
    const override = state.overrides[q.id] ?? '';
    const note = state.notes[q.id] ?? '';
    const advisor = state.mode === 'advisor';
    return `
      <div class="q" data-qid="${q.id}">
        <p class="q-title">${esc(q.title)}${q.critical ? '<span class="badge badge-critical">Critical</span>' : ''}</p>
        <p class="q-help">${esc(q.rationale)}</p>
        <div class="q-controls">
          <label class="q-label">${advisor ? 'Client answer' : 'Status'}
            <select class="q-answer" aria-label="${esc(q.title)}">${answerOptions(answer)}</select>
          </label>
          ${advisor ? `
          <label class="q-label">Advisor score
            <select class="q-override" aria-label="Advisor score for ${esc(q.title)}">
              <option value=""${override === '' ? ' selected' : ''}>Use client answer</option>
              ${['1', '0.5', '0', 'na'].map((v) => `<option value="${v}"${override === v ? ' selected' : ''}>${v === '1' ? 'In place' : v === '0.5' ? 'Partially' : v === '0' ? 'Not in place' : 'N/A'}</option>`).join('')}
            </select>
          </label>
          <label class="q-label">Advisor note
            <input class="q-note" type="text" value="${esc(note)}" placeholder="Optional note">
          </label>` : ''}
        </div>
      </div>`;
  }

  function renderQuestionnaire() {
    $('#questionnaire').innerHTML = SECTIONS.map((sec) => `
      <section class="card q-section" id="sec-${sec.id}">
        <div class="section-head">
          <h2>${esc(sec.title)}</h2>
          <span class="weight-tag">Weight ×${sec.weight}</span>
        </div>
        <p class="section-desc">${esc(sec.description)}</p>
        ${sec.questions.map(questionHTML).join('')}
      </section>`).join('');
  }

  /* ---------------------------------- scoring --------------------------------- */
  function computeScores() {
    let globalWeight = 0;
    let globalGot = 0;
    let answered = 0;
    let total = 0;
    const critical = [];
    const sections = SECTIONS.map((sec) => {
      let w = 0;
      let got = 0;
      for (const q of sec.questions) {
        total += 1;
        const { v, answered: a } = effectiveValue(q);
        if (a) answered += 1;
        if (v === null) continue;
        w += q.weight;
        got += q.weight * v;
        globalWeight += q.weight * sec.weight;
        globalGot += q.weight * sec.weight * v;
        if (q.critical && a && v < 1) critical.push(q);
      }
      return { id: sec.id, title: sec.title, score: w ? (got / w) * 100 : null, weight: sec.weight };
    });
    const assessed = answered > 0;
    const overall = globalWeight ? (globalGot / globalWeight) * 100 : 0;
    let tierIndex = overall >= 85 ? 3 : overall >= 70 ? 2 : overall >= 55 ? 1 : 0;
    const cap = critical.length >= 2 ? 1 : critical.length === 1 ? 2 : 3;
    tierIndex = Math.min(tierIndex, cap);
    const tierNames = [
      { key: 'high', label: 'High risk' },
      { key: 'elevated', label: 'Elevated' },
      { key: 'moderate', label: 'Moderate' },
      { key: 'strong', label: 'Strong' },
    ];
    return { overall, assessed, answered, total, critical, sections, tier: tierNames[tierIndex], globalWeight };
  }

  function buildRecommendations(scores) {
    const recs = [];
    for (const sec of SECTIONS) {
      for (const q of sec.questions) {
        const { v, answered } = effectiveValue(q);
        if (!answered || v === null || v >= 1) continue;
        const impact = scores.globalWeight ? ((q.weight * sec.weight * (1 - v)) / scores.globalWeight) * 100 : 0;
        const priority = q.critical ? 'Critical' : impact >= 2 ? 'High' : impact >= 1 ? 'Medium' : 'Low';
        recs.push({ priority, impact, section: sec.title, title: q.title, action: q.remediation, why: q.rationale });
      }
    }
    if (val('ransomware_history') === 'yes') {
      recs.push({ priority: 'Critical', impact: 9, section: 'History', title: 'Ransomware history: expect enhanced scrutiny', action: 'Harden immutable backups, EDR and IR retainer, and prepare an evidence-backed claims narrative before renewal.', why: 'A prior ransomware event is usually excluded or heavily conditioned.' });
    }
    if (val('declined_claim') === 'yes') {
      recs.push({ priority: 'High', impact: 5, section: 'History', title: 'Declined claim needs review', action: 'Reconstruct the claim file with the broker and insurer; gaps in evidence are the usual cause.', why: 'Unresolved disputes affect both renewal terms and trust with the market.' });
    }
    if (val('prior_incident') === 'yes') {
      recs.push({ priority: 'Medium', impact: 3, section: 'History', title: 'Prior incident: document lessons learned', action: 'Keep the remediation evidence ready; underwriters will ask what changed.', why: 'Underwriters price whether the same loss can happen again.' });
    }
    return recs.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.impact - a.impact);
  }

  function renderSummary(scores) {
    const scoreEl = $('#score-value');
    const tierEl = $('#tier');
    const bar = $('#score-bar');
    const progress = bar?.parentElement;
    if (!scores.assessed) {
      scoreEl.textContent = '--';
      tierEl.textContent = 'Not yet assessed';
      tierEl.dataset.tier = '';
      bar.style.width = '0%';
      progress?.setAttribute('aria-valuenow', '0');
    } else {
      scoreEl.textContent = String(Math.round(scores.overall));
      const provisional = scores.answered / scores.total < 0.6 ? ' · provisional' : '';
      tierEl.textContent = scores.tier.label + provisional;
      tierEl.dataset.tier = scores.tier.key;
      bar.style.width = `${Math.round(scores.overall)}%`;
      progress?.setAttribute('aria-valuenow', String(Math.round(scores.overall)));
    }
    $('#answered-line').textContent = `${scores.answered} of ${scores.total} controls answered`;
    $('#domain-list').innerHTML = scores.sections.map((s) => `
      <li>
        <div class="domain-head"><span>${esc(s.title)}</span><span>${s.score === null ? '--' : pct(s.score)}</span></div>
        <div class="domain-bar"><i style="width:${s.score === null ? 0 : Math.round(s.score)}%"></i></div>
      </li>`).join('');
    const note = $('#critical-note');
    if (scores.critical.length) {
      note.hidden = false;
      note.textContent = `${scores.critical.length} critical gap${scores.critical.length > 1 ? 's' : ''} can block or condition placement: ${scores.critical.map((q) => q.title).slice(0, 3).join('; ')}${scores.critical.length > 3 ? '…' : ''}`;
    } else {
      note.hidden = true;
      note.textContent = '';
    }
  }

  function renderRecommendations(recs) {
    const list = $('#rec-list');
    if (!recs.length) {
      list.innerHTML = '<li class="muted">Answer the questionnaire to see prioritised recommendations.</li>';
      return;
    }
    list.innerHTML = recs.slice(0, 8).map((r) => `
      <li>
        <span class="rec-title">${esc(r.title)}</span>
        <span class="rec-meta">
          <span class="prio prio-${r.priority.toLowerCase()}">${r.priority}</span>
          <span>${esc(r.section)}</span>
          <span>+${r.impact.toFixed(1)} pts potential</span>
        </span>
      </li>`).join('');
  }

  function update() {
    const scores = computeScores();
    renderSummary(scores);
    renderRecommendations(buildRecommendations(scores));
    return scores;
  }

  /* --------------------------------- transfer --------------------------------- */
  const TRANSFER_LABELS = { '': 'Not assessed', transferable: 'Transferable', partial: 'Partially transferable', retained: 'Retained' };

  function renderTransfer() {
    $('#transfer-table').innerHTML = `
      <table>
        <thead><tr><th>Exposure</th><th>Cover line</th><th>Position</th><th>Notes</th></tr></thead>
        <tbody>
          ${TRANSFER_ROWS.map((r) => {
            const t = state.transfer[r.id] || { status: '', note: '' };
            return `<tr>
              <td><strong>${esc(r.exposure)}</strong></td>
              <td>${esc(r.line)}</td>
              <td>
                <select class="transfer-select" data-tid="${r.id}" aria-label="Transfer position for ${esc(r.exposure)}">
                  ${Object.entries(TRANSFER_LABELS).map(([v, label]) => `<option value="${v}"${t.status === v ? ' selected' : ''}>${label}</option>`).join('')}
                </select>
              </td>
              <td><input class="transfer-note" data-tid="${r.id}" type="text" value="${esc(t.note)}" placeholder="Policy, sublimit, exclusion…"></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
    renderTransferSummary();
  }

  function renderTransferSummary() {
    const counts = { transferable: 0, partial: 0, retained: 0, '': 0 };
    for (const row of TRANSFER_ROWS) counts[(state.transfer[row.id] || {}).status || ''] += 1;
    $('#transfer-summary').innerHTML = `
      <span class="summary-chip"><strong>${counts.transferable}</strong> transferable</span>
      <span class="summary-chip"><strong>${counts.partial}</strong> partially transferable</span>
      <span class="summary-chip"><strong>${counts.retained}</strong> retained</span>
      <span class="summary-chip"><strong>${counts['']}</strong> not assessed</span>`;
  }

  /* --------------------------------- incident --------------------------------- */
  function currentSteps() {
    const type = state.incident.type;
    return [...(TYPE_STEPS[type] || []), ...COMMON_STEPS];
  }

  function renderIncidentTypes() {
    $('#incident-types').innerHTML = INCIDENT_TYPES.map((t) =>
      `<button type="button" class="chip${state.incident.type === t.id ? ' active' : ''}" data-type="${t.id}">${esc(t.label)}</button>`).join('');
  }

  function renderPlaybook() {
    const steps = currentSteps();
    const typeLabel = INCIDENT_TYPES.find((t) => t.id === state.incident.type)?.label || '';
    const groups = PHASES.map((phase) => {
      const phaseSteps = steps.filter((s) => (s.phase || 'immediate') === phase.id);
      if (!phaseSteps.length) return '';
      return `<div class="playbook-group">
        <h3>${esc(phase.label)}</h3>
        ${phaseSteps.map((s) => {
          const key = `${state.incident.type}:${s.id}`;
          const done = !!state.incident.checked[key];
          return `<div class="playbook-item${done ? ' done' : ''}">
            <label>
              <input type="checkbox" data-key="${key}"${done ? ' checked' : ''}>
              <span>${esc(s.text)}</span>
              <span class="owner">${esc(s.owner)}</span>
            </label>
          </div>`;
        }).join('')}
      </div>`;
    }).join('');
    $('#incident-playbook').innerHTML = `<h2>${esc(typeLabel)} playbook</h2>${groups}`;
    updateIncidentProgress();
  }

  function updateIncidentProgress() {
    const steps = currentSteps();
    const done = steps.filter((s) => state.incident.checked[`${state.incident.type}:${s.id}`]).length;
    $('#incident-progress-label').textContent = `${done} of ${steps.length} complete`;
    $('#incident-bar').style.width = steps.length ? `${(done / steps.length) * 100}%` : '0%';
  }

  /* ---------------------------------- impact ---------------------------------- */
  function computeImpact() {
    const records = num('imp_records');
    const notification = records * num('imp_notif');
    const monitoring = records * num('imp_monitor') * (num('imp_monitor_pct') / 100);
    const bi = num('imp_revenue') * (num('imp_downtime') / 24) * (num('imp_margin') / 100);
    const firstParty = num('imp_ir') + num('imp_legal') + notification + monitoring + bi;
    const regulatory = num('imp_reg');
    const ransom = num('imp_ransom');
    const thirdParty = num('imp_thirdparty') + regulatory;
    const gross = firstParty + thirdParty + ransom;
    const limit = num('imp_limit');
    const retention = num('imp_retention');
    const insured = Math.min(Math.max(gross - retention, 0), limit);
    const retained = gross - insured;
    return { records, notification, monitoring, bi, firstParty, regulatory, ransom, thirdParty, gross, limit, retention, insured, retained };
  }

  function renderImpact() {
    const r = computeImpact();
    const rows = [
      ['Notification', r.notification],
      ['Credit monitoring', r.monitoring],
      ['Business interruption (margin)', r.bi],
      ['IR / forensics', num('imp_ir')],
      ['Legal fees', num('imp_legal')],
      ['Regulatory exposure', r.regulatory],
      ['Third-party claims', num('imp_thirdparty')],
      ['Ransom demand (scenario only)', r.ransom],
    ];
    const max = Math.max(r.gross, 1);
    $('#impact-results').innerHTML = `
      <h2>Estimated impact</h2>
      <div class="impact-bars">
        <div>
          <div class="impact-bar-label"><span>Insurer-absorbed</span><span>${money(r.insured)}</span></div>
          <div class="impact-bar"><i class="insured" style="width:${(r.insured / max) * 100}%"></i></div>
        </div>
        <div>
          <div class="impact-bar-label"><span>Retained by you</span><span>${money(r.retained)}</span></div>
          <div class="impact-bar"><i class="retained" style="width:${(r.retained / max) * 100}%"></i></div>
        </div>
      </div>
      <div class="impact-grid">
        ${rows.map(([label, v]) => `<div class="impact-row"><span>${esc(label)}</span><strong>${money(v)}</strong></div>`).join('')}
      </div>
      <div class="impact-row impact-total"><span>Gross estimated loss</span><strong>${money(r.gross)}</strong></div>
      <div class="impact-row"><span>Insurance limit</span><strong>${money(r.limit)}</strong></div>
      <div class="impact-row"><span>Retention / deductible</span><strong>${money(r.retention)}</strong></div>
      <div class="impact-row"><span>Recoverable from insurance</span><strong>${money(r.insured)}</strong></div>
      <div class="impact-row"><span>Retained after insurance</span><strong>${money(r.retained)}</strong></div>
      <p class="mini-note">Illustrative estimate only. It ignores sublimits, exclusions, waiting periods, co-insurance and claims decisions. Confirm with your broker and underwriter.</p>`;
  }

  /* --------------------------------- workflow --------------------------------- */
  function renderFollowups() {
    const list = $('#followup-list');
    if (!state.followups.length) {
      list.innerHTML = '<p class="empty-note">No follow-ups yet. Add the first action above.</p>';
      return;
    }
    list.innerHTML = state.followups.map((f) => `
      <div class="followup-item" data-fid="${f.id}">
        <div class="fu-main">
          <div class="fu-title">${esc(f.title)}</div>
          <div class="fu-meta">
            <span>${esc(f.owner)}</span>
            ${f.due ? `<span>Due ${esc(f.due)}</span>` : ''}
            ${f.notes ? `<span>${esc(f.notes)}</span>` : ''}
          </div>
        </div>
        <select class="fu-status-select" data-fid="${f.id}" aria-label="Status for ${esc(f.title)}">
          ${['Open', 'In progress', 'Done'].map((s) => `<option${f.status === s ? ' selected' : ''}>${s}</option>`).join('')}
        </select>
        <button type="button" class="fu-remove" data-fid="${f.id}" aria-label="Remove follow-up">×</button>
      </div>`).join('');
  }

  function addFollowup() {
    const title = val('followup-title');
    if (!title) return;
    state.followups.push({
      id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      owner: val('followup-owner') || 'Technical',
      due: val('followup-due'),
      status: val('followup-status') || 'Open',
      notes: val('followup-notes'),
    });
    $('#followup-title').value = '';
    $('#followup-notes').value = '';
    renderFollowups();
  }

  /* ---------------------------------- markets --------------------------------- */
  function renderMarkets() {
    const region = val('market-region');
    const type = val('market-type');
    const search = val('market-search').toLowerCase();
    const filtered = MARKETS.filter((m) =>
      (!region || m.region === region) &&
      (!type || m.type === type) &&
      (!search || `${m.name} ${m.note} ${m.type} ${m.region}`.toLowerCase().includes(search)));
    $('#market-list').innerHTML = filtered.length ? filtered.map((m) => `
      <div class="market-item">
        <input type="checkbox" class="shortlist-toggle" data-name="${esc(m.name)}" aria-label="Shortlist ${esc(m.name)}"${state.shortlist[m.name] ? ' checked' : ''}>
        <div class="m-main">
          <div class="m-name">${esc(m.name)}</div>
          <div class="m-meta"><span class="m-tag">${esc(m.type)}</span><span class="m-tag">${esc(m.region)}</span></div>
          <p class="m-note">${esc(m.note)}</p>
        </div>
      </div>`).join('') : '<p class="empty-note">No players match these filters.</p>';
    $('#market-regulators').textContent = region
      ? REGULATORS[region] || 'Confirm the local insurance and data-protection regulator.'
      : 'Confirm licensing, admitted/non-admitted rules and breach notification with the local regulator.';
    const shortlisted = MARKETS.filter((m) => state.shortlist[m.name]);
    $('#market-shortlist').innerHTML = shortlisted.length
      ? shortlisted.map((m) => `<li>${esc(m.name)} <span class="m-tag">${esc(m.region)}</span> <span class="m-tag">${esc(m.type)}</span></li>`).join('')
      : '<li class="muted">Tick players in the list to shortlist them.</li>';
  }

  /* -------------------------------- report/export ------------------------------ */
  function collectData() {
    const scores = computeScores();
    const recs = buildRecommendations(scores);
    const impact = computeImpact();
    const steps = currentSteps();
    const incidentDone = steps.filter((s) => state.incident.checked[`${state.incident.type}:${s.id}`]);
    return {
      profile: getFields(PROFILE_IDS),
      history: getFields(HISTORY_IDS),
      decision: getFields(DECISION_IDS),
      scores,
      recs,
      transfer: TRANSFER_ROWS.map((r) => ({ ...r, ...(state.transfer[r.id] || { status: '', note: '' }) })),
      incident: {
        type: INCIDENT_TYPES.find((t) => t.id === state.incident.type)?.label || '',
        done: incidentDone.length,
        total: steps.length,
        remaining: steps.filter((s) => !state.incident.checked[`${state.incident.type}:${s.id}`]).map((s) => s.text),
      },
      impact,
      workflow: getFields(WORKFLOW_IDS),
      coordination: getFields(COORDINATION_IDS),
      shortlist: MARKETS.filter((m) => state.shortlist[m.name]),
      followups: state.followups,
      overrides: Object.entries(state.overrides).filter(([, v]) => v !== '').map(([id, v]) => {
        const q = SECTIONS.flatMap((s) => s.questions).find((x) => x.id === id);
        return { question: q ? q.title : id, answer: v, note: state.notes[id] || '' };
      }),
    };
  }

  function mdTable(headers, rows) {
    return [
      `| ${headers.join(' | ')} |`,
      `| ${headers.map(() => '---').join(' | ')} |`,
      ...rows.map((r) => `| ${r.map((c) => String(c ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ')} |`),
    ].join('\n');
  }

  function buildMarkdown(data) {
    const p = data.profile;
    const s = data.scores;
    const lines = [];
    lines.push('# Cyber Underwriting Review & Recommendation');
    lines.push('');
    lines.push(`- **Organisation:** ${p.org_name || 'Not specified'}`);
    lines.push(`- **Contact:** ${p.contact_name || 'Not specified'}${p.contact_email ? ` (${p.contact_email})` : ''}`);
    lines.push(`- **Sector / size:** ${p.sector || 'n/a'} · ${p.employees || 'n/a'} employees · ${p.revenue || 'n/a'} revenue`);
    lines.push(`- **Sensitive records:** ${p.records || 'n/a'} · **Availability need:** ${p.availability || 'n/a'}`);
    lines.push(`- **Generated:** ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
    lines.push('');
    lines.push('## Readiness score');
    lines.push('');
    lines.push(s.assessed
      ? `**${Math.round(s.overall)}/100 - ${s.tier.label}** (${s.answered} of ${s.total} controls answered)`
      : 'Not yet assessed.');
    lines.push('');
    lines.push(mdTable(['Domain', 'Score'], s.sections.map((sec) => [sec.title, sec.score === null ? '--' : `${Math.round(sec.score)}%`])));
    if (s.critical.length) {
      lines.push('');
      lines.push('### Critical gaps');
      lines.push(...s.critical.map((q) => `- ${q.title}`));
    }
    lines.push('');
    lines.push('## Top recommendations');
    lines.push('');
    if (!data.recs.length) lines.push('None yet.');
    data.recs.slice(0, 10).forEach((r, i) => {
      lines.push(`${i + 1}. **[${r.priority}]** ${r.title} _(${r.section})_`);
      lines.push(`   - Why: ${r.why}`);
      lines.push(`   - Action: ${r.action}`);
    });
    lines.push('');
    lines.push('## Risk transfer map');
    lines.push('');
    lines.push(mdTable(['Exposure', 'Cover line', 'Position', 'Notes'], data.transfer.map((t) => [t.exposure, t.line, TRANSFER_LABELS[t.status] || t.status, t.note || ''])));
    lines.push('');
    lines.push('## Incident response');
    lines.push('');
    lines.push(`**Scenario:** ${data.incident.type} - ${data.incident.done} of ${data.incident.total} playbook steps complete.`);
    if (data.incident.remaining.length) {
      lines.push('');
      lines.push('Outstanding:');
      lines.push(...data.incident.remaining.map((t) => `- [ ] ${t}`));
    }
    lines.push('');
    lines.push('## Impact analysis (illustrative)');
    lines.push('');
    lines.push(mdTable(['Item', 'USD'], [
      ['Notification', money(data.impact.notification)],
      ['Credit monitoring', money(data.impact.monitoring)],
      ['Business interruption', money(data.impact.bi)],
      ['IR / forensics', money(num('imp_ir'))],
      ['Legal', money(num('imp_legal'))],
      ['Regulatory', money(data.impact.regulatory)],
      ['Third-party claims', money(num('imp_thirdparty'))],
      ['Ransom (scenario)', money(data.impact.ransom)],
      ['**Gross loss**', `**${money(data.impact.gross)}**`],
      ['Insurance limit', money(data.impact.limit)],
      ['Retention', money(data.impact.retention)],
      ['Recoverable', money(data.impact.insured)],
      ['**Retained after insurance**', `**${money(data.impact.retained)}**`],
    ]));
    lines.push('');
    lines.push('> Estimate only: ignores sublimits, exclusions, waiting periods and claims decisions.');
    lines.push('');
    lines.push('## Workflow & follow-ups');
    lines.push('');
    lines.push(`- **Current stage:** ${data.workflow['wf-stage'] || 'Not set'}`);
    lines.push(`- **Next quarterly review:** ${data.workflow.review_quarterly || 'Not set'}`);
    lines.push(`- **Next renewal review:** ${data.workflow.review_renewal || 'Not set'}`);
    lines.push(`- **Post-incident review:** ${data.workflow.review_post || 'Not set'}`);
    if (data.workflow.review_notes) lines.push(`- **Review notes:** ${data.workflow.review_notes}`);
    lines.push('');
    if (data.followups.length) {
      lines.push(mdTable(['Follow-up', 'Owner', 'Due', 'Status'], data.followups.map((f) => [f.title, f.owner, f.due || '', f.status])));
    } else {
      lines.push('No follow-ups recorded.');
    }
    lines.push('');
    lines.push('## Coordination');
    lines.push('');
    lines.push(`- **Incident commander:** ${data.coordination.coord_commander || 'Not set'}`);
    lines.push(`- **Next coordination meeting:** ${data.coordination.coord_next_meeting || 'Not set'}`);
    for (const [id, label] of [['coord_board', 'Board'], ['coord_legal', 'Legal'], ['coord_technical', 'Technical'], ['coord_insurance', 'Insurance']]) {
      if (data.coordination[id]) lines.push(`- **${label}:** ${data.coordination[id]}`);
    }
    lines.push('');
    lines.push('## Insurance markets shortlisted');
    lines.push('');
    lines.push(data.shortlist.length ? data.shortlist.map((m) => `- ${m.name} (${m.type}, ${m.region})`).join('\n') : 'None shortlisted. Starter directory available in the tool; verify appetite and licensing directly.');
    lines.push('');
    if (data.overrides.length) {
      lines.push('## Advisor overrides');
      lines.push('');
      lines.push(...data.overrides.map((o) => `- ${o.question}: ${o.answer === 'na' ? 'N/A' : o.answer}${o.note ? ` - ${o.note}` : ''}`));
      lines.push('');
    }
    const d = data.decision;
    if (d.decision) {
      lines.push('## Advisor decision');
      lines.push('');
      lines.push(`- **Recommendation:** ${({ accept: 'Accept as submitted', accept_conditions: 'Accept with conditions', refer: 'Refer to underwriter', decline: 'Decline / not insurable yet' })[d.decision] || d.decision}`);
      if (d.suggested_limit) lines.push(`- **Suggested limit:** ${d.suggested_limit}`);
      if (d.suggested_retention) lines.push(`- **Suggested retention:** ${d.suggested_retention}`);
      if (d.conditions) lines.push(`- **Conditions:** ${d.conditions}`);
      if (d.advisor_name) lines.push(`- **Advisor:** ${d.advisor_name}`);
      if (d.final_notes) lines.push(`- **Notes:** ${d.final_notes}`);
      lines.push('');
    }
    lines.push('---');
    lines.push('Decision-support only. Not insurance advice, a binding underwriting decision, or legal advice. Confirm policy wording, licensing and notification duties with your insurer, broker and counsel.');
    return lines.join('\n');
  }

  function buildReportHTML(data, markdown) {
    // Minimal, print-friendly rendering of the markdown report.
    const inline = (t) => esc(t)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/_(.+?)_/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>');
    const lines = markdown.split('\n');
    const out = [];
    let inList = false;
    let inTable = false;
    const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
    const closeTable = () => { if (inTable) { out.push('</tbody></table>'); inTable = false; } };
    for (const line of lines) {
      if (/^\|/.test(line)) {
        closeList();
        const cells = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (cells.every((c) => /^-{3,}$/.test(c))) continue;
        if (!inTable) {
          out.push(`<table><thead><tr>${cells.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>`);
          inTable = true;
        } else {
          out.push(`<tr>${cells.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`);
        }
        continue;
      }
      closeTable();
      if (/^#{1,3} /.test(line)) {
        closeList();
        const level = line.match(/^#+/)[0].length;
        out.push(`<h${level}>${inline(line.replace(/^#+\s+/, ''))}</h${level}>`);
      } else if (/^-\s+/.test(line) || /^\d+\.\s+/.test(line)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${inline(line.replace(/^(-\s+|\d+\.\s+)/, ''))}</li>`);
      } else if (/^\s+-\s+/.test(line)) {
        out.push(`<li>${inline(line.trim().replace(/^-\s+/, ''))}</li>`);
      } else if (line.startsWith('>')) {
        closeList();
        out.push(`<p><em>${inline(line.replace(/^>\s?/, ''))}</em></p>`);
      } else if (line.trim() === '---') {
        closeList();
        out.push('<hr>');
      } else if (line.trim() === '') {
        closeList();
      } else {
        closeList();
        out.push(`<p>${inline(line)}</p>`);
      }
    }
    closeList();
    closeTable();
    return `<div class="report-body">${out.join('')}</div>`;
  }

  function generateReport() {
    const data = collectData();
    const markdown = buildMarkdown(data);
    const report = $('#report');
    report.innerHTML = buildReportHTML(data, markdown);
    report.classList.add('visible');
    return markdown;
  }

  function exportData() {
    const scores = computeScores();
    return {
      tool: 'bbc-underwriting',
      version: 1,
      generatedAt: new Date().toISOString(),
      profile: getFields(PROFILE_IDS),
      history: getFields(HISTORY_IDS),
      decision: getFields(DECISION_IDS),
      answers: state.answers,
      overrides: state.overrides,
      notes: state.notes,
      transfer: state.transfer,
      incident: state.incident,
      shortlist: state.shortlist,
      followups: state.followups,
      workflow: getFields(WORKFLOW_IDS),
      coordination: getFields(COORDINATION_IDS),
      impact: getFields(IMPACT_IDS),
      scores: { overall: Math.round(scores.overall), tier: scores.assessed ? scores.tier.label : 'Not assessed' },
    };
  }

  function applyData(obj) {
    if (!obj || typeof obj !== 'object') throw new Error('Unrecognised file');
    if (obj.answers && typeof obj.answers === 'object') state.answers = obj.answers;
    if (obj.overrides && typeof obj.overrides === 'object') state.overrides = obj.overrides;
    if (obj.notes && typeof obj.notes === 'object') state.notes = obj.notes;
    if (obj.transfer && typeof obj.transfer === 'object') {
      for (const row of TRANSFER_ROWS) {
        if (obj.transfer[row.id]) state.transfer[row.id] = { status: obj.transfer[row.id].status || '', note: obj.transfer[row.id].note || '' };
      }
    }
    if (obj.incident && typeof obj.incident === 'object') {
      state.incident.type = obj.incident.type || state.incident.type;
      state.incident.checked = obj.incident.checked || {};
    }
    if (obj.shortlist && typeof obj.shortlist === 'object') state.shortlist = obj.shortlist;
    if (Array.isArray(obj.followups)) state.followups = obj.followups;
    setFields(obj.profile); setFields(obj.history); setFields(obj.decision);
    setFields(obj.workflow); setFields(obj.coordination); setFields(obj.impact);
    syncPolicyExpiry();
    renderQuestionnaire(); renderTransfer(); renderIncidentTypes(); renderPlaybook();
    renderFollowups(); renderMarkets(); update(); renderImpact();
  }

  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const stamp = () => new Date().toISOString().slice(0, 10);

  function actionNote(message) {
    const note = $('#action-note');
    note.textContent = message;
    clearTimeout(actionNote.timer);
    actionNote.timer = setTimeout(() => { note.textContent = ''; }, 6000);
  }

  /* ---------------------------------- sample ---------------------------------- */
  const SAMPLE_ANSWERS = {
    mfa: '1', pam: '0.5', joiner: '0.5', sso: '1', admin_sep: '0',
    edr: '1', patching: '0.5', inventory: '0.5', pentest: '0', vuln_scan: '1',
    backup_cover: '1', backup_isolated: '0', restore_test: '0', rto: '0.5', backup_321: '0.5',
    logging: '0.5', soc: '0', retention: '1', ir_plan: '0.5', ir_test: '0', ir_retainer: '0',
    segmentation: '0', email_filter: '1', awareness: '0.5', ztna: '1', perimeter: '1',
    enc_rest: '0.5', enc_transit: '1', classification: '0', disposal: '0.5', data_access_log: '0.5',
    vendor_inventory: '0.5', vendor_contracts: '0.5', vendor_review: '0', msp: 'na',
    policies: '1', board: '0.5', training: '0.5', certs: '0', regulation: '0.5',
  };

  function loadSample() {
    state.answers = { ...SAMPLE_ANSWERS };
    state.overrides = {};
    state.notes = {};
    state.transfer = Object.fromEntries(TRANSFER_ROWS.map((r) => [r.id, { status: r.starter, note: '' }]));
    state.transfer.fines = { status: 'retained', note: 'Fines often uninsurable where unlawful' };
    state.followups = [
      { id: 'fu-sample-1', title: 'Enforce MFA on VPN and admin accounts', owner: 'Technical', due: '', status: 'In progress', notes: 'Critical gap' },
      { id: 'fu-sample-2', title: 'Move backups to immutable storage', owner: 'Technical', due: '', status: 'Open', notes: 'Ransomware condition' },
      { id: 'fu-sample-3', title: 'Schedule IR tabletop with board and legal', owner: 'Legal', due: '', status: 'Open', notes: '' },
    ];
    state.shortlist = { Marsh: true, 'Jubilee Insurance': true };
    setFields({
      org_name: 'Acme Logistics Ltd', contact_name: 'Jane Doe', contact_email: 'jane@acme.example',
      sector: 'Transport & logistics', employees: '201–500', revenue: '$50–100M', records: '500k–1M', availability: 'High (hours)',
      prior_incident: 'no', ransomware_history: 'no', declined_claim: 'no', current_limit: '$2,000,000',
      decision: '', advisor_name: 'Musoke David',
      review_quarterly: '', review_renewal: '', review_post: '', review_notes: '',
      coord_commander: 'CISO', coord_next_meeting: '',
      coord_board: 'Materiality assessment pending; disclosure decision after legal review.',
      coord_legal: 'Outside counsel engaged; notification clocks under review.',
      coord_technical: 'Containment in progress; clean backups identified.',
      coord_insurance: 'Broker notified; panel IR vendor requested.',
    });
    $('#wf-stage').value = 'Impact assessment';
    renderQuestionnaire(); renderTransfer(); renderFollowups(); renderMarkets(); update(); renderImpact();
    actionNote('Example data loaded.');
  }

  /* ----------------------------------- init ----------------------------------- */
  function syncPolicyExpiry() {
    const src = document.getElementById('policy_expiry');
    const mirror = document.getElementById('policy_expiry_2');
    if (src && mirror) mirror.value = src.value;
  }

  function setMode(mode) {
    state.mode = mode;
    document.body.classList.toggle('advisor-mode', mode === 'advisor');
    $$('.mode-btn').forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    renderQuestionnaire();
    update();
  }

  function init() {
    renderQuestionnaire();
    renderTransfer();
    renderIncidentTypes();
    renderPlaybook();
    renderFollowups();
    renderMarkets();
    update();
    renderImpact();

    // Tabs
    $$('.tab').forEach((tab) => tab.addEventListener('click', () => {
      $$('.tab').forEach((t) => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', String(t === tab)); });
      $$('.tab-panel').forEach((panel) => {
        const active = panel.id === `tab-${tab.dataset.tab}`;
        panel.classList.toggle('active', active);
        panel.hidden = !active;
      });
    }));

    // Mode
    $$('.mode-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

    // Questionnaire
    $('#questionnaire').addEventListener('change', (e) => {
      const row = e.target.closest('.q');
      if (!row) return;
      const id = row.dataset.qid;
      if (e.target.matches('.q-answer')) state.answers[id] = e.target.value;
      else if (e.target.matches('.q-override')) {
        if (e.target.value === '') delete state.overrides[id];
        else state.overrides[id] = e.target.value;
      } else return;
      update();
    });
    $('#questionnaire').addEventListener('input', (e) => {
      if (!e.target.matches('.q-note')) return;
      const id = e.target.closest('.q').dataset.qid;
      if (e.target.value.trim()) state.notes[id] = e.target.value;
      else delete state.notes[id];
    });

    // Transfer
    $('#transfer-table').addEventListener('change', (e) => {
      if (e.target.matches('.transfer-select')) {
        const id = e.target.dataset.tid;
        state.transfer[id] = { ...(state.transfer[id] || {}), status: e.target.value };
        renderTransferSummary();
      }
    });
    $('#transfer-table').addEventListener('input', (e) => {
      if (e.target.matches('.transfer-note')) {
        const id = e.target.dataset.tid;
        state.transfer[id] = { ...(state.transfer[id] || {}), note: e.target.value };
      }
    });

    // Incident
    $('#incident-types').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state.incident.type = chip.dataset.type;
      renderIncidentTypes();
      renderPlaybook();
    });
    $('#incident-playbook').addEventListener('change', (e) => {
      if (!e.target.matches('input[type="checkbox"]')) return;
      const key = e.target.dataset.key;
      if (e.target.checked) state.incident.checked[key] = true;
      else delete state.incident.checked[key];
      e.target.closest('.playbook-item')?.classList.toggle('done', e.target.checked);
      updateIncidentProgress();
    });

    // Impact
    $('#imp_calc').addEventListener('click', renderImpact);

    // History affects recommendations
    HISTORY_IDS.forEach((id) => document.getElementById(id)?.addEventListener('change', update));
    document.getElementById('policy_expiry')?.addEventListener('change', syncPolicyExpiry);

    // Follow-ups
    $('#followup-add').addEventListener('click', addFollowup);
    $('#followup-list').addEventListener('change', (e) => {
      if (!e.target.matches('.fu-status-select')) return;
      const f = state.followups.find((x) => x.id === e.target.dataset.fid);
      if (f) f.status = e.target.value;
    });
    $('#followup-list').addEventListener('click', (e) => {
      const btn = e.target.closest('.fu-remove');
      if (!btn) return;
      state.followups = state.followups.filter((x) => x.id !== btn.dataset.fid);
      renderFollowups();
    });

    // Markets
    ['market-region', 'market-type'].forEach((id) => document.getElementById(id)?.addEventListener('change', renderMarkets));
    document.getElementById('market-search')?.addEventListener('input', renderMarkets);
    $('#market-list').addEventListener('change', (e) => {
      if (!e.target.matches('.shortlist-toggle')) return;
      const name = e.target.dataset.name;
      if (e.target.checked) state.shortlist[name] = true;
      else delete state.shortlist[name];
      renderMarkets();
    });

    // Actions
    $('#btn-report').addEventListener('click', () => { generateReport(); actionNote('Report generated below.'); });
    $('#btn-print').addEventListener('click', () => { generateReport(); window.print(); });
    $('#btn-md').addEventListener('click', () => { download(`underwriting-report-${stamp()}.md`, generateReport(), 'text/markdown'); actionNote('Markdown downloaded.'); });
    $('#btn-json').addEventListener('click', () => { download(`underwriting-data-${stamp()}.json`, JSON.stringify(exportData(), null, 2), 'application/json'); actionNote('JSON downloaded.'); });
    $('#btn-email').addEventListener('click', () => {
      const md = generateReport();
      const subject = `Cyber underwriting review${val('org_name') ? ' - ' + val('org_name') : ''}`;
      let body = md;
      if (body.length > 1800) body = body.slice(0, 1800) + '\n\n[Truncated - full report attached or sent separately.]';
      window.location.href = `mailto:dmusoke@benboydconsult.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      actionNote('Email draft opened.');
    });
    $('#btn-copy').addEventListener('click', async () => {
      const md = generateReport();
      try {
        await navigator.clipboard.writeText(md);
        actionNote('Report copied to clipboard.');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = md;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        actionNote('Report copied.');
      }
    });
    $('#btn-sample').addEventListener('click', loadSample);
    $('#btn-save').addEventListener('click', () => {
      localStorage.setItem('bbc-underwriting-draft-v1', JSON.stringify(exportData()));
      actionNote('Draft saved in this browser.');
    });
    $('#btn-load').addEventListener('click', () => {
      const raw = localStorage.getItem('bbc-underwriting-draft-v1');
      if (!raw) { actionNote('No saved draft found in this browser.'); return; }
      try { applyData(JSON.parse(raw)); actionNote('Draft loaded.'); } catch { actionNote('Saved draft could not be read.'); }
    });
    $('#btn-clear').addEventListener('click', () => {
      if (!confirm('Clear all entered data from this page? Exported files are not affected.')) return;
      state.answers = {}; state.overrides = {}; state.notes = {};
      state.transfer = Object.fromEntries(TRANSFER_ROWS.map((r) => [r.id, { status: r.starter, note: '' }]));
      state.incident = { type: 'ransomware', checked: {} };
      state.shortlist = {}; state.followups = [];
      [...PROFILE_IDS, ...HISTORY_IDS, ...DECISION_IDS, ...WORKFLOW_IDS, ...COORDINATION_IDS].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ''; });
      $('#report').innerHTML = '';
      $('#report').classList.remove('visible');
      renderQuestionnaire(); renderTransfer(); renderIncidentTypes(); renderPlaybook();
      renderFollowups(); renderMarkets(); update(); renderImpact();
      actionNote('All data cleared.');
    });
    $('#import-json').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try { applyData(JSON.parse(String(reader.result))); actionNote(`Imported ${file.name}.`); }
        catch { actionNote('That file is not a valid submission export.'); }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
