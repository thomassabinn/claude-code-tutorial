#!/usr/bin/env python3
"""Extract complete PNTP 2025 Cartilha data from PDF pages JSON into structured format."""

import json
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')

with open('PDFS/cartilha_pages.json', 'r', encoding='utf-8') as f:
    pages = json.load(f)

# Concatenate all pages into one text with page markers
full_text = ""
for p in pages:
    full_text += f"\n[PAGE_{p['page']}]\n{p['text']}\n"

# ============================================================
# 1. METHODOLOGY
# ============================================================

metodologia = {
    "selos": {
        "diamante": {
            "nota_minima": 95,
            "nota_maxima": 100,
            "condicoes": "Entre 95% e 100% + 100% dos critérios essenciais atendidos"
        },
        "ouro": {
            "nota_minima": 85,
            "nota_maxima": 94,
            "condicoes": "Entre 85% e 94% + 100% dos critérios essenciais atendidos"
        },
        "prata": {
            "nota_minima": 75,
            "nota_maxima": 84,
            "condicoes": "Entre 75% e 84% + 100% dos critérios essenciais atendidos"
        },
        "elevado": {
            "nota_minima": 75,
            "nota_maxima": 100,
            "condicoes": "Acima de 75% mas com menos de 100% dos critérios essenciais atendidos"
        },
        "intermediario": {
            "nota_minima": 50,
            "nota_maxima": 74,
            "condicoes": "Entre 50% e 74%, sem requisito adicional"
        },
        "basico": {
            "nota_minima": 30,
            "nota_maxima": 49,
            "condicoes": "Entre 30% e 49%, sem requisito adicional"
        },
        "inicial": {
            "nota_minima": 1,
            "nota_maxima": 29,
            "condicoes": "Entre 1% e 29%, sem requisito adicional"
        },
        "inexistente": {
            "nota_minima": 0,
            "nota_maxima": 0,
            "condicoes": "0%, sem requisito adicional"
        }
    },
    "classificacoes": {
        "essencial": {
            "peso": 2,
            "descricao": "Critérios referentes a informações da execução orçamentária e financeira que se o Poder ou órgão deixar de dar transparência, fica impedido de receber transferências voluntárias e contratar operações de crédito, de acordo com os arts. 48 e 48-A c/c o art. 51 da Lei Complementar nº 101/2000."
        },
        "obrigatório": {
            "peso": 1.5,
            "descricao": "Critérios cujo dever de divulgação na internet está explicitamente previsto em leis e atos normativos."
        },
        "recomendado": {
            "peso": 1,
            "descricao": "Informações importantes para o público em geral, que, apesar de não constarem expressamente como exigíveis na legislação, são boas práticas que devem ser estimuladas."
        }
    },
    "sub_itens_de_verificacao": {
        "disponibilidade": {
            "peso_padrao": 30,
            "como_avaliar": "Será sempre o primeiro item a ser verificado. Avalia-se se a informação está no portal conforme a descrição do critério. Caso o avaliador assinale esse item como 'não atendido', todo o critério receberá a pontuação zero, ou seja, os demais itens de verificação serão automaticamente considerados 'não atendidos', igualmente."
        },
        "atualidade": {
            "peso_padrao": 30,
            "como_avaliar": "Avalia-se se as informações são atuais. De modo geral, considera-se que as informações estão atualizadas quando as mais recentes datarem de, no máximo 30 dias da data em que for realizada a consulta. Essa regra varia de acordo com o critério examinado. É necessário indicar a data da última atualização das informações disponibilizadas quando isso não puder ser inferido a partir de seu conteúdo."
        },
        "serie_historica": {
            "peso_padrao": 20,
            "como_avaliar": "Avalia-se se existe a divulgação do histórico de informações dos últimos 3 anos que antecedem à pesquisa. Busca-se conferir se a organização mantém o repositório de informações disponibilizadas ao longo do tempo."
        },
        "gravacao_de_relatorios": {
            "peso_padrao": 10,
            "como_avaliar": "Trata-se da possibilidade de gravar um conjunto de informações em pelo menos um formato editável (em extensões do tipo txt, csv, odt, calc, rtf, json e outros). A divulgação nesse formato vem ao encontro da política de Dados Abertos. Em relação à divulgação de documentos cuja versão oficial é assinada de forma física ou eletrônica, a disponibilização de arquivo editável deverá ocorrer conjuntamente com a versão oficial, sem conter as assinaturas."
        },
        "filtro_de_pesquisa": {
            "peso_padrao": 10,
            "como_avaliar": "É o instrumento que permite inserir ou escolher texto, filtrando ou direcionando as opções de dados dentro dos conjuntos específicos de informações, previstos em cada critério. Não se confunde com a ferramenta de pesquisa geral do portal. Há filtro de pesquisa específico quando, dentro do critério, for possível definir parâmetros e realizar pesquisas. Não é necessária a disponibilização de filtro quando o número de dados for pequeno e as informações possam ser todas hospedadas em uma única página (ctrl+f é suficiente)."
        }
    },
    "pesos_dimensoes": {
        "Informações Prioritárias": 2,
        "Informações Institucionais": 2,
        "Receita": 4,
        "Despesa": 4,
        "Convênios e Transferências": 1,
        "Recursos Humanos": 3,
        "Diárias": 1,
        "Licitações": 3,
        "Contratos": 3,
        "Obras": 2,
        "Planejamento e Prestação de Contas": 4,
        "SIC": 2,
        "Acessibilidade": 1,
        "Ouvidoria": 1,
        "LGPD e Governo Digital": 1,
        "Renúncia de Receita": 1,
        "Emendas Parlamentares": 1,
        "Saúde": 1,
        "Educação": 1,
        "Atividades Finalísticas": 3
    },
    "formula_calculo_nota": "O cálculo do índice leva em consideração: (1) Peso da Dimensão (4, 3, 2 ou 1); (2) Peso de cada Critério conforme classificação (essencial=2, obrigatório=1.5, recomendado=1); (3) Peso dos itens de verificação (disponibilidade=30%, atualidade=30%, série histórica=20%, gravação=10%, filtro=10%). Quando um ou mais itens não forem aplicáveis, seu percentual é rateado proporcionalmente entre os demais. O sistema de pontuação de cada Poder/órgão leva em consideração suas quantidades específicas de dimensões e critérios.",
    "regra_indisponibilidade": "Caso o avaliador assinale a disponibilidade como 'não atendido', todo o critério receberá pontuação zero — os demais itens de verificação serão automaticamente considerados 'não atendidos'. Critério 1.1 (sítio oficial) é prejudicial a todos os demais: inexistência de sítio oficial impede avaliação dos outros critérios, resultando em índice 0,00% (nível 'inexistente').",
    "regras_adicionais": {
        "tudo_ou_nada": "A metodologia não contempla atendimentos parciais de critérios: será considerado atendido quando TODAS as informações exigidas se encontrarem no portal.",
        "declaracao_inexistencia": "Quando houver declaração de inexistência da informação, será considerada atendida a DISPONIBILIDADE e demais atributos da qualidade, exceto quando a informação de não ocorrência estiver desatualizada (não atendida apenas a ATUALIDADE).",
        "login_proibido": "Não será avaliado portal que exigir identificação prévia/login para acesso. Da mesma forma, será 'não atendido' o critério cujo acesso estiver condicionado a login.",
        "link_externo": "É possível disponibilizar informações em outro site, desde que exista link de acesso na seção própria. O link deve redirecionar diretamente para as informações do Poder/órgão em questão. Não serão aceitos links de sites que não sejam do portal de transparência ou sítio oficial.",
        "link_especifico": "O link de evidência deve corresponder exatamente ao local da informação. Não serão aceitos links genéricos ou únicos como evidências.",
        "boas_praticas": "Alguns critérios incluem orientações de 'boas práticas' — dicas para ampliar a transparência além do exigido. A falta dessas informações NÃO impacta no atendimento ao critério.",
        "selo_essenciais": "Caso um ou mais critérios 'essenciais' não tenham sido atendidos, o Poder/órgão perde a certificação/premiação mesmo que o índice final seja superior a 75%.",
        "total_criterios": {
            "matriz_comum": {"total": 71, "essencial": 6, "obrigatoria": 53, "recomendada": 12},
            "executivo": {"total": 19, "essencial": 4, "obrigatoria": 6, "recomendada": 9},
            "executivo_consorcios": {"total": 1, "essencial": 1, "obrigatoria": 0, "recomendada": 0},
            "legislativo": {"total": 11, "essencial": 0, "obrigatoria": 7, "recomendada": 4},
            "judiciario": {"total": 6, "essencial": 0, "obrigatoria": 3, "recomendada": 3},
            "tribunal_contas": {"total": 12, "essencial": 0, "obrigatoria": 4, "recomendada": 8},
            "ministerio_publico": {"total": 4, "essencial": 0, "obrigatoria": 3, "recomendada": 1},
            "defensoria": {"total": 3, "essencial": 0, "obrigatoria": 0, "recomendada": 3},
            "estatais": {"total": 41, "essencial": 0, "obrigatoria": 27, "recomendada": 14},
            "consorcios": {"total": 8, "essencial": 0, "obrigatoria": 1, "recomendada": 7},
            "total_geral": 176
        }
    }
}

