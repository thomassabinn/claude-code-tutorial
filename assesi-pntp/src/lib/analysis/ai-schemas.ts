// ============================================
// AI Response Validation Schemas (Zod)
// ============================================
// Validates AI responses before using them, replacing
// fragile regex + try-catch patterns.

import { z } from 'zod'

// ── URL Discovery Response ───────────────────

export const AiUrlMappingSchema = z.object({
  mappings: z.array(z.object({
    code: z.string(),
    linkIndex: z.number().int(),
  })),
})

export type AiUrlMappingResponse = z.infer<typeof AiUrlMappingSchema>

// ── AI Verification Response ─────────────────

const SubItemResultSchema = z.object({
  pass: z.boolean(),
  evidence: z.string().default(''),
  lastDate: z.string().optional(),
  yearsFound: z.number().optional(),
  formatsFound: z.array(z.string()).optional(),
})

export const AiVerificationSchema = z.record(z.string(), SubItemResultSchema)

export type AiVerificationResponse = z.infer<typeof AiVerificationSchema>

/**
 * Extracts and removes the `parecer` key from a raw AI response object
 * BEFORE Zod validation. This prevents Zod from trying to parse the
 * parecer string as a SubItemResultSchema object.
 *
 * @param raw - The raw parsed JSON object from AI response
 * @returns The parecer string if present, or undefined
 */
export function extractParecerFromRaw(raw: unknown): string | undefined {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    if (typeof obj.parecer === 'string') {
      const parecer = obj.parecer
      delete obj.parecer
      return parecer
    }
  }
  return undefined
}

// ── Content Analysis Response ────────────────

export const AiAnalysisSchema = z.object({
  compliant: z.boolean(),
  confidence: z.number().min(0).max(1),
  summary: z.string().default('Sem detalhes'),
})

export type AiAnalysisResponse = z.infer<typeof AiAnalysisSchema>

// ── Prompt Sanitization ──────────────────────
// Strips content that could be used for prompt injection

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/gi,
  /you\s+are\s+now/gi,
  /new\s+instructions?:/gi,
  /system\s*prompt/gi,
  /<\/?system>/gi,
  /\[INST\]/gi,
  /\[\/INST\]/gi,
  /<<SYS>>/gi,
  /<\/SYS>>/gi,
  /Human:|Assistant:/gi,
]

export function sanitizeForPrompt(text: string): string {
  let sanitized = text
  for (const pattern of INJECTION_PATTERNS) {
    sanitized = sanitized.replace(pattern, '[filtered]')
  }
  return sanitized
}

// ── Safe JSON Parse ──────────────────────────
// Extracts and validates JSON from AI text responses

export function parseAiJson<T>(
  text: string,
  schema: z.ZodType<T>,
  label: string
): { data: T; error: null } | { data: null; error: string } {
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    return { data: null, error: `${label}: No JSON found in response` }
  }

  try {
    const raw = JSON.parse(jsonMatch[0])
    const result = schema.safeParse(raw)
    if (result.success) {
      return { data: result.data, error: null }
    }
    return { data: null, error: `${label}: Validation failed — ${result.error.issues.map(i => i.message).join(', ')}` }
  } catch (err) {
    return { data: null, error: `${label}: JSON parse error — ${err instanceof Error ? err.message : 'unknown'}` }
  }
}
