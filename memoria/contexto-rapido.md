# Memória Rápida do Repositório (Economia de Tokens)

Leia este arquivo primeiro. Ele resume o estado atual do projeto em frases curtas para evitar releituras completas de `index.html` e dos catálogos `data/*.json`.

## Site oficial e publicação

- GitHub Pages: `https://dudsstar16.github.io/data-ai-portfolio/`. O endereço do ChatGPT Sites é legado.
- Fonte: `dudsstar16/data-ai-portfolio`, branch `master`. O workflow `deploy-portfolio-pages.yml` publica após push em `master` ou por execução manual.
- Valide com `npm run check` e `node scripts/build.mjs --pages`. Confira o deploy no GitHub Actions e teste a página, os catálogos e o PDF no endereço oficial.

## 1. Identidade e Posicionamento

- **Profissional:** Eduarda Reis — Analista de Dados I (Insi / atuação na CNP Seguros Holding, desde 2026-09-10).
- **Alvo e foco:** Analista de Dados I | Analista de Dados I | Power BI, SQL e Python | Microsoft Fabric, Automação e IA aplicada.
- **Métricas-chave no site:** 27M+ linhas no BRB; 12 dashboards em Power BI; relatórios de 1–2h para <5min; 3 anos em Londres (inglês fluente).

## 2. Fluxo Geral de Comandos por Ação (Guia Rápido)

| Ação desejada | Comando único para aplicar | O que ele faz automaticamente |
| --- | --- | --- |
| **Sincronizar TUDO (GitHub + Certificados + Site + Currículo PDF + Memória)** | `npm run content:automate` | Busca repositórios novos no GitHub, lê PDFs novos em `curriculo/06-certificados/`, pontua por IA/Dados, atualiza o painel, sincroniza o Top 8 no site e Top 6 no currículo, gera o PDF e atualiza a memória. |
| **Apenas buscar novos repositórios no GitHub** | `npm run sync:github` | Consulta a API do GitHub (`dudsstar16`), verifica evidências do README (problema, dados, método, validação, resultado, execução) e adiciona/atualiza em `data/projects.json`. |
| **Apenas ler novos certificados PDF salvos na pasta** | `npm run sync:certificates` | Extrai instituição, data e carga horária dos PDFs em `curriculo/06-certificados/` e registra em `data/certificates.json`. |
| **Filtrar e classificar destaques de IA & Dados** | `npm run curate:content` | Avalia evidências e aderência sem modificar a seleção editorial; o workflow prepara propostas para revisão. |
| **Atualizar painel de carreira e correlação** | `npm run career:review` | Recalcula a correlação entre projetos, certificados e pilares profissionais em `curriculo/04-revisao/painel-profissional.md`. |
| **Atualizar currículo (Markdown + HTML + PDF 2 páginas)** | `npm run resume:sync && npm run resume:render` | Injeta o Top 6 de certificados de IA/Dados no currículo e exporta `public/documents/curriculo-eduarda-reis.pdf`. |
| **Registrar nota curta na memória local** | `npm run memory:log -- --note "Resumo curto"` | Registra no histórico documental (`memoria/historico-ajustes.md`) o que foi feito e melhorado. |
| **Validar qualidade e gerar pacote final do site** | `npm run check` | Verifica integridade de todos os arquivos, painel, currículo, memória e gera o worker em `dist/`. |

## 3. Mapa Cirúrgico de Arquivos (Onde Editar)

- `AGENTS.md`: repositório principal e skill de controle de execução. Pause antes de trocar modelo ou esforço.
- `index.html`: estrutura do site; estilos e scripts editoriais ficam em `public/styles/` e `public/scripts/`.
- `data/projects.json`: 9 publicados (limite: 9) e 10 em revisão.
- `data/certificates.json`: 21 publicados (12 visíveis no site, limite: 12) e 48 em revisão.
- `curriculo/02-fonte/curriculo-analista-de-dados.md`: Texto-fonte do currículo (sincronizado com layout HTML e PDF de 2 páginas).
- `curriculo/04-revisao/painel-profissional.md`: Painel determinístico gerado por `npm run career:review`.
- `dist/`: Saída gerada por `npm run build`. Nunca editar diretamente.

## 4. Projetos Publicados Atualmente (9/9)

