// Compares actual analysis results against ground truth expectations

export interface GroundTruth {
  version: string
  municipalities: GroundTruthMunicipality[]
}

export interface GroundTruthMunicipality {
  id: string
  name: string
  entityType: string
  portalUrl: string
  manualPmqDate: string
  expected: {
    overallScore: { min: number; max: number; manualPmq: number }
    seal: string
    dimensions: Record<string, { min: number; max: number; manualPmq: number }>
    criteria: Record<string, {
      expectedStatus?: string
      urlMustContain?: string
      urlMustNotContain?: string
      notes?: string
    }>
    knownIssues: Array<{
      id: string
      affectedCriteria: string[]
      description: string
      severity: string
    }>
  }
}

export interface ActualResults {
  analysis: {
    id: string
    overallScore: number
    seal: string
    dimensionScores: Record<string, {
      dimension: string
      score: number
      totalCriteria: number
      conformeCount: number
      naoConformeCount: number
      naoEncontradoCount: number
    }>
    durationSeconds: number
    tokensInput: number
    tokensOutput: number
    estimatedCostUsd: number
    engineVersion: string
  }
  criteria: Array<{
    criterionCode: string
    status: string
    score: number
    sourceUrl: string | null
    foundVia: string
    evidenceNotes: string
  }>
}

export interface DimensionComparison {
  actual: number
  min: number
  max: number
  manualPmq: number
  inRange: boolean
  delta: number
}

export interface CriterionIssue {
  code: string
  type: 'wrong_url' | 'wrong_status' | 'url_contains_blocked' | 'missing_url'
  actual: string
  expected: string
  details: string
}

export interface ComparisonResult {
  municipalityId: string
  municipalityName: string
  analysisId: string

  overall: {
    score: number
    expectedRange: { min: number; max: number }
    inRange: boolean
    seal: string
    expectedSeal: string
    sealMatch: boolean
    manualPmq: number
    scoreDelta: number
  }

  dimensions: Record<string, DimensionComparison>
  dimensionsInRange: number
  dimensionsOutOfRange: number
  totalDimensions: number

  criteriaIssues: CriterionIssue[]

  stats: {
    totalCriteria: number
    criteriaWithExpectations: number
    criteriaPassingExpectations: number
    urlAccuracy: number
    knownIssuesPresent: string[]
    knownIssuesResolved: string[]
  }
}

