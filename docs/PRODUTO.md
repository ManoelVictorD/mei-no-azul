# Produto — MEI no Azul — Saúde financeira e fiscal do MEI em um lugar só

Saúde financeira e fiscal do MEI em um lugar só — DAS, dívidas, teto do Simples e caixa, com alertas.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## ESP-01 Produto: práticas vigentes (passada de 26/12/2026)

Registro de produto sem número inventado: hipótese aparece como hipótese, sem amostra, usuário ou métrica afirmada. Medição é local quando existir, sem telemetria de terceiros.

### Feature toggles com ciclo de vida

Fonte: Hodgson e Fowler, Feature Toggles. Todo toggle admitido tem tipo, dono, prazo ou condição de remoção e teste nos dois estados; experimento só liga com hipótese e métrica de guarda registradas antes.

| Toggle | Tipo | Dono | Remoção | Teste nos dois estados |
|---|---|---|---|---|
| SEED_DEMO popula conta de demonstração | experimento | mantenedor | remover quando a demonstração tiver caminho próprio sem dado semeado | ligado só em demonstração e desligado em uso real, teste nos dois estados |
| valores fiscais editáveis no perfil | ops | mantenedor | sem remoção, é ajuste anual do DAS revisado a cada janeiro | valor padrão de 2026 e valor editado testados |

### Árvore de oportunidade e solução (OST)

North Star (definição registrada, sem telemetria afirmada): meses do MEI fechados com saúde vista num lugar só, DAS, dívidas, teto e caixa com alerta antes de virar exclusão ou dívida ativa. Definição registrada sem telemetria coletada hoje; medição local, sem inventar dado.

Oportunidades a partir da dor real:
- DAS, dívida, teto e caixa vivem espalhados e ninguém vê o conjunto
- teto do Simples estoura sem aviso ao longo do ano
- caixa do mês fecha negativo sem a pessoa perceber
- dívida cresce em silêncio até virar dívida ativa

Soluções comparadas:

| Solução | Decisão | Motivo |
|---|---|---|
| painel de saúde com semáforo por área e alertas | adotada | junta o que estava espalhado e avisa antes do rombo |
| consultar portal do governo com login da pessoa | descartada | exige gov.br e não há API pública, honestidade declarada |
| só o DAS do ano, sem o resto da saúde | descartada | é o escopo do das-mei, aqui a promessa é a saúde completa |
| contabilidade completa com emissão fiscal | descartada | foge da dor de enxergar e vira outro produto |

Hipótese e teste de suposição com limiar antes de construir: semáforo por área com alerta de teto faz o MEI agir antes de estourar. Teste: ano fictício com faturamento subindo; limiar hipotético de identificar a área em risco e o próximo passo sem abrir planilha. Sem amostra coletada.

### Kano (hipótese, sem amostra)

Classificação hipotética nas classes obrigatória, desempenho, atrativa, indiferente e reversa, sem questionário aplicado e sem coeficiente inventado. Regra de decisão: obrigatória incompleta reprova lançamento; indiferente e reversa só permanecem ou são recusadas com a justificativa registrada.

| Funcionalidade | Classe Kano | Justificativa |
|---|---|---|
| não consultar portal do governo nem pedir login gov.br | obrigatória | honestidade declarada e fronteira de confiança |
| alerta de DAS vencendo e de teto se aproximando | obrigatória | avisar antes é a promessa central |
| nota geral de saúde com semáforo por área | desempenho | quanto mais claro o conjunto, mais cedo a ação |
| importação de CSV com linha inválida reportada sem quebrar o resto | desempenho | menos digitação, mais mês fechado |
| checklist de regularização passo a passo | atrativa | transforma alerta em caminho sem a pessoa pedir |
| evolução mês a mês com linha do teto | atrativa | mostra a tendência antes do estouro |
| tema visual do painel | indiferente | não muda a saúde; justificativa registrada |
| exportar gráfico em imagem | indiferente | compartilhar ajuda pouco; mantida só se custo baixo |
| pagar o DAS pela pessoa dentro do app | reversa | dinheiro e credencial fora do escopo; recusada |
| prometer que o valor dispensa conferir no Portal do Simples | reversa | valor oficial sai no portal; recusada |

