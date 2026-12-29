# 05 · Metas de desempenho

> Os números abaixo são **limites de projeto**, não resultados. Quadros por segundo já foram medidos em um iPhone, em um teste de 30 segundos. Memória, calor e o teste de 10 minutos ainda não foram medidos.

## O que o jogador deve sentir

1. O jogo responde ao comando na hora.
2. O ritmo é constante: 30 quadros estáveis são melhores que 60 que oscilam.
3. Nada trava ao virar a esquina.
4. O celular não esquenta a ponto de parar em 20 minutos.

## Três níveis de qualidade

O jogo escolhe um nível no primeiro uso, por um teste curto, e o jogador pode mudar.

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

O diretor testou as regiões no iPhone e aprovou a etapa em 29/12/2026. Os números desse teste **não foram informados**, por isso não entram na tabela.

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

**Ainda falta:** o teste de 10 minutos, memória, calor, os níveis Essencial e Equilibrado no iPhone, um Android intermediário e um computador comum.
