export type EvidenceConfidence = "High" | "Medium" | "Low";

// ============================================================================
// PAGE 1 — FRAUD NETWORK GRAPH (INDICATORS <-> COMPLAINTS)
// ============================================================================

export type FraudGraphNodeType =
  | "UPI ID"
  | "Phone"
  | "Domain/URL"
  | "Email"
  | "Social Handle"
  | "IP Address"
  | "Nameserver"
  | "SSL Certificate"
  | "Payment Gateway"
  | "Complaint";

export type FraudGraphEdgeType =
  | "SHARED_UPI"
  | "SHARED_PHONE"
  | "SHARED_IP"
  | "SHARED_HOSTING"
  | "SHARED_GATEWAY"
  | "SAME_SSL_CERT"
  | "SHARED_EMAIL";

export type FraudGraphCampaign = {
  id: string;
  name: string;
  summary: string;
  complaintCount: number;
  primaryIndicatorId: string;
  districts: string[];
  risk: "High" | "Medium";
};

export type FraudGraphNodeRecord = {
  id: string;
  label: string;
  shortLabel?: string;
  nodeType: FraudGraphNodeType;
  platformTag?: "Instagram" | "Facebook" | "Telegram" | "WhatsApp";
  campaignId: string;
  risk: "High" | "Medium" | "Low";
  district?: string;
  reportedLoss?: string;
  firstObserved: string;
  lastObserved: string;
  status: string;
  note: string;
  evidenceReferences: string[];
};

export type FraudGraphEdgeRecord = {
  id: string;
  source: string;
  target: string;
  relationType: FraudGraphEdgeType;
  confidence: EvidenceConfidence;
  strength: "strong" | "weak";
  evidenceSummary: string;
  evidenceIds: string[];
};

export const fraudGraphCampaigns: FraudGraphCampaign[] = [
  {
    id: "CL-103",
    name: "Investment Scam Syndicate",
    summary:
      "Fictional cluster linking five complaints through a shared UPI handle, shared contact phone, investment portal domain, and messaging channel.",
    complaintCount: 5,
    primaryIndicatorId: "ind-upi-01",
    districts: ["Erode", "Coimbatore", "Chennai"],
    risk: "High",
  },
  {
    id: "CL-117",
    name: "Fake Trading Portal Wave",
    summary:
      "Fictional cluster connecting three complaints via shared phone outreach, secondary trading domain, and shared payment/SSL infrastructure.",
    complaintCount: 3,
    primaryIndicatorId: "ind-phone-01",
    districts: ["Salem", "Erode", "Madurai"],
    risk: "High",
  },
  {
    id: "CL-125",
    name: "Executive Impersonation Alerts",
    summary:
      "Fictional cluster with two complaints sharing a spoofed contact email, WhatsApp outreach handle, and common nameserver.",
    complaintCount: 2,
    primaryIndicatorId: "ind-email-01",
    districts: ["Coimbatore", "Vellore"],
    risk: "Medium",
  },
];

