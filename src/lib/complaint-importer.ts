/**
 * Cyber Sentinel AI — Client-Side CSV & XLSX Synthetic Complaint Importer
 *
 * Pure parsing, manual column mapping, schema validation, and duplicate detection
 * for synthetic demonstration files. Does NOT assume any official NCRP column
 * schema — officers manually confirm or adjust column mappings before import.
 */

import * as XLSX from "xlsx";
import type { CentralComplaintRecord } from "@/lib/investigation-model";
import type { NewComplaintDraft } from "@/lib/investigation-api";

export type ImportColumnMapping = {
  complaintId: string;
  district: string;
  category: string;
  lossNumeric: string;
  narrative: string;
  date: string;
  upiId: string;
  phone: string;
  domain: string;
  email: string;
};

export const UNMAPPED_COLUMN = "__unmapped__";

export const IMPORT_TARGET_FIELDS: ReadonlyArray<{
  key: keyof ImportColumnMapping;
  label: string;
  required: boolean;
  hint: string;
}> = [
  {
    key: "complaintId",
    label: "Complaint Reference ID (optional)",
    required: false,
    hint: "If blank, a unique DEMO-CC-XXXX ID is generated automatically.",
  },
  {
    key: "district",
    label: "Reporting District",
    required: true,
    hint: "e.g. Erode, Chennai, Coimbatore, Salem, Madurai, Vellore",
  },
  {
    key: "category",
    label: "Fraud Category",
    required: true,
    hint: "e.g. Investment scam, Fake trading portal, Executive impersonation",
  },
  {
    key: "lossNumeric",
    label: "Reported Loss (INR)",
    required: true,
    hint: "Numeric amount (commas and ₹ symbol are stripped automatically).",
  },
  {
    key: "narrative",
    label: "Incident Narrative (min 12 chars)",
    required: true,
    hint: "Privacy-safe fictional complaint description.",
  },
  {
    key: "date",
    label: "Complaint Date (optional)",
    required: false,
    hint: "Defaults to today's date if unmapped.",
  },
  {
    key: "upiId",
    label: "UPI ID Reference (optional)",
    required: false,
    hint: "e.g. demo.sender@upi.invalid",
  },
  {
    key: "phone",
    label: "Contact Phone (optional)",
    required: false,
    hint: "e.g. +91 90000 00142",
  },
  {
    key: "domain",
    label: "Portal Domain / URL (optional)",
    required: false,
    hint: "e.g. portal-review.example.net",
  },
  {
    key: "email",
    label: "Email Reference (optional)",
    required: false,
    hint: "e.g. analyst@example.invalid",
  },
];

export type ParsedSpreadsheetResult = {
  fileName: string;
  fileFormat: "csv" | "xlsx";
  sheetName: string;
  headers: string[];
  rows: Array<Record<string, string>>;
};

export type ValidatedImportRow = {
  rowNumber: number;
  status: "valid" | "duplicate" | "invalid";
  reasons: string[];
  requestedId?: string;
  district: string;
  category: string;
  lossNumeric: number;
  narrative: string;
  date?: string;
  upiId?: string;
  phone?: string;
  domain?: string;
  email?: string;
  draft?: NewComplaintDraft & { requestedId?: string; date?: string };
};

export type ImportValidationPreview = {
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  rows: ValidatedImportRow[];
  validDrafts: Array<NewComplaintDraft & { requestedId?: string; date?: string }>;
};

/** RFC-4180 compliant CSV parser handling quoted fields, escaped quotes, and CRLF/LF */
export function parseCsvText(csvText: string): {
  headers: string[];
  rows: Array<Record<string, string>>;
} {
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]!;
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    matrix.push(row);
  }

  const nonEmpty = matrix.filter((r) => r.some((val) => val.trim().length > 0));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmpty[0]!.map((h, idx) => h.trim() || `Column_${idx + 1}`);
  const rows = nonEmpty.slice(1).map((values) => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = (values[idx] ?? "").trim();
    });
    return record;
  });

  return { headers, rows };
}

