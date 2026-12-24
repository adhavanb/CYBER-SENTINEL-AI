import {
  behaviouralCampaignNodes,
  behaviouralSimilarityEdges,
  crossLevelIndicatorFlows,
  fraudGraphCampaigns,
  fraudGraphEdges,
  fraudGraphNodes,
  intelligenceLevelNodes,
  intelligencePsiEdges,
  type BehaviouralCampaignNode,
  type BehaviouralSimilarityEdge,
  type CrossLevelIndicatorFlow,
  type EvidenceConfidence,
  type FraudGraphCampaign,
  type FraudGraphEdgeRecord,
  type FraudGraphEdgeType,
  type FraudGraphNodeRecord,
  type FraudGraphNodeType,
  type IntelligenceEdgeRecord,
  type IntelligenceNodeRecord,
} from "@/lib/graph-intelligence-data";

export const SYNTHETIC_DEMO_BANNER =
  "SYNTHETIC DEMO DATA — FICTIONAL INFORMATION, NOT REAL POLICE EVIDENCE.";

export type VerificationStatus =
  | "Simulated — Unverified"
  | "Pending Officer Review"
  | "Officer Verified (Demo)"
  | "Rejected"
  | "Needs Review";

export const VERIFICATION_STATUSES: readonly VerificationStatus[] = [
  "Simulated — Unverified",
  "Pending Officer Review",
  "Officer Verified (Demo)",
  "Needs Review",
  "Rejected",
] as const;

export function normalizeVerificationStatus(raw: string | undefined | null): VerificationStatus {
  const cleaned = (raw ?? "").trim();
  if (cleaned === "Officer Verified (Demo)") return "Officer Verified (Demo)";
  if (cleaned === "Pending Officer Review") return "Pending Officer Review";
  if (cleaned === "Rejected") return "Rejected";
  if (cleaned === "Needs Review") return "Needs Review";
  return "Simulated — Unverified";
}

export type WorkflowStepId =
  | "upload"
  | "validation"
  | "extraction"
  | "correlation"
  | "website"
  | "payment"
  | "risk"
  | "fraud-network"
  | "behavioural-similarity"
  | "intelligence-network"
  | "evidence"
  | "verification"
  | "report";

export type WorkflowStepMeta = {
  number: number;
  id: WorkflowStepId;
  label: string;
  shortLabel: string;
  screen: string;
};

export const WORKFLOW_STEPS: readonly WorkflowStepMeta[] = [
  {
    number: 1,
    id: "upload",
    label: "Complaint Upload",
    shortLabel: "Upload",
    screen: "upload-complaints",
  },
  {
    number: 2,
    id: "validation",
    label: "Data Validation",
    shortLabel: "Validate",
    screen: "upload-complaints",
  },
  {
    number: 3,
    id: "extraction",
    label: "Indicator Extraction",
    shortLabel: "Extract",
    screen: "extracted-indicators",
  },
  {
    number: 4,
    id: "correlation",
    label: "Intelligence Correlation",
    shortLabel: "Correlate",
    screen: "investigation-workspace",
  },
  {
    number: 5,
    id: "website",
    label: "Website Investigation",
    shortLabel: "Website",
    screen: "website-investigation",
  },
  {
    number: 6,
    id: "payment",
    label: "Payment Analysis",
    shortLabel: "Payment",
    screen: "payment-analysis",
  },
  { number: 7, id: "risk", label: "Risk Scoring", shortLabel: "Risk", screen: "risk-analysis" },
  {
    number: 8,
    id: "fraud-network",
    label: "Fraud Network Graph",
    shortLabel: "Fraud Graph",
    screen: "fraud-network",
  },
  {
    number: 9,
    id: "behavioural-similarity",
    label: "Behavioural Similarity",
    shortLabel: "Similarity",
    screen: "campaign-similarity",
  },
  {
    number: 10,
    id: "intelligence-network",
    label: "Intelligence Network",
    shortLabel: "Intel Net",
    screen: "intelligence-sharing",
  },
  {
    number: 11,
    id: "evidence",
    label: "Evidence Management",
    shortLabel: "Evidence",
    screen: "evidence-management",
  },
  {
    number: 12,
    id: "verification",
    label: "Officer Verification",
    shortLabel: "Verify",
    screen: "investigation-workspace",
  },
  { number: 13, id: "report", label: "Report Generation", shortLabel: "Report", screen: "reports" },
] as const;

export type DataProvenanceOrigin = "SYNTHETIC_DEMO" | "SERVER_GENERATED";

export type ReportGenerationStatus = "Generated" | "Draft" | "Queued" | "Failed";

export type ExtractionMethod = "regex" | "ollama_qwen2.5_3b" | "hybrid" | "manual";

export type ExtractionLanguage = "en" | "ta" | "tanglish" | "mixed";

export type WebsiteInspectionStatus = "completed" | "safety_blocked" | "unavailable" | "timeout";

export type LegalReviewStatus =
  | "Draft — Requires Authorized Human & Legal Review"
  | "Under Legal Review"
  | "Approved for Official Channel";

export type WebsiteFinding = {
  investigationId?: string;
  url: string;
  finalUrl?: string;
  domain: string;
  httpStatus: string;
  redirectChain: string;
  sslStatus: string;
  suspiciousForms: number;
  ipAddress: string;
  nameserver: string;
  registrar: string;
  urgencySignals: string[];
  screenshotSha256?: string;
  inspectionStatus?: WebsiteInspectionStatus;
  safetyBlockReason?: string;
  reviewedAt: string;
  findingOrigin: VerificationStatus;
  recordOrigin?: DataProvenanceOrigin;
};

export type PaymentFinding = {
  id: string;
  referenceType: "UPI ID" | "Payment Gateway" | "Payment Link" | "Bank Reference";
  value: string;
  gatewayName: string;
  reportedAmount: string;
  repeatedCount: number;
  verificationStatus: VerificationStatus;
};

