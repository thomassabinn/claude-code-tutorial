import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { FileText, Download, TrendingUp, Award } from 'lucide-react'

export default async function ReportsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-white font-display">Relatórios</h1>
          <p className="text-sm text-white/40 mt-1">Exporte e gerencie relatórios de conformidade PNTP</p>
        </div>
      </div>

      {/* Coming Soon */}
      <div className="rounded-2xl bg-[#161616] border border-white/[0.06] p-16 flex flex-col items-center justify-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-white/[0.05] flex items-center justify-center mb-5">
          <FileText className="w-6 h-6 text-white/30" strokeWidth={1.5} />
        </div>
        <h2 className="text-lg font-semibold text-white/70 mb-2">Relatórios em breve</h2>
        <p className="text-sm text-white/30 max-w-sm">
          Exportação de relatórios PDF e Excel por município, com pontuação PNTP, critérios atendidos e selos obtidos.
        </p>

        <div className="grid grid-cols-3 gap-4 mt-10 w-full max-w-lg">
          {[
            { icon: FileText, label: 'Relatório PDF', desc: 'Análise completa por município' },
            { icon: Download, label: 'Exportar Excel', desc: 'Planilha com todos os critérios' },
            { icon: Award, label: 'Certificado Selo', desc: 'Comprovante de conformidade' },
          ].map(({ icon: Icon, label, desc }) => (
            <div key={label} className="rounded-xl bg-white/[0.03] border border-white/[0.05] p-4 flex flex-col items-center text-center gap-2">
              <Icon className="w-5 h-5 text-white/20" strokeWidth={1.5} />
              <p className="text-xs font-medium text-white/40">{label}</p>
              <p className="text-[11px] text-white/20">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