export const fraudGraphNodes: FraudGraphNodeRecord[] = [
  // Primary Hub Indicators
  {
    id: "ind-upi-01",
    label: "demo.sender@upi.invalid",
    nodeType: "UPI ID",
    campaignId: "CL-103",
    risk: "High",
    firstObserved: "12 Apr 2026, 10:24 AM",
    lastObserved: "18 Apr 2026, 06:40 PM",
    status: "Under Investigation",
    note: "Unverified fictional UPI handle appearing across 5 separate demo complaint payment receipts.",
    evidenceReferences: ["EVD-DEMO-140 · Payment receipt extract", "EVD-DEMO-142 · Web capture"],
  },
  {
    id: "ind-phone-01",
    label: "+91 90000 00142",
    nodeType: "Phone",
    campaignId: "CL-103",
    risk: "High",
    firstObserved: "12 Apr 2026, 11:05 AM",
    lastObserved: "19 Apr 2026, 02:15 PM",
    status: "Flagged for Review",
    note: "Fictional contact number reported across 3 complaints spanning CL-103 and CL-117.",
    evidenceReferences: ["EVD-DEMO-144 · Call log screenshot", "EVD-DEMO-141 · Indicator review"],
  },
  {
    id: "ind-domain-01",
    label: "portal-review.example.net",
    nodeType: "Domain/URL",
    campaignId: "CL-103",
    risk: "High",
    firstObserved: "12 Apr 2026, 10:31 AM",
    lastObserved: "17 Apr 2026, 05:15 PM",
    status: "Under Investigation",
    note: "Reserved demonstration domain referenced in investment onboarding links.",
    evidenceReferences: ["EVD-DEMO-142 · Web capture", "EVD-DEMO-137 · WHOIS snapshot"],
  },
  {
    id: "ind-email-01",
    label: "analyst@example.invalid",
    nodeType: "Email",
    campaignId: "CL-125",
    risk: "Medium",
    firstObserved: "13 Apr 2026, 09:14 AM",
    lastObserved: "18 Apr 2026, 03:22 PM",
    status: "Unverified Lead",
    note: "Fictional email sender cited in account-verification messages.",
    evidenceReferences: ["EVD-DEMO-139 · Email header extract"],
  },
  {
    id: "ind-social-01",
    label: "t.me/invest_demo_01",
    nodeType: "Social Handle",
    platformTag: "Telegram",
    campaignId: "CL-103",
    risk: "High",
    firstObserved: "12 Apr 2026, 12:10 PM",
    lastObserved: "19 Apr 2026, 01:05 PM",
    status: "Flagged for Review",
    note: "Fictional Telegram / WhatsApp / Instagram outreach handle referenced in victim chat captures.",
    evidenceReferences: ["EVD-DEMO-145 · Chat export archive"],
  },
  {
    id: "ind-social-02",
    label: "@wealth_demo_ig",
    nodeType: "Social Handle",
    platformTag: "Instagram",
    campaignId: "CL-117",
    risk: "Medium",
    firstObserved: "14 Apr 2026, 04:00 PM",
    lastObserved: "18 Apr 2026, 07:10 PM",
    status: "Under Investigation",
    note: "Fictional Instagram / Facebook advertisement handle directing users to demo trading portal.",
    evidenceReferences: ["EVD-DEMO-146 · Social ad capture"],
  },
  // Weak Infrastructure Associations
  {
    id: "ind-ip-01",
    label: "192.0.2.41",
    nodeType: "IP Address",
    campaignId: "CL-103",
    risk: "Low",
    firstObserved: "12 Apr 2026, 10:35 AM",
    lastObserved: "18 Apr 2026, 06:40 PM",
    status: "Passive DNS Lead",
    note: "Documentation-range IPv4 shared across multi-tenant hosting; weak standalone indicator.",
    evidenceReferences: ["EVD-DEMO-141 · Passive DNS extract"],
  },
  {
    id: "ind-ns-01",
    label: "ns1.demo-host.invalid",
    nodeType: "Nameserver",
    campaignId: "CL-125",
    risk: "Low",
    firstObserved: "13 Apr 2026, 08:20 AM",
    lastObserved: "17 Apr 2026, 05:00 PM",
    status: "Infrastructure Context",
    note: "Common DNS nameserver used by many unrelated demo domains; low attribution weight.",
    evidenceReferences: ["EVD-DEMO-137 · DNS zone snapshot"],
  },
  {
    id: "ind-ssl-01",
    label: "SHA256:9f4a…c21e",
    nodeType: "SSL Certificate",
    campaignId: "CL-117",
    risk: "Medium",
    firstObserved: "14 Apr 2026, 11:18 AM",
    lastObserved: "19 Apr 2026, 04:40 PM",
    status: "Certificate Transparency Lead",
    note: "Fictional shared SAN TLS certificate observed across two demo portals.",
    evidenceReferences: ["EVD-DEMO-147 · TLS cert fingerprint"],
  },
  {
    id: "ind-gw-01",
    label: "PayRoute-Demo-GW",
    nodeType: "Payment Gateway",
    campaignId: "CL-117",
    risk: "Low",
    firstObserved: "14 Apr 2026, 01:45 PM",
    lastObserved: "18 Apr 2026, 08:00 PM",
    status: "Aggregator Context",
    note: "Third-party demo checkout aggregator shared by thousands of legitimate and unverified merchants.",
    evidenceReferences: ["EVD-DEMO-148 · Checkout trace"],
  },
  // Multiple Complaint Nodes (Small Slate Squares)
  {
    id: "cmp-0481",
    label: "DEMO-CC-0481",
    shortLabel: "CC-0481",
    nodeType: "Complaint",
    campaignId: "CL-103",
    risk: "High",
    district: "Erode",
    reportedLoss: "₹4,80,000",
    firstObserved: "12 Apr 2026, 10:24 AM",
    lastObserved: "18 Apr 2026, 06:40 PM",
    status: "Under Investigation",
    note: "Fictional investment portal complaint citing shared UPI ID, phone, and Telegram channel.",
    evidenceReferences: ["EVD-DEMO-142 · Web capture", "EVD-DEMO-140 · Payment receipt"],
  },
  {
    id: "cmp-0482",
    label: "DEMO-CC-0482",
    shortLabel: "CC-0482",
    nodeType: "Complaint",
    campaignId: "CL-103",
    risk: "High",
    district: "Coimbatore",
    reportedLoss: "₹2,15,000",
    firstObserved: "13 Apr 2026, 02:10 PM",
    lastObserved: "18 Apr 2026, 05:30 PM",
    status: "Under Investigation",
    note: "Fictional investment complaint linked through identical UPI handle and phone number.",
    evidenceReferences: ["EVD-DEMO-140 · Payment receipt"],
  },
  {
    id: "cmp-0483",
    label: "DEMO-CC-0483",
    shortLabel: "CC-0483",
    nodeType: "Complaint",
    campaignId: "CL-103",
    risk: "High",
    district: "Chennai",
    reportedLoss: "₹3,40,000",
    firstObserved: "14 Apr 2026, 09:40 AM",
    lastObserved: "18 Apr 2026, 04:15 PM",
    status: "Awaiting Evidence",
    note: "Fictional VIP trading desk complaint referencing demo.sender@upi.invalid and portal-review.example.net.",
    evidenceReferences: ["EVD-DEMO-142 · Web capture"],
  },
  {
    id: "cmp-0484",
    label: "DEMO-CC-0484",
    shortLabel: "CC-0484",
    nodeType: "Complaint",
    campaignId: "CL-103",
    risk: "Medium",
    district: "Erode",
    reportedLoss: "₹95,000",
    firstObserved: "15 Apr 2026, 06:12 PM",
    lastObserved: "18 Apr 2026, 03:00 PM",
    status: "Under Investigation",
    note: "Fictional deposit complaint naming demo.sender@upi.invalid.",
    evidenceReferences: ["EVD-DEMO-140 · Payment receipt"],
  },
  {
    id: "cmp-0485",
    label: "DEMO-CC-0485",
    shortLabel: "CC-0485",
    nodeType: "Complaint",
    campaignId: "CL-103",
    risk: "Medium",
    district: "Salem",
    reportedLoss: "₹1,62,000",
    firstObserved: "16 Apr 2026, 11:30 AM",
    lastObserved: "19 Apr 2026, 10:15 AM",
    status: "Under Investigation",
    note: "Fictional investment complaint sharing demo.sender@upi.invalid and Telegram group invite.",
    evidenceReferences: ["EVD-DEMO-145 · Chat export archive"],
  },
  {
    id: "cmp-0486",
    label: "DEMO-CC-0486",
    shortLabel: "CC-0486",
    nodeType: "Complaint",
    campaignId: "CL-117",
    risk: "High",
    district: "Salem",
    reportedLoss: "₹1,84,000",
    firstObserved: "15 Apr 2026, 04:20 PM",
    lastObserved: "19 Apr 2026, 02:15 PM",
    status: "Under Investigation",
    note: "Fictional trading app complaint sharing +91 90000 00142 and Instagram lead.",
    evidenceReferences: ["EVD-DEMO-144 · Call log screenshot"],
  },
  {
    id: "cmp-0487",
    label: "DEMO-CC-0487",
    shortLabel: "CC-0487",
    nodeType: "Complaint",
    campaignId: "CL-117",
    risk: "Medium",
    district: "Madurai",
    reportedLoss: "₹78,500",
    firstObserved: "16 Apr 2026, 01:05 PM",
    lastObserved: "18 Apr 2026, 08:00 PM",
    status: "Awaiting Evidence",
    note: "Fictional trading portal complaint routed through PayRoute-Demo-GW and shared SSL cert.",
    evidenceReferences: ["EVD-DEMO-147 · TLS cert fingerprint"],
  },
  {
    id: "cmp-0488",
    label: "DEMO-CC-0488",
    shortLabel: "CC-0488",
    nodeType: "Complaint",
    campaignId: "CL-125",
    risk: "Medium",
    district: "Vellore",
    reportedLoss: "₹54,000",
    firstObserved: "17 Apr 2026, 10:45 AM",
    lastObserved: "19 Apr 2026, 09:30 AM",
    status: "New",
    note: "Fictional executive impersonation complaint citing analyst@example.invalid and shared nameserver.",
    evidenceReferences: ["EVD-DEMO-139 · Email header extract"],
  },
];