# ============================================================
# 2. DIMENSIONS
# ============================================================

dimensions_raw = [
    (1, "Informações Prioritárias", 2, "todos", 46),
    (2, "Informações Institucionais", 2, "todos", 49),
    (3, "Receita", 4, "todos", 59),
    (4, "Despesa", 4, "todos", 66),
    (5, "Convênios e Transferências", 1, "todos", 75),
    (6, "Recursos Humanos", 3, "todos", 81),
    (7, "Diárias", 1, "todos", 95),
    (8, "Licitações", 3, "todos", 98),
    (9, "Contratos", 3, "todos", 110),
    (10, "Obras", 2, "todos", 116),
    (11, "Planejamento e Prestação de Contas", 4, "todos", 122),
    (12, "Serviço de Informação ao Cidadão - SIC", 2, "todos", 137),
    (13, "Acessibilidade", 1, "todos", 152),
    (14, "Ouvidoria", 1, "todos", 157),
    (15, "LGPD e Governo Digital", 1, "todos", 161),
    (16, "Renúncia de Receita", 1, "executivo", 172),
    (17, "Emendas Parlamentares", 1, "executivo", 176),
    (18, "Saúde", 1, "executivo", 181),
    (19, "Educação", 1, "executivo", 187),
    (20, "Atividades Finalísticas – Poder Legislativo", 3, "legislativo", 191),
    (21, "Atividades Finalísticas - Poder Judiciário", 3, "judiciario", 205),
    (22, "Atividades Finalísticas - Tribunais de Contas", 3, "tribunal_contas", 212),
    (23, "Atividades Finalísticas - Ministério Público", 3, "ministerio_publico", 224),
    (24, "Atividades Finalísticas - Defensoria Pública", 3, "defensoria", 229),
    (25, "Atividades Finalísticas - Consórcios Públicos", 3, "consorcios", 231),
    (26, "Atividades Finalísticas - Estatais", 3, "estatais", 242),
]


