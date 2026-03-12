// ============================================
// Analysis Engine — Type Definitions
// ============================================

export interface AnalysisConfig {
  municipalityId: string
  includeScreenshots: boolean
  includeAiAnalysis: boolean
  criteriaScope: 'all' | 'essential' | 'essential_mandatory'
  forceRefreshPages?: boolean // Skip cached_pages, always re-fetch
}

export interface StructuredPageData {
  markdown?: string
  cleanText?: string
  tables: { headers: string[]; rows: string[][] }[]
  downloadLinks: { href: string; format: string }[]
  datesFound: string[]
  screenshotUrl?: string
}

export interface PageFetchResult {
  url: string
  status: number
  html: string
  contentLength: number
  redirectUrl?: string
  error?: string
  fetchedAt: string
  screenshotUrl?: string
  sourceFormat?: 'html' | 'markdown'
  structuredData?: StructuredPageData
}

export interface VerificationResult {
  itemName: 'availability' | 'recency' | 'historical_series' | 'downloadable_format' | 'search_filter'
  itemWeight: number
  score: number // 0 or 1
  weightedScore: number
  evidence: string
}

export interface CriterionAnalysisResult {
  criterionCode: string
  status: 'conforme' | 'nao_conforme' | 'nao_encontrado' | 'nao_aplicavel' | 'erro' | 'revisao_pendente'
  score: number // 0-1
  sourceUrl: string | null
  foundVia: 'dictionary' | 'hybrid' | 'ai_fallback' | 'manual'
  verificationScores: VerificationResult[]
  evidenceNotes: string
  recommendation: string
  parecer?: string
  pdfUrl?: string
  pdfAnalysisSummary?: string
  pageContentHash?: string
  aiTokensInput?: number
  aiTokensOutput?: number
  error?: string
}

export interface DimensionScore {
  dimension: string
  dimensionWeight: number
  score: number // 0-100
  totalCriteria: number
  conformeCount: number
  naoConformeCount: number
  naoEncontradoCount: number
}

export interface AnalysisProgress {
  pct: number
  step: string
  total: number
  completed: number
  currentCriterion?: string
  errors: number
}

export interface SealThresholds {
  diamante: { minScore: 90, minEssentials: 11 }
  ouro: { minScore: 70, minEssentials: 11 }
  prata: { minScore: 50, minEssentials: 8 }
  bronze: { minScore: 30, minEssentials: 0 }
}

export type SealLevel = 'diamante' | 'ouro' | 'prata' | 'elevado' | 'intermediario' | 'basico' | 'inicial' | 'inexistente'

export interface AnalysisFinalResult {
  overallScore: number
  seal: SealLevel
  essentialMet: number
  essentialTotal: number
  mandatoryMet: number
  recommendedMet: number
  criteriaAnalyzed: number
  criteriaApplicable: number
  dimensionScores: Record<string, DimensionScore>
  durationSeconds: number
  tokensInput: number
  tokensOutput: number
  estimatedCostUsd: number
}

export interface PNTPCriterion {
  id: string
  code: string
  description: string
  classification: 'essential' | 'mandatory' | 'recommended'
  criterion_weight: number
  dimension: string
  dimension_weight: number
  applies_to: string[]
  requires_pdf: boolean
  verification_items: Record<string, number>
  is_screenshottable: boolean
  screenshot_selector: string | null
  screenshot_target: string | null
  base_legal?: string
  orientacao_verificacao?: string
  atualidade_detalhe?: string | null
  dimension_numero?: number
}

export interface UrlMapping {
  id: string
  criterion_code: string
  url: string
  url_type: 'direct' | 'iframe' | 'external_redirect'
  content_selector: string | null
  status: string
}