export const fraudGraphEdges: FraudGraphEdgeRecord[] = [
  // ONE UPI ID -> 5 COMPLAINTS (Strong thick solid green lines)
  {
    id: "edge-upi-481",
    source: "ind-upi-01",
    target: "cmp-0481",
    relationType: "SHARED_UPI",
    confidence: "High",
    strength: "strong",
    evidenceSummary:
      "Exact UPI handle extracted from payment receipt screenshot attached to DEMO-CC-0481.",
    evidenceIds: ["EVD-DEMO-140"],
  },
  {
    id: "edge-upi-482",
    source: "ind-upi-01",
    target: "cmp-0482",
    relationType: "SHARED_UPI",
    confidence: "High",
    strength: "strong",
    evidenceSummary: "Identical UPI VPA observed in bank transfer acknowledgment for DEMO-CC-0482.",
    evidenceIds: ["EVD-DEMO-140"],
  },
  {
    id: "edge-upi-483",
    source: "ind-upi-01",
    target: "cmp-0483",
    relationType: "SHARED_UPI",
    confidence: "High",
    strength: "strong",
    evidenceSummary:
      "Identical UPI VPA referenced in onboarding deposit instruction for DEMO-CC-0483.",
    evidenceIds: ["EVD-DEMO-142"],
  },
  {
    id: "edge-upi-484",
    source: "ind-upi-01",
    target: "cmp-0484",
    relationType: "SHARED_UPI",
    confidence: "High",
    strength: "strong",
    evidenceSummary: "Exact UPI VPA submitted by complainant in DEMO-CC-0484 intake form.",
    evidenceIds: ["EVD-DEMO-140"],
  },
  {
    id: "edge-upi-485",
    source: "ind-upi-01",
    target: "cmp-0485",
    relationType: "SHARED_UPI",
    confidence: "High",
    strength: "strong",
    evidenceSummary: "Exact UPI VPA observed inside Telegram transfer prompt for DEMO-CC-0485.",
    evidenceIds: ["EVD-DEMO-145"],
  },

  // ONE PHONE -> 3 COMPLAINTS (Strong thick solid sky-blue lines)
  {
    id: "edge-phone-481",
    source: "ind-phone-01",
    target: "cmp-0481",
    relationType: "SHARED_PHONE",
    confidence: "High",
    strength: "strong",
    evidenceSummary: "Caller number verified in call-detail capture submitted with DEMO-CC-0481.",
    evidenceIds: ["EVD-DEMO-144"],
  },
  {
    id: "edge-phone-482",
    source: "ind-phone-01",
    target: "cmp-0482",
    relationType: "SHARED_PHONE",
    confidence: "High",
    strength: "strong",
    evidenceSummary: "Same contact number appeared in WhatsApp onboarding chat for DEMO-CC-0482.",
    evidenceIds: ["EVD-DEMO-144"],
  },
  {
    id: "edge-phone-486",
    source: "ind-phone-01",
    target: "cmp-0486",
    relationType: "SHARED_PHONE",
    confidence: "High",
    strength: "strong",
    evidenceSummary:
      "Cross-cluster contact match: identical phone number used in CL-117 complaint DEMO-CC-0486.",
    evidenceIds: ["EVD-DEMO-144"],
  },

  // Social / Email / Domain direct & infrastructure relationships
  {
    id: "edge-social1-485",
    source: "ind-social-01",
    target: "cmp-0485",
    relationType: "SHARED_PHONE",
    confidence: "Medium",
    strength: "strong",
    evidenceSummary: "Telegram channel invite link forwarded to complainant in DEMO-CC-0485.",
    evidenceIds: ["EVD-DEMO-145"],
  },
  {
    id: "edge-social2-486",
    source: "ind-social-02",
    target: "cmp-0486",
    relationType: "SHARED_PHONE",
    confidence: "Medium",
    strength: "strong",
    evidenceSummary: "Instagram investment ad handle led complainant to DEMO-CC-0486 onboarding.",
    evidenceIds: ["EVD-DEMO-146"],
  },
  {
    id: "edge-domain-483",
    source: "ind-domain-01",
    target: "cmp-0483",
    relationType: "SHARED_HOSTING",
    confidence: "Medium",
    strength: "weak",
    evidenceSummary:
      "Domain portal-review.example.net submitted as landing URL in DEMO-CC-0483 (infrastructure lead).",
    evidenceIds: ["EVD-DEMO-142"],
  },
  {
    id: "edge-domain-ip",
    source: "ind-domain-01",
    target: "ind-ip-01",
    relationType: "SHARED_IP",
    confidence: "Low",
    strength: "weak",
    evidenceSummary:
      "Passive DNS A-record points to shared multi-tenant IPv4 192.0.2.41; does not establish common ownership.",
    evidenceIds: ["EVD-DEMO-141"],
  },
  {
    id: "edge-ip-484",
    source: "ind-ip-01",
    target: "cmp-0484",
    relationType: "SHARED_IP",
    confidence: "Low",
    strength: "weak",
    evidenceSummary:
      "Weak infrastructure association: link in DEMO-CC-0484 resolved to the same shared reverse proxy IP.",
    evidenceIds: ["EVD-DEMO-141"],
  },
  {
    id: "edge-domain-ns",
    source: "ind-domain-01",
    target: "ind-ns-01",
    relationType: "SHARED_HOSTING",
    confidence: "Low",
    strength: "weak",
    evidenceSummary:
      "Shared DNS nameserver ns1.demo-host.invalid — common commercial provider, low attribution confidence.",
    evidenceIds: ["EVD-DEMO-137"],
  },
  {
    id: "edge-ns-488",
    source: "ind-ns-01",
    target: "cmp-0488",
    relationType: "SHARED_HOSTING",
    confidence: "Low",
    strength: "weak",
    evidenceSummary:
      "Weak hosting overlap: spoofed portal in DEMO-CC-0488 uses the same commercial nameserver.",
    evidenceIds: ["EVD-DEMO-137"],
  },
  {
    id: "edge-email-488",
    source: "ind-email-01",
    target: "cmp-0488",
    relationType: "SHARED_PHONE",
    confidence: "Medium",
    strength: "strong",
    evidenceSummary:
      "Sender address analyst@example.invalid captured in DEMO-CC-0488 email header.",
    evidenceIds: ["EVD-DEMO-139"],
  },
  {
    id: "edge-ssl-domain",
    source: "ind-ssl-01",
    target: "ind-domain-01",
    relationType: "SAME_SSL_CERT",
    confidence: "Medium",
    strength: "weak",
    evidenceSummary:
      "Certificate transparency log shows portal-review.example.net listed in SAN of certificate SHA256:9f4a…c21e.",
    evidenceIds: ["EVD-DEMO-147"],
  },
  {
    id: "edge-ssl-487",
    source: "ind-ssl-01",
    target: "cmp-0487",
    relationType: "SAME_SSL_CERT",
    confidence: "Medium",
    strength: "weak",
    evidenceSummary:
      "Portal captured in DEMO-CC-0487 presented the same TLS certificate fingerprint.",
    evidenceIds: ["EVD-DEMO-147"],
  },
  {
    id: "edge-gw-487",
    source: "ind-gw-01",
    target: "cmp-0487",
    relationType: "SHARED_GATEWAY",
    confidence: "Low",
    strength: "weak",
    evidenceSummary:
      "Weak payment infrastructure link: checkout link routed through shared gateway PayRoute-Demo-GW.",
    evidenceIds: ["EVD-DEMO-148"],
  },
  {
    id: "edge-gw-482",
    source: "ind-gw-01",
    target: "cmp-0482",
    relationType: "SHARED_GATEWAY",
    confidence: "Low",
    strength: "weak",
    evidenceSummary:
      "Weak payment infrastructure link: initial payment redirect in DEMO-CC-0482 used the same third-party gateway.",
    evidenceIds: ["EVD-DEMO-148"],
  },
];