# ============================================================
# 3. PARSE CRITERIA
# ============================================================

def get_pages_text(start_page, end_page):
    """Get concatenated text for a range of pages."""
    texts = []
    for p in pages:
        if start_page <= p['page'] <= end_page:
            texts.append(p['text'] or '')
    return '\n'.join(texts)


def parse_classification(text):
    """Extract classification from text."""
    text_lower = text.lower()
    if 'essencial' in text_lower:
        return 'essencial'
    elif 'obrigatória' in text_lower or 'obrigatoria' in text_lower:
        return 'obrigatório'
    elif 'recomendada' in text_lower or 'recomendado' in text_lower:
        return 'recomendado'
    return None


def parse_applies_to(text):
    """Extract applicability from text."""
    text_lower = text.lower()
    applies = []
    if 'executivo' in text_lower:
        applies.append('executivo')
    if 'legislativo' in text_lower:
        applies.append('legislativo')
    if any(x in text_lower for x in ['judiciário', 'judiciario']):
        applies.append('judiciário')
    if 'tribunal de contas' in text_lower:
        applies.append('tribunal_de_contas')
    if any(x in text_lower for x in ['ministério público', 'ministerio publico']):
        applies.append('ministério_público')
    if 'defensoria' in text_lower:
        applies.append('defensoria')
    if any(x in text_lower for x in ['consórcio', 'consorcio', 'consórcios', 'consorcios']):
        applies.append('consórcios')
    if any(x in text_lower for x in ['estatais dependentes', 'estatal dependente']):
        applies.append('estatais_dependentes')
    if any(x in text_lower for x in ['estatais independentes', 'estatal independente', 'independentes']):
        applies.append('estatais_independentes')
    if not applies:
        applies.append('todos')
    return applies


