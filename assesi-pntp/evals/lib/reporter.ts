import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import type { ComparisonResult, RegressionResult } from './comparator.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

export interface EvalReport {
  metadata: {
    runAt: string
    engineVersion: string
    groundTruthVersion: string
    skipAnalysis: boolean
    durationSeconds: number
    totalCostUsd: number
  }
  municipalities: ComparisonResult[]
  summary: {
    totalMunicipalities: number
    overallPassRate: number
    dimensionPassRate: number
    urlAccuracy: number
    sealAccuracy: number
    knownIssuesResolved: string[]
    knownIssuesRemaining: string[]
  }
}

export function buildReport(
  comparisons: ComparisonResult[],
  opts: {
    engineVersion: string
    groundTruthVersion: string
    skipAnalysis: boolean
    startTime: number
  }
): EvalReport {
  const totalCost = comparisons.reduce(
    (sum, c) => sum + 0, // cost comes from analysis, not comparator
    0
  )

  const allResolved: string[] = []
  const allRemaining: string[] = []
  let sealMatches = 0

  for (const c of comparisons) {
    allResolved.push(...c.stats.knownIssuesResolved)
    allRemaining.push(...c.stats.knownIssuesPresent)
    if (c.overall.sealMatch) sealMatches++
  }

  const totalDims = comparisons.reduce((s, c) => s + c.totalDimensions, 0)
  const dimsInRange = comparisons.reduce((s, c) => s + c.dimensionsInRange, 0)

  const totalCriteriaWithExp = comparisons.reduce((s, c) => s + c.stats.criteriaWithExpectations, 0)
  const criteriaPassingExp = comparisons.reduce((s, c) => s + c.stats.criteriaPassingExpectations, 0)

  return {
    metadata: {
      runAt: new Date().toISOString(),
      engineVersion: opts.engineVersion,
      groundTruthVersion: opts.groundTruthVersion,
      skipAnalysis: opts.skipAnalysis,
      durationSeconds: Math.round((Date.now() - opts.startTime) / 1000),
      totalCostUsd: totalCost,
    },
    municipalities: comparisons,
    summary: {
      totalMunicipalities: comparisons.length,
      overallPassRate: totalCriteriaWithExp > 0
        ? Number(((criteriaPassingExp / totalCriteriaWithExp) * 100).toFixed(1))
        : 100,
      dimensionPassRate: totalDims > 0
        ? Number(((dimsInRange / totalDims) * 100).toFixed(1))
        : 100,
      urlAccuracy: totalCriteriaWithExp > 0
        ? Number(((criteriaPassingExp / totalCriteriaWithExp) * 100).toFixed(1))
        : 100,
      sealAccuracy: comparisons.length > 0
        ? Number(((sealMatches / comparisons.length) * 100).toFixed(1))
        : 100,
      knownIssuesResolved: [...new Set(allResolved)],
      knownIssuesRemaining: [...new Set(allRemaining)],
    },
  }
}

export function saveReport(report: EvalReport, baselineMode: boolean): string {
  const reportsDir = resolve(__dirname, '../reports')
  if (!existsSync(reportsDir)) mkdirSync(reportsDir, { recursive: true })

  const now = new Date()
  const ts = now.toISOString().slice(0, 16).replace('T', '_').replace(':', '-')
  const filename = `${ts}.json`
  const filePath = resolve(reportsDir, filename)

  writeFileSync(filePath, JSON.stringify(report, null, 2), 'utf-8')
  console.log(`\nReport saved: evals/reports/${filename}`)

  if (baselineMode) {
    const baselinePath = resolve(__dirname, '../baseline.json')
    writeFileSync(baselinePath, JSON.stringify(report, null, 2), 'utf-8')
    console.log('Baseline saved: evals/baseline.json')
  }

  return filePath
}

export function loadBaseline(): EvalReport | null {
  const baselinePath = resolve(__dirname, '../baseline.json')
  if (!existsSync(baselinePath)) return null
  try {
    return JSON.parse(readFileSync(baselinePath, 'utf-8'))
  } catch {
    return null
  }
}

