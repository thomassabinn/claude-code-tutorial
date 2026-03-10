// Single source of truth for PNTP seal metadata.
// Used in charts (hex colors), badges (CSS classes), and labels.

export const SEAL_COLORS: Record<string, string> = {
  diamante: '#1A73E8',
  ouro: '#FBBC04',
  prata: '#C0C0C0',
  bronze: '#CD7F32',
  nenhum: '#555555',
  inexistente: '#555555',
}

export const SEAL_LABELS: Record<string, string> = {
  diamante: 'Diamante',
  ouro: 'Ouro',
  prata: 'Prata',
  bronze: 'Bronze',
  nenhum: 'Sem Selo',
  inexistente: 'Sem Selo',
}

export const SEAL_EMOJI: Record<string, string> = {
  diamante: '💎',
  ouro: '🥇',
  prata: '🥈',
  bronze: '🥉',
  nenhum: '❌',
  inexistente: '❌',
}

// Tailwind text-color class per seal (dark theme)
export const SEAL_TEXT_CLASS: Record<string, string> = {
  diamante: 'text-assesi-blue',
  ouro: 'text-assesi-yellow',
  prata: 'text-gray-400',
  bronze: 'text-assesi-yellow',
  nenhum: 'text-assesi-red',
  inexistente: 'text-assesi-red',
}