// ============================================================================
// PAGE 2 — BEHAVIOURAL SIMILARITY GRAPH (CAMPAIGN <-> CAMPAIGN)
// ============================================================================

export type BehaviouralCampaignNode = {
  id: string;
  name: string;
  category: string;
  complaintCount: number;
  indicatorCount: number;
  districts: string[];
  primaryIndicator: string;
  status: "Active Pattern" | "Under Review" | "Monitoring";
  risk: "High" | "Medium" | "Low";
  lastActivity: string;
};

export type BehaviouralSimilarityEdge = {
  id: string;
  source: string;
  target: string;
  similarityScore: number;
  languageSimilarity: number;
  urgencyPhrases: number;
  messageStructure: number;
  timingEvidence: "Available" | "Unavailable";
  timingDetail: string;
  confidence: EvidenceConfidence;
  sourceExcerpt: string;
  targetExcerpt: string;
  matchedPhrases: string[];
  sharedIndicatorForRegionalTrace: string;
};

export const behaviouralCampaignNodes: BehaviouralCampaignNode[] = [
  {
    id: "CL-103",
    name: "Investment Scam Syndicate",
    category: "Fake Institutional Equity & IPO Allocation",
    complaintCount: 14,
    indicatorCount: 6,
    districts: ["Erode", "Coimbatore", "Chennai"],
    primaryIndicator: "demo.sender@upi.invalid",
    status: "Active Pattern",
    risk: "High",
    lastActivity: "19 Apr 2026",
  },
  {
    id: "CL-117",
    name: "Fake Trading Portal Wave",
    category: "Simulated Margin & VIP Trading Desk",
    complaintCount: 11,
    indicatorCount: 5,
    districts: ["Salem", "Erode", "Madurai"],
    primaryIndicator: "+91 90000 00142",
    status: "Active Pattern",
    risk: "High",
    lastActivity: "19 Apr 2026",
  },
  {
    id: "CL-125",
    name: "Executive Impersonation Alerts",
    category: "Urgent Account & KYC Settlement Prompt",
    complaintCount: 8,
    indicatorCount: 4,
    districts: ["Coimbatore", "Vellore"],
    primaryIndicator: "portal-review.example.net",
    status: "Under Review",
    risk: "Medium",
    lastActivity: "18 Apr 2026",
  },
  {
    id: "CL-131",
    name: "Prepaid Task Commission Wave",
    category: "Tiered Rating & Rebate Transfer",
    complaintCount: 6,
    indicatorCount: 3,
    districts: ["Salem", "Tiruchirappalli"],
    primaryIndicator: "192.0.2.41",
    status: "Monitoring",
    risk: "Low",
    lastActivity: "17 Apr 2026",
  },
];