export function printConsoleReport(report: EvalReport, regression?: RegressionResult): void {
  const sep = '='.repeat(64)
  const { metadata, summary } = report

  console.log(`\n${sep}`)
  console.log(`  EVAL REPORT — ${metadata.runAt.slice(0, 16).replace('T', ' ')} | Engine v${metadata.engineVersion}`)
  console.log(`  Mode: ${metadata.skipAnalysis ? '--skip-analysis (reused existing)' : 'fresh analysis'}`)
  console.log(sep)

  for (const comp of report.municipalities) {
    const { overall, dimensions, criteriaIssues, stats } = comp
    console.log(`\n  Municipality: ${comp.municipalityName}`)
    console.log(`  Analysis ID: ${comp.analysisId}`)
    console.log('  ---')

    // Overall
    const scoreTag = overall.inRange ? 'PASS' : 'FAIL'
    console.log(`  Overall Score: ${overall.score.toFixed(2)}% (expected ${overall.expectedRange.min}-${overall.expectedRange.max}%)  [${scoreTag}]  delta: ${overall.scoreDelta > 0 ? '+' : ''}${overall.scoreDelta}`)

    const sealTag = overall.sealMatch ? 'PASS' : 'FAIL'
    console.log(`  Seal: ${overall.seal} (expected ${overall.expectedSeal})  [${sealTag}]`)

    // Dimensions
    console.log('\n  Dimensions:')
    const sortedDims = Object.entries(dimensions).sort(
      ([, a], [, b]) => (a.inRange ? 1 : 0) - (b.inRange ? 1 : 0) // FAILs first
    )
    for (const [name, dim] of sortedDims) {
      const tag = dim.inRange ? 'PASS' : 'FAIL'
      const shortName = name.length > 28 ? name.slice(0, 28) + '…' : name
      const actualStr = dim.actual >= 0 ? `${dim.actual.toFixed(1)}%` : 'N/A'
      const line = `    ${shortName.padEnd(30)} ${actualStr.padStart(7)} (expected ${dim.min}-${dim.max}%)`.padEnd(65)
      console.log(`${line} [${tag}]  delta: ${dim.delta > 0 ? '+' : ''}${dim.delta}`)
    }

    // URL Issues
    if (criteriaIssues.length > 0) {
      console.log(`\n  URL/Status Issues (${criteriaIssues.length}):`)
      for (const issue of criteriaIssues) {
        const actualShort = issue.actual.length > 50 ? issue.actual.slice(0, 50) + '…' : issue.actual
        console.log(`    ${issue.code}: [${issue.type}] actual="${actualShort}" ${issue.expected}`)
      }
    }

    // Known Issues
    if (stats.knownIssuesPresent.length > 0 || stats.knownIssuesResolved.length > 0) {
      console.log('\n  Known Issues:')
      for (const id of stats.knownIssuesPresent) {
        console.log(`    [PRESENT] ${id}`)
      }
      for (const id of stats.knownIssuesResolved) {
        console.log(`    [RESOLVED] ${id}`)
      }
    }

    // Stats
    console.log(`\n  Stats: ${stats.criteriaPassingExpectations}/${stats.criteriaWithExpectations} criteria expectations met (${stats.urlAccuracy}%)`)
    console.log(`         ${comp.dimensionsInRange}/${comp.totalDimensions} dimensions in range`)
    console.log(`         ${stats.totalCriteria} total criteria analyzed`)
  }

  // Regression check
  if (regression) {
    console.log(`\n${sep}`)
    console.log('  REGRESSION CHECK vs baseline')
    console.log(sep)
    console.log(`  Score: ${regression.scoreChange > 0 ? '+' : ''}${regression.scoreChange}%`)
    console.log(`  URL Accuracy: ${regression.urlAccuracyChange > 0 ? '+' : ''}${regression.urlAccuracyChange}%`)
    console.log(`  Improved (${regression.improved.length}): ${regression.improved.join(', ') || 'none'}`)
    console.log(`  Regressed (${regression.regressed.length}): ${regression.regressed.join(', ') || 'none'}`)
    if (regression.regressed.length > 0) {
      console.log('\n  *** REGRESSIONS DETECTED — investigate before proceeding ***')
    }
  }

  // Summary
  console.log(`\n${sep}`)
  console.log(`  SUMMARY`)
  console.log(`  Municipalities: ${summary.totalMunicipalities}`)
  console.log(`  Criteria Pass Rate: ${summary.overallPassRate}%`)
  console.log(`  Dimension Pass Rate: ${summary.dimensionPassRate}%`)
  console.log(`  Seal Accuracy: ${summary.sealAccuracy}%`)
  console.log(`  Known Issues Resolved: ${summary.knownIssuesResolved.length > 0 ? summary.knownIssuesResolved.join(', ') : 'none'}`)
  console.log(`  Known Issues Remaining: ${summary.knownIssuesRemaining.length > 0 ? summary.knownIssuesRemaining.join(', ') : 'none'}`)
  console.log(`  Duration: ${metadata.durationSeconds}s`)
  console.log(sep)
}

