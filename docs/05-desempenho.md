# 05 · Metas de desempenho

> Os números abaixo são **limites de projeto**, não resultados. A etapa 2 mediu desenho e tamanho; quadros por segundo e memória em aparelhos reais ainda não foram medidos.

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

Etapa 2: máximos em uma volta de carro no quarteirão (40 s), medidos a cada 1,5 s. Tamanho total: 11,7 MB sem compactar (o jogo baixa menos, porque carrega só um renderizador). O nível Essencial está perto do limite de triângulos: a etapa 3 precisa economizar antes de acrescentar. **Não medidos:** quadros por segundo, memória, calor, tempo de carregamento em rede real.