export const behaviouralSimilarityEdges: BehaviouralSimilarityEdge[] = [
  {
    id: "sim-cl103-cl117",
    source: "CL-103",
    target: "CL-117",
    similarityScore: 87,
    languageSimilarity: 90,
    urgencyPhrases: 92,
    messageStructure: 88,
    timingEvidence: "Available",
    timingDetail:
      "Verified from captured message dispatch metadata (09:15–11:40 IST burst alignment across 4 sessions). Citizen complaint filing times are strictly excluded.",
    confidence: "High",
    sourceExcerpt:
      "Dear Investor, your institutional VIP desk slot is approved for today's block allocation. Complete KYC transfer within 15 minutes to lock the guaranteed 18% weekly return before the settlement window closes.",
    targetExcerpt:
      "Hello Member, our institutional VIP desk has reserved your margin tier. Please complete KYC transfer within 15 minutes via the desk link to activate your guaranteed 18% weekly return before the settlement window closes.",
    matchedPhrases: [
      "institutional VIP desk",
      "complete KYC transfer within 15 minutes",
      "guaranteed 18% weekly return",
      "settlement window closes",
    ],
    sharedIndicatorForRegionalTrace: "demo.sender@upi.invalid",
  },
  {
    id: "sim-cl103-cl125",
    source: "CL-103",
    target: "CL-125",
    similarityScore: 74,
    languageSimilarity: 78,
    urgencyPhrases: 76,
    messageStructure: 71,
    timingEvidence: "Unavailable",
    timingDetail:
      "Timing evidence: Unavailable — CL-125 submissions contain only citizen complaint filing timestamps, which are never treated as scammer activity time.",
    confidence: "Medium",
    sourceExcerpt:
      "Final reminder: verify your beneficiary profile on the official review portal immediately. Unverified accounts will face temporary freeze after the settlement window closes.",
    targetExcerpt:
      "Urgent notice: verify your beneficiary profile using the attached official review portal immediately to avoid a temporary freeze when the settlement window closes today.",
    matchedPhrases: [
      "verify your beneficiary profile",
      "official review portal immediately",
      "temporary freeze",
      "settlement window closes",
    ],
    sharedIndicatorForRegionalTrace: "portal-review.example.net",
  },
  {
    id: "sim-cl117-cl125",
    source: "CL-117",
    target: "CL-125",
    similarityScore: 71,
    languageSimilarity: 73,
    urgencyPhrases: 75,
    messageStructure: 68,
    timingEvidence: "Unavailable",
    timingDetail:
      "Timing evidence: Unavailable — screenshot-only captures lack verifiable dispatch headers; complaint reporting time is never substituted.",
    confidence: "Medium",
    sourceExcerpt:
      "Action required now: confirm your desk verification code and reply with payment reference screenshot so compliance can clear your pending withdrawal queue.",
    targetExcerpt:
      "Action required now: confirm your desk verification code on the portal and upload your payment reference screenshot immediately to clear the pending withdrawal queue.",
    matchedPhrases: [
      "Action required now",
      "confirm your desk verification code",
      "payment reference screenshot",
      "pending withdrawal queue",
    ],
    sharedIndicatorForRegionalTrace: "+91 90000 00142",
  },
  {
    id: "sim-cl117-cl131",
    source: "CL-117",
    target: "CL-131",
    similarityScore: 62,
    languageSimilarity: 65,
    urgencyPhrases: 68,
    messageStructure: 57,
    timingEvidence: "Unavailable",
    timingDetail:
      "Timing evidence: Unavailable — no verified sender dispatch headers available for CL-131.",
    confidence: "Low",
    sourceExcerpt:
      "Complete the next merchant settlement step today to unlock your bonus commission tier and instant payout confirmation.",
    targetExcerpt:
      "Finish your prepaid task round now to unlock your bonus commission tier and receive instant payout confirmation in your wallet.",
    matchedPhrases: ["unlock your bonus commission tier", "instant payout confirmation"],
    sharedIndicatorForRegionalTrace: "192.0.2.41",
  },
  {
    id: "sim-cl103-cl131",
    source: "CL-103",
    target: "CL-131",
    similarityScore: 56,
    languageSimilarity: 58,
    urgencyPhrases: 61,
    messageStructure: 52,
    timingEvidence: "Unavailable",
    timingDetail:
      "Timing evidence: Unavailable — missing raw transport timestamps; filing timestamps excluded.",
    confidence: "Low",
    sourceExcerpt:
      "Respond within 15 minutes with your transfer screenshot so our support coordinator can credit your account.",
    targetExcerpt:
      "Reply within 15 minutes with the transfer screenshot so the task coordinator can release your rebate.",
    matchedPhrases: ["within 15 minutes", "transfer screenshot"],
    sharedIndicatorForRegionalTrace: "192.0.2.41",
  },
];

