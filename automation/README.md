# Atualização de projetos e certificados

O site e o currículo usam a seleção aprovada nos catálogos. O site exibe quatro cases, até nove projetos no total e a seleção de certificados. O currículo reaproveita os quatro cases e tem uma seleção própria de certificados. Use os campos de ordem editorial no catálogo para ajustar a apresentação.

## Como entram conteúdos novos

- **Projetos:** publique um repositório na conta GitHub do portfólio. O GitHub Actions verifica os repositórios públicos diariamente às 12h37 UTC (9h37 em Brasília), além de permitir rodar manualmente. Para concorrer aos destaques, apresente no README problema, dados, método, validação, resultado e instruções de execução em seções claras.
- **Certificados:** copie um PDF autorizado para publicação diretamente para a pasta `curriculo/06-certificados/` ou envie-o a essa pasta no GitHub. O repositório é público. Confira se o documento contém apenas informações que você deseja compartilhar. A tarefa do Windows verifica a pasta no login e a cada 30 minutos enquanto você estiver conectada, envia somente PDFs novos e aguarda quando houver outras alterações locais. O processamento começa quando o push chega a `master`.
- **Análise:** o workflow atualiza as evidências e a fila do painel profissional. Uma troca precisa melhorar a seleção no mesmo pilar profissional. O PR terá a proposta, o motivo, o PDF atualizado quando necessário e a validação. Caso o GitHub bloqueie a criação de PR pela automação, a issue inclui um link para comparar a branch da proposta; nessa tela, abra o PR para revisar e aprovar.
- **Aviso:** acompanhe PRs e issues do repositório pelo GitHub. A primeira proposta identifica a conta proprietária. O PR aberto é atualizado pelo mesmo workflow; os destaques mudam quando o PR é integrado a `master`.

## Tarefa local e diagnóstico

No Windows, execute `automation/install-certificate-task.ps1` para instalar ou atualizar a tarefa `PortfolioDudsCertificateIngestion`. Ela usa a sessão do usuário para enviar ao GitHub com a autenticação do Git já configurada. O log fica em `automation/certificate-watch.log`. Se o remoto avançar após um erro de envio, sincronize o commit local de certificados com `master` antes da próxima rodada.

Use `npm run content:sync` para consultar as fontes, atualizar os catálogos e sincronizar o texto do currículo. Para simular recomendações, rode `npm run curate:content -- --dry-run`. Use `npm run check` antes de enviar alterações editoriais e confira as ações do GitHub para acompanhar a publicação.
