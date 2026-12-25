export const TAMIL_NADU_DISTRICTS = [
  "Ariyalur",
  "Chengalpattu",
  "Chennai",
  "Coimbatore",
  "Cuddalore",
  "Dharmapuri",
  "Dindigul",
  "Erode",
  "Kallakurichi",
  "Kanchipuram",
  "Kanniyakumari",
  "Karur",
  "Krishnagiri",
  "Madurai",
  "Mayiladuthurai",
  "Nagapattinam",
  "Namakkal",
  "Nilgiris",
  "Perambalur",
  "Pudukkottai",
  "Ramanathapuram",
  "Ranipet",
  "Salem",
  "Sivaganga",
  "Tenkasi",
  "Thanjavur",
  "Theni",
  "Thoothukudi",
  "Tiruchirappalli",
  "Tirunelveli",
  "Tirupathur",
  "Tiruppur",
  "Tiruvallur",
  "Tiruvannamalai",
  "Tiruvarur",
  "Vellore",
  "Viluppuram",
  "Virudhunagar",
] as const;

export const screenDefinitions = [
  {
    id: "dashboard",
    title: "Dashboard",
    group: "Overview",
    description: "Current cybercrime picture across Tamil Nadu.",
  },
  {
    id: "complaints",
    title: "Complaint Management",
    group: "Investigation",
    description: "Search, review, and prioritize incoming cybercrime complaints.",
  },
  {
    id: "complaint-details",
    title: "Complaint Details",
    group: "Investigation",
    description:
      "Review a complaint summary, timeline, victim-safe information, and linked indicators.",
  },
  {
    id: "upload-complaints",
    title: "Upload Complaints",
    group: "Investigation",
    description: "Validate a complaint file before adding it to the demo workspace.",
  },
  {
    id: "investigation-workspace",
    title: "Investigation Workspace",
    group: "Investigation",
    description: "Coordinate case activity, findings, and next actions.",
  },
  {
    id: "extracted-indicators",
    title: "Extracted Indicators",
    group: "Investigation",
    description: "Review fictional digital indicators extracted from demo complaints.",
  },
  {
    id: "indicator-details",
    title: "Indicator Details",
    group: "Investigation",
    description: "Review context and related activity for a selected indicator.",
  },
  {
    id: "website-investigation",
    title: "Website Investigation",
    group: "Investigation",
    description: "Record a website for a simulated evidence-led review.",
  },
  {
    id: "domain-intelligence",
    title: "Domain Intelligence",
    group: "Investigation",
    description: "Review registration, DNS, hosting, and certificate context.",
  },
  {
    id: "payment-analysis",
    title: "Payment Analysis",
    group: "Investigation",
    description: "Review unverified payment references linked to demo cases.",
  },
  {
    id: "fraud-network",
    title: "Fraud Network Graph",
    group: "Investigation",
    description: "Explore fictional links between complaints and digital indicators.",
  },
  {
    id: "campaign-similarity",
    title: "Cross-Campaign Behavioural Similarity",
    group: "Investigation",
    description: "Compare patterns across separate demo campaigns.",
  },
  {
    id: "risk-analysis",
    title: "Risk Analysis",
    group: "Intelligence",
    description: "Review investigative indicators, confidence, and supporting evidence.",
  },
  {
    id: "evidence-management",
    title: "Evidence Management",
    group: "Intelligence",
    description: "Track evidence records, integrity checks, and custody status.",
  },
  {
    id: "monitoring-alerts",
    title: "Monitoring & Alerts",
    group: "Intelligence",
    description: "Review monitored demo domains and change alerts.",
  },
  {
    id: "intelligence-sharing",
    title: "Privacy-Preserving Intelligence Sharing",
    group: "Intelligence",
    description: "Prepare privacy-conscious sharing of non-identifying indicators.",
  },
  {
    id: "reports",
    title: "Reports & Notice Generation",
    group: "Reports",
    description: "Prepare investigation reports and draft notices for review.",
  },
  {
    id: "audit-logs",
    title: "Audit Logs & Activity History",
    group: "Reports",
    description: "Review fictional activity records from the demo environment.",
  },
  {
    id: "district-analytics",
    title: "District-wise Cybercrime Analytics",
    group: "Reports",
    description: "Compare fictional complaint trends by district.",
  },
  {
    id: "user-management",
    title: "User Management & Role Permissions",
    group: "Administration",
    description: "Review demo officer accounts and their assigned access roles.",
  },
  {
    id: "officer-profile",
    title: "Officer Profile",
    group: "Administration",
    description: "Review and update the signed-in demo officer profile.",
  },
  {
    id: "system-settings",
    title: "System Settings",
    group: "Administration",
    description: "Adjust local demonstration preferences and safeguards.",
  },
  {
    id: "system-health",
    title: "System Health & Service Status",
    group: "Administration",
    description: "Review the status of local prototype services.",
  },
  {
    id: "notifications",
    title: "Notifications & Alerts",
    group: "Support",
    description: "Review and manage current demo notifications.",
  },
  {
    id: "help",
    title: "Help & User Guide",
    group: "Support",
    description: "Find practical guidance for the investigation workspace.",
  },
  {
    id: "login",
    title: "Officer Login",
    group: "Authentication",
    description: "Enter the simulated officer portal.",
  },
  {
    id: "forgot-password",
    title: "Forgot Password",
    group: "Authentication",
    description: "Request a simulated password reset link.",
  },
  {
    id: "reset-password",
    title: "Reset Password",
    group: "Authentication",
    description: "Set a demo password for the simulated portal.",
  },
  {
    id: "access-denied",
    title: "Access Denied",
    group: "System pages",
    description: "A demonstration of an access restriction screen.",
  },
  {
    id: "not-found",
    title: "404 Page Not Found",
    group: "System pages",
    description: "A demonstration of a missing page screen.",
  },
  {
    id: "server-error",
    title: "500 Internal Server Error",
    group: "System pages",
    description: "A demonstration of a service interruption screen.",
  },
] as const;

