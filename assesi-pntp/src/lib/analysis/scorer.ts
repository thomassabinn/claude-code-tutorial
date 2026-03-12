// ============================================
// Analysis Engine — Scoring Algorithm
// ============================================
// Implements the PNTP 2025 scoring formula:
// Per-criterion → Per-dimension → Overall → Seal

import type { CriterionAnalysisResult, DimensionScore, SealLevel, AnalysisFinalResult, VerificationResult } from './types'

// ── Per-Criterion Scoring ────────────────────────────

export function calculateCriterionScore(verificationScores: VerificationResult[]): number {
  const totalWeight = verificationScores.reduce((sum, v) => sum + v.itemWeight, 0)
  if (totalWeight === 0) return 0
  const rawScore = verificationScores.reduce((sum, v) => sum + v.weightedScore, 0)
  return rawScore / totalWeight // normalized 0-1 even with fewer sub-items
}

export function determineCriterionStatus(
  verificationScores: VerificationResult[],
  hasUrl: boolean
): 'conforme' | 'nao_conforme' | 'nao_encontrado' | 'revisao_pendente' {
  if (!hasUrl) return 'nao_encontrado'
  // Binary: conforme only if ALL required sub-items pass
  const allPassed = verificationScores.length > 0 && verificationScores.every(v => v.score >= 1)
  if (allPassed) return 'conforme'
  // If any verification result has [REVISAO] tag, it means AI failed -- needs manual review
  const hasRevisao = verificationScores.some(v => v.evidence.includes('[REVISAO]'))
  if (hasRevisao) return 'revisao_pendente'
  return 'nao_conforme'
}

// ── Per-Dimension Scoring ────────────────────────────

interface CriterionWithWeight {
  code: string
  classification: string
  criterionWeight: number
  dimension: string
  dimensionWeight: number
  score: number
  status: string
}

export function calculateDimensionScores(
  results: CriterionWithWeight[]
): Record<string, DimensionScore> {
  const dimensions: Record<string, CriterionWithWeight[]> = {}

  for (const r of results) {
    if (!dimensions[r.dimension]) dimensions[r.dimension] = []
    dimensions[r.dimension].push(r)
  }

  const scores: Record<string, DimensionScore> = {}

  for (const [dim, criteria] of Object.entries(dimensions)) {
    const totalWeight = criteria.reduce((sum, c) => sum + c.criterionWeight, 0)
    const weightedSum = criteria.reduce((sum, c) => sum + c.score * c.criterionWeight, 0)
    const dimScore = totalWeight > 0 ? (weightedSum / totalWeight) * 100 : 0

    scores[dim] = {
      dimension: dim,
      dimensionWeight: criteria[0].dimensionWeight,
      score: Math.round(dimScore * 10) / 10,
      totalCriteria: criteria.length,
      conformeCount: criteria.filter(c => c.status === 'conforme').length,
      naoConformeCount: criteria.filter(c => c.status === 'nao_conforme').length,
      naoEncontradoCount: criteria.filter(c => c.status === 'nao_encontrado').length,
    }
  }

  return scores
}

// ── Overall Score ────────────────────────────────────

export function calculateOverallScore(dimensionScores: Record<string, DimensionScore>): number {
  const dims = Object.values(dimensionScores)
  const totalWeight = dims.reduce((sum, d) => sum + d.dimensionWeight, 0)
  const weightedSum = dims.reduce((sum, d) => sum + d.score * d.dimensionWeight, 0)
  const overall = totalWeight > 0 ? weightedSum / totalWeight : 0
  return Math.round(overall * 10) / 10
}

// ── Seal Determination ───────────────────────────────

export function determineSeal(overallScore: number, essentialsMet: number, essentialsTotal: number): SealLevel {
  const allEssentials = essentialsMet >= essentialsTotal
  if (overallScore >= 95 && allEssentials) return 'diamante'
  if (overallScore >= 85 && allEssentials) return 'ouro'
  if (overallScore >= 75 && allEssentials) return 'prata'
  if (overallScore >= 75) return 'elevado'        // ≥75 but missing some essentials
  if (overallScore >= 50) return 'intermediario'
  if (overallScore >= 30) return 'basico'
  if (overallScore >= 1) return 'inicial'
  return 'inexistente'
}

// ── Final Result Compilation ─────────────────────────

export function compileFinalResult(
  criteriaResults: CriterionAnalysisResult[],
  criteriaWithWeights: CriterionWithWeight[],
  startTime: number,
  tokensInput: number,
  tokensOutput: number
): AnalysisFinalResult {
  const dimensionScores = calculateDimensionScores(criteriaWithWeights)
  const overallScore = calculateOverallScore(dimensionScores)

  const essentialResults = criteriaWithWeights.filter(c => c.classification === 'essential')
  const essentialMet = essentialResults.filter(c => c.status === 'conforme').length
  const essentialTotal = essentialResults.length

  const mandatoryMet = criteriaWithWeights.filter(c => c.classification === 'mandatory' && c.status === 'conforme').length
  const recommendedMet = criteriaWithWeights.filter(c => c.classification === 'recommended' && c.status === 'conforme').length

  const seal = determineSeal(overallScore, essentialMet, essentialTotal)
  const durationSeconds = Math.round((Date.now() - startTime) / 1000)

  // Estimate cost (Claude Haiku pricing)
  const costPerInputToken = 0.00000025  // $0.25 per 1M tokens
  const costPerOutputToken = 0.00000125 // $1.25 per 1M tokens
  const estimatedCostUsd = (tokensInput * costPerInputToken) + (tokensOutput * costPerOutputToken)

  return {
    overallScore,
    seal,
    essentialMet,
    essentialTotal,
    mandatoryMet,
    recommendedMet,
    criteriaAnalyzed: criteriaResults.length,
    criteriaApplicable: criteriaResults.length,
    dimensionScores,
    durationSeconds,
    tokensInput,
    tokensOutput,
    estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
  }
}
