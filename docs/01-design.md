# 01 · Documento de design

## A ideia em uma frase

Um motorista condenado por um assalto que não cometeu e a investigadora que ajudou a condená-lo precisam roubar a verdade de volta.

**Gênero:** ação e crime em mundo aberto, terceira pessoa, um jogador.
**Onde roda:** navegador de computador e de celular, sem instalar.
**Público:** adultos. Violência sem sangue explícito, sem conteúdo sexual.
**Duração prevista:** 3 a 4 horas de história; 6 a 8 com atividades.
**Idioma:** textos, legendas e vozes em português do Brasil. Os textos ficam separados do código para permitir outros idiomas depois.

## Os quatro pilares

Toda ideia nova precisa servir a pelo menos um deles.

1. **O peso das coisas.** Carros têm massa, portas têm trinco, dinheiro ocupa espaço. A chave da história é um caminhão que freou leve demais, e o jogador precisa ter sentido essa diferença nas mãos.
2. **Dois olhares.** Marcus lê ruas e máquinas. Elena lê pessoas e sistemas. O mesmo lugar oferece caminhos diferentes a cada um.
3. **Plano e improviso.** Todo golpe pode ser preparado, e todo plano pode falhar sem encerrar a missão.
4. **Uma cidade que repara.** Testemunhas, polícia e moradores reagem ao que veem, não ao que o jogo sabe.

## O que o jogo não é

- Não é paródia: o humor vem das pessoas, não de piadas sobre os Estados Unidos.
- Não é simulador de caos: atacar civis não dá recompensa e sempre atrai polícia.
- Não tem compras com dinheiro real, sorteios pagos nem modo online.
- Não busca tamanho: um mapa menor e denso vale mais que um grande e vazio.

## O que o jogador faz

| Ciclo | Duração | Ação |
|---|---|---|
| Momento | segundos | Observar, dirigir, esconder-se, invadir, lutar, escapar |
| Missão | 12 a 18 min | Preparar, entrar, algo dá errado, sair, lidar com a consequência |
| Progresso | horas | Juntar provas, dinheiro e equipamento, que abrem planos melhores |

## Os protagonistas

| | Marcus Reed | Elena Cruz |
|---|---|---|
| Forte em | Direção, mecânica, força | Furtividade, invasão de sistemas, leitura de pessoas |
| Habilidade | **Mão firme:** por até 4 s, melhora a aderência e a leitura da curva | **Leitura:** por até 5 s, destaca câmeras, rotas e linhas de visão |
| Só ele ou ela | Ligação direta em veículos pesados, conserto de emergência | Câmeras, portas eletrônicas, rádio da polícia |
| Luta | Pesada, curta, usa o ambiente | Rápida, imobiliza e se afasta |
| Fraqueza | Faz barulho; em condicional, chama mais atenção | Aguenta menos dano |

As habilidades recarregam com boas ações do estilo de cada um: curva limpa para Marcus, observação sem ser vista para Elena.

### A troca: "Passagem"

O jogador pede a troca e ouve o rádio ou telefone do parceiro. A câmera encontra na cena uma forma parecida (farol, janela, placa) e corta para a mesma forma no lugar onde o outro está. Dura até 2 segundos; se o destino não carregou, a conversa continua um pouco mais.

- Fora de missão, é livre a partir da missão 4, exceto em fuga.
- Em missão, acontece em pontos marcados.
- Quem não está sendo controlado segue uma rotina plausível e nunca morre fora de cena.

## O mundo

> **Construído até aqui:** as cinco regiões, em um mundo de cerca de **3,2 × 1,9 km**, com uns 50 km de ruas e estradas. Ainda sem pedestres nem trânsito, que chegam na etapa 5.
>
> - **Manhattan** (0,7 × 1,7 km): Alto Norte, Centro e Distrito Financeiro.
> - **Brooklyn:** sobrados de tijolo com escadas na calçada, Praça Linden, Moinho Kessler e os píeres de Ferry Row.
> - **Queens:** casas geminadas, oficinas e a linha elevada da Estação Meridian.
> - **Porto de Nova Jersey:** pátio de contêineres, galpões, navio atracado e o Guindaste 9.
> - **Interior:** relevo de verdade, a vila de Alder, posto, lanchonete, fazendas, represa e o portão de Hale. É sempre noite.
>
> **Ligações:** Ponte dos Arcos e Ponte do Meridiano (Manhattan ao Brooklyn e ao Queens), ponte do canal (Brooklyn ao Queens), Túnel do Rio Oeste (Manhattan ao porto), Rodovia 31 (porto a Alder) e Ponte de Alder (interior a Manhattan). Todas abertas nos dois sentidos.