export type ScreenId = (typeof screenDefinitions)[number]["id"];
export type ScreenDefinition = (typeof screenDefinitions)[number];

export function getScreenDefinition(id: string): ScreenDefinition | undefined {
  return screenDefinitions.find((screen) => screen.id === id);
}

export type Complaint = {
  id: string;
  date: string;
  district: string;
  category: string;
  loss: string;
  status: "New" | "Under investigation" | "Awaiting evidence" | "Resolved";
  priority: "High" | "Medium" | "Low";
  assignedTo: string;
};

export const complaints: Complaint[] = [
  {
    id: "DEMO-CC-0481",
    date: "28 Nov 2026",
    district: "Chennai",
    category: "Investment approach",
    loss: "₹4,80,000",
    status: "Under investigation",
    priority: "High",
    assignedTo: "Officer A",
  },
  {
    id: "DEMO-CC-0480",
    date: "28 Nov 2026",
    district: "Coimbatore",
    category: "Impersonation",
    loss: "₹72,500",
    status: "New",
    priority: "Medium",
    assignedTo: "Unassigned",
  },
  {
    id: "DEMO-CC-0479",
    date: "27 Nov 2026",
    district: "Madurai",
    category: "Payment request",
    loss: "₹1,24,000",
    status: "Awaiting evidence",
    priority: "High",
    assignedTo: "Officer B",
  },
  {
    id: "DEMO-CC-0478",
    date: "27 Nov 2026",
    district: "Salem",
    category: "Account access",
    loss: "₹18,900",
    status: "Under investigation",
    priority: "Medium",
    assignedTo: "Officer C",
  },
  {
    id: "DEMO-CC-0477",
    date: "26 Nov 2026",
    district: "Tiruchirappalli",
    category: "Marketplace fraud",
    loss: "₹36,400",
    status: "Resolved",
    priority: "Low",
    assignedTo: "Officer A",
  },
  {
    id: "DEMO-CC-0476",
    date: "26 Nov 2026",
    district: "Tirunelveli",
    category: "Investment approach",
    loss: "₹2,10,000",
    status: "Under investigation",
    priority: "High",
    assignedTo: "Officer D",
  },
  {
    id: "DEMO-CC-0475",
    date: "25 Nov 2026",
    district: "Erode",
    category: "Impersonation",
    loss: "₹56,000",
    status: "New",
    priority: "Medium",
    assignedTo: "Unassigned",
  },
  {
    id: "DEMO-CC-0474",
    date: "25 Nov 2026",
    district: "Vellore",
    category: "Payment request",
    loss: "₹9,800",
    status: "Awaiting evidence",
    priority: "Low",
    assignedTo: "Officer C",
  },
  {
    id: "DEMO-CC-0473",
    date: "24 Nov 2026",
    district: "Chennai",
    category: "Marketplace fraud",
    loss: "₹84,250",
    status: "Under investigation",
    priority: "High",
    assignedTo: "Officer B",
  },
  {
    id: "DEMO-CC-0472",
    date: "24 Nov 2026",
    district: "Thanjavur",
    category: "Account access",
    loss: "₹12,400",
    status: "Resolved",
    priority: "Low",
    assignedTo: "Officer D",
  },
  {
    id: "DEMO-CC-0471",
    date: "23 Nov 2026",
    district: "Dindigul",
    category: "Payment request",
    loss: "₹31,600",
    status: "New",
    priority: "Medium",
    assignedTo: "Unassigned",
  },
  {
    id: "DEMO-CC-0470",
    date: "22 Nov 2026",
    district: "Chengalpattu",
    category: "Impersonation",
    loss: "₹1,06,000",
    status: "Under investigation",
    priority: "High",
    assignedTo: "Officer A",
  },
];