### CD3: custo de atraso dividido pela duração

Custo de atraso por semana em ordem de grandeza declarada como estimativa de produto, unidade relativa de 1 a 10, sem dado financeiro medido. Duração até resultado utilizável em semanas. Fila ordenada da maior para a menor razão; dependência obrigatória e item de data fixa não são substituídos pela razão.

| Item candidato | Custo de atraso por semana (estimativa) | Duração até utilizável (semanas) | CD3 |
|---|---:|---:|---:|
| alerta de teto com projeção do mês do estouro pelo ritmo atual | 9 | 1 | 9,00 |
| importação guiada de extrato com conferência de linha inválida | 8 | 2 | 4,00 |
| plano de quitação de dívida com ordem sugerida e conta aberta | 6 | 2 | 3,00 |
| fechamento do mês em uma tela com próximo passo | 6 | 3 | 2,00 |
| relatório mensal pronto para levar ao contador | 4 | 2 | 2,00 |

### Pré-mortem

Premissa: daqui a um ano o produto fracassou de forma espetacular e pública. Causas plausíveis específicas, cada uma convertida em mitigação, sinal de alerta precoce ou decisão registrada, com dono:

- Causa: valor fiscal muda em janeiro e o painel segue com o antigo. Resposta: mitigação: valores editáveis no perfil com fonte no código; dono: mantenedor.
- Causa: pessoa trata o painel como fonte oficial e não confere no portal. Resposta: mitigação: aviso de conferir no Portal do Simples junto dos valores; dono: mantenedor.
- Causa: importação de CSV bagunçada contamina o mês. Resposta: sinal precoce: linha inválida reportada sem quebrar o resto; decisão: conferência antes de gravar; dono: mantenedor.
- Causa: nota de saúde vira número mágico sem explicação. Resposta: mitigação: semáforo por área ao lado da nota geral; dono: mantenedor.
- Causa: dado financeiro vaza do aparelho ou da conta. Resposta: mitigação: privacidade declarada e nenhum portal consultado; dono: mantenedor.

### Mapeamento de suposições

Cada crença classificada em desejabilidade, viabilidade ou factibilidade e posicionada por importância e evidência observável. O quadrante importante e sem evidência é testado primeiro; opinião sem observação conta como ausência de evidência.

| Suposição | Tipo | Importância | Evidência | Teste do quadrante importante sem evidência | Decisão registrada |
|---|---|---|---|---|---|
| MEI quer ver a saúde junta em vez de abrir quatro lugares | desejabilidade | alta | baixa | ano fictício no painel e observação da primeira área olhada | perseverar se o semáforo orientar; pivotar a tela inicial se não orientar |
| lançamento manual e CSV bastam para manter o mês atual | viabilidade | alta | média | fechar mês fictício só com importação e ajuste | simplificar a importação onde travar |
| valores fiscais anuais são atualizáveis sem quebrar o histórico | factibilidade | média | média | trocar o valor do perfil e conferir meses passados | pivotar o modelo se o histórico mudar junto |
| alerta de teto muda comportamento antes do estouro | desejabilidade | alta | baixa | cenário fictício cruzando os limiares de alerta | ajustar limiar e texto se o alerta for ignorado no teste |
| checklist de regularização é executável sem contador ao lado | viabilidade | média | baixa | seguir o checklist com caso fictício endividado | reescrever o passo onde travar |
| nota geral resume sem esconder a área crítica | factibilidade | média | média | casos fictícios com uma área crítica e resto verde | rebaixar a nota se ela esconder o crítico |

### Mapa de impacto

Objetivo mensurável no centro, atores que podem ajudar ou bloquear, impacto como mudança de comportamento observável, entregável ligado a impacto nomeado e suposição testável, sem entrega órfã. Fonte: Gojko Adzic, Impact Mapping. Replanejamento registrado quando o impacto for atingido ou a entrega não mover o comportamento.

