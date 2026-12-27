import * as XLSX from "xlsx";
import type { CasteLeaning, IssueSeverity, IssueStatus, Sentiment } from "@prisma/client";

export interface ParsedSheetRow {
  rowNum: number;
  gpIdentifier: string; // code or name
  sentiment?: Sentiment;
  sentimentScore?: number;
  rapportScore?: number;
  rapportNotes?: string;
  candidateProblems?: string;
  publicOpinions?: string;
  communityName?: string;
  communitySharePct?: number;
  communityLeaning?: CasteLeaning;
  issueTitle?: string;
  issueCategory?: string;
  issueSeverity?: IssueSeverity;
  issueStatus?: IssueStatus;
  boothNumber?: number;
  boothName?: string;
  boothVoters?: number;
  boothHeadName?: string;
  boothHeadPhone?: string;
}

const COLUMN_ALIASES: Record<keyof Omit<ParsedSheetRow, "rowNum">, string[]> = {
  gpIdentifier: ["gp", "gpname", "gpcode", "grampanchayat", "village", "villagename", "panchayat", "गांव", "ग्रामपंचायत"],
  sentiment: ["mood", "sentiment", "publicmood", "माहौल", "मूड"],
  sentimentScore: ["moodscore", "sentimentscore", "score"],
  rapportScore: ["rapport", "relation", "relation15", "rapport15", "rapportscore", "relationscore", "रिश्ता", "तालमेल"],
  rapportNotes: ["rapportnote", "rapportnotes", "relationnote", "relationnotes"],
  candidateProblems: ["candidateproblem", "candidateproblems", "candidateissue", "candidatecomplaint", "complaint", "complaints", "शिकायत"],
  publicOpinions: ["opinion", "opinions", "publicopinion", "publicopinions", "peopleopinion", "peoplesay", "feedback", "note", "notes", "राय"],
  communityName: ["community", "caste", "communityname", "castename", "group", "जाति", "समाज"],
  communitySharePct: ["share", "sharepct", "casteshare", "percent", "percentage", "%"],
  communityLeaning: ["leaning", "support", "voteleaning", "झुकाव"],
  issueTitle: ["issue", "issuetitle", "problem", "problemtitle", "groundissue", "समस्या"],
  issueCategory: ["category", "issuecategory", "topic", "type"],
  issueSeverity: ["severity", "urgency", "priority", "level"],
  issueStatus: ["status", "issuestatus", "state"],
  boothNumber: ["booth", "boothno", "boothnumber", "boothnum", "बूथ"],
  boothName: ["boothname", "station", "pollingstation", "school"],
  boothVoters: ["boothvoters", "voters", "totalvoters", "मतदाता"],
  boothHeadName: ["boothhead", "boothheadname", "headname", "head", "boothpramukh", "प्रमुख"],
  boothHeadPhone: ["boothheadphone", "headphone", "phone", "mobile", "contact", "मोबाइल"],
};

function normHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, "");
}

function parseSentiment(raw: string): { sentiment?: Sentiment; score?: number } {
  const s = raw.trim().toLowerCase();
  if (!s) return {};
  const num = Number(s);
  if (Number.isFinite(num) && num >= 0 && num <= 100 && s !== "") {
    if (num >= 75) return { sentiment: "POSITIVE", score: Math.round(num) };
    if (num >= 60) return { sentiment: "LEANING_POSITIVE", score: Math.round(num) };
    if (num >= 48) return { sentiment: "NEUTRAL", score: Math.round(num) };
    if (num >= 36) return { sentiment: "MIXED", score: Math.round(num) };
    return { sentiment: "NEGATIVE", score: Math.round(num) };
  }
  if (s.includes("very good") || s.includes("positive") || s.includes("strong") || s.includes("बहुत")) {
    return { sentiment: "POSITIVE", score: 82 };
  }
  if (s.includes("good") || s.includes("lean") || s.includes("अच्छा")) {
    return { sentiment: "LEANING_POSITIVE", score: 68 };
  }
  if (s.includes("bad") || s.includes("neg") || s.includes("poor") || s.includes("खराब") || s.includes("नाराज़")) {
    return { sentiment: "NEGATIVE", score: 30 };
  }
  if (s.includes("mix") || s.includes("swing") || s.includes("मिला")) {
    return { sentiment: "MIXED", score: 45 };
  }
  if (s.includes("ok") || s.includes("neutral") || s.includes("avg") || s.includes("सामान्य")) {
    return { sentiment: "NEUTRAL", score: 52 };
  }
  return {};
}

function parseLeaning(raw: string): CasteLeaning | undefined {
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (s.includes("fav") || s.includes("with") || s.includes("sup") || s.includes("साथ")) return "FAVORABLE";
  if (s.includes("unfav") || s.includes("against") || s.includes("no") || s.includes("खिलाफ")) return "UNFAVORABLE";
  if (s.includes("swing") || s.includes("change") || s.includes("mix") || s.includes("बदल")) return "SWING";
  return "NEUTRAL";
}