export const indicators = [
  {
    value: "portal-review.example.net",
    type: "Domain",
    source: "DEMO-CC-0481",
    status: "Under review",
    risk: "High",
  },
  {
    value: "signin-check.example.invalid",
    type: "URL",
    source: "DEMO-CC-0480",
    status: "New",
    risk: "Medium",
  },
  {
    value: "demo.sender@upi.invalid",
    type: "UPI ID",
    source: "DEMO-CC-0479",
    status: "Not verified",
    risk: "High",
  },
  {
    value: "analyst@example.invalid",
    type: "Email",
    source: "DEMO-CC-0478",
    status: "Under review",
    risk: "Low",
  },
  { value: "+91 90000 000XX", type: "Phone", source: "DEMO-CC-0477", status: "New", risk: "Low" },
  {
    value: "192.0.2.41",
    type: "IP address",
    source: "DEMO-CC-0476",
    status: "Under review",
    risk: "Medium",
  },
  {
    value: "paylink-demo.example.net",
    type: "Payment link",
    source: "DEMO-CC-0475",
    status: "Not verified",
    risk: "High",
  },
  {
    value: "social-demo.example.net",
    type: "Social account",
    source: "DEMO-CC-0474",
    status: "New",
    risk: "Low",
  },
  {
    value: "t.me/demo_channel_01",
    type: "Telegram",
    source: "DEMO-CC-0473",
    status: "Under review",
    risk: "Medium",
  },
  {
    value: "wa.me/0000000000",
    type: "WhatsApp",
    source: "DEMO-CC-0472",
    status: "Not verified",
    risk: "Low",
  },
  {
    value: "shop-check.example.org",
    type: "Domain",
    source: "DEMO-CC-0471",
    status: "Under review",
    risk: "Medium",
  },
  {
    value: "https://checkout.example.invalid/x",
    type: "URL",
    source: "DEMO-CC-0470",
    status: "New",
    risk: "High",
  },
];

export const evidenceRecords = [
  {
    id: "EVD-DEMO-142",
    type: "Web capture",
    complaint: "DEMO-CC-0481",
    collected: "28 Nov 2026, 10:42",
    hash: "7f3a…91c2",
    status: "Integrity verified",
    officer: "Officer A",
  },
  {
    id: "EVD-DEMO-141",
    type: "URL analysis",
    complaint: "DEMO-CC-0480",
    collected: "28 Nov 2026, 09:18",
    hash: "b2d1…4e70",
    status: "Awaiting review",
    officer: "Officer B",
  },
  {
    id: "EVD-DEMO-140",
    type: "Payment reference",
    complaint: "DEMO-CC-0479",
    collected: "27 Nov 2026, 16:05",
    hash: "4c90…a1f3",
    status: "Integrity verified",
    officer: "Officer C",
  },
  {
    id: "EVD-DEMO-139",
    type: "Email header",
    complaint: "DEMO-CC-0478",
    collected: "27 Nov 2026, 12:31",
    hash: "85e2…0bc4",
    status: "Pending hash",
    officer: "Officer A",
  },
  {
    id: "EVD-DEMO-138",
    type: "Screenshot",
    complaint: "DEMO-CC-0477",
    collected: "26 Nov 2026, 14:50",
    hash: "a4f6…bc12",
    status: "Integrity verified",
    officer: "Officer D",
  },
  {
    id: "EVD-DEMO-137",
    type: "Domain record",
    complaint: "DEMO-CC-0476",
    collected: "26 Nov 2026, 11:24",
    hash: "93d0…2e88",
    status: "Awaiting review",
    officer: "Officer B",
  },
];

