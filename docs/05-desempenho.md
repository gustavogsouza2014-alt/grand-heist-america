# 05 · Metas de desempenho

> Os números abaixo são **limites de projeto**, não resultados. Quadros por segundo já foram medidos em um iPhone (30 e 60 segundos) e em um computador (60 segundos). Memória, calor e o teste de 10 minutos ainda não foram medidos.

## O que o jogador deve sentir

1. O jogo responde ao comando na hora.
2. O ritmo é constante: 30 quadros estáveis são melhores que 60 que oscilam.
3. Nada trava ao virar a esquina.
4. O celular não esquenta a ponto de parar em 20 minutos.

## Três níveis de qualidade

O jogo escolhe um nível por um teste curto a cada abertura e antes de cada "Teste de desempenho", e o jogador pode mudar. A meta é do aparelho, não do nível: 30 quadros no celular e 60 no computador.

| | Essencial | Equilibrado | Cinema |
|---|---|---|---|
| Pensado para | Celular intermediário de uns 4 anos | Celular recente, notebook comum | Computador com placa de vídeo |
| **Quadros por segundo** | **30 estáveis** | **30 no celular, 60 no notebook** | **60 estáveis** |
| Resolução interna | 60 a 85% | 75 a 100% | 100% |
| Chamadas de desenho | até 150 | até 350 | até 800 |
| Triângulos na tela | até 250 mil | até 700 mil | até 2 milhões |
| Memória de vídeo | até 150 MB | até 300 MB | até 700 MB |
| Memória total da aba | até 450 MB | até 800 MB | até 1,5 GB |
| Pedestres próximos | 12 | 25 | 45 |
| Carros próximos | 8 | 16 | 28 |
| Sombras | 1 faixa, 1024 px | 2 faixas, 1024 px | 3 faixas, 2048 px |
| Visão detalhada | 180 m | 300 m | 500 m |
| Reflexos na chuva | Imagem fixa | Imagem fixa por região | Na tela |

Chamadas e triângulos **incluem** as sombras. A dificuldade não muda entre níveis: polícia e inimigos de missão são sempre em mesmo número. Só a multidão varia.

## Orçamento por quadro

Máximo no processador, em milissegundos:

| Tarefa | A 30 quadros (33,3 ms) | A 60 quadros (16,7 ms) |
|---|---|---|
| Física | 4 | 2 |
| Inteligência | 3 | 1,5 |
| Regras, som e interface | 2 | 1 |
| Animação | 3 | 1,5 |
| Preparar o desenho | 6 | 4 |
| **Total** | **18** | **10** |

Placa de vídeo: até 24 ms a 30 quadros e 13 ms a 60. A folga absorve calor, coleta de memória e carregamento.

## Estabilidade

| Medida, em 10 minutos de jogo | Limite |
|---|---|
| 95% dos quadros abaixo de | 36 ms (a 30) / 19 ms (a 60) |
| Travadas acima de 100 ms | no máximo 2, e nenhuma dirigindo |
| Resposta ao comando | até 100 ms |
| Crescimento de memória após dar três voltas no mapa | até 5% |

## Carregamento

Considerando conexão de 20 Mbps:

| Momento | Baixado | Tempo |
|---|---|---|
| Menu aparece | até 3 MB | até 3 s |
| Começar a jogar | até 15 MB no total | até 12 s |
| Trocar de protagonista | – | até 2 s |
| Bloco novo pronto | – | até 1,5 s |
| Voltar ao ponto de retorno | – | até 3 s |

### Tamanho total: até 110 MB

O jogador baixa só o que usa.

| Conteúdo | Limite |
|---|---|
| Programa e física | 7 MB |
| Personagens e animações | 14 MB |
| Veículos | 10 MB |
| Cidade e texturas | 26 MB |
| Vozes (cerca de 40 min) | 15 MB |
| Música e rádios (cerca de 40 min) | 30 MB |
| Efeitos sonoros | 8 MB |
| **Total** | **110 MB** |

## Limites por peça

