# Privacidade — MEI no Azul — Saúde financeira e fiscal do MEI em um lugar só

- **Telemetria de terceiros: nenhuma.** Sem analytics, pixel ou fonte
  externa rastreável na demonstração.
- **Dado local fica local.** O que a interface guarda no navegador
  (localStorage/IndexedDB, quando usa) serve só ao funcionamento no
  próprio dispositivo, com expiração e caminho de apagar/exportar na
  própria interface quando há dado do usuário.
- **Minimização:** só o campo necessário à tarefa; nada de CPF, senha
  ou dado sensível em log, URL ou armazenamento em claro.
- **Base legal e finalidade:** execução da tarefa pedida pelo usuário;
  nenhum compartilhamento com terceiros além do serviço que o próprio
  usuário configurar explicitamente.
- **Direitos:** apagar os dados locais do navegador encerra o
  tratamento local; dúvidas pelo canal do SECURITY.md.

## Registro de tratamento (LGPD, ESP-13)
- Finalidade: executar a tarefa pedida pelo usuário neste produto.
- Base legal: execução de contrato/legítimo interesse conforme o uso;
  dado sensível só com base legal específica declarada na interface.
- Retenção: dado local expira/apaga pelo próprio usuário; sem cópia
  em servidor além do que o serviço configurado por ele exigir.
- Direitos: acesso, correção, exportação e eliminação pelo canal do
  SECURITY.md; encarregado/DPO responde por esse canal.
- IA Aplicada: quando houver modelo/IA, a interface declara uso,
  limites e revisão humana para decisão sobre pessoa.

## Retenção por finalidade e relatório de impacto (29/12/2026, A190 e A192)

Aqui há dado pessoal e financeiro de verdade, e o prazo é por finalidade.
Conta e perfil: enquanto a conta existir, para operar o painel. Lançamentos,
DAS, dívidas e checklist: enquanto a conta existir, porque são o histórico
que a pessoa MEI consulta mês a mês. Sessão: expira em 1 hora, com renovação
perto do vencimento. Tentativas de login: só o necessário para o bloqueio
temporário, sem virar histórico permanente de acesso. Auditoria de ações:
para a própria pessoa conferir o que foi feito na conta dela. Encerrada a
conta, o término do tratamento é registrado e a eliminação alcança banco,
cópias e backups no ciclo de backup seguinte; conservação posterior só nas
hipóteses do artigo 16 da LGPD com fundamento nomeado, como obrigação legal
ou fiscal de quem opera a instância, nunca por conveniência.
Relatório de impacto (artigos 5, XVII, e 38), operação de risco nomeada:
tratamento de dados financeiros e fiscais de MEI em painel com conta.
Tipos de dados: identificação da conta, perfil do negócio, faturamento,
despesas, DAS, dívidas e checklist. Coleta: direta da pessoa usuária, sem
fonte externa de dados sobre ela. Segurança: senha com hash forte, sessão
com token guardado por hash, CSRF nas mutações, isolamento por conta provado
com duas contas em 29/12/2026, bloqueio por tentativas e segredo fora do
código. Riscos e mitigação: vazamento financeiro, mitigado por minimização
e isolamento; acesso indevido à conta alheia, mitigado por autorização em
nível de objeto em toda rota; decisão automatizada sobre a pessoa, que não
existe, pois a nota de saúde é cálculo exibido a ela, sem efeito jurídico.
Revisão deste relatório a cada mudança de finalidade ou de coleta.