export const monitoringRecords = [
  {
    domain: "portal-review.example.net",
    lastChecked: "2 min ago",
    status: "Content changed",
    severity: "High",
    owner: "Officer A",
  },
  {
    domain: "shop-check.example.org",
    lastChecked: "12 min ago",
    status: "DNS changed",
    severity: "Medium",
    owner: "Officer B",
  },
  {
    domain: "signin-check.example.invalid",
    lastChecked: "35 min ago",
    status: "No change",
    severity: "Low",
    owner: "Officer C",
  },
  {
    domain: "paylink-demo.example.net",
    lastChecked: "1 hr ago",
    status: "Certificate changed",
    severity: "Medium",
    owner: "Officer A",
  },
];

export const officers = [
  {
    name: "Demo Officer A",
    unit: "Chennai Cyber Crime Unit",
    role: "Investigator",
    status: "Active",
    lastActive: "Now",
  },
  {
    name: "Demo Officer B",
    unit: "Coimbatore Cyber Crime Unit",
    role: "Senior Investigator",
    status: "Active",
    lastActive: "8 min ago",
  },
  {
    name: "Demo Officer C",
    unit: "Madurai Cyber Crime Unit",
    role: "Analyst",
    status: "Active",
    lastActive: "24 min ago",
  },
  {
    name: "Demo Officer D",
    unit: "State Operations",
    role: "Administrator",
    status: "Review due",
    lastActive: "2 hr ago",
  },
];

export const auditRecords = [
  {
    time: "28 Nov 2026 · 10:42",
    officer: "Officer A",
    action: "Evidence record opened",
    target: "EVD-DEMO-142",
    result: "Success",
  },
  {
    time: "28 Nov 2026 · 10:39",
    officer: "Officer B",
    action: "Complaint assigned",
    target: "DEMO-CC-0481",
    result: "Success",
  },
  {
    time: "28 Nov 2026 · 10:18",
    officer: "Officer C",
    action: "Domain review saved",
    target: "portal-review.example.net",
    result: "Success",
  },
  {
    time: "28 Nov 2026 · 09:55",
    officer: "Officer A",
    action: "Report preview created",
    target: "RPT-DEMO-028",
    result: "Draft",
  },
  {
    time: "28 Nov 2026 · 09:18",
    officer: "Officer B",
    action: "Indicator status changed",
    target: "IND-DEMO-062",
    result: "Success",
  },
];

export const districtStats = [
  { district: "Chennai", complaints: 118, loss: "₹22.4 L", change: "+8%" },
  { district: "Coimbatore", complaints: 72, loss: "₹12.8 L", change: "+3%" },
  { district: "Madurai", complaints: 58, loss: "₹9.6 L", change: "−2%" },
  { district: "Salem", complaints: 44, loss: "₹6.3 L", change: "+5%" },
  { district: "Tiruchirappalli", complaints: 39, loss: "₹4.9 L", change: "−1%" },
  { district: "Tirunelveli", complaints: 31, loss: "₹4.1 L", change: "+4%" },
];

export const complaintTrend = [
  { day: "Mon", reported: 34, resolved: 21 },
  { day: "Tue", reported: 42, resolved: 26 },
  { day: "Wed", reported: 39, resolved: 23 },
  { day: "Thu", reported: 56, resolved: 33 },
  { day: "Fri", reported: 48, resolved: 29 },
  { day: "Sat", reported: 63, resolved: 38 },
  { day: "Sun", reported: 51, resolved: 31 },
];

export const riskDistribution = [
  { name: "High", value: 18, fill: "var(--color-destructive)" },
  { name: "Medium", value: 46, fill: "var(--color-warning)" },
  { name: "Low", value: 36, fill: "var(--color-success)" },
];

export const demoNotice =
  "Demonstration environment — all records are fictional and must not be used as evidence.";

export type FraudNetworkEntityType =
  "Complaint" | "Domain" | "Website" | "UPI ID" | "Email" | "IP Address";

export type FraudNetworkEntity = {
  id: string;
  label: string;
  entityType: FraudNetworkEntityType;
  note: string;
  risk: "High" | "Medium" | "Unverified";
  relatedComplaintId: string;
  firstObserved: string;
  lastObserved: string;
  investigationStatus: string;
  evidenceReferences: string[];
};

