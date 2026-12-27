import type { IssueSeverity, Sentiment } from "@prisma/client";

export interface OtherLeaderInsight {
  name: string;
  mood: "positive" | "neutral" | "negative";
  note: string;
}

export interface GapInsight {
  area: string;
  gap: string;
  action: string;
  urgency: "HIGH" | "MEDIUM" | "LOW";
}

export interface DetectedIssue {
  category: string;
  title: string;
  severity: IssueSeverity;
}

export interface AiAnalysisResult {
  provider: "gemini" | "openai" | "builtin";
  sentiment: Sentiment;
  sentimentScore: number;
  rapportScore: number;
  summary: string;
  publicOpinions: string;
  candidateProblems: string;
  otherLeaders: OtherLeaderInsight[];
  gaps: GapInsight[];
  issues: DetectedIssue[];
}

const POSITIVE_WORDS = [
  "happy", "good", "strong", "support", "trust", "love", "positive", "great", "satisfied", "loyal", "help", "improved", "clean", "win",
  "अच्छा", "अच्छी", "खुश", "साथ", "समर्थन", "भरोसा", "मज़बूत", "मजबूत", "बढ़िया", "संतुष्ट", "जीत", "विकास", "ठीक",
  "achha", "achhi", "khush", "saath", "bharosa", "mazboot", "badhiya", "sahi", "jeete", "support",
];

const NEGATIVE_WORDS = [
  "angry", "upset", "bad", "weak", "broken", "fail", "problem", "issue", "complaint", "corrupt", "delay", "never visited", "anti", "against", "shortage", "no water", "no power", "damage", "worst", "unhappy", "frustrated",
  "नाराज़", "नाराज", "खराब", "कमज़ोर", "कमजोर", "टूटी", "शिकायत", "समस्या", "खिलाफ", "परेशान", "गुस्सा", "नहीं आते", "कमी", "बंद", "देरी", "गंदा", "नुकसान", "भ्रष्ट",
  "naraz", "kharab", "kamzor", "tooti", "shikayat", "khilaf", "pareshan", "gussa", "nahi", "band", "kami", "nuksan", "bekar", "galat",
];

const ISSUE_RULES: { category: string; keywords: string[]; title: string; severity: IssueSeverity }[] = [
  { category: "Drinking Water", keywords: ["water", "tank", "pump", "tap", "पानी", "नल", "टंकी", "paani", "nal"], title: "Drinking water supply concern", severity: "CRITICAL" },
  { category: "Roads & Connectivity", keywords: ["road", "bridge", "pothole", "highway", "सड़क", "पुल", "रास्ता", "sadak", "pul"], title: "Road / bridge repair needed", severity: "HIGH" },
  { category: "Electricity", keywords: ["electric", "power", "voltage", "light", "बिजली", "वोल्टेज", "लाइट", "bijli"], title: "Electricity / low-voltage issue", severity: "HIGH" },
  { category: "Agriculture & Irrigation", keywords: ["farmer", "crop", "wheat", "cattle", "canal", "mandi", "किसान", "फसल", "गाय", "छुट्टा", "नहर", "मंडी", "kisan", "fasal"], title: "Farmer / crop & irrigation issue", severity: "HIGH" },
  { category: "Healthcare", keywords: ["hospital", "doctor", "nurse", "clinic", "medicine", "अस्पताल", "डॉक्टर", "दवाई", "नर्स", "dawai"], title: "Healthcare / clinic gap", severity: "HIGH" },
  { category: "Education", keywords: ["school", "teacher", "college", "स्कूल", "शिक्षक", "कॉलेज", "padhai"], title: "School / education need", severity: "MEDIUM" },
  { category: "Employment & Youth", keywords: ["job", "youth", "unemploy", "skill", "नौकरी", "युवा", "बेरोज़गार", "rozgar", "naukri"], title: "Youth & employment demand", severity: "MEDIUM" },
  { category: "Drainage & Sanitation", keywords: ["drain", "sewer", "garbage", "waterlog", "नाली", "गंदगी", "जलभराव", "nali"], title: "Drainage / sanitation issue", severity: "MEDIUM" },
  { category: "Welfare Schemes", keywords: ["pension", "ration", "housing", "awas", "पेंशन", "राशन", "आवास", "yojana"], title: "Pending welfare scheme benefit", severity: "MEDIUM" },
];