def parse_sub_items(text):
    """Detect which sub-items are present as SECTION HEADERS for a criterion.
    Look for lines that start with the sub-item name followed by colon."""
    items = []
    # Match section headers like "Disponibilidade:" or "Disponibilidade\n" at start of line
    if re.search(r'(?:^|\n)\s*Disponibilidade\s*:?\s*\n', text):
        items.append('disponibilidade')
    if re.search(r'(?:^|\n)\s*Atualidade\s*:?\s*\n', text):
        items.append('atualidade')
    if re.search(r'(?:^|\n)\s*Série [Hh]istórica\s*:?\s*\n', text):
        items.append('serie_historica')
    if re.search(r'(?:^|\n)\s*Gravação\s+de\s+[Rr]elatórios?\s*:?\s*\n', text) or re.search(r'(?:^|\n)\s*Gravação\s*:?\s*\n', text):
        items.append('gravacao_de_relatorios')
    if re.search(r'(?:^|\n)\s*Filtro\s+de\s+[Pp]esquisa\s*:?\s*\n', text):
        items.append('filtro_de_pesquisa')
    if not items:
        items.append('disponibilidade')  # All criteria have at least disponibilidade
    return items


def extract_base_legal(text):
    """Extract fundamentação/base legal."""
    m = re.search(r'Fundamentação:\s*(.+?)(?:\n➢|\nClassificação|\n➢\s*Classificação)', text, re.DOTALL)
    if m:
        return m.group(1).strip().replace('\n', ' ').replace('  ', ' ')
    # Try alternative pattern
    m = re.search(r'Fundamentação:\s*(.+?)(?:\n)', text)
    if m:
        return m.group(1).strip()
    return None


def extract_orientation(text):
    """Extract verification orientation text (the detailed explanation after Disponibilidade:)."""
    # Get text after "Disponibilidade:" heading — try multiple boundary patterns
    boundaries = [
        r'\nAtualidade:',
        r'\nSérie [Hh]istórica:',
        r'\nGravação',
        r'\nFiltro de [Pp]esquisa:',
        r'\nBoa [Pp]rática',
        r'\nFigura \d+\s*[–\-]',
    ]
    pattern = r'Disponibilidade:?\s*\n(.+?)(?:' + '|'.join(boundaries) + ')'
    m = re.search(pattern, text, re.DOTALL)
    if not m:
        # Fallback: capture everything after Disponibilidade up to end or next major section
        m = re.search(r'Disponibilidade:?\s*\n(.+?)(?:\n\d+\.\d+\.?\s|\Z)', text, re.DOTALL)
    if m:
        orient = m.group(1).strip()
        orient = re.sub(r'\[PAGE_\d+\]', '', orient)
        orient = re.sub(r'\n+', ' ', orient)
        orient = re.sub(r'\s+', ' ', orient)
        if len(orient) > 10:
            return orient.strip()
    return None


