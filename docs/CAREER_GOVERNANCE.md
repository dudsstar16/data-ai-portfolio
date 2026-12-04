# Governança de Carreira e Curadoria

Este repositório inclui um consultor de carreira em dados, disponível como a skill `$data-analyst-career-advisor`. Ele ajuda a revisar currículo, projetos, certificados, narrativa profissional e desenvolvimento para Analista de Dados.

O consultor **recomenda; Eduarda decide**. Nenhuma sugestão muda automaticamente o conteúdo público.

## Fluxo simples

```text
PDF novo ou repositório público
              |
              v
     descoberta automática
       status: "review"
              |
              v
  painel profissional explicável
              |
              v
   conferência humana de fatos
              |
              v
 publicação manual + displayOrder
```

## Endereços oficiais

O endereço principal do currículo e portfólio é `https://dudsstar16.github.io/data-ai-portfolio/`. O Google Sites `https://sites.google.com/view/portflioeduardareis/início` é somente a vitrine interativa dos dashboards; não é a hospedagem principal nem deve ser tratado como destino de deploy.

## Fontes de conhecimento

| Fonte | O que informa |
| --- | --- |
| `data/career-profile.json` | Cargo-alvo, transição, limites e pilares profissionais. |
| `data/projects.json` | Projetos publicados ou aguardando revisão. |
| `data/certificates.json` | Certificados publicados ou aguardando metadados. |
| `curriculo/01-evidencias/` | Números e resultados que podem ser defendidos. |
| `curriculo/02-fonte/` | Texto mestre do currículo. |
| `curriculo/04-revisao/painel-profissional.md` | Priorização reproduzível e legível. |

## Promoção confirmada

A promoção para **Analista de Dados I** foi confirmada com vigência em **10/09/2026**. O vínculo formal é com a **Insi**, com atuação terceirizada na mesma equipe da CNP Seguros Holding; o posicionamento de carreira permanece no nível de Analista de Dados Júnior.

A atualização deve permanecer sincronizada na fonte Markdown, no layout HTML, no PDF público, no LinkedIn e no portfólio, com validação visual conforme `docs/CURRICULO_WORKFLOW.md`.

## Critério para certificados

- Uma credencial forte e aderente vale mais do que vários cursos introdutórios repetidos.
- Para o foco atual, a próxima credencial de maior aderência é **Microsoft Certified: Power BI Data Analyst Associate (PL-300)**.
- O **Google Data Analytics Certificate** é opcional: pode organizar fundamentos e produzir estudo de caso, mas há sobreposição com a experiência e a formação já registradas.
- SQL, Python, ETL e estatística devem aparecer principalmente em projetos e resultados verificáveis; um certificado pode complementar, mas não substituir essa evidência.

As referências oficiais e a data da última revisão ficam em `data/career-profile.json`, evitando recomendações soltas sem origem.

## Conversas úteis com o agente

- “Use `$data-analyst-career-advisor` para revisar os certificados em `review` e me dizer quais merecem completar os metadados primeiro.”
- “Transforme esta entrega da minha nova função em evidência segura para o inventário, sem expor dados internos.”
- “Compare uma vaga com meu currículo e indique lacunas reais, sem inventar experiência.”
- “Monte um plano de 30, 60 e 90 dias para minha entrada como Analista de Dados Júnior.”

## Comandos

```bash
npm run career:review
npm run career:review:check
npm run content:sync
npm run check
```

`career:review` só lê os catálogos e gera o painel. `content:sync` também consulta os repositórios públicos no GitHub. A rotina diária registra candidatos na branch principal e abre PR ou issue quando recomenda alterar os destaques. A seleção pública muda após aprovação e merge.
