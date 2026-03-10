import { describe, it, expect } from 'vitest'
import {
  calculateCriterionScore,
  determineCriterionStatus,
  calculateDimensionScores,
  calculateOverallScore,
  determineSeal,
} from '../scorer'
import type { VerificationResult } from '../types'

function makeResult(name: string, weight: number, score: number): VerificationResult {
  return {
    itemName: name as VerificationResult['itemName'],
    itemWeight: weight,
    score,
    weightedScore: score * weight,
    evidence: 'test',
  }
}

describe('calculateCriterionScore', () => {
  it('returns 0 for empty results', () => {
    expect(calculateCriterionScore([])).toBe(0)
  })

  it('returns 1 when all items pass', () => {
    const results = [
      makeResult('availability', 0.3, 1),
      makeResult('recency', 0.3, 1),
      makeResult('historical_series', 0.2, 1),
      makeResult('downloadable_format', 0.1, 1),
      makeResult('search_filter', 0.1, 1),
    ]
    expect(calculateCriterionScore(results)).toBe(1)
  })

  it('returns 0 when all items fail', () => {
    const results = [
      makeResult('availability', 0.3, 0),
      makeResult('recency', 0.3, 0),
    ]
    expect(calculateCriterionScore(results)).toBe(0)
  })

  it('calculates weighted partial score', () => {
    const results = [
      makeResult('availability', 0.3, 1),
      makeResult('recency', 0.3, 0),
      makeResult('historical_series', 0.2, 1),
      makeResult('downloadable_format', 0.1, 0),
      makeResult('search_filter', 0.1, 1),
    ]
    // (0.3 + 0.2 + 0.1) / 1.0 = 0.6
    expect(calculateCriterionScore(results)).toBeCloseTo(0.6)
  })
})

describe('determineCriterionStatus', () => {
  it('returns nao_encontrado when no URL', () => {
    expect(determineCriterionStatus([], false)).toBe('nao_encontrado')
  })

  it('returns conforme when all pass', () => {
    const results = [makeResult('availability', 0.3, 1), makeResult('recency', 0.3, 1)]
    expect(determineCriterionStatus(results, true)).toBe('conforme')
  })

  it('returns nao_conforme when any fails', () => {
    const results = [makeResult('availability', 0.3, 1), makeResult('recency', 0.3, 0)]
    expect(determineCriterionStatus(results, true)).toBe('nao_conforme')
  })
})

describe('calculateDimensionScores', () => {
  it('groups criteria by dimension and calculates scores', () => {
    const results = [
      { code: '3.1', classification: 'mandatory', criterionWeight: 1, dimension: 'Receita', dimensionWeight: 0.08, score: 0.8, status: 'nao_conforme' },
      { code: '3.2', classification: 'mandatory', criterionWeight: 1, dimension: 'Receita', dimensionWeight: 0.08, score: 0.6, status: 'nao_conforme' },
    ]
    const scores = calculateDimensionScores(results)
    expect(scores['Receita']).toBeDefined()
    expect(scores['Receita'].score).toBeCloseTo(70) // (0.8+0.6)/2 * 100
    expect(scores['Receita'].totalCriteria).toBe(2)
  })
})

describe('calculateOverallScore', () => {
  it('returns weighted average of dimension scores', () => {
    const dims = {
      'Receita': { dimension: 'Receita', dimensionWeight: 0.5, score: 80, totalCriteria: 2, conformeCount: 1, naoConformeCount: 1, naoEncontradoCount: 0 },
      'Despesa': { dimension: 'Despesa', dimensionWeight: 0.5, score: 60, totalCriteria: 2, conformeCount: 0, naoConformeCount: 2, naoEncontradoCount: 0 },
    }
    expect(calculateOverallScore(dims)).toBeCloseTo(70)
  })
})

describe('determineSeal', () => {
  it('returns diamante for score >= 90 with all essentials', () => {
    expect(determineSeal(92, 11, 11)).toBe('diamante')
  })

  it('returns ouro for score >= 70 with all essentials', () => {
    expect(determineSeal(75, 11, 11)).toBe('ouro')
  })

  it('returns prata for score >= 50 with >= 8 essentials', () => {
    expect(determineSeal(55, 8, 11)).toBe('prata')
  })

  it('returns bronze for score >= 30', () => {
    expect(determineSeal(35, 3, 11)).toBe('bronze')
  })

  it('returns inexistente for score < 30', () => {
    expect(determineSeal(20, 1, 11)).toBe('inexistente')
  })

  it('returns ouro not diamante when essentials not fully met', () => {
    expect(determineSeal(92, 10, 11)).toBe('prata')
  })
})