export const fraudNetworkEntities: FraudNetworkEntity[] = [
  {
    id: "complaint",
    label: "DEMO-CC-0481",
    entityType: "Complaint",
    note: "Fictional investment approach complaint.",
    risk: "High",
    relatedComplaintId: "DEMO-CC-0481",
    firstObserved: "12 Apr 2026, 10:24 AM",
    lastObserved: "14 Apr 2026, 06:40 PM",
    investigationStatus: "Under Investigation",
    evidenceReferences: ["EVD-DEMO-142 · Web capture", "EVD-DEMO-141 · Indicator review"],
  },
  {
    id: "domain",
    label: "portal-review.example.net",
    entityType: "Domain",
    note: "Fictional domain reference; registration is not verified.",
    risk: "High",
    relatedComplaintId: "DEMO-CC-0481",
    firstObserved: "12 Apr 2026, 10:31 AM",
    lastObserved: "14 Apr 2026, 05:15 PM",
    investigationStatus: "Flagged for Review",
    evidenceReferences: ["EVD-DEMO-142 · Web capture", "EVD-DEMO-137 · Domain WHOIS snapshot"],
  },
  {
    id: "upi",
    label: "demo.sender@upi.invalid",
    entityType: "UPI ID",
    note: "Unverified fictional payment reference.",
    risk: "High",
    relatedComplaintId: "DEMO-CC-0481",
    firstObserved: "12 Apr 2026, 11:08 AM",
    lastObserved: "14 Apr 2026, 06:12 PM",
    investigationStatus: "Unverified Reference",
    evidenceReferences: [
      "EVD-DEMO-140 · Payment receipt extract",
      "EVD-DEMO-141 · Indicator review",
    ],
  },
  {
    id: "website",
    label: "signin-check.example.invalid",
    entityType: "Website",
    note: "Reserved example address used only for this prototype.",
    risk: "Medium",
    relatedComplaintId: "DEMO-CC-0481",
    firstObserved: "12 Apr 2026, 10:29 AM",
    lastObserved: "14 Apr 2026, 04:50 PM",
    investigationStatus: "Under Investigation",
    evidenceReferences: ["EVD-DEMO-142 · Web capture"],
  },
  {
    id: "email",
    label: "analyst@example.invalid",
    entityType: "Email",
    note: "Reserved example address; no real person is represented.",
    risk: "Unverified",
    relatedComplaintId: "DEMO-CC-0481",
    firstObserved: "13 Apr 2026, 09:14 AM",
    lastObserved: "14 Apr 2026, 02:20 PM",
    investigationStatus: "Unverified Lead",
    evidenceReferences: ["EVD-DEMO-139 · Email header extract"],
  },
  {
    id: "ip",
    label: "192.0.2.41",
    entityType: "IP Address",
    note: "Documentation-only address range.",
    risk: "Unverified",
    relatedComplaintId: "DEMO-CC-0481",
    firstObserved: "12 Apr 2026, 10:35 AM",
    lastObserved: "14 Apr 2026, 06:40 PM",
    investigationStatus: "Passive DNS Lead",
    evidenceReferences: ["EVD-DEMO-141 · Indicator review"],
  },
];

export type FraudNetworkRelationship = {
  id: string;
  source: string;
  target: string;
  label: string;
  tone: "warning" | "destructive" | "info" | "success" | "primary";
};

export const fraudNetworkRelationships: FraudNetworkRelationship[] = [
  {
    id: "relationship-domain-complaint",
    source: "domain",
    target: "complaint",
    label: "Mentioned in report",
    tone: "warning",
  },
  {
    id: "relationship-upi-complaint",
    source: "upi",
    target: "complaint",
    label: "Unverified reference",
    tone: "destructive",
  },
  {
    id: "relationship-complaint-website",
    source: "complaint",
    target: "website",
    label: "Submitted link",
    tone: "info",
  },
  {
    id: "relationship-complaint-email",
    source: "complaint",
    target: "email",
    label: "Reported contact",
    tone: "success",
  },
  {
    id: "relationship-complaint-ip",
    source: "complaint",
    target: "ip",
    label: "Sample DNS record",
    tone: "primary",
  },
];

export const fraudNetworkEvidenceReferences = [
  "EVD-DEMO-142 · Web capture",
  "EVD-DEMO-141 · Indicator review",
];
