'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { deleteAnalysis } from '@/app/actions'

type Analysis = {
  id: string
  status: string
  overall_score: number | null
  seal: string | null
  created_at: string
}

export function AnalysesList({
  analyses,
  municipalityId,
}: {
  analyses: Analysis[]
  municipalityId: string
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [localAnalyses, setLocalAnalyses] = useState(analyses)
  const router = useRouter()

  const handleDelete = async (analysisId: string) => {
    setDeletingId(analysisId)
    const result = await deleteAnalysis(analysisId, municipalityId)
    if (result?.error) {
      alert(result.error)
    } else {
      setLocalAnalyses(prev => prev.filter(a => a.id !== analysisId))
      router.refresh()
    }
    setDeletingId(null)
    setConfirmId(null)
  }

  if (localAnalyses.length === 0) return null

  return (
    <div className="bg-card rounded-xl border border-border/50 p-5">
      <h3 className="font-semibold mb-3">Análises Recentes</h3>
      <div className="space-y-2">
        {localAnalyses.map((a) => {
          const isConfirming = confirmId === a.id
          const isDeleting = deletingId === a.id

          const row = (
            <div className={`flex items-center justify-between py-2 border-b border-border/30 last:border-0 ${
              a.status === 'completed' && !isConfirming ? 'hover:bg-accent/30 transition-colors rounded-lg px-2 -mx-2' : 'px-2 -mx-2'
            }`}>
              <div className="flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full ${
                  a.status === 'completed' ? 'bg-assesi-green' :
                  a.status === 'running' ? 'bg-assesi-yellow animate-pulse' :
                  a.status === 'failed' ? 'bg-destructive' : 'bg-muted-foreground'
                }`} />
                <span className="text-sm capitalize">{
                  a.status === 'completed' ? 'Concluída' :
                  a.status === 'running' ? 'Em andamento' :
                  a.status === 'failed' ? 'Falhou' : a.status
                }</span>
              </div>
              <div className="flex items-center gap-4">
                {a.overall_score != null && (
                  <span className="text-sm font-medium">{Number(a.overall_score).toFixed(1)} pts</span>
                )}
                <span className="text-xs text-muted-foreground">
                  {new Date(a.created_at).toLocaleDateString('pt-BR')}
                </span>
                {a.status === 'completed' && !isConfirming && (
                  <span className="text-xs text-assesi-blue">Ver →</span>
                )}

                {/* Delete button */}
                {isConfirming ? (
                  <div className="flex items-center gap-1.5" onClick={e => e.preventDefault()}>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(a.id) }}
                      disabled={isDeleting}
                      className="text-[11px] font-medium text-white bg-destructive hover:bg-destructive/90 px-2.5 py-1 rounded transition-colors disabled:opacity-50"
                    >
                      {isDeleting ? '...' : 'Confirmar'}
                    </button>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmId(null) }}
                      className="text-[11px] text-muted-foreground hover:text-foreground px-1.5 py-1 transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmId(a.id) }}
                    className="text-muted-foreground/50 hover:text-destructive transition-colors p-1"
                    title="Excluir análise"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          )

          return a.status === 'completed' && !isConfirming ? (
            <Link key={a.id} href={`/dashboard/municipalities/${municipalityId}/analysis/${a.id}`}>
              {row}
            </Link>
          ) : (
            <div key={a.id}>{row}</div>
          )
        })}
      </div>
    </div>
  )
}