function parseSeverity(raw: string): IssueSeverity {
  const s = raw.trim().toLowerCase();
  if (s.includes("crit") || s.includes("urgent") || s.includes("ज़रूरी")) return "CRITICAL";
  if (s.includes("high") || s.includes("big") || s.includes("बड़ी")) return "HIGH";
  if (s.includes("low") || s.includes("small") || s.includes("छोटी")) return "LOW";
  return "MEDIUM";
}

function parseIssueStatus(raw: string): IssueStatus {
  const s = raw.trim().toLowerCase();
  if (s.includes("done") || s.includes("res") || s.includes("fix") || s.includes("हल")) return "RESOLVED";
  if (s.includes("work") || s.includes("prog") || s.includes("जारी")) return "IN_PROGRESS";
  return "OPEN";
}

export function parseUploadedSheet(buffer: Buffer): {
  rows: ParsedSheetRow[];
  matchedColumns: string[];
  sheetName: string;
} {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("The uploaded file contains no sheet");
  }
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  if (matrix.length === 0) {
    throw new Error("The sheet has no data rows");
  }
  if (matrix.length > 500) {
    throw new Error("Please upload at most 500 rows per sheet");
  }

  const rawHeaders = Object.keys(matrix[0]);
  const fieldByHeader = new Map<string, keyof Omit<ParsedSheetRow, "rowNum">>();

  for (const h of rawHeaders) {
    const clean = normHeader(h);
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (aliases.includes(clean)) {
        fieldByHeader.set(h, field as keyof Omit<ParsedSheetRow, "rowNum">);
        break;
      }
    }
  }

  const matchedColumns = Array.from(new Set(fieldByHeader.values()));
  const rows: ParsedSheetRow[] = [];

  for (let i = 0; i < matrix.length; i++) {
    const record = matrix[i];
    const getStr = (field: keyof Omit<ParsedSheetRow, "rowNum">) => {
      for (const [header, mapped] of fieldByHeader.entries()) {
        if (mapped === field) {
          const v = String(record[header] ?? "").trim();
          if (v) return v;
        }
      }
      return "";
    };

    const gpIdentifier = getStr("gpIdentifier");
    if (!gpIdentifier) continue;

    const sentRaw = getStr("sentiment");
    const sentParsed = parseSentiment(sentRaw);
    const scoreRaw = Number(getStr("sentimentScore"));
    const rapportRaw = Number(getStr("rapportScore"));
    const shareRaw = Number(getStr("communitySharePct").replace("%", ""));
    const boothNumRaw = Number(getStr("boothNumber").replace(/[^\d]/g, ""));
    const votersRaw = Number(getStr("boothVoters").replace(/[^\d]/g, ""));

    rows.push({
      rowNum: i + 2,
      gpIdentifier,
      sentiment: sentParsed.sentiment,
      sentimentScore:
        Number.isFinite(scoreRaw) && getStr("sentimentScore")
          ? Math.max(0, Math.min(100, Math.round(scoreRaw)))
          : sentParsed.score,
      rapportScore:
        Number.isFinite(rapportRaw) && rapportRaw >= 1 && rapportRaw <= 5
          ? Math.round(rapportRaw)
          : undefined,
      rapportNotes: getStr("rapportNotes") || undefined,
      candidateProblems: getStr("candidateProblems") || undefined,
      publicOpinions: getStr("publicOpinions") || undefined,
      communityName: getStr("communityName") || undefined,
      communitySharePct: Number.isFinite(shareRaw) && getStr("communitySharePct") ? Math.max(0, Math.min(100, shareRaw)) : undefined,
      communityLeaning: parseLeaning(getStr("communityLeaning")),
      issueTitle: getStr("issueTitle") || undefined,
      issueCategory: getStr("issueCategory") || "General",
      issueSeverity: parseSeverity(getStr("issueSeverity")),
      issueStatus: parseIssueStatus(getStr("issueStatus")),
      boothNumber: Number.isInteger(boothNumRaw) && boothNumRaw > 0 ? boothNumRaw : undefined,
      boothName: getStr("boothName") || undefined,
      boothVoters: Number.isFinite(votersRaw) && getStr("boothVoters") ? votersRaw : undefined,
      boothHeadName: getStr("boothHeadName") || undefined,
      boothHeadPhone: getStr("boothHeadPhone") || undefined,
    });
  }

  return { rows, matchedColumns, sheetName };
}

export function buildTemplateWorkbook(gpNames: { code: string; name: string }[]): Buffer {
  const sampleRows = (gpNames.length ? gpNames : [{ code: "GP-101", name: "Kishanpur" }]).map((g, idx) => ({
    Village: g.name,
    Mood: idx === 0 ? "Good" : "Mixed",
    "Relation (1-5)": idx === 0 ? 4 : 3,
    "Candidate Complaint": "Write any complaint about candidate here",
    "People Opinion": "What people are talking about",
    Community: "OBC",
    "Share %": 38,
    Support: "Can Change",
    Problem: "Road repair needed near school",
    Urgency: "Big",
    Status: "Open",
    "Booth No": 101 + idx,
    "Booth Name": `Primary School ${g.name}`,
    Voters: 1200,
    "Booth Head": "Full Name",
    Phone: "9800000000",
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, "Village_Report");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