Objetivo: meses do MEI fechados com saúde vista num lugar só, DAS, dívidas, teto e caixa com alerta antes de virar exclusão ou dívida ativa.

| Ator | Impacto (comportamento observável) | Entregável | Suposição testável |
|---|---|---|---|
| MEI dono do negócio | age no DAS e no teto antes do vencimento e do estouro | alertas com próximo passo | o cenário fictício dispara ação antes do limite |
| contador do MEI | recebe o mês fechado e o relatório pronto | relatório mensal exportável | o relatório responde sem pedir planilha de novo |
| mantenedor | atualiza valor fiscal anual com fonte registrada | valores editáveis com fonte no código | a virada de ano é ajuste curto e conferido |
| MEI endividado | segue o checklist de regularização na ordem | checklist passo a passo | o caso fictício fecha os passos sem travar |

## ESP-01 Produto: teste de porta falsa e sensibilidade de preço de Van Westendorp (passada de 29/12/2026)

Registro de produto sem número inventado: hipótese aparece como hipótese, sem exposição feita, sem amostra coletada e sem demanda, clique ou preço afirmado como fato. As duas práticas desta passada completam as nove do catálogo ESP-01 neste repo.

### Teste de porta falsa

Candidata ainda sem demanda provada: lembrete fora do painel antes do vencimento do DAS no dia 20 e ao se aproximar do teto do Simples, para quem só abre o aplicativo quando o problema já apareceu. Ponto de entrada real no painel de saúde, junto aos alertas de DAS vencendo, teto se aproximando e caixa negativo, sugerindo disponibilidade sem cobrar por algo inexistente. Fonte: Testing Business Ideas, seção 2.5 Fake Door.

- Hipótese declarada antes da exposição: o MEI que viu o semáforo quer ser avisado fora do painel antes do vencimento e do estouro do teto, e não descobrir na exclusão do Simples ou na dívida ativa.
- Limiar de decisão definido antes da exposição: construir só se, na janela registrada, os pedidos de aviso forem a maioria dos cliques e houver pedidos dos dois tipos de alerta, DAS e teto; expostos, cliques e pedidos anotados antes de decidir, sem dado fiscal digitado sair do aparelho para a porta.
- Clique leva a aviso honesto de que ainda não existe, com pedido de aviso opcional, sem cobrança e sem coleta além do pedido.
- Registro do resultado: hipótese, limiar, expostos, cliques e pedidos anotados nesta seção ao fim da janela; sem exposição feita até 29/12/2026, nenhum número é afirmado e a decisão fica pendente da janela.
- Retirada do artefato: a porta sai do ar ao fim da janela do teste, construída ou não a candidata, sem manter promessa no lugar onde a necessidade aparece.

### Sensibilidade de preço de Van Westendorp

Decisão de preço ainda sem faixa provada. Conceito precificado declarado antes da coleta: versão do MEI no Azul com lembretes fora do painel e sincronização entre os aparelhos do próprio MEI, mantendo DAS, dívidas, teto e caixa num lugar só. Unidade de cobrança declarada: reais por mês, por MEI. Perfil e tamanho da amostra: MEI que hoje espalha DAS, extrato e planilha e só percebe o rombo quando ele vira exclusão ou dívida; amostra alvo declarada como estimativa de coleta: 40 respondentes desse perfil, sem amostra coletada até 29/12/2026. Fonte: CRAN, pacote pricesensitivitymeter, Van Westendorp Price Sensitivity Meter Analysis.

Quatro perguntas abertas, nesta ordem, sem valor sugerido na pergunta:
1. Barato demais a ponto de duvidar da qualidade: abaixo de que valor mensal você duvidaria que vencimento do DAS, teto do Simples e alertas são conferidos com os valores do seu perfil?
2. Barato: a partir de que valor a versão pareceria barata diante de enxergar o rombo antes da exclusão do Simples?
3. Caro: a partir de que valor ela começaria a parecer cara para um MEI que hoje resolve no Portal do Simples e na planilha?
4. Caro demais para considerar: acima de que valor você nem cogitaria pagar e voltaria a descobrir DAS atrasado e teto estourado só no susto?