| Peça | Triângulos (perto / meio / longe) | Textura no celular |
|---|---|---|
| Marcus e Elena | 18 mil / 7 mil / 1,5 mil | 1024 |
| Personagem importante | 14 mil / 5 mil / 1 mil | 1024 |
| Pedestre | 5 mil / 1,8 mil / 400 | 512 compartilhada |
| Veículo do jogador | 25 mil / 8 mil / 1 mil | 1024 |
| Veículo do trânsito | 10 mil / 3 mil / 500 | 512 compartilhada |
| Prédio | 6 mil / 1,5 mil / 100 | conjunto da região |

No nível Essencial, só protagonista e carro em uso aparecem na versão "perto"; os demais começam na "meio".

## Quando apertar

O jogo reduz nesta ordem, devagar e com margem para não oscilar:

1. Resolução interna
2. Efeitos de imagem
3. Alcance das sombras
4. Multidão distante
5. Visão detalhada

Nunca reduz: física do jogador, inimigos de missão, legendas ou resposta aos comandos.

## Como medir

**Percurso padrão**, sempre igual e com a mesma semente: 2 min a pé, 5 min dirigindo por todas as regiões, 2 min de perseguição com Sinal 4 e 1 min parado sob chuva. Enquanto o mapa não existir, usa-se a parte disponível.

| Onde | O que vale |
|---|---|
| Teste automático no GitHub | Tamanho, chamadas, triângulos, memória, erros. **Reprova a mudança** se passar do limite |
| Ambiente do Claude | O mesmo. **Não serve para medir quadros por segundo**: não tem placa de vídeo real |
| Celulares e computador do diretor | Quadros por segundo, calor, toque, som |

Aparelhos mínimos para a medição real: um Android intermediário, um iPhone e um computador comum. O modo `#debug` mostra um relatório que pode ser copiado e enviado.

## Regra das etapas

Uma etapa só termina quando:

- o percurso padrão respeita os limites do nível Essencial;
- o resultado foi anotado abaixo, com aparelho e data;
- o que não pôde ser medido está escrito como **não medido**.

### Histórico

| Data | Etapa | Aparelho | Nível | Quadros (média / 95%) | Chamadas | Observação |
|---|---|---|---|---|---|---|
| 29/12/2026 | 2 | Ambiente do Claude, sem placa de vídeo | Essencial | não medido | 119 | 245 mil triângulos, a 2% do limite |
| 29/12/2026 | 2 | O mesmo | Equilibrado | não medido | 164 | 457 mil triângulos |
| 29/12/2026 | 2 | O mesmo | Cinema | não medido | 172 | 514 mil triângulos |
| 29/12/2026 | 2, correção | O mesmo | Essencial | não medido | 120 | 246 mil triângulos |
| 29/12/2026 | 2, correção | O mesmo | Equilibrado | não medido | 166 | 458 mil triângulos |
| 29/12/2026 | 2, correção | O mesmo | Cinema | não medido | 175 | 517 mil triângulos |
| 29/12/2026 | 2, caça aos defeitos | O mesmo | Essencial | não medido | 120 | 244 mil triângulos |
| 29/12/2026 | 2, caça aos defeitos | O mesmo | Equilibrado | não medido | 165 | 456 mil triângulos |
| 29/12/2026 | 2, caça aos defeitos | O mesmo | Cinema | não medido | 174 | 516 mil triângulos |
| 29/12/2026 | 2, aprovada | **iPhone, iOS 18.7, aplicativo do Claude** | Cinema | **30,0 / 34,0 ms** | 175 | 503 mil triângulos; teste de 30 s |
| 29/12/2026 | 3, Manhattan | Ambiente do Claude, sem placa de vídeo | Essencial | não medido | 146 | 245 a 247 mil triângulos, a 1% do limite |
| 29/12/2026 | 3, Manhattan | O mesmo | Equilibrado | não medido | 193 | 488 mil triângulos |
| 29/12/2026 | 3, Manhattan | O mesmo | Cinema | não medido | 207 | 510 mil triângulos |
| 29/12/2026 | 3, mundo completo | Ambiente do Claude, sem placa de vídeo | Essencial | não medido | 147 | até 232 mil triângulos |
| 29/12/2026 | 3, mundo completo | O mesmo | Equilibrado | não medido | 197 | até 488 mil triângulos |
| 29/12/2026 | 3, mundo completo | O mesmo | Cinema | não medido | 211 | até 511 mil triângulos |
| 29/12/2026 | 3, aprovada | **iPhone, iOS 18.7, aplicativo do Claude** | Essencial | **30,0 / 34,0 ms** | 146 | 234 mil triângulos; Manhattan, 60 s |
| 29/12/2026 | 3, aprovada | **Computador com Windows, Edge** | Cinema | **42,3 / 33,5 ms** | 217 | 513 mil triângulos; Manhattan, 60 s |
| 29/12/2026 | 3, desempenho | Ambiente do Claude, sem placa de vídeo | Essencial | não medido | 118 | até 199 mil triângulos |
| 29/12/2026 | 3, desempenho | O mesmo | Equilibrado | não medido | 172 | até 404 mil triângulos |
| 29/12/2026 | 3, desempenho | O mesmo | Cinema | não medido | 180 | até 430 mil triângulos |
| 30/12/2026 | 3, desempenho aprovado | **iPhone** | Cinema (automático) | **56,9 / 22,0 ms** | 204 | 444 mil triângulos; Manhattan, 60 s; 1 travada |
| 30/12/2026 | 3, desempenho aprovado | **Computador com Windows, Edge, Intel Iris Xe** | Essencial (automático) | **60,0 / 16,8 ms** | 118 | 202 mil triângulos; Manhattan, 60 s |