/** Parses an ArrayBuffer from either .csv or .xlsx/.xls into normalized string rows */
export function parseSpreadsheetBuffer(
  fileName: string,
  buffer: ArrayBuffer,
): ParsedSpreadsheetResult {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = new TextDecoder("utf-8").decode(buffer);
    const { headers, rows } = parseCsvText(text);
    if (headers.length === 0) {
      throw new Error("The CSV file appears empty or contains no header row.");
    }
    return {
      fileName,
      fileFormat: "csv",
      sheetName: "CSV",
      headers,
      rows,
    };
  }

  if (!/\.(xlsx|xls)$/i.test(lower)) {
    throw new Error("Unsupported import format. Choose a .csv, .xlsx, or .xls file.");
  }

  const workbook = XLSX.read(new Uint8Array(buffer), { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("Workbook contains no readable worksheets.");
  }
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) {
    throw new Error("Unable to read primary worksheet.");
  }

  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  const nonEmpty = rawMatrix.filter(
    (r) => Array.isArray(r) && r.some((cell) => String(cell ?? "").trim().length > 0),
  );
  if (nonEmpty.length === 0) {
    throw new Error("Worksheet contains no header row or data rows.");
  }

  const headers = (nonEmpty[0] as unknown[]).map(
    (h, idx) => String(h ?? "").trim() || `Column_${idx + 1}`,
  );
  const rows = nonEmpty.slice(1).map((values) => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = String((values as unknown[])[idx] ?? "").trim();
    });
    return record;
  });

  return {
    fileName,
    fileFormat: "xlsx",
    sheetName,
    headers,
    rows,
  };
}

/**
 * Best-effort column suggestion to save officer typing.
 * Officers can override every mapping manually — never assumes an official NCRP schema.
 */
export function suggestColumnMapping(headers: string[]): ImportColumnMapping {
  const findMatch = (patterns: RegExp[]): string => {
    for (const pattern of patterns) {
      const hit = headers.find((h) => pattern.test(h.trim().toLowerCase()));
      if (hit) return hit;
    }
    return UNMAPPED_COLUMN;
  };

  return {
    complaintId: findMatch([/^case.?ref$/, /complaint.?id/, /case.?id/, /ref(erence)?/, /^id$/]),
    district: findMatch([/district/, /city/, /location/, /jurisdiction/, /station/]),
    category: findMatch([/category/, /fraud.?type/, /offence/, /scam.?type/, /type/]),
    lossNumeric: findMatch([/loss/, /amount/, /inr/, /value/, /rupee/]),
    narrative: findMatch([/narrative/, /description/, /summary/, /details/, /remarks/]),
    date: findMatch([/date/, /reported.?on/, /filed/]),
    upiId: findMatch([/upi/, /vpa/, /payment.?handle/]),
    phone: findMatch([/phone/, /mobile/, /contact/, /caller/]),
    domain: findMatch([/domain/, /url/, /website/, /portal/, /link/]),
    email: findMatch([/email/, /mail/]),
  };
}

function parseLossNumber(raw: string): number {
  const cleaned = raw
    .replace(/[₹,\s]/g, "")
    .replace(/inr/gi, "")
    .trim();
  if (!cleaned) return Number.NaN;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : Number.NaN;
}

export function buildComplaintFingerprint(parts: {
  district: string;
  category: string;
  lossNumeric: number;
  narrative: string;
}): string {
  const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  return `${norm(parts.district)}|${norm(parts.category)}|${parts.lossNumeric}|${norm(parts.narrative).slice(0, 80)}`;
}