export type RiskFactor = {
  label: string;
  score: number;
  severity: "High" | "Medium" | "Low";
  evidenceSource: string;
  confidence: EvidenceConfidence;
};

export type RiskAssessment = {
  compositeScore: number;
  websiteRisk: number;
  paymentRisk: number;
  confidencePct: number;
  category: "Elevated" | "Moderate" | "Low";
  factors: RiskFactor[];
  triggeredRules?: string[];
  evidenceReferences?: string[];
  disclaimerLabel?: string;
  computedAt: string;
  origin: VerificationStatus;
};

export type CentralComplaintRecord = {
  id: string;
  date: string;
  district: string;
  category: string;
  loss: string;
  lossNumeric: number;
  status: "New" | "Under investigation" | "Awaiting evidence" | "Resolved";
  priority: "High" | "Medium" | "Low";
  assignedTo: string;
  campaignId: string;
  narrative: string;
  intakeChannel: string;
  completedSteps: WorkflowStepId[];
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  officerNotes: string[];
  websiteFinding: WebsiteFinding | null;
  paymentFindings: PaymentFinding[];
  riskAssessment: RiskAssessment | null;
  recordOrigin?: DataProvenanceOrigin;
};

export type CentralIndicatorRecord = {
  id: string;
  value: string;
  normalizedValue?: string;
  originalSourceText?: string;
  sourcePosition?: { start: number; end: number };
  extractionMethod?: ExtractionMethod;
  languageDetected?: ExtractionLanguage;
  nodeType: Exclude<FraudGraphNodeType, "Complaint">;
  platformTag?: "Instagram" | "Facebook" | "Telegram" | "WhatsApp";
  sourceComplaintIds: string[];
  campaignId: string;
  risk: "High" | "Medium" | "Low";
  confidence: EvidenceConfidence;
  status: string;
  verificationStatus: VerificationStatus;
  firstObserved: string;
  lastObserved: string;
  note: string;
  evidenceIds: string[];
  recordOrigin?: DataProvenanceOrigin;
};

export type CentralEvidenceRecord = {
  id: string;
  type: string;
  title: string;
  complaintIds: string[];
  indicatorIds: string[];
  collectedAt: string;
  sha256: string;
  storageReference?: string;
  custodyStatus: "Integrity verified" | "Awaiting review" | "Pending hash";
  verificationStatus: VerificationStatus;
  officer: string;
  summary: string;
  recordOrigin?: DataProvenanceOrigin;
  hashOrigin?: DataProvenanceOrigin;
};

export type CentralAuditRecord = {
  id: string;
  time: string;
  officer: string;
  action: string;
  target: string;
  complaintId?: string;
  result: "Success" | "Draft" | "Simulated" | "Error";
};

export type GeneratedReportRecord = {
  id: string;
  complaintId: string;
  reportType: string;
  createdAt: string;
  preparedBy: string;
  verificationStatus: VerificationStatus;
  content: string;
  evidenceReferences?: string[];
  riskScoreSnapshot?: number | null;
  legalReviewStatus?: LegalReviewStatus;
  contentSha256?: string;
  recordOrigin?: DataProvenanceOrigin;
  generationStatus?: ReportGenerationStatus;
};

export type InvestigationDataset = {
  complaints: CentralComplaintRecord[];
  indicators: CentralIndicatorRecord[];
  evidence: CentralEvidenceRecord[];
  campaigns: FraudGraphCampaign[];
  behaviouralCampaigns: BehaviouralCampaignNode[];
  similarityEdges: BehaviouralSimilarityEdge[];
  fraudNodes: FraudGraphNodeRecord[];
  fraudEdges: FraudGraphEdgeRecord[];
  intelligenceNodes: IntelligenceNodeRecord[];
  intelligenceEdges: IntelligenceEdgeRecord[];
  crossLevelFlows: CrossLevelIndicatorFlow[];
  auditLog: CentralAuditRecord[];
  reports: GeneratedReportRecord[];
};