No ambiente do Claude, etapa 2: máximos em uma volta de carro no quarteirão (40 s), medidos a cada 1,5 s. Tamanho total: 11,7 MB sem compactar (o jogo baixa menos, porque carrega só um renderizador). O nível Essencial está perto do limite de triângulos: a etapa 3 precisa economizar antes de acrescentar. **Não medidos:** memória, calor, tempo de carregamento em rede real.

### Etapa 3, região 1: Manhattan

Os números da tabela são os máximos da mesma volta de carro da etapa 2. Em 12 pontos espalhados pela ilha, os máximos foram menores: 122, 161 e 178 chamadas (Essencial, Equilibrado e Cinema).

- **Carregamento:** em um passeio automático de carro pela ilha, só no processador deste ambiente, o trabalho por quadro teve mediana de 0,9 ms, 99% abaixo de 6,5 ms e pior caso de 14,6 ms. Medido antes dos últimos cortes do nível Essencial.
- **Colisões:** volta na ilha a 60 km/h sem bater em nada e sem falta de chão. Dez batidas a 110 km/h em grades, pontes, prédios e quinas: nada foi atravessado.
- **Não medidos:** quadros por segundo, memória e calor em aparelho real. O Cinema ficou 18% acima da etapa 2 em chamadas (207 contra 175), por isso o teste no iPhone precisa ser refeito.
- O "Teste de desempenho" do menu agora dura 60 s e atravessa bairros, para medir também o carregamento.
- O Essencial está no limite de triângulos: as próximas regiões não podem somar nada a ele sem cortar antes.

### Etapa 3, regiões 2 a 5 e ligações

Medido em 25 pontos fora de Manhattan. Cada número é o maior encontrado, chamadas / triângulos:

| Região | Essencial | Equilibrado | Cinema |
|---|---|---|---|
| Brooklyn | 82 / 163 mil | 118 / 321 mil | 143 / 355 mil |
| Queens | 91 / 183 mil | 124 / 301 mil | 124 / 309 mil |
| Porto | 106 / 206 mil | 141 / 421 mil | 143 / 421 mil |
| Interior | **147** / 200 mil | 193 / 274 mil | 196 / 302 mil |
| Pontes e túnel | 87 / 114 mil | 114 / 171 mil | 114 / 171 mil |

