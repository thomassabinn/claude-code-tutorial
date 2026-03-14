import React from 'react'
import { Document, Page, Text, View, StyleSheet, Link, Font } from '@react-pdf/renderer'

// ─── Font Registration ──────────────────────────────────────────────────────────
// Roboto supports full Latin-extended charset for Brazilian Portuguese (ã, ç, é, ó, ê)
Font.register({
  family: 'Roboto',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Me5Q.ttf', fontWeight: 400 },
    { src: 'https://fonts.gstatic.com/s/roboto/v30/KFOlCnqEu92Fr1MmWUlvAw.ttf', fontWeight: 700 },
  ],
})

// Disable hyphenation for Portuguese text
Font.registerHyphenationCallback(word => [word])

// ─── Constants ──────────────────────────────────────────────────────────────────

const colors = {
  blue: '#1A73E8',
  green: '#34A853',
  red: '#EA4335',
  gray: '#888888',
  darkGray: '#555555',
  border: '#E0E0E0',
  text: '#1A1A1A',
  textSecondary: '#333333',
  tableHeader: '#F0F4FA',
}

const SUB_ITEM_ORDER = [
  'availability',
  'recency',
  'historical_series',
  'downloadable_format',
  'search_filter',
] as const

const subItemLabels: Record<string, string> = {
  availability: 'Disponibilidade',
  recency: 'Atualidade',
  historical_series: 'Série Histórica',
  downloadable_format: 'Gravação de Relatórios',
  search_filter: 'Filtros de Pesquisa',
}

const classificationLabels: Record<string, string> = {
  essential: 'Essencial',
  mandatory: 'Obrigatório',
  recommended: 'Recomendado',
}

const sealLabels: Record<string, string> = {
  diamante: 'Diamante',
  ouro: 'Ouro',
  prata: 'Prata',
  elevado: 'Elevado',
  intermediario: 'Intermediário',
  basico: 'Básico',
  inicial: 'Inicial',
  bronze: 'Bronze',
  inexistente: 'Inexistente',
}

const sealColors: Record<string, string> = {
  diamante: '#1A73E8',
  ouro: '#F59E0B',
  prata: '#9CA3AF',
  elevado: '#8B5CF6',
  intermediario: '#F59E0B',
  basico: '#CD7F32',
  inicial: '#EF4444',
  bronze: '#CD7F32',
  inexistente: '#555555',
}