const initialEvidence: CentralEvidenceRecord[] = [
  {
    id: "EVD-DEMO-140",
    type: "Payment receipt extract",
    title: "UPI Transfer Screenshot & Reference Sheet (Synthetic)",
    complaintIds: ["DEMO-CC-0481", "DEMO-CC-0482", "DEMO-CC-0483", "DEMO-CC-0484", "DEMO-CC-0485"],
    indicatorIds: ["ind-upi-01"],
    collectedAt: "18 Apr 2026, 06:40 PM",
    sha256: "4c90e1f2…a1f38b",
    custodyStatus: "Integrity verified",
    verificationStatus: "Officer Verified (Demo)",
    officer: "SI. Karthik R",
    summary:
      "Fictional compiled UPI transfer slips submitted across five demonstration complaints referencing demo.sender@upi.invalid.",
  },
  {
    id: "EVD-DEMO-141",
    type: "Passive DNS & Indicator review",
    title: "DNS A-Record & Redirect Trace (Synthetic)",
    complaintIds: ["DEMO-CC-0481", "DEMO-CC-0483", "DEMO-CC-0484"],
    indicatorIds: ["ind-upi-01", "ind-ip-01", "ind-domain-01"],
    collectedAt: "16 Apr 2026, 03:20 PM",
    sha256: "b2d17a8c…4e7091",
    custodyStatus: "Awaiting review",
    verificationStatus: "Simulated — Unverified",
    officer: "Inspector Meena S",
    summary:
      "Synthetic passive DNS snapshot showing shared reverse-proxy IP 192.0.2.41; weak infrastructure association only.",
  },
  {
    id: "EVD-DEMO-142",
    type: "Web capture",
    title: "Portal Landing Page Snapshot — portal-review.example.net",
    complaintIds: ["DEMO-CC-0481", "DEMO-CC-0483"],
    indicatorIds: ["ind-domain-01", "ind-upi-01"],
    collectedAt: "15 Apr 2026, 10:42 AM",
    sha256: "7f3a44c0…91c2de",
    custodyStatus: "Integrity verified",
    verificationStatus: "Officer Verified (Demo)",
    officer: "SI. Karthik R",
    summary:
      "Offline synthetic HTML capture of simulated investment onboarding page featuring urgency countdown language and unverified payment prompt.",
  },
  {
    id: "EVD-DEMO-144",
    type: "Call & Chat Metadata",
    title: "Complainant Call Log & WhatsApp Contact Capture (Synthetic)",
    complaintIds: ["DEMO-CC-0481", "DEMO-CC-0482", "DEMO-CC-0486"],
    indicatorIds: ["ind-phone-01"],
    collectedAt: "19 Apr 2026, 02:15 PM",
    sha256: "9a18bc04…65ef21",
    custodyStatus: "Integrity verified",
    verificationStatus: "Officer Verified (Demo)",
    officer: "SI. Karthik R",
    summary:
      "Synthetic contact export showing repeated outreach from +91 90000 00142 across CL-103 and CL-117 demonstration cases.",
  },
  {
    id: "EVD-DEMO-145",
    type: "Social channel archive",
    title: "Telegram Group Invite & Message Export (Synthetic)",
    complaintIds: ["DEMO-CC-0485"],
    indicatorIds: ["ind-social-tg"],
    collectedAt: "17 Apr 2026, 08:15 PM",
    sha256: "c054aa17…2f801a",
    custodyStatus: "Awaiting review",
    verificationStatus: "Simulated — Unverified",
    officer: "HC. Vignesh K",
    summary:
      "Fictional message transcript from t.me/invest_demo_01 containing scripted daily-return claims.",
  },
  {
    id: "EVD-DEMO-146",
    type: "Ad screenshot capture",
    title: "Instagram Sponsored Ad Capture (Synthetic)",
    complaintIds: ["DEMO-CC-0486"],
    indicatorIds: ["ind-social-ig"],
    collectedAt: "19 Apr 2026, 01:05 PM",
    sha256: "d17f08e2…77ab90",
    custodyStatus: "Awaiting review",
    verificationStatus: "Simulated — Unverified",
    officer: "Inspector Meena S",
    summary:
      "Synthetic social advertisement screenshot referencing @trade_boost_demo redirecting victims to onboarding chat.",
  },
  {
    id: "EVD-DEMO-137",
    type: "Domain & Nameserver record",
    title: "WHOIS & NS Record Snapshot — ns1.demo-host.invalid",
    complaintIds: ["DEMO-CC-0483", "DEMO-CC-0488"],
    indicatorIds: ["ind-ns-01", "ind-domain-01"],
    collectedAt: "17 Apr 2026, 09:40 AM",
    sha256: "93d012f9…2e884b",
    custodyStatus: "Awaiting review",
    verificationStatus: "Simulated — Unverified",
    officer: "SI. Karthik R",
    summary:
      "Commercial nameserver overlap observed in demonstration DNS output; not proof of common actor.",
  },
  {
    id: "EVD-DEMO-139",
    type: "Email header extract",
    title: "SMTP Header Dump — analyst@example.invalid (Synthetic)",
    complaintIds: ["DEMO-CC-0488", "DEMO-CC-0489"],
    indicatorIds: ["ind-email-01"],
    collectedAt: "18 Apr 2026, 04:10 PM",
    sha256: "85e29d10…0bc45f",
    custodyStatus: "Pending hash",
    verificationStatus: "Simulated — Unverified",
    officer: "HC. Vignesh K",
    summary: "Fictional email header collected during executive impersonation inquiry in CL-125.",
  },
  {
    id: "EVD-DEMO-147",
    type: "TLS Certificate capture",
    title: "X.509 Certificate Fingerprint — CN=*.demo-portal.invalid",
    complaintIds: ["DEMO-CC-0486", "DEMO-CC-0487"],
    indicatorIds: ["ind-ssl-01"],
    collectedAt: "19 Apr 2026, 04:00 PM",
    sha256: "f481cc3e…8a1120",
    custodyStatus: "Awaiting review",
    verificationStatus: "Simulated — Unverified",
    officer: "Inspector Meena S",
    summary:
      "Shared wildcard TLS certificate fingerprint across two simulated trading portal subdomains.",
  },
  {
    id: "EVD-DEMO-148",
    type: "Payment gateway redirect log",
    title: "Checkout Redirect Trace — PayFast-Demo Gateway",
    complaintIds: ["DEMO-CC-0482", "DEMO-CC-0487"],
    indicatorIds: ["ind-gw-01"],
    collectedAt: "19 Apr 2026, 05:10 PM",
    sha256: "e2094b71…9c3041",
    custodyStatus: "Awaiting review",
    verificationStatus: "Simulated — Unverified",
    officer: "SI. Karthik R",
    summary:
      "Shared third-party checkout redirect logged in two demo cases; weak infrastructure overlap only.",
  },
];

