const fs = require('fs');
const path = require('path');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'pntp_2025_criteria_seed.json'), 'utf-8'));

const inserts = data.criteria.map((c, idx) => {
  const vi = JSON.stringify(c.verification_items).replace(/'/g, "''");
  const desc = c.description.replace(/'/g, "''");
  const dim = c.dimension.replace(/'/g, "''");
  const at = `{${c.applies_to.join(',')}}`;
  return `  ('${c.code}', '${desc}', '${c.classification}', ${c.criterion_weight}, '${dim}', ${c.dimension_weight}, '${at}', ${c.requires_pdf}, '${vi}'::jsonb, ${idx + 1})`;
}).join(',\n');

const sql = `INSERT INTO pntp_criteria (code, description, classification, criterion_weight, dimension, dimension_weight, applies_to, requires_pdf, verification_items, sort_order) VALUES\n${inserts}\nON CONFLICT (code) DO NOTHING;\n`;

fs.writeFileSync(path.join(__dirname, 'seed_criteria.sql'), sql);
console.log(`Generated SQL with ${data.criteria.length} criteria inserts`);
