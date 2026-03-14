# Prompt para NotebookLM — Extração da Cartilha PNTP 2025

Suba o PDF da cartilha como fonte no NotebookLM, depois cole o prompt abaixo.

---

## PROMPT:

Extraia TUDO desta cartilha PNTP 2025 em JSON. Será usado como base de um sistema de auditoria e de um chatbot sobre a cartilha.

Estrutura:

```json
{
  "metodologia": {
    "selos": {
      "diamante": {"nota_minima": ?, "condicoes": "todas as condições da cartilha"},
      "ouro": {"nota_minima": ?, "condicoes": ""},
      "prata": {"nota_minima": ?, "condicoes": ""},
      "bronze": {"nota_minima": ?, "condicoes": ""}
    },
    "classificacoes": {
      "essencial": {"peso": ?, "descricao": ""},
      "obrigatório": {"peso": ?, "descricao": ""},
      "recomendado": {"peso": ?, "descricao": ""}
    },
    "sub_itens_de_verificacao": {
      "disponibilidade": {"peso_padrao": ?, "como_avaliar": "orientação da cartilha"},
      "atualidade": {"peso_padrao": ?, "como_avaliar": ""},
      "serie_historica": {"peso_padrao": ?, "como_avaliar": ""},
      "gravacao_de_relatorios": {"peso_padrao": ?, "como_avaliar": ""},
      "filtro_de_pesquisa": {"peso_padrao": ?, "como_avaliar": ""}
    },
    "pesos_dimensoes": {"Nome da Dimensão": peso},
    "formula_calculo_nota": "fórmula exata",
    "regra_indisponibilidade": "o que acontece quando disponibilidade = não",
    "regras_adicionais": "outras regras de scoring"
  },
  "dimensoes": [
    {
      "numero": 1, "nome": "", "peso": ?, "aplica_a": "todos/executivo/legislativo",
      "descricao": "contexto da dimensão",
      "observacoes": "",
      "imagens": ["descrição textual de cada imagem/exemplo visual"]
    }
  ],
  "criterios": [
    {
      "codigo": "1.1",
      "descricao": "texto EXATO da cartilha",
      "classificacao": "essencial/obrigatório/recomendado",
      "peso": ?,
      "dimensao": "nome da dimensão",
      "aplica_a": "todos/executivo/legislativo",
      "requer_pdf": false,
      "sub_itens": ["disponibilidade"],
      "base_legal": "leis citadas ou null",
      "orientacao_verificacao": "como verificar segundo a cartilha",
      "exemplos_visuais": "descrição textual de imagens/prints de exemplo",
      "observacoes": "notas, rodapés, informações extras"
    }
  ],
  "informacoes_gerais": "qualquer conteúdo relevante não coberto acima",
  "glossario": {"termo": "definição"},
  "anexos": [{"titulo": "", "conteudo": ""}]
}
```

REGRAS:
- sub_itens: liste APENAS os que a cartilha exige para cada critério (nem todos têm os 5)
- Copie descrições letra por letra da cartilha
- Imagens: descreva o conteúdo em texto (o que mostra, que dados aparecem)
- NÃO invente dados. Se não está na cartilha, não inclua
- Inclua TUDO que possa ser útil para um chatbot responder perguntas
- Se a resposta for cortada, avise para eu pedir continuação