- `power-bi-dashboard-portfolio` (#1, score 9): Portfólio de Dashboards em Power BI [Business Intelligence]
- `report-automation` (#2, score 4): Relatórios de Faturamento com Python [Automação]
- `desafio-primora` (#3, score 8): Desafio Primora — ETL, Qualidade de Dados e API [Engenharia de dados]
- `bsbora-ai-planner` (#4, score 11): BSBora — Planejador com Multiagentes de IA e Busca Vetorial [Dados & IA]
- `banco-em-escuta` (#5, score 11): Banco em Escuta [Customer Analytics]
- `pokemon-tcg-data-modeling` (#6, score 5): Pokémon TCG Database Modeling [Banco de dados]
- `horizon-2012-data-lab` (#7, score 9): Horizon 2012 — Laboratório de Dados [Engenharia de dados]
- `syntonia-spotify-agent` (#8, score 9): SyntonIA — Agente de Recomendação Musical (Spotify) [Dados & IA]
- `dados-ia-decisoes-humanas` (#9, score 11): Dados + IA: inteligência que impulsiona decisões humanas [Dados & IA]

## 5. Repositórios do GitHub na Fila de Revisão (Mais Aderentes a IA & Dados)

- `data-ai-portfolio` (score 19, README ok: não): data-ai-portfolio
- `dudsstar16` (score 18, README ok: não): dudsstar16
- `porsche-hygiene-pipeline` (score 16, README ok: não): porsche-hygiene-pipeline
- `ciencia-de-dados-iesb` (score 9, README ok: não): ciencia-de-dados-iesb
- `sistema-de-biblioteca-universitaria` (score 9, README ok: não): sistema_de_biblioteca_universitaria
- `dio-customer-feedback-insights` (score 8, README ok: não): dio-customer-feedback-insights

## 6. Certificados Visíveis no Site (12/12)

- `curso-iniciante-de-bi` (#1, score 5): Formação Power BI (Alura, 28/11/2025)
- `calculos-com-dax` (#2, score 5): Cálculos com DAX (Alura, 14/09/2025)
- `etl-no-power-query` (#3, score 4): ETL no Power Query (Alura, 13/09/2025)
- `visualizacao-e-analise-no-power-bi` (#4, score 5): Visualização e análise no Power BI (Alura, 28/11/2025)
- `fundamentos-de-business-intelligence-bi` (#5, score 5): Fundamentos de Business Intelligence (BI) (DIO, 01/09/2026)
- `consultas-sql-com-copilot` (#6, score 7): Consultas SQL com Microsoft Copilot (DIO, 31/07/2026)
- `administrando-banco-de-dados` (#7, score 5): Administrando Banco de Dados (Fundação Bradesco, 08/01/2026)
- `fundamentos-de-llm` (#8, score 2): Fundamentos de Modelos de Linguagem de Grande Escala (DIO, 09/07/2026)
- `criando-agentes-de-tratamento-de-dados` (#9, score 6): Criando Agentes de Tratamento de Dados (DIO, 03/09/2026)
- `aplicacoes-praticas-de-llms` (#10, score 0): Aplicações Práticas de LLMs (DIO, 21/11/2026)
- `tecnicas-de-engenharia-de-prompt` (#11, score 2): Técnicas de Engenharia de Prompt (DIO, 14/07/2026)
- `ai-reports-com-ecel-gpt-agents-e-claude` (#12, score 6): AI Reports com Excel, GPT Agents e Claude (DIO, 06/09/2026)

## 7. Certificados no Currículo (12/12)

- Formação Power BI · Cálculos com DAX · ETL no Power Query · Visualização e análise no Power BI · Fundamentos de Business Intelligence (BI) · Consultas SQL com Microsoft Copilot · Administrando Banco de Dados · Fundamentos de Modelos de Linguagem de Grande Escala · Criando Agentes de Tratamento de Dados · Aplicações Práticas de LLMs · Técnicas de Engenharia de Prompt · AI Reports com Excel, GPT Agents e Claude

## 8. Como Manter Site e Currículo Sempre Atualizados Automaticamente

1. **Na nuvem (GitHub Actions — já ativo):** O workflow `.github/workflows/sync-portfolio-content.yml` roda **diariamente às 12:37 UTC**, além de rodar automaticamente sempre que um PDF novo é enviado para `curriculo/06-certificados/`. Ele registra candidatos e prepara PR ou issue quando recomenda uma substituição.
2. **No computador local (Tarefa agendada do Windows):** Execute uma vez no PowerShell `powershell -ExecutionPolicy Bypass -File .\automation\install-certificate-task.ps1`. A tarefa verifica a pasta `curriculo/06-certificados/` a cada 30 minutos e no login e envia somente PDFs novos ao repositório.
3. **Manualmente a qualquer momento:** Rode `npm run content:automate && npm run check`.