- **O ponto mais pesado do jogo continua sendo Manhattan.** O teste de 60 s do menu passa só por ela.
- O interior, no Essencial, está a 2% do limite de chamadas. As próximas etapas precisam cortar antes de somar ali.
- **Carregamento:** sete viagens de carro entre regiões, a cerca de 60 km/h, só no processador deste ambiente: 99% dos quadros com menos de 3 ms de trabalho e pior caso de 7,5 ms. Nenhum trecho apareceu com atraso.
- **Colisões:** as sete viagens terminaram sem bater, cair ou capotar. A 110 km/h, nenhum carro atravessou mureta de ponte ou parede de túnel. Quem cai na água volta para a rua em todas as regiões.
- **Não medidos:** quadros por segundo, memória, calor e tempo de carregamento em aparelho real.

O diretor testou as regiões no iPhone e aprovou a etapa em 29/12/2026.

### Etapa 3 em aparelhos reais, comparada com as metas

"Teste de desempenho" do menu, Manhattan, 60 segundos, informado pelo diretor em 29/12/2026, **antes** da melhoria descrita na seção seguinte.

| Medida | iPhone (iOS 18.7, app do Claude) | Meta | | Computador (Windows, Edge) | Meta | |
|---|---|---|---|---|---|---|
| Nível | Essencial | – | | Cinema | – | |
| Tela e resolução interna | 743 × 390, 1,00 | – | | 1632 × 1075, 1,00 | – | |
| Quadros por segundo (média) | 30,0 | 30 | cumpre | 42,3 | 60 | **não cumpre** |
| 95% dos quadros abaixo de | 34,0 ms | 36 ms | cumpre | 33,5 ms | 19 ms | **não cumpre** |
| Travadas acima de 100 ms | 0 | 0 dirigindo | cumpre | 0 | 0 dirigindo | cumpre |
| Processador por quadro (95%) | 9,0 ms | 18 ms | cumpre | 13,8 ms | 10 ms | **não cumpre** |
| Chamadas de desenho (máximo) | 146 | 150 | no limite | 217 | 800 | cumpre |
| Triângulos (máximo) | 233.595 | 250 mil | no limite | 513.091 | 2 milhões | cumpre |
| Maior fatia de carregamento | 12,0 ms | 2,5 ms | **não cumpre** | 20,7 ms | 2,5 ms | **não cumpre** |

### Melhoria de desempenho antes da etapa 4

**Por que o iPhone ficou no Essencial.** A escolha automática não media nada: todo celular que informa menos de 8 núcleos começava no Essencial, e não existia caminho para subir. Além disso, a meta vinha do nível: em Cinema o jogo perseguia 60 quadros, então um aparelho preso em 30 pelo aplicativo seria rebaixado mesmo com folga. A regra é a mesma da etapa 2; por isso, o Cinema daquele teste provavelmente foi escolhido à mão no menu (dedução, não registro).

**Como escolhe agora.** Com a rua carregada, o jogo desenha alguns quadros em Cinema e espera a placa terminar cada um. Se couber em 68% do tempo de um quadro, fica; se não, tenta menos resolução, depois Equilibrado, depois Essencial. Se o aparelho esquentar e passar a perder quadros, o nível ainda cai sozinho. Um computador preso em 30 quadros, mas com folga, não é mais rebaixado.

**O que pesava no computador e o que mudou:**

| Causa | Correção |
|---|---|
| Quadras montadas no mesmo processo do jogo (a fatia de 20,7 ms) | Um processo separado (Web Worker) monta; se não puder ser usado, volta às fatias |
| Muita malha entregue à placa em um quadro só | Entrega dosada, cerca de 500 KB por quadro; uma malha maior que isso ainda vai inteira |
| Cores e normais em 3 bytes, que a placa precisa converter | 4 bytes, e sem coordenadas onde não há textura |
| Efeitos montados no primeiro quadro do jogo | Todos preparados durante o carregamento |
| Postes, árvores e objetos trocados de lugar em um quadro só | Troca dividida em vários quadros |
| Postes, árvores, lixeiras e caixas desenhados até atrás da câmera | Só os visíveis; os outros contam apenas para a sombra |
| Carro do jogador em 19 desenhos | 7, com a mesma aparência |
| Tijolos, pedra, asfalto e calçada em desenhos separados | Texturas empilhadas, um desenho por quadra ou setor |
| Fachadas do outro lado da quadra desenhadas sem serem vistas | Não são mais enviadas |