// ============================================================================
// PAGE 3 — INTELLIGENCE NETWORK GRAPH (LOCAL -> DISTRICT -> STATE -> INTER-STATE -> NATIONAL)
// ============================================================================

export type IntelligenceTier = "Local" | "District" | "State" | "Inter-State" | "National";

export type IntelligenceNodeRecord = {
  id: string;
  name: string;
  subtitle: string;
  tier: IntelligenceTier;
  disabled?: boolean;
  connectionStatus: string;
  lastSynchronisation: string;
  totalIndicators: number;
  matchedIndicators: number;
  securityStatus: string;
  psiMode: string;
  matchedCampaignIds: string[];
  matchedIndicatorValues: string[];
};

export type IntelligenceEdgeRecord = {
  id: string;
  source: string;
  target: string;
  protocolLabel: string;
  confidence: EvidenceConfidence;
  disabled?: boolean;
  matchedCount: number;
  psiStatus: "PSI Authorised · Simulated" | "Simulated Tier Sync" | "Future Interface · Disabled";
  evidenceNote: string;
};

export type CrossLevelIndicatorFlow = {
  id: string;
  indicator: string;
  type: FraudGraphNodeType;
  localCount: number;
  districtCount: number;
  stateCount: number;
  interStateCount: number;
  highestLevelReached: Exclude<IntelligenceTier, "National">;
  officerVerifiedStatus: "Officer Verified" | "Pending Review" | "Unverified Lead";
  campaignIds: string[];
  matchedNodeIds: string[];
};