def extract_atualidade_detail(text):
    """Extract atualidade-specific orientation."""
    m = re.search(r'Atualidade:\s*\n(.+?)(?:\nSérie [Hh]istórica:|\nGravação|\nFiltro de [Pp]esquisa:|\nFigura \d+|\n\d+\.\d+\s|\nBoa [Pp]rática)', text, re.DOTALL)
    if m:
        detail = m.group(1).strip()
        detail = re.sub(r'\[PAGE_\d+\]', '', detail)
        detail = re.sub(r'\n+', ' ', detail)
        detail = re.sub(r'\s+', ' ', detail)
        return detail.strip()
    return None


def extract_figures(text):
    """Extract figure descriptions."""
    figures = []
    for m in re.finditer(r'Figura (\d+)\s*[–\-]\s*(.+?)(?:\n|$)', text):
        figures.append(f"Figura {m.group(1)} – {m.group(2).strip()}")
    return figures if figures else None


# Build criteria list by splitting full_text at criteria code boundaries
# Pattern: "X.Y " where X is 1-26 and Y is 1-29
criteria_pattern = re.compile(r'\n(\d{1,2}\.\d{1,2})\.?\s+(.+?)(?=\n\d{1,2}\.\d{1,2}\.?\s|\n\[PAGE_\d+\]\n\d{1,2}\.\s+[A-Z]|\Z)', re.DOTALL)

# Also get the full text starting from page 46 (criteria section)
criteria_text = ""
for p in pages[45:]:  # page 46 onwards
    criteria_text += f"\n[PAGE_{p['page']}]\n{p['text']}\n"

# Find all criteria blocks
criteria_blocks = []
matches = list(criteria_pattern.finditer(criteria_text))

for i, m in enumerate(matches):
    code = m.group(1)
    dim_num = int(code.split('.')[0])
    if dim_num < 1 or dim_num > 26:
        continue

    # Get text until next criteria
    start = m.start()
    if i + 1 < len(matches):
        end = matches[i + 1].start()
    else:
        end = len(criteria_text)

    block_text = criteria_text[start:end].strip()
    criteria_blocks.append((code, block_text))

print(f"Found {len(criteria_blocks)} criteria blocks")

# Now parse each block
criterios = []
seen_codes = set()