**Antes e depois**, no mesmo passeio, neste ambiente (sem placa de vídeo):

| Medida | Antes | Depois |
|---|---|---|
| Essencial, máximo no passeio | 138 chamadas, 240 mil triângulos | 108, 199 mil |
| Cinema, máximo no passeio | 195 chamadas, 499 mil triângulos | 174, 429 mil |
| Carregamento e organização do mundo, 95% (Cinema) | 2,9 ms | 0,5 ms |
| Maior fatia de carregamento (Cinema) | 7,1 ms | 0,6 ms |
| Efeitos montados durante o jogo | 5 | 0 |

**Folga no Essencial em todo o mapa** (maior valor encontrado): 118 chamadas de 150 e 199 mil triângulos de 250 mil. Sobram 32 chamadas e 51 mil triângulos para veículos e trânsito; antes sobravam 3 e 3 mil. Os testes automáticos agora reprovam acima de 125 chamadas ou 200 mil triângulos nos pontos do mapa.

| Região, depois | Essencial | Equilibrado | Cinema |
|---|---|---|---|
| Brooklyn | 70 / 117 mil | 107 / 258 mil | 128 / 288 mil |
| Queens | 73 / 154 mil | 104 / 259 mil | 104 / 267 mil |
| Porto | 62 / 192 mil | 93 / 371 mil | 96 / 371 mil |
| Interior | 118 / 183 mil | 160 / 241 mil | 163 / 265 mil |
| Pontes, túnel e rodovia | 97 / 159 mil | 136 / 349 mil | 137 / 356 mil |

**Aparência:** 12 fotos iguais, antes e depois, em Essencial e Cinema. No máximo 0,04% dos pontos mudou de forma visível; no Cinema, o resto da diferença é a granulação, que já muda a cada quadro. Esconder fachadas foi conferido em 240 vistas.

**Custo:** o carregamento inicial ficou mais longo (de 23 para 27 s neste ambiente, sem placa de vídeo), porque os efeitos são preparados antes. A escolha automática soma a medição dos níveis.

**Não medidos:** quadros por segundo, processador e tempo da placa nos aparelhos do diretor depois da melhoria. **Só o novo teste dirá se o computador chega a 60 e em que nível o iPhone fica.** Memória no iPhone em Cinema também não foi medida.

O relatório do teste ganhou: placa de vídeo, se o nível foi automático ou manual, meta, processador por parte (física, mundo, desenho) e tempo da placa, quando o navegador informa.

### Resultado da melhoria nos aparelhos do diretor

"Teste de desempenho" do menu, Manhattan, 60 segundos, informado e **aprovado** pelo diretor em 30/12/2026.

| Medida | iPhone: antes → depois | Meta | | Computador: antes → depois | Meta | |
|---|---|---|---|---|---|---|
| Nível, escolha automática | Essencial → **Cinema** | – | | Cinema → **Essencial** | – | |
| Quadros por segundo (média) | 30,0 → **56,9** | 30 | cumpre | 42,3 → **60,0** | 60 | cumpre |
| 95% dos quadros abaixo de | 34,0 → **22,0 ms** | 36 ms | cumpre | 33,5 → **16,8 ms** | 19 ms | cumpre |
| Travadas acima de 100 ms | 0 → **1** | 0 dirigindo | **não cumpre** | 0 → **0** | 0 dirigindo | cumpre |
| Processador por quadro (95%) | 9,0 → **4,0 ms** | 18 ms | cumpre | 13,8 → **7,5 ms** | 10 ms | cumpre |
| Placa de vídeo | não informado | 24 ms | – | **11,1 ms** | 13 ms | cumpre |
| Chamadas de desenho (máximo) | 146 → **204** | 800 (Cinema) | cumpre | 217 → **118** | 150 (Essencial) | cumpre |
| Triângulos (máximo) | 233.595 → **443.813** | 2 milhões | cumpre | 513.091 → **202.157** | 250 mil | cumpre |
| Maior fatia de carregamento | 12,0 → **6,0 ms** | 2,5 ms | **não cumpre** | 20,7 → **0,6 ms** | 2,5 ms | cumpre |

