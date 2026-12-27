import { z } from "zod";

export const requestOtpSchema = z.object({
  identifier: z.string().min(4).max(120),
});

export const verifyOtpSchema = z.object({
  identifier: z.string().min(4).max(120),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});

export const updateGpIntelligenceSchema = z.object({
  rapportScore: z.number().int().min(1).max(5).optional(),
  rapportNotes: z.string().max(4000).optional(),
  candidateProblems: z.string().max(4000).optional(),
  publicOpinions: z.string().max(4000).optional(),
  sentiment: z.enum(["POSITIVE", "LEANING_POSITIVE", "NEUTRAL", "MIXED", "NEGATIVE"]).optional(),
  sentimentScore: z.number().int().min(0).max(100).optional(),
  lastFieldVisitAt: z.string().datetime().nullable().optional(),
  summaryNote: z.string().max(300).optional(),
});

export const casteEntrySchema = z.object({
  communityName: z.string().trim().min(1).max(80),
  estimatedSharePct: z.number().min(0).max(100),
  leaning: z.enum(["FAVORABLE", "SWING", "NEUTRAL", "UNFAVORABLE"]),
  notes: z.string().max(500).optional().default(""),
});

export const issueCreateSchema = z.object({
  category: z.string().trim().min(1).max(60),
  title: z.string().trim().min(2).max(140),
  description: z.string().max(1500).optional().default(""),
  photoUrl: z
    .string()
    .trim()
    .max(400)
    .nullable()
    .optional()
    .refine(
      (val) => !val || val.startsWith("/uploads/") || val.startsWith("https://"),
      "Invalid attachment URL",
    ),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]).optional().default("OPEN"),
});

export const issueUpdateSchema = issueCreateSchema.partial();

export const boothCreateSchema = z.object({
  boothNumber: z.number().int().min(1).max(9999),
  boothName: z.string().trim().min(2).max(160),
  totalVoters: z.number().int().min(0).max(50000),
  sensitivity: z.enum(["NORMAL", "SENSITIVE", "KEY"]).optional().default("NORMAL"),
});

export const boothUpdateSchema = z.object({
  boothName: z.string().trim().min(2).max(160).optional(),
  totalVoters: z.number().int().min(0).max(50000).optional(),
  sensitivity: z.enum(["NORMAL", "SENSITIVE", "KEY"]).optional(),
  headFullName: z.string().trim().max(120).nullable().optional(),
  headPhone: z.string().trim().max(24).nullable().optional(),
  headEmail: z.string().trim().email().or(z.literal("")).nullable().optional(),
  headStatus: z.enum(["ASSIGNED", "VACANT", "INACTIVE"]).optional(),
  headNotes: z.string().max(500).nullable().optional(),
});

export const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().min(10).max(20).optional().or(z.literal("")),
  role: z.enum(["ADMIN", "MINISTER", "BLOCK_HEAD"]),
  isVerified: z.boolean().optional().default(true),
  vidhanSabhaIds: z.array(z.string()).optional().default([]),
  gramPanchayatIds: z.array(z.string()).optional().default([]),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  role: z.enum(["ADMIN", "MINISTER", "BLOCK_HEAD"]).optional(),
  isActive: z.boolean().optional(),
  isVerified: z.boolean().optional(),
  vidhanSabhaIds: z.array(z.string()).optional(),
  gramPanchayatIds: z.array(z.string()).optional(),
});

export const settingsSchema = z.object({
  partyName: z.string().trim().min(2).max(100),
  partyShortName: z.string().trim().min(1).max(12),
  slogan: z.string().trim().max(120),
  accentPreset: z.enum(["saffron", "civic-blue", "emerald", "burgundy", "slate"]),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine(
      (val) => !val || val.startsWith("/") || val.startsWith("https://") || val.startsWith("http://"),
      "Logo URL must start with https://, http://, or /",
    ),
});