- Respostas fora da ordem crescente entre as quatro perguntas são contadas como inválidas, registradas com a contagem e excluídas das curvas por critério declarado antes da coleta, sem correção silenciosa do valor respondido.
- Leitura: curvas acumuladas das quatro respostas sobre a mesma escala de preço; faixa aceitável entre o ponto de barateza marginal e o ponto de encarecimento marginal; ponto de indiferença e ponto ótimo lidos só como referência de percepção, nunca como demanda provada.
- Decisão final cruzada com custo de manter o conceito, margem necessária e teste real de compra antes de qualquer preço virar oferta; percepção de preço sozinha não autoriza cobrar.
- Registro do resultado: conceito, unidade, perfil, tamanho da amostra, respostas inválidas, curvas, os quatro pontos e a decisão tomada anotados nesta seção quando a coleta rodar; sem coleta feita até 29/12/2026, nenhuma faixa é afirmada.

## ESP-01 Produto: análise conjunta, MoSCoW, RICE, OKR e mapeamento de histórias (passada de 02/01/2027)

### Análise conjunta de escolha

Desenho de análise conjunta (conjoint analysis) deste produto, com atributos e níveis para a escolha do MEI que espalha DAS, extrato e planilha: visão entregue (só DAS do mês, DAS, dívidas e teto do Simples, DAS, dívidas, teto e caixa com alerta), lembrete (nenhum, dentro do painel, fora do painel no aparelho), aparelhos (um aparelho, sincronização entre os aparelhos do próprio MEI), preço por MEI e por mês (três faixas em reais, da gratuita local à sincronizada com lembrete externo). Tarefas com três pacotes completos e a opção de continuar na planilha e no extrato, que é a alternativa real de quem só percebe o rombo na exclusão. A utilidade parcial diz se alerta de teto vale mais que sincronização, e em que faixa o lembrete fora do painel sustenta preço. Nenhuma coleta feita até aqui: desenho registrado antes de perguntar preço solto. Fonte do método: Green e Srinivasan, Conjoint Analysis in Consumer Research. Nenhum número de preferência é afirmado antes da coleta: atributo, nível e tarefa ficam declarados para a utilidade parcial nascer da escolha, e não de opinião sobre item solto.

### Priorização MoSCoW por prazo fixo

Prazo fixo que manda nesta priorização: ano fiscal de 2027 com DAS mensal, teto do Simples vigiado mês a mês e valores fiscais editáveis revisados a cada janeiro. Fonte do método: Clegg e Barker, MoSCoW prioritisation do método DSDM. Com data que não anda, a pergunta deixa de ser o que é bom e passa a ser o que precisa existir quando o prazo chegar.

Must have, sem o que o prazo chega e o produto falha: DAS, dívidas, teto e caixa num lugar só, com alerta antes de o rombo virar exclusão ou dívida, e valores fiscais editáveis no perfil.
Should have, importante e esperado, mas o prazo não quebra sem ele: histórico dos meses fechados mostrando em que mês o caixa apertou e quanto faltava para o teto.
Could have, entra se sobrar fôlego depois do Must e do Should provados: lembrete fora do painel e sincronização entre os aparelhos do próprio MEI, mantendo o dado com ele.
Won't have neste ciclo, fora por decisão registrada e não por esquecimento: emissão de nota, contabilidade completa e crédito para cobrir DAS atrasado, porque enxergar a saúde fiscal não é virar contador nem banco.

### Pontuação RICE

