import React from 'react'
import { Document, Page, Text, View, StyleSheet, Link } from '@react-pdf/renderer'

const colors = {
  blue: '#1A73E8',
  green: '#34A853',
  red: '#EA4335',
  gray: '#888888',
  lightGray: '#F5F7FA',
  lightBorder: '#E0E0E0',
}

const styles = StyleSheet.create({
  page: {
    padding: 40,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: '#1A1A1A',
  },
  header: {
    marginBottom: 16,
    borderBottom: `2px solid ${colors.blue}`,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' as const,
  },
  headerTitle: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: colors.blue,
  },
  headerSubtitle: {
    fontSize: 9,
    color: '#666666',
  },
  // Cover page styles
  coverCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center' as const,
    paddingTop: 80,
    paddingBottom: 80,
  },
  coverTitle: {
    fontSize: 26,
    fontFamily: 'Helvetica-Bold',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  coverMunicipality: {
    fontSize: 18,
    color: '#333333',
    marginBottom: 60,
  },
  coverScore: {
    fontSize: 64,
    fontFamily: 'Helvetica-Bold',
    color: colors.blue,
    marginBottom: 16,
  },
  coverSeal: {
    fontSize: 18,
    color: '#555555',
    marginBottom: 80,
  },
  coverInfo: {
    fontSize: 11,
    color: '#666666',
    marginBottom: 4,
  },
  // Detail page styles
  dimensionHeader: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: '#1A1A1A',
    marginBottom: 16,
    marginTop: 10,
    paddingTop: 10,
    borderTop: `2px solid ${colors.blue}`,
  },
  criterionBlock: {
    marginBottom: 14,
  },
  criterionTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: '#1A1A1A',
    marginBottom: 6,
  },
  subItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start' as const,
    marginBottom: 2,
    paddingLeft: 16,
  },
  checkMark: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: colors.green,
    width: 14,
  },
  crossMark: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: colors.red,
    width: 14,
  },
  subItemLabel: {
    fontSize: 10,
    color: '#333333',
  },
  subItemLabelFailed: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: colors.red,
  },
  obsBlock: {
    marginLeft: 30,
    marginTop: 2,
    marginBottom: 4,
    paddingLeft: 8,
    borderLeft: `2px solid ${colors.lightBorder}`,
  },
  obsText: {
    fontSize: 9,
    color: '#555555',
    lineHeight: 1.4,
  },
  linkLabel: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: '#555555',
  },
  linkUrl: {
    fontSize: 9,
    color: colors.blue,
    textDecoration: 'underline',
  },
  footer: {
    position: 'absolute' as const,
    bottom: 25,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7,
    color: '#BBBBBB',
    borderTop: `1px solid ${colors.lightBorder}`,
    paddingTop: 6,
  },
})

// Sub-item display labels
const subItemLabels: Record<string, string> = {
  availability: 'Disponibilidade',
  recency: 'Atualidade',
  historical_series: 'Serie Historica',
  downloadable_format: 'Gravacao de Relatorio',
  search_filter: 'Filtro de Pesquisa',
}

const sealLabels: Record<string, string> = {
  diamante: 'Diamante',
  ouro: 'Ouro',
  prata: 'Prata',
  bronze: 'Bronze',
  inexistente: 'Sem Selo',
}

interface SubItemData {
  name: string
  score: number
  evidence: string
}

interface CriterionData {
  code: string
  description: string
  classification: string
  dimension: string
  status: string
  score: number
  source_url: string
  evidence_notes: string
  recommendation: string
  sub_items: SubItemData[]
  required_items: string[] // which sub-items are required for this criterion
}

interface DimensionData {
  name: string
  score: number
  criteria: CriterionData[]
  failingCriteria: CriterionData[]
}

