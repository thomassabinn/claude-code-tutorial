// Single source of truth for PNTP seal metadata (8 levels per Cartilha PNTP 2025).
// Used in charts (hex colors), badges (CSS classes), and labels.

export const SEAL_COLORS: Record<string, string> = {
  diamante: '#1A73E8',
  ouro: '#FBBC04',
  prata: '#C0C0C0',
  elevado: '#8B5CF6',
  intermediario: '#F59E0B',
  basico: '#CD7F32',
  inicial: '#EF4444',
  nenhum: '#555555',
  inexistente: '#555555',
  // Legacy alias
  bronze: '#CD7F32',
}

export const SEAL_LABELS: Record<string, string> = {
  diamante: 'Diamante',
  ouro: 'Ouro',
  prata: 'Prata',
  elevado: 'Elevado',
  intermediario: 'Intermediário',
  basico: 'Básico',
  inicial: 'Inicial',
  nenhum: 'Sem Selo',
  inexistente: 'Inexistente',
  // Legacy alias
  bronze: 'Bronze',
}

export const SEAL_EMOJI: Record<string, string> = {
  diamante: '💎',
  ouro: '🥇',
  prata: '🥈',
  elevado: '🏅',
  intermediario: '📊',
  basico: '📋',
  inicial: '🔰',
  nenhum: '❌',
  inexistente: '❌',
  // Legacy alias
  bronze: '🥉',
}

// Tailwind text-color class per seal (dark theme)
export const SEAL_TEXT_CLASS: Record<string, string> = {
  diamante: 'text-assesi-blue',
  ouro: 'text-assesi-yellow',
  prata: 'text-gray-400',
  elevado: 'text-purple-400',
  intermediario: 'text-amber-400',
  basico: 'text-orange-400',
  inicial: 'text-red-400',
  nenhum: 'text-assesi-red',
  inexistente: 'text-assesi-red',
  // Legacy alias
  bronze: 'text-assesi-yellow',
}