Pontuação RICE das iniciativas reais deste produto, na fórmula Reach vezes Impact vezes Confidence dividido por Effort. Reach é alcance estimado por trimestre, Impact segue a escala de 0,25 a 3, Confidence é percentual de confiança na estimativa e Effort é semanas-pessoa. Todos os números são estimativa de planejamento declarada para ordenar o trabalho, nunca métrica de usuário coletada, porque nenhuma telemetria de uso existe hoje neste produto. Fonte do método: Intercom, RICE scoring model.

| Iniciativa | Reach | Impact | Confidence | Effort | RICE | Leitura |
|---|---|---|---|---|---|---|
| lembrete do DAS fora do painel, no aparelho | 900 | 2 | 90% | 1 | 1620 | DAS esquecido vira dívida com multa por puro esquecimento de data |
| alerta de aproximação do teto com projeção do mês | 800 | 3 | 80% | 2 | 960 | estourar o teto sem ver é o rombo que o MEI só descobre na exclusão |
| fechamento do mês com caixa, DAS pago e distância do teto | 600 | 1 | 90% | 1 | 540 | mês fechado com número junto separa susto de tendência |
| exportação do ano para levar ao contador | 500 | 1 | 80% | 2 | 200 | contador recebe o ano organizado em vez de extrato solto |
| simulação de desenquadramento com o custo do mês seguinte | 450 | 2 | 60% | 3 | 180 | sair do MEI sem simular troca um problema conhecido por outro maior |

Ordenação resultante: 1º lembrete do DAS fora do painel, no aparelho (1620); 2º alerta de aproximação do teto com projeção do mês (960); 3º fechamento do mês com caixa, DAS pago e distância do teto (540); 4º exportação do ano para levar ao contador (200); 5º simulação de desenquadramento com o custo do mês seguinte (180). Limiar de corte deste ciclo: RICE de pelo menos 370; acima dele a iniciativa entra na fila do ciclo, abaixo espera a próxima rodada de pontuação, sem entrar por entusiasmo informal. Recalcular qualquer número pede registro nesta seção com motivo, para a ordenação não mudar em silêncio.

### OKR do ciclo

Objetivo: MEI enxergando DAS, dívida, teto e caixa antes de o problema virar exclusão, com o número certo no mês certo.
Resultados-chave: (1) linha de base hoje, painel com DAS, dívidas, teto e caixa entregue, sem alerta de aproximação do teto com projeção; meta, alerta entregue com a conta aberta e teste cobrindo o mês do estouro. (2) linha de base hoje, nenhum lembrete fora do painel; meta, lembrete no aparelho funcionando sem dado fiscal saindo dele, provado por teste. (3) linha de base hoje, zero iniciativas acima do corte RICE entregues; meta, as três primeiras da ordenação entregues com CI verde e valores fiscais editáveis mantidos.
Nenhum KR promete MEI adimplente ou exclusão evitada: sem coleta, mede-se alerta entregue e dado guardado com o dono. Fonte do método: Doerr, Measure What Matters, sobre objetivos e resultados-chave.

### Mapeamento de histórias do usuário

Mapa de histórias (story mapping) deste produto, lido da esquerda para a direita na ordem em que a pessoa vive a tarefa. Espinha dorsal, as atividades em sequência: vender no mês e lançar o caixa, conferir o DAS e as dívidas, vigiar a distância do teto, fechar o mês sabendo o que sobrou e decidir o preço do mês seguinte. Fonte do método: Patton, User Story Mapping.

Esqueleto andante, a primeira fatia horizontal que atravessa a espinha inteira e já entrega valor de ponta a ponta: painel do mês com DAS, dívidas, teto e caixa juntos, porque é a menor visão que já mostra o rombo antes dele virar exclusão.
Fatias seguintes, em ordem de liberação e sempre cortando a espinha inteira em vez de aprofundar um ponto só: a fatia seguinte fecha o mês com histórico e alerta de aproximação do teto; depois vêm lembrete fora do painel e exportação para o contador, que trabalham sobre meses já fechados. História nova entra no mapa na atividade certa antes de entrar na fila, para nenhuma funcionalidade nascer fora da jornada de quem usa.