export function compareResults(
  actual: ActualResults,
  expected: GroundTruthMunicipality
): ComparisonResult {
  const { overallScore, seal, dimensionScores } = actual.analysis
  const exp = expected.expected

  // Overall score check
  const inRange = overallScore >= exp.overallScore.min && overallScore <= exp.overallScore.max

  // Dimension comparison
  const dimensions: Record<string, DimensionComparison> = {}
  let dimsInRange = 0
  let dimsOutOfRange = 0
  let totalDims = 0

  for (const [dimName, expDim] of Object.entries(exp.dimensions)) {
    const actualDim = dimensionScores[dimName]
    const actualScore = actualDim?.score ?? -1
    const dimInRange = actualScore >= expDim.min && actualScore <= expDim.max
    if (dimInRange) dimsInRange++
    else dimsOutOfRange++
    totalDims++

    dimensions[dimName] = {
      actual: actualScore,
      min: expDim.min,
      max: expDim.max,
      manualPmq: expDim.manualPmq,
      inRange: dimInRange,
      delta: Number((actualScore - expDim.manualPmq).toFixed(1)),
    }
  }

  // Criteria-level checks
  const criteriaIssues: CriterionIssue[] = []
  let criteriaWithExp = 0
  let criteriaPassingExp = 0

  for (const [code, expCrit] of Object.entries(exp.criteria)) {
    criteriaWithExp++
    const actualCrit = actual.criteria.find(c => c.criterionCode === code)
    let passing = true

    if (!actualCrit) {
      criteriaIssues.push({
        code,
        type: 'missing_url',
        actual: 'not found in results',
        expected: expCrit.urlMustContain || expCrit.expectedStatus || '?',
        details: 'Criterion not present in analysis results',
      })
      passing = false
      continue
    }

    // Check URL must contain
    if (expCrit.urlMustContain) {
      const url = (actualCrit.sourceUrl || '').toLowerCase()
      if (!url.includes(expCrit.urlMustContain.toLowerCase())) {
        criteriaIssues.push({
          code,
          type: 'wrong_url',
          actual: actualCrit.sourceUrl || 'no URL',
          expected: `must contain "${expCrit.urlMustContain}"`,
          details: expCrit.notes || '',
        })
        passing = false
      }
    }

    // Check URL must not contain
    if (expCrit.urlMustNotContain) {
      const url = (actualCrit.sourceUrl || '').toLowerCase()
      if (url.includes(expCrit.urlMustNotContain.toLowerCase())) {
        criteriaIssues.push({
          code,
          type: 'url_contains_blocked',
          actual: actualCrit.sourceUrl || 'no URL',
          expected: `must NOT contain "${expCrit.urlMustNotContain}"`,
          details: expCrit.notes || '',
        })
        passing = false
      }
    }

    // Check expected status
    if (expCrit.expectedStatus) {
      if (actualCrit.status !== expCrit.expectedStatus) {
        criteriaIssues.push({
          code,
          type: 'wrong_status',
          actual: actualCrit.status,
          expected: expCrit.expectedStatus,
          details: expCrit.notes || '',
        })
        passing = false
      }
    }

    if (passing) criteriaPassingExp++
  }

  // Known issues check
  const knownIssuesPresent: string[] = []
  const knownIssuesResolved: string[] = []

  for (const issue of exp.knownIssues) {
    const affectedStillFailing = issue.affectedCriteria.some(code => {
      return criteriaIssues.some(ci => ci.code === code)
    })
    if (affectedStillFailing) {
      knownIssuesPresent.push(issue.id)
    } else {
      knownIssuesResolved.push(issue.id)
    }
  }

  const urlAccuracy = criteriaWithExp > 0
    ? Number(((criteriaPassingExp / criteriaWithExp) * 100).toFixed(1))
    : 100

  return {
    municipalityId: expected.id,
    municipalityName: expected.name,
    analysisId: actual.analysis.id,
    overall: {
      score: overallScore,
      expectedRange: { min: exp.overallScore.min, max: exp.overallScore.max },
      inRange,
      seal,
      expectedSeal: exp.seal,
      sealMatch: seal === exp.seal,
      manualPmq: exp.overallScore.manualPmq,
      scoreDelta: Number((overallScore - exp.overallScore.manualPmq).toFixed(2)),
    },
    dimensions,
    dimensionsInRange: dimsInRange,
    dimensionsOutOfRange: dimsOutOfRange,
    totalDimensions: totalDims,
    criteriaIssues,
    stats: {
      totalCriteria: actual.criteria.length,
      criteriaWithExpectations: criteriaWithExp,
      criteriaPassingExpectations: criteriaPassingExp,
      urlAccuracy,
      knownIssuesPresent,
      knownIssuesResolved,
    },
  }
}

// Compare two reports for regressions
export interface RegressionResult {
  improved: string[]
  regressed: string[]
  unchanged: string[]
  scoreChange: number
  urlAccuracyChange: number
}

export function compareReports(
  current: ComparisonResult,
  baseline: ComparisonResult
): RegressionResult {
  const improved: string[] = []
  const regressed: string[] = []
  const unchanged: string[] = []

  // Check dimension changes
  for (const dimName of Object.keys(current.dimensions)) {
    const cur = current.dimensions[dimName]
    const base = baseline.dimensions[dimName]
    if (!base) { improved.push(`${dimName} (new)`); continue }

    if (cur.inRange && !base.inRange) {
      improved.push(`${dimName}: ${base.actual.toFixed(1)}% → ${cur.actual.toFixed(1)}%`)
    } else if (!cur.inRange && base.inRange) {
      regressed.push(`${dimName}: ${base.actual.toFixed(1)}% → ${cur.actual.toFixed(1)}%`)
    } else {
      unchanged.push(dimName)
    }
  }

  // Check criteria issue changes
  const baseIssueCodes = new Set(baseline.criteriaIssues.map(i => i.code))
  const curIssueCodes = new Set(current.criteriaIssues.map(i => i.code))

  for (const code of baseIssueCodes) {
    if (!curIssueCodes.has(code)) {
      improved.push(`Criterion ${code} fixed`)
    }
  }
  for (const code of curIssueCodes) {
    if (!baseIssueCodes.has(code)) {
      regressed.push(`Criterion ${code} now failing`)
    }
  }

  return {
    improved,
    regressed,
    unchanged,
    scoreChange: Number((current.overall.score - baseline.overall.score).toFixed(2)),
    urlAccuracyChange: Number((current.stats.urlAccuracy - baseline.stats.urlAccuracy).toFixed(1)),
  }
}