Mapa condensado: uns três minutos de carro de ponta a ponta. A geografia é própria: respeita a ideia de cada lugar, sem copiar o traçado real.

```
      NORTE
 +----------------+-----+--------------+---------------+
 |  INTERIOR      |     |  MANHATTAN   |    QUEENS     |
 |  mata, celeiros|  R  |  torres e    =P= oficinas,   |
 |  sede de Hale  |  I  |  avenidas    | R  casas       |
 +------ rodovia -+  O  |              | I-------------+
 |  PORTO DE      |     |              | O  BROOKLYN   |
 |  NOVA JERSEY   =TÚNEL=              =P=  tijolo,    |
 |  contêineres   |     |              |    cais       |
 +----------------+-----+--------------+---------------+
   =P= ponte    =TÚNEL= túnel sob o rio
```

| Região | Sensação | Serve melhor para |
|---|---|---|
| Manhattan | Altura, vidro, pressa | Infiltração, perseguição em trânsito denso |
| Brooklyn | Tijolo, bairro, memória | Fugas a pé, telhados, encontros |
| Queens | Oficinas, linha elevada, casas baixas | Base da equipe, corridas |
| Porto de Nova Jersey | Aço, neblina, guindastes | Furtividade em labirinto, lancha |
| Interior | Silêncio, escuro, distância | Direção em terra, tensão, cofre de Hale |

Interiores só existem quando têm função. Portas sem função parecem trancadas, nunca quebradas.

## Sistemas

### Direção
Peso, tração, suspensão e derrapagem perceptíveis, com ajuda ajustável. Controles fáceis; domínio difícil. Dano altera a aparência e, depois, a condução. O carro carregado freia e faz curvas de modo diferente do vazio: isso é regra do jogo **e** pista da história.

**Os 12 veículos:**

| Tipo | Nomes |
|---|---|
| Sedãs | Calder Norte, Orvane Selm |
| Esportivos | Orvane Kestra, Tamsin Vanta 8 |
| SUV | Calder Bastio |
| Picape | Brack Ridgel |
| Van | Brack Dolven |
| Caminhão | Brack Omner (o carro-forte usa a mesma base) |
| Viatura | Calder Norte Patrulha |
| Motos | Tamsin Ferrel, Tamsin Cobre |
| Lancha | Marisk 24 |

### Polícia: "Sinal"
Em vez de estrelas, uma linha de rádio no canto da tela fica mais agitada, com nome e número do nível.

| Nível | Nome | Comportamento |
|---|---|---|
| 1 | Suspeita | Uma patrulha verifica o último local informado |
| 2 | Busca | Ouvem testemunhas; circula a descrição de roupa e carro |
| 3 | Perseguição | Perseguem e tentam cercar |
| 4 | Cerco | Bloqueios em pontes, túnel e avenidas |
| 5 | Caçada | Equipes táticas coordenadas por região |

A polícia só sabe o que alguém viu e conseguiu contar. O jogador escapa ao quebrar a linha de visão **e** a descrição: trocar de carro, de roupa ou de região. O jogo mostra qual descrição está circulando.

### Combate e furtividade
- Cobertura por aproximação, mira com ajuda ajustável, luta corporal com ataque, defesa e contra-ataque.
- Quatro armas: pistola **Ardan 9**, submetralhadora **Vesper**, escopeta **Holt**, fuzil **Corvo**.
- Inimigos têm estados legíveis: rotina, dúvida, procura, combate, recuo. Flanqueiam, protegem-se e pedem reforço; interromper o pedido é uma jogada válida.
- Munição é escassa o bastante para que evitar o confronto seja boa escolha.
- Ferido se rende, foge ou cai. Sem sangue explícito, sem mutilação.