for code, block in criteria_blocks:
    if code in seen_codes:
        continue
    seen_codes.add(code)

    dim_num = int(code.split('.')[0])

    # Find dimension info
    dim_info = None
    for d in dimensions_raw:
        if d[0] == dim_num:
            dim_info = d
            break

    if not dim_info:
        continue

    # Extract description — try to capture up to the question mark or until ➢
    desc_match = re.search(r'^\d+\.\d+\.?\s+(.+?\?)', block, re.DOTALL)
    if not desc_match:
        # No question mark — capture until first ➢ or newline
        desc_match = re.search(r'^\d+\.\d+\.?\s+(.+?)(?:\n➢|\n\[PAGE)', block, re.DOTALL)
    descricao = desc_match.group(1).strip() if desc_match else ""
    descricao = re.sub(r'\[PAGE_\d+\]', '', descricao)
    descricao = re.sub(r'\s+', ' ', descricao).strip()

    # Classification
    class_match = re.search(r'Classificação:\s*(\w+)', block)
    classificacao = parse_classification(class_match.group(1) if class_match else block[:500])
    if not classificacao:
        classificacao = 'obrigatório'  # default

    # Peso based on classification
    peso_map = {'essencial': 2, 'obrigatório': 1.5, 'recomendado': 1}
    peso = peso_map.get(classificacao, 1.5)

    # Applies to — first try explicit "Aplicável a:" in the block
    aplica_match = re.search(r'Aplicável\s+a[o]?:\s*(.+?)(?:\n[A-Z]|\nDisponibilidade)', block, re.DOTALL)
    if aplica_match:
        aplica_text = aplica_match.group(1)
        aplica_a = parse_applies_to(aplica_text)
    else:
        # For specific matrix dimensions, inherit from dimension definition
        dim_aplica_map = {
            'executivo': ['executivo'],
            'legislativo': ['legislativo'],
            'judiciario': ['judiciário'],
            'tribunal_contas': ['tribunal_de_contas'],
            'ministerio_publico': ['ministério_público'],
            'defensoria': ['defensoria'],
            'consorcios': ['consórcios'],
            'estatais': ['estatais_dependentes', 'estatais_independentes'],
            'todos': ['todos'],
        }
        aplica_a = dim_aplica_map.get(dim_info[3], ['todos'])

    # Sub-items
    sub_itens = parse_sub_items(block)

    # Base legal
    base_legal = extract_base_legal(block)

    # Orientation
    orientacao = extract_orientation(block)

    # Atualidade detail
    atualidade_detail = extract_atualidade_detail(block)

    # Figures
    exemplos_visuais = extract_figures(block)

    # Check if requires PDF download
    requer_pdf = any(x in block.lower() for x in ['pdf pesquisável', 'formato editável', 'formato pdf'])

    # Observações: boas práticas, notas
    observacoes = None
    obs_patterns = [
        r'Boa [Pp]rática[s]?:?\s*\n(.+?)(?:\n\d+\.\d+\.?\s|\nFigura \d+|\Z)',
        r'Observação:?\s*\n(.+?)(?:\n\d+\.\d+\.?\s|\nFigura \d+|\Z)',
        r'NOTA:?\s*(.+?)(?:\n\d+\.\d+\.?\s|\nFigura \d+|\Z)',
    ]
    for pat in obs_patterns:
        obs_match = re.search(pat, block, re.DOTALL)
        if obs_match:
            obs = obs_match.group(1).strip()
            obs = re.sub(r'\[PAGE_\d+\]', '', obs)
            obs = re.sub(r'\n+', ' ', obs)
            obs = re.sub(r'\s+', ' ', obs).strip()
            if len(obs) > 10:
                if observacoes:
                    observacoes += ' | ' + obs
                else:
                    observacoes = obs

    criterio = {
        "codigo": code,
        "descricao": descricao,
        "classificacao": classificacao,
        "peso": peso,
        "dimensao": dim_info[1],
        "dimensao_numero": dim_info[0],
        "dimensao_peso": dim_info[2],
        "aplica_a": aplica_a,
        "requer_pdf": requer_pdf,
        "sub_itens": sub_itens,
        "base_legal": base_legal,
        "orientacao_verificacao": orientacao,
        "atualidade_detalhe": atualidade_detail,
        "exemplos_visuais": exemplos_visuais,
        "observacoes": observacoes
    }

    criterios.append(criterio)

# Post-processing: force aplica_a for specific-matrix dimensions
dim_aplica_override = {
    16: ['executivo'],
    17: ['executivo'],
    18: ['executivo'],
    19: ['executivo'],
    20: ['legislativo'],
    21: ['judiciário'],
    22: ['tribunal_de_contas'],
    23: ['ministério_público'],
    24: ['defensoria'],
    25: ['consórcios'],
    26: ['estatais_dependentes', 'estatais_independentes'],
}
for c in criterios:
    dn = c['dimensao_numero']
    if dn in dim_aplica_override:
        c['aplica_a'] = dim_aplica_override[dn]

# Fix missing sub-items: ensure 'disponibilidade' is always first if present
for c in criterios:
    if 'disponibilidade' not in c['sub_itens']:
        c['sub_itens'].insert(0, 'disponibilidade')

print(f"Parsed {len(criterios)} unique criteria")

# Verify dimension coverage
dim_counts = {}
for c in criterios:
    dn = c['dimensao_numero']
    dim_counts[dn] = dim_counts.get(dn, 0) + 1
print(f"Dimensions covered: {sorted(dim_counts.keys())}")
for dn in sorted(dim_counts.keys()):
    print(f"  Dim {dn}: {dim_counts[dn]} criteria")

# ============================================================
# 4. DIMENSIONS array
# ============================================================