export const intelligenceLevelNodes: IntelligenceNodeRecord[] = [
  {
    id: "node-erode",
    name: "Erode",
    subtitle: "Local Cyber Crime PS (Synthetic Demo)",
    tier: "Local",
    connectionStatus: "Simulated Local Sync",
    lastSynchronisation: "29 Nov 2026, 09:42 AM",
    totalIndicators: 48,
    matchedIndicators: 9,
    securityStatus: "SHA-256 PSI Blinded · Demo",
    psiMode: "Local Demo Node (No Live Network)",
    matchedCampaignIds: ["CL-103", "CL-117"],
    matchedIndicatorValues: [
      "demo.sender@upi.invalid",
      "+91 90000 00142",
      "portal-review.example.net",
      "t.me/invest_demo_01",
    ],
  },
  {
    id: "node-salem",
    name: "Salem",
    subtitle: "District Cyber Crime Unit (Synthetic Demo)",
    tier: "District",
    connectionStatus: "PSI Authorised · Simulated",
    lastSynchronisation: "29 Nov 2026, 09:38 AM",
    totalIndicators: 112,
    matchedIndicators: 16,
    securityStatus: "PSI Hash-Only · Simulated",
    psiMode: "Authorised Demo PSI Channel",
    matchedCampaignIds: ["CL-103", "CL-117", "CL-131"],
    matchedIndicatorValues: ["demo.sender@upi.invalid", "+91 90000 00142", "192.0.2.41"],
  },
  {
    id: "node-coimbatore",
    name: "Coimbatore",
    subtitle: "District Cyber Crime Unit (Synthetic Demo)",
    tier: "District",
    connectionStatus: "PSI Authorised · Simulated",
    lastSynchronisation: "29 Nov 2026, 09:40 AM",
    totalIndicators: 146,
    matchedIndicators: 21,
    securityStatus: "PSI Hash-Only · Simulated",
    psiMode: "Authorised Demo PSI Channel",
    matchedCampaignIds: ["CL-103", "CL-125"],
    matchedIndicatorValues: [
      "demo.sender@upi.invalid",
      "portal-review.example.net",
      "analyst@example.invalid",
    ],
  },
  {
    id: "node-tamil-nadu",
    name: "Tamil Nadu",
    subtitle: "State Cyber Crime Wing HQ (Synthetic Demo)",
    tier: "State",
    connectionStatus: "PSI Hub · Simulated",
    lastSynchronisation: "29 Nov 2026, 09:44 AM",
    totalIndicators: 428,
    matchedIndicators: 34,
    securityStatus: "Zero-PII PSI Vault · Simulated",
    psiMode: "State Demo Aggregation Hub",
    matchedCampaignIds: ["CL-103", "CL-117", "CL-125", "CL-131"],
    matchedIndicatorValues: [
      "demo.sender@upi.invalid",
      "+91 90000 00142",
      "portal-review.example.net",
      "t.me/invest_demo_01",
      "192.0.2.41",
      "SHA256:9f4a…c21e",
    ],
  },
  {
    id: "node-karnataka",
    name: "Karnataka",
    subtitle: "Simulated Inter-State PSI Peer",
    tier: "Inter-State",
    connectionStatus: "PSI Authorised · Simulated",
    lastSynchronisation: "29 Nov 2026, 09:30 AM",
    totalIndicators: 318,
    matchedIndicators: 14,
    securityStatus: "Double-Blinded PSI · Simulated",
    psiMode: "Simulated Inter-State MOU",
    matchedCampaignIds: ["CL-103", "CL-117"],
    matchedIndicatorValues: ["demo.sender@upi.invalid", "+91 90000 00142", "t.me/invest_demo_01"],
  },
  {
    id: "node-kerala",
    name: "Kerala",
    subtitle: "Simulated Inter-State PSI Peer",
    tier: "Inter-State",
    connectionStatus: "PSI Authorised · Simulated",
    lastSynchronisation: "29 Nov 2026, 09:27 AM",
    totalIndicators: 264,
    matchedIndicators: 11,
    securityStatus: "Double-Blinded PSI · Simulated",
    psiMode: "Simulated Inter-State MOU",
    matchedCampaignIds: ["CL-103", "CL-117"],
    matchedIndicatorValues: ["demo.sender@upi.invalid", "+91 90000 00142"],
  },
  {
    id: "node-national",
    name: "National",
    subtitle: "Future National Federation · Disabled",
    tier: "National",
    disabled: true,
    connectionStatus: "Disabled (Future Roadmap)",
    lastSynchronisation: "Not connected",
    totalIndicators: 0,
    matchedIndicators: 0,
    securityStatus: "Not Provisioned (Future)",
    psiMode: "Disabled — Future Architecture Only",
    matchedCampaignIds: [],
    matchedIndicatorValues: [],
  },
];