export function printCrossMunicipalityReport(comparisons: ComparisonResult[]): void {
  if (comparisons.length <= 1) return

  const sep = '='.repeat(64)
  console.log(`\n${sep}`)
  console.log('  CROSS-MUNICIPALITY DIMENSION COMPARISON')
  console.log(sep)

  // Focus on the 4 problematic dimensions + Despesa
  const targetDims = [
    'Receita',
    'Despesa',
    'Convênios e Transferências',
    'Licitações',
    'Contratos',
  ]

  // Collect all dimension names across municipalities
  const allDims = new Set<string>()
  for (const comp of comparisons) {
    for (const dim of Object.keys(comp.dimensions)) {
      allDims.add(dim)
    }
  }

  // Print target dimensions first
  console.log('\n  TARGET DIMENSIONS (known out-of-range for Alto Alegre):')
  for (const dim of targetDims) {
    if (!allDims.has(dim)) continue
    console.log(`\n  ${dim}:`)
    for (const comp of comparisons) {
      const d = comp.dimensions[dim]
      const score = d ? `${d.actual.toFixed(1)}%` : 'N/A'
      const pmq = d ? `(PMQ: ${d.manualPmq.toFixed(1)}%)` : ''
      const delta = d && d.actual >= 0 ? `delta: ${d.delta > 0 ? '+' : ''}${d.delta}` : ''
      const name = comp.municipalityName.length > 30
        ? comp.municipalityName.slice(0, 30) + '…'
        : comp.municipalityName
      console.log(`    ${name.padEnd(33)} ${score.padStart(7)}  ${pmq.padStart(14)}  ${delta}`)
    }
  }

  // Pattern analysis
  console.log(`\n  PATTERN ANALYSIS:`)
  for (const dim of targetDims) {
    const scores = comparisons
      .map(c => c.dimensions[dim]?.actual ?? -1)
      .filter(s => s >= 0)
    const pmqs = comparisons
      .map(c => c.dimensions[dim]?.manualPmq ?? -1)
      .filter(s => s >= 0)

    if (scores.length < 2) continue

    const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length
    const avgPmq = pmqs.length > 0 ? pmqs.reduce((a, b) => a + b, 0) / pmqs.length : 0
    const avgDelta = avgScore - avgPmq
    const allInflated = scores.every((s, i) => s > (pmqs[i] ?? 0) + 10)
    const allDeflated = scores.every((s, i) => s < (pmqs[i] ?? 0) - 10)
    const pattern = allInflated ? 'SYSTEMIC INFLATION' : allDeflated ? 'SYSTEMIC DEFLATION' : 'VARIES'

    console.log(`    ${dim.padEnd(33)} avg=${avgScore.toFixed(1)}% vs PMQ=${avgPmq.toFixed(1)}%  [${pattern}]`)
  }

  // Print all other dimensions for completeness
  const otherDims = [...allDims].filter(d => !targetDims.includes(d)).sort()
  if (otherDims.length > 0) {
    console.log('\n  OTHER DIMENSIONS:')
    for (const dim of otherDims) {
      const scores = comparisons
        .map(c => c.dimensions[dim]?.actual ?? -1)
        .filter(s => s >= 0)
      if (scores.length === 0) continue
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length
      const shortDim = dim.length > 33 ? dim.slice(0, 33) + '…' : dim
      console.log(`    ${shortDim.padEnd(36)} avg=${avg.toFixed(1)}% (${scores.length} municipalities)`)
    }
  }

  console.log(sep)
}
