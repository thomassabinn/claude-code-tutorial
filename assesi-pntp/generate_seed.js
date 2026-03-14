const fs = require('fs');
const path = require('path');

// ── Read new authoritative cartilha JSON ──────────────────
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'cartilha_pntp_2025_completa.json'), 'utf-8'));

// ── Mappings PT → EN ──────────────────────────────────────

const CLASSIFICATION_MAP = {
  'essencial': 'essential',
  'obrigatório': 'mandatory',
  'recomendado': 'recommended',
};

const ENTITY_MAP = {
  'executivo': 'executive',
  'legislativo': 'legislative',
  'judiciário': 'judiciary',
  'tribunal_de_contas': 'audit_court',
  'consórcio': 'consortium',
  'executivo_consórcio': 'executive_consortium',
};

// Sub-item name mapping + standard weights from cartilha metodologia
const SUB_ITEM_MAP = {
  'disponibilidade': { en: 'availability', weight: 30 },
  'atualidade': { en: 'recency', weight: 30 },
  'serie_historica': { en: 'historical_series', weight: 20 },
  'gravacao_de_relatorios': { en: 'downloadable_format', weight: 10 },
  'filtro_de_pesquisa': { en: 'search_filter', weight: 10 },
};

// ── Convert sub_itens array → verification_items object with normalized weights ──

function buildVerificationItems(subItens) {
  if (!subItens || subItens.length === 0) {
    return { availability: 1.0 }; // default fallback
  }

  // Calculate total raw weight of present sub-items
  const totalRawWeight = subItens.reduce((sum, name) => {
    const mapped = SUB_ITEM_MAP[name];
    return sum + (mapped ? mapped.weight : 0);
  }, 0);

  if (totalRawWeight === 0) return { availability: 1.0 };

  // Normalize so weights sum to 1.0
  const items = {};
  for (const name of subItens) {
    const mapped = SUB_ITEM_MAP[name];
    if (mapped) {
      items[mapped.en] = Math.round((mapped.weight / totalRawWeight) * 1000) / 1000;
    }
  }

  return items;
}

// ── Escape SQL strings ────────────────────────────────────

function esc(str) {
  if (str === null || str === undefined) return 'NULL';
  return "'" + String(str).replace(/'/g, "''") + "'";
}

// ── Generate SQL INSERTs ──────────────────────────────────

const inserts = data.criterios.map((c, idx) => {
  const code = c.codigo;
  const description = c.descricao;
  const classification = CLASSIFICATION_MAP[c.classificacao] || 'recommended';
  const criterionWeight = c.peso;
  const dimension = c.dimensao;
  const dimensionWeight = c.dimensao_peso;
  const dimensionNumero = c.dimensao_numero;
  const appliesTo = `{${(c.aplica_a || []).map(a => ENTITY_MAP[a] || a).join(',')}}`;
  const requiresPdf = c.requer_pdf || false;
  const verificationItems = JSON.stringify(buildVerificationItems(c.sub_itens));
  const baseLegal = c.base_legal || null;
  const orientacaoVerificacao = c.orientacao_verificacao || null;
  const atualidadeDetalhe = c.atualidade_detalhe || null;

  return `  (${esc(code)}, ${esc(description)}, ${esc(classification)}, ${criterionWeight}, ${esc(dimension)}, ${dimensionWeight}, ${dimensionNumero}, '${appliesTo}', ${requiresPdf}, ${esc(verificationItems)}::jsonb, ${esc(baseLegal)}, ${esc(orientacaoVerificacao)}, ${esc(atualidadeDetalhe)}, ${idx + 1})`;
}).join(',\n');

const sql = `-- Generated from cartilha_pntp_2025_completa.json (${data.total_criterios} criteria, ${data.total_dimensoes} dimensions)
-- Source: ${data.source}
-- Generated at: ${new Date().toISOString()}

INSERT INTO pntp_criteria (
  code, description, classification, criterion_weight,
  dimension, dimension_weight, dimension_numero,
  applies_to, requires_pdf, verification_items,
  base_legal, orientacao_verificacao, atualidade_detalhe,
  sort_order
) VALUES
${inserts}
ON CONFLICT (code) DO UPDATE SET
  description = EXCLUDED.description,
  classification = EXCLUDED.classification,
  criterion_weight = EXCLUDED.criterion_weight,
  dimension = EXCLUDED.dimension,
  dimension_weight = EXCLUDED.dimension_weight,
  dimension_numero = EXCLUDED.dimension_numero,
  applies_to = EXCLUDED.applies_to,
  requires_pdf = EXCLUDED.requires_pdf,
  verification_items = EXCLUDED.verification_items,
  base_legal = EXCLUDED.base_legal,
  orientacao_verificacao = EXCLUDED.orientacao_verificacao,
  atualidade_detalhe = EXCLUDED.atualidade_detalhe,
  sort_order = EXCLUDED.sort_order;
`;

fs.writeFileSync(path.join(__dirname, 'seed_criteria.sql'), sql);
console.log(`Generated SQL with ${data.criterios.length} criteria inserts (from cartilha_pntp_2025_completa.json)`);

// ── Validation summary ────────────────────────────────────
const stats = { essential: 0, mandatory: 0, recommended: 0 };
data.criterios.forEach(c => {
  const cls = CLASSIFICATION_MAP[c.classificacao];
  if (cls) stats[cls]++;
});
console.log(`  Essential: ${stats.essential}, Mandatory: ${stats.mandatory}, Recommended: ${stats.recommended}`);
console.log(`  Dimensions: ${data.total_dimensoes}`);