### Golpes com dois planos
"Cofre 17", "Porto Fechado" e "Quarenta Milhões" oferecem plano **furtivo** ou **agressivo**.

| | Furtivo | Agressivo |
|---|---|---|
| Custa | Tempo de preparação | Dinheiro e equipamento |
| Risco | Alarme transforma a missão | Sinal alto desde o início |
| Prova | Garantida ao concluir | Exige um objetivo extra com tempo |

Os dois permitem os dois finais. O agressivo não é o "plano errado".

### Provas e finais
Existem **cinco provas**. Com **três ou mais**, o jogador pode escolher qualquer um dos finais na última missão. Com menos, a missão final avisa antes de começar e cada prova perdida pode ser recuperada em uma investigação curta. Ninguém fica preso a um final por erro antigo. Detalhes em [02 História](02-historia.md).

### Economia
- Dinheiro vem de missões, contratos, roubos menores, corridas e negócios.
- Compra roupas (que mudam a descrição policial), veículos, melhorias, imóveis e vantagens de preparação.
- Meta de equilíbrio: **uma compra relevante a cada 20 a 30 minutos**. A história nunca exige repetir atividades por dinheiro.
- Negócios rendem com teto e só enquanto se joga.
- Os US$ 40 milhões nunca viram saldo livre durante a campanha.

### Atividades
Corridas, contratos de transporte, roubos menores, imóveis, garagem e 30 colecionáveis: **fichas de turno** da empresa de Hale, que juntas contam a vida dos funcionários enganados.

### Falhar e salvar
- Salvamento automático a cada ponto de retorno, compra e fim de missão.
- Repetir devolve no máximo 2 minutos de jogo perdido.
- Após três falhas no mesmo trecho, o jogo oferece ajuda, sem impor nem julgar.

## Controles

| Ação | Teclado e mouse | Controle | Toque |
|---|---|---|---|
| Mover / dirigir | WASD | Analógico esquerdo, gatilhos | Alavanca à esquerda / pedais |
| Câmera | Mouse | Analógico direito | Arrastar à direita |
| Interagir / entrar no carro | E | Botão superior | Botão contextual |
| Correr | Shift | Botão inferior | Alavanca até o fim |
| Cobertura / agachar | Espaço / C | Botão direito / analógico | Botões |
| Freio de mão (dirigindo) | Espaço | Botão direito | Botão |
| Mirar / agir | Mouse direito / esquerdo | Gatilhos | Botões |
| Habilidade | Q | Botão de ombro | Botão |
| Passagem | Tab | Direcional para cima | Retrato do parceiro |

Tudo pode ser remapeado no teclado e no controle. No toque, os botões mudam conforme a situação, no máximo seis por vez, e podem ser movidos.

## Acessibilidade

Legendas ligadas de início, com nome de quem fala e tamanho ajustável; cores nunca como única informação; redução de tremor, clarões e movimento; ajuda de mira e direção; opção de segurar ou alternar; volumes separados para voz, música e efeitos.

## Como saber se deu certo

Medir com pelo menos cinco pessoas que não conhecem o projeto:

- 4 de 5 dirigem até o primeiro destino sem ajuda externa.
- 4 de 5 terminam a primeira missão no celular.
- A maioria percebe que o carro-forte estava leve antes de o jogo explicar, ou diz "eu devia ter notado".
- Ninguém descreve o jogo como cópia de outro.

## Riscos

| Risco | Resposta |
|---|---|
| **O título lembra o de uma franquia famosa** ("Grand … America" e a sigla GHA) | Não usar a sigla como logo; consultar um profissional de marcas antes de lançar. Alternativas: *Peso Morto*, *Quarenta Milhões*, *Carga Leve* |
| Personagens humanos realistas são o item mais difícil sem equipe de arte | Etapa 2 prova a qualidade com um só personagem antes de fazer outros |
| Celular não aguenta | Limites do documento 05 testados desde a etapa 2 |
| Escopo grande demais | Ordem de corte: colecionáveis, negócios, segunda moto, quarta rádio. Nunca cortar as 12 missões nem os dois finais |
| Vozes e músicas gastam créditos | Estimar custo e pedir aprovação antes |