function buildInitialComplaints(): CentralComplaintRecord[] {
  return [
    {
      id: "DEMO-CC-0481",
      date: "12 Apr 2026",
      district: "Erode",
      category: "Investment scam",
      loss: "₹4,80,000",
      lossNumeric: 480000,
      status: "Under investigation",
      priority: "High",
      assignedTo: "SI. Karthik R",
      campaignId: "CL-103",
      narrative:
        "Fictional complainant in Erode reported joining a high-return trading portal (portal-review.example.net) after receiving an onboarding call from +91 90000 00142 and transferring ₹4,80,000 to demo.sender@upi.invalid.",
      intakeChannel: "Demo Intake Portal (Synthetic)",
      completedSteps: [
        "upload",
        "validation",
        "extraction",
        "correlation",
        "website",
        "payment",
        "risk",
        "fraud-network",
        "behavioural-similarity",
        "intelligence-network",
        "evidence",
      ],
      verificationStatus: "Simulated — Unverified",
      officerNotes: [
        "Initial UPI transfer receipt and portal capture archived under EVD-DEMO-140 and EVD-DEMO-142.",
      ],
      websiteFinding: {
        url: "https://portal-review.example.net/vip-desk",
        domain: "portal-review.example.net",
        httpStatus: "200 · Synthetic capture",
        redirectChain: "1 hop → signin-check.example.invalid",
        sslStatus: "Wildcard TLS present (unverified issuer)",
        suspiciousForms: 2,
        ipAddress: "192.0.2.41",
        nameserver: "ns1.demo-host.invalid",
        registrar: "Sample Registrar Ltd. (Demo)",
        urgencySignals: [
          "Urgent VIP allotment closes within 30 minutes",
          "Account KYC & bank credential capture form present",
        ],
        reviewedAt: "15 Apr 2026, 10:42 AM",
        findingOrigin: "Simulated — Unverified",
      },
      paymentFindings: [
        {
          id: "PAY-0481-1",
          referenceType: "UPI ID",
          value: "demo.sender@upi.invalid",
          gatewayName: "Unverified UPI Handle (Demo)",
          reportedAmount: "₹4,80,000",
          repeatedCount: 5,
          verificationStatus: "Officer Verified (Demo)",
        },
        {
          id: "PAY-0481-2",
          referenceType: "Payment Gateway",
          value: "PayFast-Demo Gateway",
          gatewayName: "PayFast-Demo Aggregator",
          reportedAmount: "₹1,20,000 (initial deposit)",
          repeatedCount: 2,
          verificationStatus: "Simulated — Unverified",
        },
      ],
      riskAssessment: {
        compositeScore: 84,
        websiteRisk: 78,
        paymentRisk: 88,
        confidencePct: 82,
        category: "Elevated",
        factors: [
          {
            label: "Repeated UPI handle across 5 complaints",
            score: 90,
            severity: "High",
            evidenceSource: "EVD-DEMO-140 · Payment receipt extract",
            confidence: "High",
          },
          {
            label: "Shared outreach phone across clusters",
            score: 84,
            severity: "High",
            evidenceSource: "EVD-DEMO-144 · Call & chat metadata",
            confidence: "High",
          },
          {
            label: "Urgency language & credential form on landing page",
            score: 78,
            severity: "Medium",
            evidenceSource: "EVD-DEMO-142 · Web capture",
            confidence: "Medium",
          },
          {
            label: "Shared proxy IP / commercial nameserver",
            score: 42,
            severity: "Low",
            evidenceSource: "EVD-DEMO-141 · Passive DNS snapshot",
            confidence: "Low",
          },
        ],
        computedAt: "18 Apr 2026, 06:55 PM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0482",
      date: "14 Apr 2026",
      district: "Coimbatore",
      category: "Investment scam",
      loss: "₹2,35,000",
      lossNumeric: 235000,
      status: "Under investigation",
      priority: "High",
      assignedTo: "SI. Karthik R",
      campaignId: "CL-103",
      narrative:
        "Fictional complainant in Coimbatore reported WhatsApp onboarding from +91 90000 00142 followed by UPI transfers via PayFast-Demo Gateway to demo.sender@upi.invalid.",
      intakeChannel: "Demo CSV Upload (Synthetic)",
      completedSteps: [
        "upload",
        "validation",
        "extraction",
        "correlation",
        "payment",
        "risk",
        "fraud-network",
      ],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Linked to CL-103 through shared UPI handle and outreach phone number."],
      websiteFinding: null,
      paymentFindings: [
        {
          id: "PAY-0482-1",
          referenceType: "UPI ID",
          value: "demo.sender@upi.invalid",
          gatewayName: "Unverified UPI Handle (Demo)",
          reportedAmount: "₹2,35,000",
          repeatedCount: 5,
          verificationStatus: "Officer Verified (Demo)",
        },
        {
          id: "PAY-0482-2",
          referenceType: "Payment Gateway",
          value: "PayFast-Demo Gateway",
          gatewayName: "PayFast-Demo Aggregator",
          reportedAmount: "₹2,35,000",
          repeatedCount: 2,
          verificationStatus: "Simulated — Unverified",
        },
      ],
      riskAssessment: {
        compositeScore: 80,
        websiteRisk: 60,
        paymentRisk: 86,
        confidencePct: 79,
        category: "Elevated",
        factors: [
          {
            label: "Shared UPI handle (5 complaints)",
            score: 88,
            severity: "High",
            evidenceSource: "EVD-DEMO-140",
            confidence: "High",
          },
          {
            label: "Shared outreach phone (3 complaints)",
            score: 82,
            severity: "High",
            evidenceSource: "EVD-DEMO-144",
            confidence: "High",
          },
          {
            label: "Shared payment gateway redirect",
            score: 48,
            severity: "Low",
            evidenceSource: "EVD-DEMO-148",
            confidence: "Low",
          },
        ],
        computedAt: "18 Apr 2026, 05:10 PM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0483",
      date: "15 Apr 2026",
      district: "Chennai",
      category: "Investment scam",
      loss: "₹3,10,000",
      lossNumeric: 310000,
      status: "Under investigation",
      priority: "High",
      assignedTo: "Inspector Meena S",
      campaignId: "CL-103",
      narrative:
        "Fictional complainant in Chennai accessed portal-review.example.net and transferred ₹3,10,000 to demo.sender@upi.invalid.",
      intakeChannel: "Demo Intake Portal (Synthetic)",
      completedSteps: [
        "upload",
        "validation",
        "extraction",
        "correlation",
        "website",
        "payment",
        "risk",
      ],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Portal domain resolves to 192.0.2.41 under ns1.demo-host.invalid."],
      websiteFinding: {
        url: "https://portal-review.example.net/register",
        domain: "portal-review.example.net",
        httpStatus: "200 · Synthetic capture",
        redirectChain: "Direct",
        sslStatus: "Present · unverified",
        suspiciousForms: 2,
        ipAddress: "192.0.2.41",
        nameserver: "ns1.demo-host.invalid",
        registrar: "Sample Registrar Ltd. (Demo)",
        urgencySignals: ["Instant bonus tier expires in 15 minutes"],
        reviewedAt: "16 Apr 2026, 11:20 AM",
        findingOrigin: "Simulated — Unverified",
      },
      paymentFindings: [
        {
          id: "PAY-0483-1",
          referenceType: "UPI ID",
          value: "demo.sender@upi.invalid",
          gatewayName: "Unverified UPI Handle (Demo)",
          reportedAmount: "₹3,10,000",
          repeatedCount: 5,
          verificationStatus: "Officer Verified (Demo)",
        },
      ],
      riskAssessment: {
        compositeScore: 79,
        websiteRisk: 78,
        paymentRisk: 82,
        confidencePct: 76,
        category: "Elevated",
        factors: [
          {
            label: "Shared UPI payment target",
            score: 86,
            severity: "High",
            evidenceSource: "EVD-DEMO-140",
            confidence: "High",
          },
          {
            label: "Flagged investment portal domain",
            score: 74,
            severity: "Medium",
            evidenceSource: "EVD-DEMO-142",
            confidence: "Medium",
          },
        ],
        computedAt: "17 Apr 2026, 12:15 PM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0484",
      date: "16 Apr 2026",
      district: "Erode",
      category: "Investment scam",
      loss: "₹1,45,000",
      lossNumeric: 145000,
      status: "Awaiting evidence",
      priority: "Medium",
      assignedTo: "SI. Karthik R",
      campaignId: "CL-103",
      narrative:
        "Fictional complainant in Erode reported paying ₹1,45,000 to demo.sender@upi.invalid after clicking a referral link resolving to 192.0.2.41.",
      intakeChannel: "Demo Intake Portal (Synthetic)",
      completedSteps: ["upload", "validation", "extraction", "correlation"],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Awaiting bank statement annexure from complainant in demo workflow."],
      websiteFinding: null,
      paymentFindings: [
        {
          id: "PAY-0484-1",
          referenceType: "UPI ID",
          value: "demo.sender@upi.invalid",
          gatewayName: "Unverified UPI Handle (Demo)",
          reportedAmount: "₹1,45,000",
          repeatedCount: 5,
          verificationStatus: "Officer Verified (Demo)",
        },
      ],
      riskAssessment: {
        compositeScore: 72,
        websiteRisk: 52,
        paymentRisk: 80,
        confidencePct: 71,
        category: "Elevated",
        factors: [
          {
            label: "Shared UPI handle across CL-103",
            score: 84,
            severity: "High",
            evidenceSource: "EVD-DEMO-140",
            confidence: "High",
          },
          {
            label: "Shared proxy IP infrastructure",
            score: 44,
            severity: "Low",
            evidenceSource: "EVD-DEMO-141",
            confidence: "Low",
          },
        ],
        computedAt: "17 Apr 2026, 04:40 PM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0485",
      date: "17 Apr 2026",
      district: "Chennai",
      category: "Investment scam",
      loss: "₹5,20,000",
      lossNumeric: 520000,
      status: "Under investigation",
      priority: "High",
      assignedTo: "HC. Vignesh K",
      campaignId: "CL-103",
      narrative:
        "Fictional complainant added to Telegram channel t.me/invest_demo_01 and persuaded to send ₹5,20,000 to demo.sender@upi.invalid.",
      intakeChannel: "Demo CSV Upload (Synthetic)",
      completedSteps: ["upload", "validation", "extraction", "correlation", "payment", "risk"],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Telegram message archive saved under EVD-DEMO-145."],
      websiteFinding: null,
      paymentFindings: [
        {
          id: "PAY-0485-1",
          referenceType: "UPI ID",
          value: "demo.sender@upi.invalid",
          gatewayName: "Unverified UPI Handle (Demo)",
          reportedAmount: "₹5,20,000",
          repeatedCount: 5,
          verificationStatus: "Officer Verified (Demo)",
        },
      ],
      riskAssessment: {
        compositeScore: 81,
        websiteRisk: 55,
        paymentRisk: 89,
        confidencePct: 78,
        category: "Elevated",
        factors: [
          {
            label: "Repeated UPI handle (5 complaints)",
            score: 89,
            severity: "High",
            evidenceSource: "EVD-DEMO-140",
            confidence: "High",
          },
          {
            label: "Telegram investment channel script",
            score: 74,
            severity: "Medium",
            evidenceSource: "EVD-DEMO-145",
            confidence: "Medium",
          },
        ],
        computedAt: "18 Apr 2026, 09:00 AM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0486",
      date: "18 Apr 2026",
      district: "Salem",
      category: "Fake trading portal",
      loss: "₹1,90,000",
      lossNumeric: 190000,
      status: "Under investigation",
      priority: "High",
      assignedTo: "Inspector Meena S",
      campaignId: "CL-117",
      narrative:
        "Fictional complainant in Salem clicked Instagram ad @trade_boost_demo, received calls from +91 90000 00142, and accessed a portal presenting CN=*.demo-portal.invalid.",
      intakeChannel: "Demo Intake Portal (Synthetic)",
      completedSteps: ["upload", "validation", "extraction", "correlation", "website", "risk"],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Cross-cluster phone bridge observed with CL-103 via +91 90000 00142."],
      websiteFinding: {
        url: "https://trade-vip.demo-portal.invalid",
        domain: "trade-vip.demo-portal.invalid",
        httpStatus: "200 · Synthetic capture",
        redirectChain: "1 hop",
        sslStatus: "Shared wildcard cert CN=*.demo-portal.invalid",
        suspiciousForms: 1,
        ipAddress: "198.51.100.24",
        nameserver: "ns2.demo-host.invalid",
        registrar: "Demo Trade Registrar (Synthetic)",
        urgencySignals: ["VIP trading slot confirmation required immediately"],
        reviewedAt: "19 Apr 2026, 02:30 PM",
        findingOrigin: "Simulated — Unverified",
      },
      paymentFindings: [
        {
          id: "PAY-0486-1",
          referenceType: "Payment Link",
          value: "paylink-demo.example.net",
          gatewayName: "PayFast-Demo Aggregator",
          reportedAmount: "₹1,90,000",
          repeatedCount: 2,
          verificationStatus: "Simulated — Unverified",
        },
      ],
      riskAssessment: {
        compositeScore: 76,
        websiteRisk: 72,
        paymentRisk: 74,
        confidencePct: 75,
        category: "Elevated",
        factors: [
          {
            label: "Cross-cluster phone overlap (+91 90000 00142)",
            score: 85,
            severity: "High",
            evidenceSource: "EVD-DEMO-144",
            confidence: "High",
          },
          {
            label: "Shared wildcard TLS certificate",
            score: 52,
            severity: "Medium",
            evidenceSource: "EVD-DEMO-147",
            confidence: "Low",
          },
        ],
        computedAt: "19 Apr 2026, 04:15 PM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0487",
      date: "19 Apr 2026",
      district: "Madurai",
      category: "Fake trading portal",
      loss: "₹2,75,000",
      lossNumeric: 275000,
      status: "Awaiting evidence",
      priority: "Medium",
      assignedTo: "Inspector Meena S",
      campaignId: "CL-117",
      narrative:
        "Fictional complainant in Madurai reported depositing ₹2,75,000 through PayFast-Demo Gateway on a portal using CN=*.demo-portal.invalid.",
      intakeChannel: "Demo Intake Portal (Synthetic)",
      completedSteps: ["upload", "validation", "extraction", "correlation", "payment"],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Gateway redirect log preserved under EVD-DEMO-148."],
      websiteFinding: null,
      paymentFindings: [
        {
          id: "PAY-0487-1",
          referenceType: "Payment Gateway",
          value: "PayFast-Demo Gateway",
          gatewayName: "PayFast-Demo Aggregator",
          reportedAmount: "₹2,75,000",
          repeatedCount: 2,
          verificationStatus: "Simulated — Unverified",
        },
      ],
      riskAssessment: {
        compositeScore: 63,
        websiteRisk: 60,
        paymentRisk: 66,
        confidencePct: 62,
        category: "Moderate",
        factors: [
          {
            label: "Shared gateway redirect",
            score: 58,
            severity: "Medium",
            evidenceSource: "EVD-DEMO-148",
            confidence: "Low",
          },
          {
            label: "Shared wildcard TLS fingerprint",
            score: 54,
            severity: "Low",
            evidenceSource: "EVD-DEMO-147",
            confidence: "Low",
          },
        ],
        computedAt: "19 Apr 2026, 05:30 PM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0488",
      date: "18 Apr 2026",
      district: "Coimbatore",
      category: "Executive impersonation",
      loss: "₹95,000",
      lossNumeric: 95000,
      status: "New",
      priority: "Medium",
      assignedTo: "HC. Vignesh K",
      campaignId: "CL-125",
      narrative:
        "Fictional complainant received an urgent vendor transfer email from analyst@example.invalid referencing a portal hosted on ns1.demo-host.invalid.",
      intakeChannel: "Demo Intake Portal (Synthetic)",
      completedSteps: ["upload", "validation", "extraction"],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Email SMTP headers awaiting hash verification under EVD-DEMO-139."],
      websiteFinding: null,
      paymentFindings: [
        {
          id: "PAY-0488-1",
          referenceType: "Bank Reference",
          value: "DEMO-REF-000488",
          gatewayName: "Unverified IMPS Reference (Demo)",
          reportedAmount: "₹95,000",
          repeatedCount: 1,
          verificationStatus: "Simulated — Unverified",
        },
      ],
      riskAssessment: {
        compositeScore: 54,
        websiteRisk: 48,
        paymentRisk: 58,
        confidencePct: 56,
        category: "Moderate",
        factors: [
          {
            label: "Spoofed executive email sender",
            score: 64,
            severity: "Medium",
            evidenceSource: "EVD-DEMO-139",
            confidence: "Medium",
          },
          {
            label: "Shared commercial nameserver",
            score: 36,
            severity: "Low",
            evidenceSource: "EVD-DEMO-137",
            confidence: "Low",
          },
        ],
        computedAt: "18 Apr 2026, 05:00 PM",
        origin: "Simulated — Unverified",
      },
    },
    {
      id: "DEMO-CC-0489",
      date: "19 Apr 2026",
      district: "Vellore",
      category: "Executive impersonation",
      loss: "₹64,000",
      lossNumeric: 64000,
      status: "New",
      priority: "Low",
      assignedTo: "Unassigned",
      campaignId: "CL-125",
      narrative:
        "Fictional finance assistant in Vellore reported a follow-up urgent voucher email from analyst@example.invalid.",
      intakeChannel: "Demo CSV Upload (Synthetic)",
      completedSteps: ["upload", "validation"],
      verificationStatus: "Simulated — Unverified",
      officerNotes: ["Queued for indicator extraction and officer verification."],
      websiteFinding: null,
      paymentFindings: [],
      riskAssessment: null,
    },
    {
      id: "DEMO-CC-0490",
      date: "19 Apr 2026",
      district: "Salem",
      category: "Delivery fee phishing",
      loss: "₹18,500",
      lossNumeric: 18500,
      status: "Resolved",
      priority: "Low",
      assignedTo: "SI. Karthik R",
      campaignId: "CL-131",
      narrative:
        "Fictional complainant in Salem received an SMS parcel-redelivery link; reviewed and closed after officer verification in demo.",
      intakeChannel: "Demo Intake Portal (Synthetic)",
      completedSteps: [
        "upload",
        "validation",
        "extraction",
        "correlation",
        "website",
        "payment",
        "risk",
        "fraud-network",
        "behavioural-similarity",
        "intelligence-network",
        "evidence",
        "verification",
        "report",
      ],
      verificationStatus: "Officer Verified (Demo)",
      verifiedBy: "SI. Karthik R",
      verifiedAt: "19 Apr 2026, 06:10 PM",
      officerNotes: ["Verified and documented as low-overlap delivery phishing template (CL-131)."],
      websiteFinding: null,
      paymentFindings: [],
      riskAssessment: {
        compositeScore: 39,
        websiteRisk: 42,
        paymentRisk: 34,
        confidencePct: 70,
        category: "Low",
        factors: [
          {
            label: "Isolated parcel-fee SMS template",
            score: 39,
            severity: "Low",
            evidenceSource: "EVD-DEMO-141",
            confidence: "Low",
          },
        ],
        computedAt: "19 Apr 2026, 05:45 PM",
        origin: "Officer Verified (Demo)",
      },
    },
  ];
}

function buildInitialIndicators(): CentralIndicatorRecord[] {
  const indicatorNodes = fraudGraphNodes.filter(
    (node): node is FraudGraphNodeRecord & { nodeType: Exclude<FraudGraphNodeType, "Complaint"> } =>
      node.nodeType !== "Complaint",
  );

  return indicatorNodes.map((node) => {
    const connectedEdges = fraudGraphEdges.filter(
      (edge) => edge.source === node.id || edge.target === node.id,
    );
    const complaintIds = Array.from(
      new Set(
        connectedEdges
          .map((edge) => (edge.source === node.id ? edge.target : edge.source))
          .map((otherId) => fraudGraphNodes.find((n) => n.id === otherId))
          .filter((other): other is FraudGraphNodeRecord => other?.nodeType === "Complaint")
          .map((other) => other.label),
      ),
    );
    if (node.id === "ind-email-01" && !complaintIds.includes("DEMO-CC-0489")) {
      complaintIds.push("DEMO-CC-0489");
    }

    const evidenceIds = Array.from(
      new Set([
        ...connectedEdges.flatMap((edge) => edge.evidenceIds),
        ...initialEvidence.filter((ev) => ev.indicatorIds.includes(node.id)).map((ev) => ev.id),
      ]),
    );

    const bestConfidence: EvidenceConfidence = connectedEdges.some((e) => e.confidence === "High")
      ? "High"
      : connectedEdges.some((e) => e.confidence === "Medium")
        ? "Medium"
        : "Low";

    const isVerified = node.id === "ind-upi-01" || node.id === "ind-phone-01";

    return {
      id: node.id,
      value: node.label,
      nodeType: node.nodeType,
      ...(node.platformTag ? { platformTag: node.platformTag } : {}),
      sourceComplaintIds: complaintIds,
      campaignId: node.campaignId,
      risk: node.risk,
      confidence: bestConfidence,
      status: node.status,
      verificationStatus: isVerified ? "Officer Verified (Demo)" : "Simulated — Unverified",
      firstObserved: node.firstObserved,
      lastObserved: node.lastObserved,
      note: node.note,
      evidenceIds,
    };
  });
}

export function createInitialInvestigationDataset(): InvestigationDataset {
  const complaints = buildInitialComplaints();
  const indicators = buildInitialIndicators();

  return {
    complaints,
    indicators,
    evidence: initialEvidence.map((item) => ({ ...item })),
    campaigns: fraudGraphCampaigns.map((c) => ({ ...c, districts: [...c.districts] })),
    behaviouralCampaigns: behaviouralCampaignNodes.map((c) => ({
      ...c,
      districts: [...c.districts],
    })),
    similarityEdges: behaviouralSimilarityEdges.map((e) => ({
      ...e,
      matchedPhrases: [...e.matchedPhrases],
    })),
    fraudNodes: fraudGraphNodes.map((n) => ({
      ...n,
      evidenceReferences: [...n.evidenceReferences],
    })),
    fraudEdges: fraudGraphEdges.map((e) => ({ ...e, evidenceIds: [...e.evidenceIds] })),
    intelligenceNodes: intelligenceLevelNodes.map((n) => ({
      ...n,
      matchedCampaignIds: [...n.matchedCampaignIds],
      matchedIndicatorValues: [...n.matchedIndicatorValues],
    })),
    intelligenceEdges: intelligencePsiEdges.map((e) => ({ ...e })),
    crossLevelFlows: crossLevelIndicatorFlows.map((f) => ({
      ...f,
      campaignIds: [...f.campaignIds],
      matchedNodeIds: [...f.matchedNodeIds],
    })),
    auditLog: [
      {
        id: "AUD-105",
        time: "19 Apr 2026 · 06:10 PM",
        officer: "SI. Karthik R",
        action: "Officer verification recorded",
        target: "DEMO-CC-0490",
        complaintId: "DEMO-CC-0490",
        result: "Success",
      },
      {
        id: "AUD-104",
        time: "18 Apr 2026 · 06:55 PM",
        officer: "Cyber Sentinel Engine (Demo)",
        action: "Simulated risk score computed (84/100)",
        target: "DEMO-CC-0481",
        complaintId: "DEMO-CC-0481",
        result: "Simulated",
      },
      {
        id: "AUD-103",
        time: "18 Apr 2026 · 06:40 PM",
        officer: "SI. Karthik R",
        action: "Evidence integrity verified (SHA-256)",
        target: "EVD-DEMO-140",
        complaintId: "DEMO-CC-0481",
        result: "Success",
      },
      {
        id: "AUD-102",
        time: "15 Apr 2026 · 10:42 AM",
        officer: "SI. Karthik R",
        action: "Simulated website capture archived",
        target: "portal-review.example.net",
        complaintId: "DEMO-CC-0481",
        result: "Simulated",
      },
    ],
    reports: [],
  };
}

/**
 * Clean empty dataset used when FASTAPI_BACKEND mode is active so synthetic demo
 * records are never mixed into server-backed state.
 */
export function createEmptyInvestigationDataset(): InvestigationDataset {
  return {
    complaints: [],
    indicators: [],
    evidence: [],
    campaigns: [],
    behaviouralCampaigns: [],
    similarityEdges: [],
    fraudNodes: [],
    fraudEdges: [],
    intelligenceNodes: [],
    intelligenceEdges: [],
    crossLevelFlows: [],
    auditLog: [],
    reports: [],
  };
}

export function relationTypeForIndicator(nodeType: Exclude<FraudGraphNodeType, "Complaint">): {
  relationType: FraudGraphEdgeType;
  strength: "strong" | "weak";
  confidence: EvidenceConfidence;
} {
  switch (nodeType) {
    case "UPI ID":
      return { relationType: "SHARED_UPI", strength: "strong", confidence: "High" };
    case "Phone":
      return { relationType: "SHARED_PHONE", strength: "strong", confidence: "High" };
    case "IP Address":
      return { relationType: "SHARED_IP", strength: "weak", confidence: "Low" };
    case "Payment Gateway":
      return { relationType: "SHARED_GATEWAY", strength: "weak", confidence: "Low" };
    case "Email":
      return { relationType: "SHARED_EMAIL", strength: "weak", confidence: "Medium" };
    case "SSL Certificate":
      return { relationType: "SAME_SSL_CERT", strength: "weak", confidence: "Medium" };
    default:
      return { relationType: "SHARED_HOSTING", strength: "weak", confidence: "Medium" };
  }
}

export function nextComplaintId(existing: CentralComplaintRecord[]): string {
  const maxNum = existing.reduce((max, item) => {
    const match = /DEMO-CC-(\d+)/.exec(item.id);
    if (!match?.[1]) return max;
    const parsed = Number.parseInt(match[1], 10);
    return Number.isNaN(parsed) ? max : Math.max(max, parsed);
  }, 490);
  return `DEMO-CC-${String(maxNum + 1).padStart(4, "0")}`;
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatCompactRupees(amount: number): string {
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(1)} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(1)} L`;
  }
  return formatRupees(amount);
}

export type DistrictSummaryRecord = {
  district: string;
  complaints: number;
  highRiskCases: number;
  resolvedCases: number;
  lossNumeric: number;
  loss: string;
  sharePct: number;
  resolutionRatePct: number;
};

export function summarizeComplaintsByDistrict(
  complaints: CentralComplaintRecord[],
): DistrictSummaryRecord[] {
  const totalComplaints = complaints.length;
  const grouped = new Map<
    string,
    { complaints: number; highRiskCases: number; resolvedCases: number; lossNumeric: number }
  >();

  for (const item of complaints) {
    const current = grouped.get(item.district) ?? {
      complaints: 0,
      highRiskCases: 0,
      resolvedCases: 0,
      lossNumeric: 0,
    };
    current.complaints += 1;
    if (item.priority === "High") {
      current.highRiskCases += 1;
    }
    if (item.status === "Resolved") {
      current.resolvedCases += 1;
    }
    current.lossNumeric += item.lossNumeric;
    grouped.set(item.district, current);
  }

  return Array.from(grouped.entries())
    .map(([district, stats]) => ({
      district,
      complaints: stats.complaints,
      highRiskCases: stats.highRiskCases,
      resolvedCases: stats.resolvedCases,
      lossNumeric: stats.lossNumeric,
      loss: formatCompactRupees(stats.lossNumeric),
      sharePct: totalComplaints > 0 ? Math.round((stats.complaints / totalComplaints) * 100) : 0,
      resolutionRatePct:
        stats.complaints > 0 ? Math.round((stats.resolvedCases / stats.complaints) * 100) : 0,
    }))
    .sort(
      (a, b) =>
        b.complaints - a.complaints ||
        b.lossNumeric - a.lossNumeric ||
        a.district.localeCompare(b.district),
    );
}

export function summarizeDashboardMetrics(dataset: InvestigationDataset) {
  const totalComplaints = dataset.complaints.length;
  const totalLossNumeric = dataset.complaints.reduce((sum, c) => sum + c.lossNumeric, 0);
  const verifiedCasesCount = dataset.complaints.filter(
    (c) => c.verificationStatus === "Officer Verified (Demo)",
  ).length;
  const highRiskCasesCount = dataset.complaints.filter((c) => c.priority === "High").length;
  const resolvedCasesCount = dataset.complaints.filter((c) => c.status === "Resolved").length;
  const newTodayCount = dataset.complaints.filter((c) => c.status === "New").length;
  const underInvestigationCount = dataset.complaints.filter(
    (c) => c.status === "Under investigation" || c.status === "Awaiting evidence",
  ).length;
  const websiteReviewedCount = dataset.complaints.filter((c) => Boolean(c.websiteFinding)).length;
  const suspiciousDomains = new Set<string>();
  for (const complaint of dataset.complaints) {
    if (complaint.websiteFinding?.domain) {
      suspiciousDomains.add(complaint.websiteFinding.domain.trim().toLowerCase());
    }
  }
  for (const indicator of dataset.indicators) {
    if (indicator.nodeType === "Domain/URL" && indicator.value.trim()) {
      suspiciousDomains.add(indicator.value.trim().toLowerCase());
    }
  }
  const highRiskIndicatorsCount = dataset.indicators.filter((i) => i.risk === "High").length;
  const districtSummaries = summarizeComplaintsByDistrict(dataset.complaints);

  return {
    totalComplaints,
    totalLossNumeric,
    totalLossFormatted: formatCompactRupees(totalLossNumeric),
    verifiedCasesCount,
    highRiskCasesCount,
    resolvedCasesCount,
    resolutionRatePct:
      totalComplaints > 0 ? Math.round((resolvedCasesCount / totalComplaints) * 100) : 0,
    newTodayCount,
    underInvestigationCount,
    websiteReviewedCount,
    suspiciousWebsitesCount: suspiciousDomains.size,
    highRiskIndicatorsCount,
    districtSummaries,
  };
}

export function markStepComplete(
  current: WorkflowStepId[],
  step: WorkflowStepId,
): WorkflowStepId[] {
  return current.includes(step) ? current : [...current, step];
}