const LEADER_HINTS = [
  "leader", "rival", "opponent", "pradhan", "sarpanch", "ex-mla", "mla", "vidhayak", "mp", "minister", "candidate", "neta", "ji",
  "नेता", "विपक्ष", "प्रधान", "सरपंच", "पूर्व विधायक", "विधायक", "मंत्री", "प्रत्याशी",
  "neta", "pradhan", "sarpanch", "vidhayak", "vipaksh", "mantri",
];

function extractOtherLeaders(text: string): OtherLeaderInsight[] {
  const sentences = text.split(/[.\n।!?]+/).map((s) => s.trim()).filter(Boolean);
  const leaders: OtherLeaderInsight[] = [];
  const seen = new Set<string>();

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    const hasHint = LEADER_HINTS.some((h) => lower.includes(h));
    if (!hasHint) continue;

    // Look for capitalized name tokens like "Sharma ji", "Ramesh Yadav", "MLA Gupta"
    const nameMatch =
      sentence.match(/\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)\s*(?:ji|Ji|sir|Sir)?\b/) ||
      sentence.match(/(?:नेता|प्रधान|सरपंच|विधायक)\s+([^\s,।]{2,20})/);

    const rawName = nameMatch?.[1]?.trim() || "Local rival / leader";
    if (seen.has(rawName.toLowerCase())) continue;
    if (["People", "Village", "Youth", "Farmers", "Women", "Today", "Local", "They"].includes(rawName)) {
      // keep fallback only if explicitly talking about rival/opponent
      if (!lower.includes("rival") && !lower.includes("opponent") && !lower.includes("विपक्ष")) continue;
    }

    const posHits = POSITIVE_WORDS.filter((w) => lower.includes(w)).length;
    const negHits = NEGATIVE_WORDS.filter((w) => lower.includes(w)).length;
    const mood: OtherLeaderInsight["mood"] =
      posHits > negHits ? "positive" : negHits > posHits ? "negative" : "neutral";

    seen.add(rawName.toLowerCase());
    leaders.push({ name: rawName, mood, note: sentence.slice(0, 180) });
    if (leaders.length >= 4) break;
  }

  return leaders;
}

function buildBuiltinAnalysis(text: string, gpName?: string, vacantBooths = 0): AiAnalysisResult {
  const lower = text.toLowerCase();
  const posHits = POSITIVE_WORDS.filter((w) => lower.includes(w)).length;
  const negHits = NEGATIVE_WORDS.filter((w) => lower.includes(w)).length;

  let score = 55 + posHits * 9 - negHits * 10;
  score = Math.max(15, Math.min(95, Math.round(score)));

  const sentiment: Sentiment =
    score >= 75
      ? "POSITIVE"
      : score >= 60
        ? "LEANING_POSITIVE"
        : score >= 48
          ? "NEUTRAL"
          : score >= 36
            ? "MIXED"
            : "NEGATIVE";

  const rapportScore =
    score >= 78 ? 5 : score >= 62 ? 4 : score >= 48 ? 3 : score >= 35 ? 2 : 1;

  const issues: DetectedIssue[] = [];
  for (const rule of ISSUE_RULES) {
    if (rule.keywords.some((k) => lower.includes(k))) {
      issues.push({
        category: rule.category,
        title: `${gpName ? `${gpName}: ` : ""}${rule.title}`,
        severity: rule.severity,
      });
    }
  }

  const otherLeaders = extractOtherLeaders(text);

  const gaps: GapInsight[] = [];
  if (issues.some((i) => i.severity === "CRITICAL" || i.severity === "HIGH")) {
    const top = issues[0];
    gaps.push({
      area: top.category,
      gap: `Urgent public concern detected around ${top.category.toLowerCase()}.`,
      action: `Follow up with local office and share timeline with village elders within 48 hours.`,
      urgency: "HIGH",
    });
  }
  if (lower.includes("visit") || lower.includes("never came") || lower.includes("नहीं आते") || lower.includes("मिलने")) {
    gaps.push({
      area: "Candidate Visibility",
      gap: "People feel the candidate has not visited or listened directly.",
      action: "Schedule a short 30-minute chaupal / market visit with local youth and elders.",
      urgency: "HIGH",
    });
  }
  if (otherLeaders.some((l) => l.mood === "positive")) {
    gaps.push({
      area: "Rival Leader Activity",
      gap: "Another leader is gaining goodwill in this area.",
      action: "Engage local influencers immediately and showcase completed work locally.",
      urgency: "HIGH",
    });
  }
  if (lower.includes("youth") || lower.includes("युवा") || lower.includes("job") || lower.includes("नौकरी")) {
    gaps.push({
      area: "Youth Outreach",
      gap: "First-time and young voters are undecided / asking for opportunities.",
      action: "Organize a small youth interaction and appoint a young booth volunteer.",
      urgency: "MEDIUM",
    });
  }
  if (vacantBooths > 0) {
    gaps.push({
      area: "Booth Team",
      gap: `${vacantBooths} booth(s) do not have a booth head yet.`,
      action: "Assign trusted local booth heads before the next review cycle.",
      urgency: "HIGH",
    });
  }
  if (gaps.length === 0) {
    gaps.push({
      area: "Routine Follow-up",
      gap: score < 60 ? "Sentiment is soft — voters need closer listening." : "Maintain regular contact so goodwill stays strong.",
      action: "Hold one small door-to-door update next week and log feedback.",
      urgency: score < 50 ? "MEDIUM" : "LOW",
    });
  }

  const candidateSentences = text
    .split(/[.\n।!?]+/)
    .map((s) => s.trim())
    .filter((s) =>
      /candidate|mla|vidhayak|visit|promise|शिकायत|प्रत्याशी|विधायक|वादा|नहीं आते|shikayat/i.test(s),
    );

  const summary =
    score >= 70
      ? `${gpName || "This village"} shows strong positive mood (${score}/100) with ${issues.length} issue(s) noted.`
      : score >= 50
        ? `${gpName || "This village"} is mixed/watchful (${score}/100). Addressing ${issues[0]?.category.toLowerCase() || "local follow-up"} can swing support.`
        : `${gpName || "This village"} needs urgent attention (${score}/100) — high frustration and ${gaps.length} key gap(s) detected.`;

  return {
    provider: "builtin",
    sentiment,
    sentimentScore: score,
    rapportScore,
    summary,
    publicOpinions: text.trim().slice(0, 600),
    candidateProblems: candidateSentences.join(". ").slice(0, 500),
    otherLeaders,
    gaps: gaps.slice(0, 4),
    issues: issues.slice(0, 4),
  };
}