export const intelligencePsiEdges: IntelligenceEdgeRecord[] = [
  {
    id: "psi-erode-salem",
    source: "node-erode",
    target: "node-salem",
    protocolLabel: "PSI · Authorised (Simulated)",
    confidence: "High",
    matchedCount: 6,
    psiStatus: "PSI Authorised · Simulated",
    evidenceNote:
      "Simulated hash intersection between Erode Local PS and Salem District Unit; zero raw victim PII exchanged.",
  },
  {
    id: "psi-erode-coimbatore",
    source: "node-erode",
    target: "node-coimbatore",
    protocolLabel: "PSI · Authorised (Simulated)",
    confidence: "High",
    matchedCount: 7,
    psiStatus: "PSI Authorised · Simulated",
    evidenceNote:
      "Simulated hash intersection between Erode Local PS and Coimbatore District Unit for UPI and domain hashes.",
  },
  {
    id: "psi-salem-tn",
    source: "node-salem",
    target: "node-tamil-nadu",
    protocolLabel: "Simulated Tier Sync",
    confidence: "High",
    matchedCount: 16,
    psiStatus: "Simulated Tier Sync",
    evidenceNote:
      "Simulated upward roll-up of non-identifying indicator hashes to Tamil Nadu State HQ demo vault.",
  },
  {
    id: "psi-coimbatore-tn",
    source: "node-coimbatore",
    target: "node-tamil-nadu",
    protocolLabel: "Simulated Tier Sync",
    confidence: "High",
    matchedCount: 21,
    psiStatus: "Simulated Tier Sync",
    evidenceNote:
      "Simulated upward roll-up of non-identifying indicator hashes from Coimbatore District to State HQ.",
  },
  {
    id: "psi-tn-karnataka",
    source: "node-tamil-nadu",
    target: "node-karnataka",
    protocolLabel: "PSI · Authorised (Simulated)",
    confidence: "High",
    matchedCount: 14,
    psiStatus: "PSI Authorised · Simulated",
    evidenceNote:
      "Simulated inter-state Private Set Intersection exchange with Karnataka peer; no live police network connection.",
  },
  {
    id: "psi-tn-kerala",
    source: "node-tamil-nadu",
    target: "node-kerala",
    protocolLabel: "PSI · Authorised (Simulated)",
    confidence: "Medium",
    matchedCount: 11,
    psiStatus: "PSI Authorised · Simulated",
    evidenceNote:
      "Simulated inter-state Private Set Intersection exchange with Kerala peer; officer verification required before action.",
  },
  {
    id: "psi-karnataka-national",
    source: "node-karnataka",
    target: "node-national",
    protocolLabel: "Future · Disabled",
    confidence: "Low",
    disabled: true,
    matchedCount: 0,
    psiStatus: "Future Interface · Disabled",
    evidenceNote: "Disabled placeholder illustrating future national federation layer.",
  },
  {
    id: "psi-kerala-national",
    source: "node-kerala",
    target: "node-national",
    protocolLabel: "Future · Disabled",
    confidence: "Low",
    disabled: true,
    matchedCount: 0,
    psiStatus: "Future Interface · Disabled",
    evidenceNote: "Disabled placeholder illustrating future national federation layer.",
  },
];

export const crossLevelIndicatorFlows: CrossLevelIndicatorFlow[] = [
  {
    id: "flow-upi-01",
    indicator: "demo.sender@upi.invalid",
    type: "UPI ID",
    localCount: 3,
    districtCount: 5,
    stateCount: 11,
    interStateCount: 14,
    highestLevelReached: "Inter-State",
    officerVerifiedStatus: "Officer Verified",
    campaignIds: ["CL-103", "CL-117"],
    matchedNodeIds: [
      "node-erode",
      "node-salem",
      "node-coimbatore",
      "node-tamil-nadu",
      "node-karnataka",
      "node-kerala",
    ],
  },
  {
    id: "flow-phone-01",
    indicator: "+91 90000 00142",
    type: "Phone",
    localCount: 2,
    districtCount: 4,
    stateCount: 8,
    interStateCount: 10,
    highestLevelReached: "Inter-State",
    officerVerifiedStatus: "Officer Verified",
    campaignIds: ["CL-103", "CL-117"],
    matchedNodeIds: [
      "node-erode",
      "node-salem",
      "node-tamil-nadu",
      "node-karnataka",
      "node-kerala",
    ],
  },
  {
    id: "flow-domain-01",
    indicator: "portal-review.example.net",
    type: "Domain/URL",
    localCount: 2,
    districtCount: 3,
    stateCount: 7,
    interStateCount: 0,
    highestLevelReached: "State",
    officerVerifiedStatus: "Officer Verified",
    campaignIds: ["CL-103", "CL-125"],
    matchedNodeIds: ["node-erode", "node-coimbatore", "node-tamil-nadu"],
  },
  {
    id: "flow-social-01",
    indicator: "t.me/invest_demo_01",
    type: "Social Handle",
    localCount: 1,
    districtCount: 3,
    stateCount: 6,
    interStateCount: 4,
    highestLevelReached: "Inter-State",
    officerVerifiedStatus: "Pending Review",
    campaignIds: ["CL-103"],
    matchedNodeIds: ["node-erode", "node-tamil-nadu", "node-karnataka"],
  },
  {
    id: "flow-ip-01",
    indicator: "192.0.2.41",
    type: "IP Address",
    localCount: 1,
    districtCount: 2,
    stateCount: 4,
    interStateCount: 0,
    highestLevelReached: "State",
    officerVerifiedStatus: "Unverified Lead",
    campaignIds: ["CL-103", "CL-131"],
    matchedNodeIds: ["node-salem", "node-tamil-nadu"],
  },
  {
    id: "flow-email-01",
    indicator: "analyst@example.invalid",
    type: "Email",
    localCount: 1,
    districtCount: 2,
    stateCount: 0,
    interStateCount: 0,
    highestLevelReached: "District",
    officerVerifiedStatus: "Pending Review",
    campaignIds: ["CL-125"],
    matchedNodeIds: ["node-coimbatore"],
  },
  {
    id: "flow-ssl-01",
    indicator: "SHA256:9f4a…c21e",
    type: "SSL Certificate",
    localCount: 1,
    districtCount: 1,
    stateCount: 3,
    interStateCount: 0,
    highestLevelReached: "State",
    officerVerifiedStatus: "Unverified Lead",
    campaignIds: ["CL-103", "CL-117"],
    matchedNodeIds: ["node-tamil-nadu"],
  },
];