- O computador tem vídeo integrado (Intel Iris Xe). Por isso o automático ficou no Essencial: é o nível que segura 60 quadros nele. Com 11,1 ms de placa em 13, **sobra pouco** para veículos e trânsito.
- O iPhone subiu dois níveis e quase dobrou os quadros.

### A travada de mais de 100 ms no iPhone: investigação

**Não há causa provada.** O relatório daquele teste contava a travada, mas não dizia quando nem por quê, e ela não se repetiu aqui.

| Suspeita | O que foi visto | Conclusão |
|---|---|---|
| Compilar materiais no meio do passeio | Nenhum programa novo depois do primeiro quadro | Descartada |
| Criar texturas ou telas internas | Nenhuma depois do primeiro quadro | Descartada |
| Código do jogo | No máximo 10 ms em um quadro | Descartada |
| Envio de construções à placa de vídeo | Até 1,58 MB e 46 envios no mesmo quadro, por volta do segundo 28 | **Principal suspeita** |
| Troca de resolução pelo ajuste automático | Refaz as telas internas de uma vez | Possível |
| O próprio iOS (aviso, calor, outro aplicativo) | Não dá para ver de dentro do jogo | Possível |

**O que mudou:** uma malha grande agora vai sozinha para a placa, nunca junto com outras no mesmo quadro. E o "Teste de desempenho" passou a listar cada travada: o segundo em que ocorreu, o tempo do processador, quantos MB foram enviados e se a resolução trocou. Se ela voltar, o relatório aponta a causa.

### Etapa 4, quatro veículos (medido na máquina de testes, 30/12/2026)

Volta completa de carro no quarteirão, máximo por quadro. O limite do nível não mudou.

| Nível | Desenhos | Limite | Triângulos | Limite |
|---|---|---|---|---|
| Essencial | 114 | 150 | 202.319 | 250 mil |
| Equilibrado | 167 | 350 | 426.497 | 700 mil |
| Cinema | 181 | 800 | 467.036 | 2 milhões |

- **Código do jogo, dirigindo:** 0,93 ms por quadro, contra 0,73 ms antes da etapa 4.
- **Batida:** 3 a 8,5 ms no quadro em que amassa; a primeira da partida, 24,6 ms.
- **Modelos dos veículos:** 1,2 MB, de 10 MB permitidos.
- **Testes:** 77 de unidade e 59 de jogo. Com três rodando juntos, o passeio de carregamento passou do limite uma vez (13,9 ms de 12); sozinho, deu 3,4 ms.
- **Falta medir** no computador do diretor.

**No iPhone do diretor** (30/12/2026, "Teste de desempenho", Manhattan, iOS 18.7, WebGL 2, Cinema por escolha automática, resolução interna 1,25):

| Medida | Etapa 3 | Etapa 4, quatro veículos | Meta | |
|---|---|---|---|---|
| Quadros por segundo (média) | 56,9 | **59,7** | 30 | cumpre |
| 95% dos quadros abaixo de | 22,0 ms | **19,0 ms** | 36 ms | cumpre |
| Travadas acima de 100 ms | 1 | **0** | 0 dirigindo | cumpre |
| Processador por quadro (95%) | 4,0 ms | **4,0 ms** (física 1,0, mundo 1,0, desenho 2,0) | 18 ms | cumpre |
| Placa de vídeo | não informado | não informado | 24 ms | – |
| Chamadas de desenho (máximo) | 204 | **201** | 800 | cumpre |
| Triângulos (máximo) | 443.813 | **438.543** | 2 milhões | cumpre |
| Maior fatia de carregamento | 6,0 ms | **1,0 ms** | 2,5 ms | cumpre |