async function tryGeminiAnalysis(text: string, gpName?: string): Promise<AiAnalysisResult | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompt = `You are a neutral Indian constituency field-report analyst. Analyze this raw field note from village "${gpName || "Unknown"}" (may be Hindi, Hinglish, or English). Return STRICT JSON ONLY matching:
{
  "sentiment": "POSITIVE" | "LEANING_POSITIVE" | "NEUTRAL" | "MIXED" | "NEGATIVE",
  "sentimentScore": 0-100 integer,
  "rapportScore": 1-5 integer,
  "summary": "1 concise plain-language sentence telling the story",
  "publicOpinions": "short summary of what people are saying",
  "candidateProblems": "specific complaints about our candidate/party if any, else empty string",
  "otherLeaders": [{ "name": "string", "mood": "positive"|"neutral"|"negative", "note": "what people say" }],
  "gaps": [{ "area": "string", "gap": "what is missing", "action": "practical next step", "urgency": "HIGH"|"MEDIUM"|"LOW" }],
  "issues": [{ "category": "string", "title": "short title", "severity": "LOW"|"MEDIUM"|"HIGH"|"CRITICAL" }]
}

Field Note:
"""${text}"""`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
      },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      provider: "gemini",
      sentiment: parsed.sentiment || "NEUTRAL",
      sentimentScore: Math.max(0, Math.min(100, Math.round(Number(parsed.sentimentScore) || 50))),
      rapportScore: Math.max(1, Math.min(5, Math.round(Number(parsed.rapportScore) || 3))),
      summary: String(parsed.summary || ""),
      publicOpinions: String(parsed.publicOpinions || text.slice(0, 600)),
      candidateProblems: String(parsed.candidateProblems || ""),
      otherLeaders: Array.isArray(parsed.otherLeaders) ? parsed.otherLeaders.slice(0, 5) : [],
      gaps: Array.isArray(parsed.gaps) ? parsed.gaps.slice(0, 5) : [],
      issues: Array.isArray(parsed.issues) ? parsed.issues.slice(0, 5) : [],
    };
  } catch {
    return null;
  }
}

export async function analyzeFieldDoc(params: {
  text: string;
  gpName?: string;
  vacantBooths?: number;
}): Promise<AiAnalysisResult> {
  const trimmed = params.text.trim();
  const llmResult = await tryGeminiAnalysis(trimmed, params.gpName);
  if (llmResult) return llmResult;
  return buildBuiltinAnalysis(trimmed, params.gpName, params.vacantBooths);
}