export function validateAndDeduplicateImportRows(params: {
  rows: Array<Record<string, string>>;
  mapping: ImportColumnMapping;
  existingComplaints: CentralComplaintRecord[];
  fileName: string;
}): ImportValidationPreview {
  const { rows, mapping, existingComplaints, fileName } = params;

  const existingIds = new Set(existingComplaints.map((c) => c.id.trim().toLowerCase()));
  const existingFingerprints = new Set(
    existingComplaints.map((c) =>
      buildComplaintFingerprint({
        district: c.district,
        category: c.category,
        lossNumeric: c.lossNumeric,
        narrative: c.narrative,
      }),
    ),
  );

  const seenIdsInFile = new Set<string>();
  const seenFingerprintsInFile = new Set<string>();

  const readCell = (row: Record<string, string>, col: string): string => {
    if (!col || col === UNMAPPED_COLUMN) return "";
    return (row[col] ?? "").trim();
  };

  const validatedRows: ValidatedImportRow[] = [];
  const validDrafts: Array<NewComplaintDraft & { requestedId?: string; date?: string }> = [];

  rows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // 1-based spreadsheet row (header is row 1)
    const requestedId = readCell(rawRow, mapping.complaintId);
    const district = readCell(rawRow, mapping.district);
    const category = readCell(rawRow, mapping.category);
    const rawLoss = readCell(rawRow, mapping.lossNumeric);
    const narrative = readCell(rawRow, mapping.narrative);
    const date = readCell(rawRow, mapping.date);
    const upiId = readCell(rawRow, mapping.upiId);
    const phone = readCell(rawRow, mapping.phone);
    const domain = readCell(rawRow, mapping.domain);
    const email = readCell(rawRow, mapping.email);

    const parsedLoss = parseLossNumber(rawLoss);
    const reasons: string[] = [];

    if (!district) reasons.push("Missing required field: District");
    if (!category) reasons.push("Missing required field: Fraud Category");
    if (Number.isNaN(parsedLoss) || parsedLoss < 0) {
      reasons.push(`Invalid numeric loss value ("${rawLoss || "blank"}")`);
    }
    if (narrative.length < 12) {
      reasons.push("Narrative must be at least 12 characters");
    }

    if (reasons.length > 0) {
      validatedRows.push({
        rowNumber,
        status: "invalid",
        reasons,
        ...(requestedId ? { requestedId } : {}),
        district,
        category,
        lossNumeric: Number.isNaN(parsedLoss) ? 0 : parsedLoss,
        narrative,
        ...(date ? { date } : {}),
        ...(upiId ? { upiId } : {}),
        ...(phone ? { phone } : {}),
        ...(domain ? { domain } : {}),
        ...(email ? { email } : {}),
      });
      return;
    }

    const fingerprint = buildComplaintFingerprint({
      district,
      category,
      lossNumeric: parsedLoss,
      narrative,
    });
    const loweredId = requestedId.toLowerCase();

    const duplicateReasons: string[] = [];
    if (loweredId && existingIds.has(loweredId)) {
      duplicateReasons.push(`Duplicate Complaint ID already in store (${requestedId})`);
    } else if (loweredId && seenIdsInFile.has(loweredId)) {
      duplicateReasons.push(`Duplicate Complaint ID repeated in uploaded file (${requestedId})`);
    }

    if (existingFingerprints.has(fingerprint)) {
      duplicateReasons.push("Duplicate complaint record already exists in centralized store");
    } else if (seenFingerprintsInFile.has(fingerprint)) {
      duplicateReasons.push("Duplicate complaint row repeated inside uploaded file");
    }

    if (duplicateReasons.length > 0) {
      validatedRows.push({
        rowNumber,
        status: "duplicate",
        reasons: duplicateReasons,
        ...(requestedId ? { requestedId } : {}),
        district,
        category,
        lossNumeric: parsedLoss,
        narrative,
        ...(date ? { date } : {}),
        ...(upiId ? { upiId } : {}),
        ...(phone ? { phone } : {}),
        ...(domain ? { domain } : {}),
        ...(email ? { email } : {}),
      });
      return;
    }

    if (loweredId) seenIdsInFile.add(loweredId);
    seenFingerprintsInFile.add(fingerprint);

    const draft: NewComplaintDraft & { requestedId?: string; date?: string } = {
      ...(requestedId ? { requestedId } : {}),
      ...(date ? { date } : {}),
      district,
      category,
      lossNumeric: parsedLoss,
      narrative,
      ...(upiId ? { upiId } : {}),
      ...(phone ? { phone } : {}),
      ...(domain ? { domain } : {}),
      ...(email ? { email } : {}),
      sourceFileName: fileName,
    };

    validDrafts.push(draft);
    validatedRows.push({
      rowNumber,
      status: "valid",
      reasons: [],
      ...(requestedId ? { requestedId } : {}),
      district,
      category,
      lossNumeric: parsedLoss,
      narrative,
      ...(date ? { date } : {}),
      ...(upiId ? { upiId } : {}),
      ...(phone ? { phone } : {}),
      ...(domain ? { domain } : {}),
      ...(email ? { email } : {}),
      draft,
    });
  });

  return {
    totalRows: validatedRows.length,
    validCount: validatedRows.filter((r) => r.status === "valid").length,
    duplicateCount: validatedRows.filter((r) => r.status === "duplicate").length,
    invalidCount: validatedRows.filter((r) => r.status === "invalid").length,
    rows: validatedRows,
    validDrafts,
  };
}

export const SAMPLE_SYNTHETIC_CSV = [
  "CaseRef,ReportingDistrict,ScamCategory,LossINR,CaseSummary,UPIHandle,ContactPhone,PortalDomain,EmailRef",
  'DEMO-CC-0495,Coimbatore,Investment scam,215000,"Fictional complainant deposited funds after synthetic trading alert from +91 90000 00142.",demo.sender@upi.invalid,+91 90000 00142,portal-review.example.net,',
  'DEMO-CC-0496,Madurai,Fake trading portal,175000,"Fictional demo case describing unverified checkout redirect on trade-vip.demo-portal.invalid.",demo.batch@upi.invalid,+91 90000 00199,trade-vip.demo-portal.invalid,analyst@example.invalid',
  'DEMO-CC-0481,Erode,Investment scam,480000,"Duplicate Complaint ID test row that must be blocked by duplicate detector.",demo.sender@upi.invalid,+91 90000 00142,portal-review.example.net,',
  ',Salem,Investment scam,not-a-number,"Too short",,,,',
].join("\n");