// ─── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Page
  page: {
    padding: 40,
    paddingBottom: 60,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Roboto',
    fontSize: 10,
    color: colors.text,
  },

  // Page Header (fixed, repeats on detail pages)
  pageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.blue,
    paddingBottom: 8,
    marginBottom: 16,
  },
  pageHeaderTitle: {
    fontSize: 12,
    fontWeight: 700,
    color: colors.blue,
  },
  pageHeaderSub: {
    fontSize: 9,
    color: '#666666',
  },

  // Page Footer (fixed)
  pageFooter: {
    position: 'absolute',
    bottom: 25,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7,
    color: '#BBBBBB',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
  },

  // Cover Page
  coverCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
  },
  coverTitle: {
    fontSize: 24,
    fontWeight: 700,
    color: colors.text,
    marginBottom: 8,
  },
  coverMunicipality: {
    fontSize: 15,
    color: colors.textSecondary,
    marginBottom: 48,
    textAlign: 'center',
  },
  coverScoreBox: {
    backgroundColor: '#F0F4FA',
    paddingVertical: 24,
    paddingHorizontal: 20,
    marginBottom: 16,
    width: '80%',
    alignItems: 'center',
    borderRadius: 8,
  },
  coverScore: {
    fontSize: 48,
    fontWeight: 700,
  },
  coverScorePercent: {
    fontSize: 18,
    fontWeight: 700,
    marginTop: -4,
  },
  coverSeal: {
    fontSize: 16,
    fontWeight: 700,
    marginBottom: 40,
  },

  // Cover Metadata
  coverMetaSection: {
    width: '100%',
    paddingHorizontal: 60,
    marginBottom: 16,
  },
  coverMetaRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  coverMetaLabel: {
    fontSize: 10,
    fontWeight: 700,
    color: colors.darkGray,
    width: 140,
    textAlign: 'right',
    paddingRight: 12,
  },
  coverMetaValue: {
    fontSize: 10,
    color: colors.textSecondary,
    flex: 1,
  },

  // Summary Row
  summaryRow: {
    flexDirection: 'row',
    marginTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 10,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
  },
  summaryCellLabel: {
    fontSize: 8,
    fontWeight: 700,
    color: colors.darkGray,
    marginBottom: 4,
  },
  summaryCellValue: {
    fontSize: 16,
    fontWeight: 700,
    color: colors.blue,
  },

  // Dimension
  dimensionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 3,
    borderTopColor: colors.blue,
    paddingTop: 10,
    marginTop: 28,
    marginBottom: 16,
  },
  dimensionName: {
    fontSize: 16,
    fontWeight: 700,
    color: colors.text,
  },
  dimensionScore: {
    fontSize: 16,
    fontWeight: 700,
    color: colors.blue,
  },

  // Criterion
  criterionBlock: {
    marginBottom: 14,
  },
  criterionHeader: {
    fontSize: 10,
    marginBottom: 6,
    paddingLeft: 8,
    borderLeftWidth: 3,
  },
  criterionCode: {
    fontWeight: 700,
  },
  criterionClass: {
    fontSize: 9,
    color: colors.gray,
  },

  // Sub-Item Table
  table: {
    marginVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tableRow: {
    flexDirection: 'row',
  },
  tableHeaderRow: {
    backgroundColor: colors.tableHeader,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableLabelCell: {
    width: 120,
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  tableLabelText: {
    fontSize: 7,
    fontWeight: 700,
    color: colors.darkGray,
  },
  tableCell: {
    flex: 1,
    paddingVertical: 5,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  tableCellBorder: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  tableHeaderText: {
    fontSize: 7,
    fontWeight: 700,
    color: colors.darkGray,
    textAlign: 'center',
  },
  circleIcon: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  // Evidence (Atricon style)
  evidenceBlock: {
    marginTop: 8,
  },
  evidenceSectionTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: colors.blue,
    marginBottom: 6,
  },
  evidenceAuthorBlock: {
    borderLeftWidth: 3,
    borderLeftColor: colors.blue,
    paddingLeft: 10,
    paddingVertical: 4,
    marginBottom: 6,
  },
  evidenceAuthorLabel: {
    fontSize: 9,
    fontWeight: 700,
    color: colors.blue,
    marginBottom: 3,
  },
  evidenceText: {
    fontSize: 8,
    color: colors.darkGray,
    lineHeight: 1.4,
    marginBottom: 2,
  },
  evidenceLink: {
    fontSize: 8,
    color: colors.blue,
    textDecoration: 'underline',
  },
})

// ─── Interfaces ─────────────────────────────────────────────────────────────────

interface SubItemData {
  name: string
  score: number
  evidence: string
}

interface CriterionData {
  code: string
  description: string
  classification: string
  status: string
  score: number
  source_url: string
  evidence_notes: string
  recommendation: string
  sub_items: SubItemData[]
  required_items: string[]
}

interface DimensionData {
  name: string
  score: number
  criteria: CriterionData[]
}

interface ReportData {
  analysisId: string
  municipalityName: string
  stateCode: string
  entityType: string
  portalUrl: string
  analysisDate: string
  overallScore: number
  seal: string
  analystName: string
  durationSeconds: number
  estimatedCost: string
  counts: {
    essential: { passed: number; total: number }
    mandatory: { passed: number; total: number }
    recommended: { passed: number; total: number }
  }
  dimensions: DimensionData[]
}

// ─── Utilities ──────────────────────────────────────────────────────────────────

function formatBR(n: number, decimals = 2): string {
  return n.toFixed(decimals).replace('.', ',')
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}m ${s}s`
}

function getSealColor(seal: string): string {
  return sealColors[seal] || colors.darkGray
}

function getClassLabel(cls: string): string {
  return classificationLabels[cls] || cls
}

// ─── Sub-Item Table Component ───────────────────────────────────────────────────

function SubItemTable({ criterion }: { criterion: CriterionData }) {
  const subItemMap = new Map(criterion.sub_items.map(s => [s.name, s]))

  const getCircleColor = (item: string): string => {
    const isRequired = criterion.required_items.includes(item)
    if (!isRequired) return '#555555' // dark = N/A (Atricon style)
    const sub = subItemMap.get(item)
    if (!sub) return colors.red // required but no data = fail
    return sub.score >= 1 ? colors.blue : colors.red
  }

  return (
    <View style={styles.table}>
      {/* Header row — always 5 columns */}
      <View style={[styles.tableRow, styles.tableHeaderRow]}>
        <View style={styles.tableLabelCell}>
          <Text style={styles.tableLabelText}></Text>
        </View>
        {SUB_ITEM_ORDER.map((item, i) => (
          <View
            key={item}
            style={[
              styles.tableCell,
              ...(i < SUB_ITEM_ORDER.length - 1 ? [styles.tableCellBorder] : []),
            ]}
          >
            <Text style={styles.tableHeaderText}>{subItemLabels[item]}</Text>
          </View>
        ))}
      </View>

      {/* Avaliação row */}
      <View style={[styles.tableRow, { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
        <View style={styles.tableLabelCell}>
          <Text style={styles.tableLabelText}>Avaliação</Text>
        </View>
        {SUB_ITEM_ORDER.map((item, i) => (
          <View
            key={item}
            style={[
              styles.tableCell,
              ...(i < SUB_ITEM_ORDER.length - 1 ? [styles.tableCellBorder] : []),
            ]}
          >
            <View style={[styles.circleIcon, { backgroundColor: getCircleColor(item) }]} />
          </View>
        ))}
      </View>

      {/* Validação row — placeholder with dark circles */}
      <View style={styles.tableRow}>
        <View style={styles.tableLabelCell}>
          <Text style={styles.tableLabelText}>Validação</Text>
        </View>
        {SUB_ITEM_ORDER.map((item, i) => (
          <View
            key={item}
            style={[
              styles.tableCell,
              ...(i < SUB_ITEM_ORDER.length - 1 ? [styles.tableCellBorder] : []),
            ]}
          >
            <View style={[styles.circleIcon, { backgroundColor: '#555555' }]} />
          </View>
        ))}
      </View>
    </View>
  )
}

// ─── Evidence Section Component ─────────────────────────────────────────────────

function EvidenceSection({ criterion, date }: { criterion: CriterionData; date: string }) {
  const hasUrl = !!criterion.source_url
  const isFailing = criterion.status !== 'conforme' && criterion.status !== 'nao_aplicavel'
  const hasRecommendation = isFailing && !!criterion.recommendation &&
    criterion.recommendation !== 'Critério atendido.' &&
    criterion.recommendation !== 'Criterio atendido.'

  if (!hasUrl && !hasRecommendation) {
    return null
  }

  return (
    <View style={styles.evidenceBlock}>
      <Text style={styles.evidenceSectionTitle}>Evidências e Comentários</Text>

      {/* Avaliador block — link only */}
      <View style={styles.evidenceAuthorBlock}>
        <Text style={styles.evidenceAuthorLabel}>
          Avaliador {'\u2022'} {date}
        </Text>
        {hasUrl && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Text style={styles.evidenceText}>Link: </Text>
            <Link src={criterion.source_url} style={styles.evidenceLink}>
              {criterion.source_url}
            </Link>
          </View>
        )}
      </View>

      {/* Parecer block — only for non-conforming criteria */}
      {hasRecommendation && (
        <View style={styles.evidenceAuthorBlock}>
          <Text style={styles.evidenceAuthorLabel}>
            Parecer {'\u2022'} {date}
          </Text>
          <Text style={styles.evidenceText}>
            Parecer: {criterion.recommendation}
          </Text>
        </View>
      )}
    </View>
  )
}

// ─── Criterion Block Component ──────────────────────────────────────────────────

function CriterionBlock({ criterion, date }: { criterion: CriterionData; date: string }) {
  const classLabel = getClassLabel(criterion.classification)

  return (
    <View style={styles.criterionBlock} wrap={false}>
      <View style={[styles.criterionHeader, { borderLeftColor: colors.blue }]}>
        <Text>
          <Text style={[styles.criterionCode, { color: colors.text }]}>
            {criterion.code}
          </Text>
          <Text> {criterion.description} </Text>
          <Text style={styles.criterionClass}>({classLabel})</Text>
        </Text>
      </View>

      <SubItemTable criterion={criterion} />
      <EvidenceSection criterion={criterion} date={date} />
    </View>
  )
}

// ─── Dimension Section Component ────────────────────────────────────────────────

function DimensionSection({ dimension, date }: { dimension: DimensionData; date: string }) {
  return (
    <View>
      <View style={styles.dimensionHeader}>
        <Text style={styles.dimensionName}>{dimension.name}</Text>
        <Text style={styles.dimensionScore}>{formatBR(dimension.score)}%</Text>
      </View>

      {dimension.criteria.map(c => (
        <CriterionBlock key={c.code} criterion={c} date={date} />
      ))}
    </View>
  )
}

// ─── Cover Page ─────────────────────────────────────────────────────────────────

function CoverPage({ data }: { data: ReportData }) {
  const sealColor = getSealColor(data.seal)
  const sealLabel = sealLabels[data.seal] || data.seal
  const entityPrefix = data.entityType === 'Legislativo'
    ? 'Câmara Municipal de'
    : 'Prefeitura Municipal de'

  return (
    <Page size="A4" style={styles.page}>
      {/* Logo placeholder */}
      <View style={{ height: 50, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
        <Text style={{ fontSize: 10, color: colors.gray }}>ASSESI PNTP</Text>
      </View>

      <View style={styles.coverCenter}>
        <Text style={styles.coverTitle}>Relatório de Transparência</Text>
        <Text style={styles.coverMunicipality}>
          {entityPrefix} {data.municipalityName} ({data.stateCode})
        </Text>

        {/* Score box */}
        <View style={[styles.coverScoreBox, { borderWidth: 2, borderColor: sealColor }]}>
          <Text style={[styles.coverScore, { color: sealColor }]}>
            {formatBR(data.overallScore)}%
          </Text>
          <Text style={[styles.coverSeal, { color: sealColor, marginBottom: 0, marginTop: 4 }]}>{sealLabel}</Text>
        </View>
      </View>

      {/* Metadata */}
      <View style={styles.coverMetaSection}>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>ID Avaliação:</Text>
          <Text style={styles.coverMetaValue}>{data.analysisId.slice(0, 8)}</Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Status:</Text>
          <Text style={styles.coverMetaValue}>Concluído</Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Avaliação:</Text>
          <Text style={styles.coverMetaValue}>
            Programa Nacional de Transparência Pública 2025
          </Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Exercício:</Text>
          <Text style={styles.coverMetaValue}>{new Date().getFullYear()}</Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Duração da Análise:</Text>
          <Text style={styles.coverMetaValue}>{formatDuration(data.durationSeconds)}</Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Custo Estimado IA:</Text>
          <Text style={styles.coverMetaValue}>{data.estimatedCost}</Text>
        </View>
      </View>

      {/* Classification Summary */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryCellLabel}>ESSENCIAIS</Text>
          <Text style={styles.summaryCellValue}>
            {data.counts.essential.passed}/{data.counts.essential.total}
          </Text>
        </View>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryCellLabel}>OBRIGATÓRIOS</Text>
          <Text style={styles.summaryCellValue}>
            {data.counts.mandatory.passed}/{data.counts.mandatory.total}
          </Text>
        </View>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryCellLabel}>RECOMENDADOS</Text>
          <Text style={styles.summaryCellValue}>
            {data.counts.recommended.passed}/{data.counts.recommended.total}
          </Text>
        </View>
      </View>

      {/* Analyst Info */}
      <View style={{ alignItems: 'center', marginTop: 16 }}>
        <Text style={{ fontSize: 10, color: colors.darkGray }}>
          Avaliação feita por {data.analystName}
        </Text>
        <Text style={{ fontSize: 9, color: colors.gray }}>
          Data: {data.analysisDate}
        </Text>
      </View>

      {/* Footer */}
      <View style={styles.pageFooter} fixed>
        <Text>Relatório de Transparência — Assesi PNTP</Text>
        <Text render={({ pageNumber, totalPages }) =>
          `Página ${pageNumber} de ${totalPages}`
        } />
      </View>
    </Page>
  )
}

// ─── Detail Pages ───────────────────────────────────────────────────────────────

function DetailPages({ data }: { data: ReportData }) {
  return (
    <Page size="A4" style={styles.page} wrap>
      {/* Fixed header on every detail page */}
      <View style={styles.pageHeader} fixed>
        <View>
          <Text style={styles.pageHeaderTitle}>Relatório de Transparência</Text>
          <Text style={styles.pageHeaderSub}>{data.municipalityName}</Text>
        </View>
      </View>

      <Text style={{ fontSize: 16, fontWeight: 700, color: colors.text, marginBottom: 16 }}>
        Detalhamento da Análise
      </Text>

      {data.dimensions.map(dim => (
        <DimensionSection key={dim.name} dimension={dim} date={data.analysisDate} />
      ))}

      {/* Fixed footer on every detail page */}
      <View style={styles.pageFooter} fixed>
        <Text>Relatório de Transparência — Assesi PNTP</Text>
        <Text render={({ pageNumber, totalPages }) =>
          `Página ${pageNumber} de ${totalPages}`
        } />
      </View>
    </Page>
  )
}

// ─── Main Document Export ───────────────────────────────────────────────────────

export function AnalysisReportDocument(data: ReportData) {
  return (
    <Document>
      <CoverPage data={data} />
      <DetailPages data={data} />
    </Document>
  )
}