interface ReportData {
  municipalityName: string
  stateCode: string
  entityType: string
  portalUrl: string
  analysisDate: string
  overallScore: string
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

function getObsForSubItem(criterion: CriterionData, subItemName: string): string {
  // Extract observation from evidence or recommendation for failed sub-items
  const subItem = criterion.sub_items.find(s => s.name === subItemName)
  if (subItem && subItem.score === 0 && subItem.evidence) {
    return subItem.evidence
  }
  // Fallback: use recommendation if available
  if (criterion.recommendation && criterion.recommendation !== 'Criterio atendido.') {
    return criterion.recommendation
  }
  return ''
}

export function AnalysisReportDocument(data: ReportData) {
  return (
    <Document>
      {/* Page 1: Cover */}
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Relatorio de Analise de Transparencia</Text>
            <Text style={styles.headerSubtitle}>{data.municipalityName}</Text>
          </View>
        </View>

        <View style={styles.coverCenter}>
          <Text style={styles.coverTitle}>Relatorio de Analise</Text>
          <Text style={styles.coverMunicipality}>{data.municipalityName}</Text>
          <Text style={styles.coverScore}>{data.overallScore}%</Text>
          <Text style={styles.coverSeal}>Selo de Qualidade: {sealLabels[data.seal] || data.seal}</Text>
        </View>

        <View style={{ alignItems: 'center' as const }}>
          <Text style={styles.coverInfo}>
            <Text style={{ fontFamily: 'Helvetica-Bold' }}>Analise feita por: </Text>
            {data.analystName}
          </Text>
          <Text style={styles.coverInfo}>
            <Text style={{ fontFamily: 'Helvetica-Bold' }}>Data de Geracao: </Text>
            {data.analysisDate}
          </Text>
        </View>

        <View style={styles.footer} fixed>
          <Text>Relatorio de Analise de Transparencia</Text>
          <Text render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>

      {/* Page 2+: Detail by Dimension — only failing criteria */}
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.header} fixed>
          <View>
            <Text style={styles.headerTitle}>Relatorio de Analise de Transparencia</Text>
            <Text style={styles.headerSubtitle}>{data.municipalityName}</Text>
          </View>
        </View>

        <Text style={{ fontSize: 18, fontFamily: 'Helvetica-Bold', color: '#1A1A1A', marginBottom: 16 }}>
          Detalhamento da Analise
        </Text>

        {data.dimensions.map((dim) => {
          // Only render dimensions that have failing criteria
          if (dim.failingCriteria.length === 0) return null

          return (
            <View key={dim.name} wrap={false}>
              <Text style={styles.dimensionHeader}>
                {dim.name.toUpperCase()} - {dim.score.toFixed(2)}%
              </Text>

              {dim.failingCriteria.map((c) => (
                <View key={c.code} style={styles.criterionBlock} wrap={false}>
                  <Text style={styles.criterionTitle}>
                    {c.code} - {c.description}
                  </Text>

                  {/* Show each required sub-item with checkmark or X */}
                  {c.required_items.map((itemName) => {
                    const subItem = c.sub_items.find(s => s.name === itemName)
                    const passed = subItem ? subItem.score >= 1 : false
                    const label = subItemLabels[itemName] || itemName
                    const obs = !passed ? getObsForSubItem(c, itemName) : ''

                    return (
                      <View key={itemName}>
                        <View style={styles.subItemRow}>
                          <Text style={passed ? styles.checkMark : styles.crossMark}>
                            {passed ? '\u2713' : '\u2717'}
                          </Text>
                          <Text style={passed ? styles.subItemLabel : styles.subItemLabelFailed}>
                            {' '}{label}
                          </Text>
                        </View>

                        {/* Show Obs + Link below failed sub-items */}
                        {!passed && (obs || c.source_url) && (
                          <View style={styles.obsBlock}>
                            {obs ? (
                              <Text style={styles.obsText}>
                                Obs: {obs}
                              </Text>
                            ) : null}
                            {c.source_url ? (
                              <View style={{ flexDirection: 'row', marginTop: 2 }}>
                                <Text style={styles.linkLabel}>Link: </Text>
                                <Link src={c.source_url} style={styles.linkUrl}>
                                  {c.source_url.length > 70 ? c.source_url.slice(0, 70) + '...' : c.source_url}
                                </Link>
                              </View>
                            ) : null}
                          </View>
                        )}
                      </View>
                    )
                  })}
                </View>
              ))}
            </View>
          )
        })}

        <View style={styles.footer} fixed>
          <Text>Relatorio de Analise de Transparencia</Text>
          <Text render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}
