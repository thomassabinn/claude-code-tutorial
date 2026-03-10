'use client'

import { AnalysisProgressPanel } from './analysis-progress'

export function MunicipalityDetailClient({
  municipalityId,
  municipalityName,
}: {
  municipalityId: string
  municipalityName: string
}) {
  return (
    <AnalysisProgressPanel
      municipalityId={municipalityId}
      municipalityName={municipalityName}
      onComplete={() => {
        // Reload the page to update stats
        window.location.reload()
      }}
    />
  )
}