dimensoes = []
for num, nome, peso, aplica, start_page in dimensions_raw:
    desc_text = ""
    for p in pages:
        if p['page'] == start_page:
            desc_text = (p['text'] or '')[:500]
            break

    dim = {
        "numero": num,
        "nome": nome,
        "peso": peso,
        "aplica_a": aplica,
        "total_criterios": dim_counts.get(num, 0),
        "descricao": f"Dimensão {num} do PNTP 2025 — {nome}",
        "observacoes": None,
    }
    dimensoes.append(dim)

# ============================================================
# 5. INFORMACOES GERAIS + GLOSSARIO
# ============================================================

informacoes_gerais = {
    "programa": "O PNTP consiste em uma iniciativa da Atricon, do TCE-MT e do TCU, com o objetivo de padronizar, orientar, estimular, induzir e fiscalizar a transparência das entidades governamentais do Brasil.",
    "objeto_levantamento": "A transparência ativa — aquela por meio da qual se disponibilizam dados de forma espontânea, independentemente de solicitação — materializada nos portais dos Poderes Executivo, Legislativo e Judiciário, bem como dos Tribunais de Contas, do Ministério Público, da Defensoria Pública, dos Consórcios Públicos e das Estatais.",
    "matriz_avaliacao": "A Matriz de Avaliação contém no total 176 critérios cujas respostas são objetivas do tipo 'atende' ou 'não atende'. Desse total, 71 são comuns a todos os poderes e órgãos e os demais são específicos para cada tipo de Poder ou Órgão.",
    "atendimento_parcial": "A metodologia do levantamento não contempla a possibilidade de atendimentos parciais de critérios: será considerado atendido o critério quando todas as informações por ele exigidas se encontrarem no portal ('tudo ou nada').",
    "sistema_avaliacao": "A partir do ciclo de 2023, todas as fases do programa passaram a ser gerenciadas por um sistema informatizado desenvolvido especialmente para o PNTP, desde o cadastro de usuários, o registro das autoavaliações e validações, armazenamento de dados e atribuição de notas.",
    "base_legal_principal": [
        "Lei Complementar nº 101/2000 (Lei de Responsabilidade Fiscal - LRF)",
        "Lei nº 12.527/2011 (Lei de Acesso à Informação - LAI)",
        "Lei nº 13.460/2017 (Código de Defesa dos Usuários de Serviços Públicos)",
        "Lei nº 14.129/2021 (Governo Digital)",
        "Lei nº 13.709/2018 (LGPD)",
        "Lei nº 14.133/2021 (Nova Lei de Licitações)",
        "Lei nº 13.303/2016 (Estatuto das Estatais)"
    ],
    "premiacao": "O Selo de Qualidade de Transparência Pública é concedido aos portais que se enquadrem nas classificações Diamante, Ouro e Prata. Compete a cada Tribunal de Contas e à Atricon a entrega dos Selos."
}

glossario = {
    "PNTP": "Programa Nacional de Transparência Pública",
    "Atricon": "Associação dos Membros dos Tribunais de Contas do Brasil",
    "TCU": "Tribunal de Contas da União",
    "LAI": "Lei de Acesso à Informação (Lei nº 12.527/2011)",
    "LRF": "Lei de Responsabilidade Fiscal (Lei Complementar nº 101/2000)",
    "LGPD": "Lei Geral de Proteção de Dados (Lei nº 13.709/2018)",
    "SIC": "Serviço de Informação ao Cidadão",
    "e-SIC": "Sistema Eletrônico do Serviço de Informação ao Cidadão",
    "RGF": "Relatório de Gestão Fiscal",
    "RREO": "Relatório Resumido da Execução Orçamentária",
    "PPA": "Plano Plurianual",
    "LDO": "Lei de Diretrizes Orçamentárias",
    "LOA": "Lei Orçamentária Anual",
    "SRP": "Sistema de Registro de Preços",
    "OCR": "Reconhecimento Óptico de Caracteres",
    "disponibilidade": "Item de verificação (30%) — avalia se a informação está no portal conforme a descrição do critério",
    "atualidade": "Item de verificação (30%) — avalia se as informações são atuais",
    "serie_historica": "Item de verificação (20%) — avalia se existe divulgação do histórico dos últimos 3 anos",
    "gravacao_de_relatorios": "Item de verificação (10%) — possibilidade de gravar dados em formato editável (dados abertos)",
    "filtro_de_pesquisa": "Item de verificação (10%) — instrumento que permite filtrar dados dentro dos conjuntos específicos",
    "essencial": "Classificação de critério — peso 2 — informações de execução orçamentária/financeira cuja ausência impede transferências voluntárias",
    "obrigatório": "Classificação de critério — peso 1.5 — divulgação explicitamente prevista em lei",
    "recomendado": "Classificação de critério — peso 1 — boas práticas não expressamente exigíveis por lei",
    "Conaci": "Conselho Nacional de Controle Interno",
    "Estatais Dependentes": "Empresas estatais que dependem de recursos do ente controlador para funcionamento",
    "Estatais Independentes": "Empresas estatais que não dependem de recursos do ente controlador"
}

