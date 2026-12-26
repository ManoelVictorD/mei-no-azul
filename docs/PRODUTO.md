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