A travada da etapa 3 não voltou neste teste. Um teste só não prova que ela acabou. Repetir nos dois aparelhos quando os outros 8 veículos entrarem.

### Etapa 4, doze veículos (medido na máquina de testes, 30/12/2026)

Volta completa de carro no quarteirão, máximo por quadro. O limite do nível não mudou.

| Nível | Desenhos | Limite | Triângulos | Limite |
|---|---|---|---|---|
| Essencial | 121 | 150 | 203.386 | 250 mil |
| Equilibrado | 176 | 350 | 440.123 | 700 mil |
| Cinema | 191 | 800 | 520.746 | 2 milhões |

- **O Essencial chegou a estourar o limite** quando os 12 entraram. Cada veículo ganhou uma terceira versão, para longe (0,9 a 2,9 mil triângulos), usada a partir de 17 m nesse nível. Um veículo amassado continua com a versão média, para o amassado não sumir.
- **Mapa inteiro, pior ponto no Essencial:** 119 desenhos e 190 mil triângulos.
- **Código do jogo, dirigindo:** 0,94 ms por quadro (0,93 com quatro veículos).
- **Modelos dos veículos:** 4,1 MB, de 10 MB permitidos.
- **Testes:** 87 de unidade e 97 de jogo. Na última bateria completa, 94 de 96 passaram. As duas falhas foram corrigidas e repetidas com sucesso: o Selm amassava 1 cm além do limite, e um teste jogava o carro em cima do navio, que agora é sólido. Um teste novo, o da queda do cais, também passou.
- **Depois da correção das motos** (rodavam ao virar o guidão em alta velocidade), a bateria inteira foi repetida: 88 de 88 de unidade e 95 de 97 de jogo. As duas falhas foram repetidas sozinhas e passaram, sem mudar código nem limite. Eram a máquina ocupada com outro trabalho: o teste do teclado passou do tempo, e o carregamento deu 20,4 ms contra 3,3 a 3,5 ms com a máquina livre (limite 12).
- **Falta medir** com os 12 veículos no iPhone e no computador do diretor.

### Primeiro teste em aparelho real

Feito pelo diretor em 29/12/2026, com o "Teste de desempenho" do menu Opções: **30 segundos** de carro no quarteirão.

| Medida | Resultado |
|---|---|
| Aparelho | iPhone, iOS 18.7, aplicativo do Claude |
| Renderizador e nível | WebGL 2, Cinema |
| Tela | 743 × 390, resolução interna 1,00 |
| Quadros por segundo (média) | 30,0 |
| 95% dos quadros abaixo de | 34,0 ms |
| Travadas acima de 100 ms | 0 |
| Processador por quadro (95%) | 7,0 ms |
| Chamadas de desenho (máximo) | 175 |
| Triângulos (máximo) | 503.378 |
| WebAssembly, WebGPU, controle, dados locais | sim |
| Captura do mouse, tela cheia | não |

**O que isso mostra**
- Ritmo estável a 30: 34,0 ms fica dentro do limite de 36 ms, sem travadas. Chamadas e triângulos cabem no nível Cinema.
- **Não atinge a meta do Cinema**, que é 60 quadros e foi pensada para computador. Para celular, a meta é 30.
- A resolução interna estava no mínimo do nível Cinema.
- O processador usou 7,0 ms de 33,3. A média exata de 30,0 pode ser um limite do aparelho ou do aplicativo, e não falta de força; a causa **não foi verificada**.
- "WebGPU: sim" diz só que o recurso existe no aparelho. O jogo rodou em WebGL 2.

**Ainda falta:** o teste de 10 minutos, memória, calor, o nível Equilibrado no iPhone e um Android intermediário.