# ============================================================
# 6. BUILD FINAL JSON
# ============================================================

cartilha_json = {
    "version": "PNTP-2025",
    "source": "Cartilha PNTP 2025 - Atricon (3ª Edição, atualizada em 2025)",
    "total_criterios": len(criterios),
    "total_dimensoes": len(dimensoes),
    "metodologia": metodologia,
    "dimensoes": dimensoes,
    "criterios": criterios,
    "informacoes_gerais": informacoes_gerais,
    "glossario": glossario,
    "anexos": [
        {
            "titulo": "Tabela 1 – Total geral de critérios",
            "conteudo": "Matriz Comum: 71 (6 essenciais, 53 obrigatórios, 12 recomendados). Executivo: 19 (4E, 6O, 9R). Executivo+Consórcios: 1 (1E). Legislativo: 11 (0E, 7O, 4R). Judiciário: 6 (0E, 3O, 3R). TC: 12 (0E, 4O, 8R). MP: 4 (0E, 3O, 1R). Defensoria: 3 (0E, 0O, 3R). Estatais: 41 (0E, 27O, 14R). Consórcios: 8 (0E, 1O, 7R). Total: 176."
        },
        {
            "titulo": "Tabela 2 – Pesos atribuídos aos grupos de critérios",
            "conteudo": "Informações Prioritárias: 2, Institucionais: 2, Receita: 4, Despesa: 4, Convênios: 1, RH: 3, Diárias: 1, Licitações: 3, Contratos: 3, Obras: 2, Planejamento: 4, SIC: 2, Acessibilidade: 1, Ouvidoria: 1, LGPD: 1, Renúncia: 1, Emendas: 1, Saúde: 1, Educação: 1, Atividades Finalísticas: 3."
        },
        {
            "titulo": "Tabela 3 – Níveis de Transparência",
            "conteudo": "Diamante: 95-100% + 100% essenciais. Ouro: 85-94% + 100% essenciais. Prata: 75-84% + 100% essenciais. Elevado: >75% sem 100% essenciais. Intermediário: 50-74%. Básico: 30-49%. Inicial: 1-29%. Inexistente: 0%."
        }
    ]
}

# Write output
with open('cartilha_pntp_2025_completa.json', 'w', encoding='utf-8') as f:
    json.dump(cartilha_json, f, ensure_ascii=False, indent=2)

print(f"\nOutput: cartilha_pntp_2025_completa.json")
print(f"Total criteria: {len(criterios)}")
print(f"Total dimensions: {len(dimensoes)}")

# Quick validation
essenciais = [c for c in criterios if c['classificacao'] == 'essencial']
obrigatorios = [c for c in criterios if c['classificacao'] == 'obrigatório']
recomendados = [c for c in criterios if c['classificacao'] == 'recomendado']
print(f"Essenciais: {len(essenciais)}, Obrigatórios: {len(obrigatorios)}, Recomendados: {len(recomendados)}")
