import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  CopyX,
  Download,
  FileSpreadsheet,
  Table2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useInvestigation } from "@/components/cyber-sentinel/investigation-context";
import {
  IMPORT_TARGET_FIELDS,
  parseSpreadsheetBuffer,
  SAMPLE_SYNTHETIC_CSV,
  suggestColumnMapping,
  UNMAPPED_COLUMN,
  validateAndDeduplicateImportRows,
  type ImportColumnMapping,
  type ParsedSpreadsheetResult,
} from "@/lib/complaint-importer";
import { formatRupees, SYNTHETIC_DEMO_BANNER } from "@/lib/investigation-model";

type ImportResultSummary = {
  fileName: string;
  importedIds: string[];
  skippedDuplicates: number;
  invalidRejected: number;
  totalExtracted: number;
};

export function BulkComplaintImportPanel() {
  const { dataset, ingestValidatedComplaintsBulk } = useInvestigation();

  const [parsed, setParsed] = useState<ParsedSpreadsheetResult | null>(null);
  const [mapping, setMapping] = useState<ImportColumnMapping | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<ImportResultSummary | null>(null);

  const loadBuffer = (fileName: string, buffer: ArrayBuffer) => {
    try {
      setParseError(null);
      setImportSummary(null);
      const sheet = parseSpreadsheetBuffer(fileName, buffer);
      setParsed(sheet);
      setMapping(suggestColumnMapping(sheet.headers));
      toast.success(
        `Parsed ${sheet.rows.length} row(s) from ${sheet.fileName}. Confirm manual column mapping below.`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unable to parse uploaded file.";
      setParsed(null);
      setMapping(null);
      setParseError(msg);
      toast.error(msg);
    }
  };

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    const buffer = await file.arrayBuffer();
    loadBuffer(file.name, buffer);
  };

  const handleLoadSampleCsv = () => {
    const encoded = new TextEncoder().encode(SAMPLE_SYNTHETIC_CSV);
    loadBuffer("synthetic-demo-complaints.csv", encoded.buffer);
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_SYNTHETIC_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cyber-sentinel-synthetic-template.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded synthetic CSV template.");
  };

  const preview = useMemo(() => {
    if (!parsed || !mapping) return null;
    return validateAndDeduplicateImportRows({
      rows: parsed.rows,
      mapping,
      existingComplaints: dataset.complaints,
      fileName: parsed.fileName,
    });
  }, [dataset.complaints, mapping, parsed]);

  const missingRequiredMapping = useMemo(() => {
    if (!mapping) return true;
    return IMPORT_TARGET_FIELDS.some((f) => f.required && mapping[f.key] === UNMAPPED_COLUMN);
  }, [mapping]);

  const handleConfirmImport = () => {
    if (!parsed || !preview || preview.validDrafts.length === 0) {
      toast.error("No valid non-duplicate rows are available to import.");
      return;
    }

    const result = ingestValidatedComplaintsBulk(preview.validDrafts, parsed.fileName);
    setImportSummary({
      fileName: parsed.fileName,
      importedIds: result.importedIds,
      skippedDuplicates: preview.duplicateCount + result.skippedDuplicates,
      invalidRejected: preview.invalidCount,
      totalExtracted: result.totalExtracted,
    });
    toast.success(
      `Imported ${result.importedIds.length} complaint(s) and synchronized all 3 intelligence graphs.`,
    );
  };

  return (
    <div className="space-y-4">
      <Card className="rounded-md shadow-none">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileSpreadsheet className="size-4 text-primary" />
              Bulk CSV / Excel (.xlsx, .xls) Synthetic Complaint Import
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Parses spreadsheets directly in-browser with manual column mapping, duplicate
              detection, and row-level validation. Does not assume any real NCRP file schema.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={handleDownloadSampleCsv}>
              <Download className="size-3.5" /> Sample CSV
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={handleLoadSampleCsv}>
              <Table2 className="size-3.5" /> Load Built-In Sample CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files.item(0);
              void handleFileSelected(dropped);
            }}
            className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed bg-muted/30 px-4 py-5 text-center transition-colors hover:bg-muted/50"
          >
            <Upload className="size-6 text-primary" />
            <span className="mt-2 text-sm font-semibold">
              {parsed
                ? `Loaded: ${parsed.fileName} (${parsed.fileFormat.toUpperCase()} · ${parsed.rows.length} rows)`
                : "Drop a synthetic .csv, .xlsx, or .xls spreadsheet here"}
            </span>
            <span className="mt-0.5 text-xs text-muted-foreground">
              or click to browse local file · {SYNTHETIC_DEMO_BANNER}
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="sr-only"
              aria-label="Upload CSV or Excel complaint sheet"
              onChange={(e) => {
                const chosen = e.currentTarget.files?.item(0) ?? null;
                void handleFileSelected(chosen);
                e.currentTarget.value = "";
              }}
            />
          </label>

          {parseError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {importSummary && (
            <div
              role="status"
              aria-label="Bulk import result summary"
              className="rounded-lg border border-[#86EFAC] bg-[#F0FDF4] p-3.5 text-xs text-[#166534]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="size-4 text-[#16A34A]" />
                  Import Completed — {importSummary.fileName}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Button asChild size="sm" variant="outline" className="h-7 bg-white text-[11px]">
                    <Link to="/$screen" params={{ screen: "complaints" }}>
                      View Complaints
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="h-7 bg-white text-[11px]">
                    <Link to="/$screen" params={{ screen: "fraud-network" }}>
                      Open Fraud Network Graph
                    </Link>
                  </Button>
                </div>
              </div>
              <p className="mt-1.5 leading-5">
                Imported <strong>{importSummary.importedIds.length}</strong> complaint(s) (
                {importSummary.importedIds.join(", ") || "none"}), extracted{" "}
                <strong>{importSummary.totalExtracted}</strong> digital indicator link(s), skipped{" "}
                <strong>{importSummary.skippedDuplicates}</strong> duplicate(s), and rejected{" "}
                <strong>{importSummary.invalidRejected}</strong> invalid row(s). Stored in local
                demonstration persistence (browser localStorage).
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {parsed && mapping && preview && (
        <>
          {/* MANUAL COLUMN MAPPING */}
          <Card className="rounded-md shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">
                Step A · Manual Column Mapping ({parsed.headers.length} source columns detected)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Verify or manually remap each field below before previewing and confirming import.
                Required fields are marked with *.
              </p>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {IMPORT_TARGET_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1">
                  <Label htmlFor={`map-${field.key}`} className="text-[11.5px] font-semibold">
                    {field.label}
                    {field.required ? " *" : ""}
                  </Label>
                  <Select
                    value={mapping[field.key]}
                    onValueChange={(val) =>
                      setMapping((curr) => (curr ? { ...curr, [field.key]: val } : curr))
                    }
                  >
                    <SelectTrigger
                      id={`map-${field.key}`}
                      aria-label={`Map column for ${field.label}`}
                      className="h-8 text-xs"
                    >
                      <SelectValue placeholder="Unmapped" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNMAPPED_COLUMN}>— Not mapped —</SelectItem>
                      {parsed.headers.map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* VALIDATION & DUPLICATE PREVIEW */}
          <Card className="rounded-md shadow-none">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-sm">
                  Step B · Import Validation &amp; Duplicate Preview ({preview.totalRows} rows)
                </CardTitle>
                <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
                  <Badge variant="outline" className="border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]">
                    Valid: {preview.validCount}
                  </Badge>
                  <Badge variant="outline" className="border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]">
                    Duplicates Blocked: {preview.duplicateCount}
                  </Badge>
                  <Badge variant="outline" className="border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]">
                    Invalid Rejected: {preview.invalidCount}
                  </Badge>
                </div>
              </div>
              <Button
                type="button"
                disabled={missingRequiredMapping || preview.validCount === 0}
                onClick={handleConfirmImport}
              >
                <CheckCircle2 className="size-4" />
                Confirm Import ({preview.validCount} Valid Row{preview.validCount === 1 ? "" : "s"})
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table aria-label="Import preview table">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[64px]">Row</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Ref ID</TableHead>
                      <TableHead>District / Category</TableHead>
                      <TableHead>Loss</TableHead>
                      <TableHead>Validation Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.map((row) => (
                      <TableRow key={row.rowNumber}>
                        <TableCell className="text-xs font-mono text-muted-foreground">
                          #{row.rowNumber}
                        </TableCell>
                        <TableCell>
                          {row.status === "valid" ? (
                            <Badge
                              variant="outline"
                              className="border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]"
                            >
                              <CheckCircle2 className="mr-1 size-3" /> Valid
                            </Badge>
                          ) : row.status === "duplicate" ? (
                            <Badge
                              variant="outline"
                              className="border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]"
                            >
                              <CopyX className="mr-1 size-3" /> Duplicate
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
                            >
                              <AlertCircle className="mr-1 size-3" /> Invalid
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-semibold">
                          {row.requestedId || "Auto DEMO-CC"}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium">{row.district || "—"}</span>
                          <span className="text-muted-foreground"> · {row.category || "—"}</span>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {formatRupees(row.lossNumeric)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.reasons.length > 0
                            ? row.reasons.join("; ")
                            : "Ready to ingest & extract indicators"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
