# 04 · Arquitetura

## Restrições que decidem tudo

1. Precisa rodar em celular, no navegador.
2. O link final é um **artifact do Claude** (etapa 11). Regras consultadas em 29/12/2026:
   - A página só busca arquivos dela mesma; outros servidores são bloqueados.
   - Envio em lotes de até 256 arquivos, 64 MiB por lote e 32 MiB por arquivo.
   - Sem service worker, portanto sem modo offline.
   - Tela cheia, som e captura do mouse só começam após um clique.
   - Dados locais podem falhar ou sumir; o endereço só aceita um `#nome` simples.
   - Áudio em MP3 ou WAV; imagens em PNG, JPEG ou WebP para poder compartilhar fora da organização.
3. Uma pessoa sem equipe técnica vai conduzir o projeto. Menos peças é melhor.

**Situação na etapa 2:** o jogo foi enviado para um artifact privado. Esse ambiente ainda não foi testado por dentro: o relatório do "Teste de desempenho", no menu Opções, mostra se WebAssembly, WebGPU, controle e captura do mouse funcionam no aparelho.

**Problema conhecido, a resolver antes da etapa 11:** o artifact serve `.glb` como download, e **visitantes de um link público não recebem esses arquivos**. O dono recebe. Saída provável: embutir os modelos em arquivos `.js`.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **A. Three.js com módulos próprios e física Rapier (escolhido)** | Atende ao pedido; controle total de peso e desempenho; código testável | Precisamos escrever o carregamento do mundo e a IA |
| B. Motor pronto para navegador | Editor visual e recursos prontos | Foge do Three.js pedido; mais difícil de publicar no artifact |
| C. Three.js com física feita à mão | Download menor | Meses recriando colisão e suspensão; o peso dos carros é um pilar |

## Tecnologias

Versões atuais em 29/12/2026. Fixar números exatos na etapa 2 e atualizar só com motivo.

| Peça | Escolha | Motivo |
|---|---|---|
| Linguagem | TypeScript 7.1, modo estrito | Pedido; evita erros cedo |
| Montagem | Vite 8.4 | Pedido |
| Imagem | Three.js 0.188, `WebGLRenderer` por enquanto | É o único que pôde ser testado por completo; ver a decisão abaixo |
| Física | Rapier 0.21 | Já traz controlador de veículo por raios e de personagem |
| Interface | HTML e CSS, sem framework | Texto nítido e acessível; poucas telas |
| Som | Web Audio | Camadas e som no espaço, sem biblioteca |
| Testes | Vitest e Playwright | Regras isoladas e jogo real no navegador |

**Tamanho medido** (compactado com gzip, com as peças principais): Three.js 240 KB com `WebGPURenderer`, contra 146 KB com `WebGLRenderer`; Rapier 1,65 MB na versão com tudo embutido.

### Decisão reversível: o renderizador
**Situação na etapa 2:** o padrão é `WebGLRenderer`. Os outros abrem com `#gl2` e `#webgpu`, sem os efeitos de imagem. No ambiente de desenvolvimento, `#gl2` desenhou a cena corretamente e `#webgpu` falhou (tela vazia); lá não há placa de vídeo real, então isso não prova que falhe em aparelhos comuns. A comparação de velocidade em celulares está **não medida**.

O plano era: a etapa 2 compara, no mesmo quarteirão e em celulares reais, WebGPU, `WebGPURenderer` em modo WebGL 2 e `WebGLRenderer`. Se o último for ao menos 15% mais rápido no celular, trocamos **antes** da etapa 3. Para isso continuar barato, materiais e efeitos ficam só em `render/`.

## Organização do código

```
src/
  main.ts            início e escolha de qualidade
  core/              relógio, eventos, sorteio com semente, estado
  render/            renderizador, materiais, luz, clima, efeitos
  physics/           Rapier, camadas de colisão, consultas
  input/             teclado, mouse, controle e toque viram as mesmas ações
  camera/            a pé, veículo, cena
  world/             blocos, carregamento, ruas, interiores
  actors/            protagonistas, pedestres, animação
  vehicles/          condução, dano, carga, som do motor
  ai/                percepção, decisões, trânsito, polícia, combate
  missions/          executor de missões, pontos de retorno, provas
  economy/           preços, negócios, compras
  audio/             mistura, trilha em camadas, rádios
  save/              gravação, versões, migração
  ui/                telas, minimapa, legendas
  debug/             medidor, roteiros automáticos
content/             dados: missões, diálogos, veículos, preços, mapa
assets/              origem dos modelos, texturas e sons
tools/               geração do mapa e preparo dos arquivos
tests/               unidade, navegador, desempenho
```

**Regras de dependência**
- `content/` são dados; nunca contêm código.
- Sistemas conversam por eventos ou interfaces pequenas, nunca mexendo no interior uns dos outros.
- `missions/`, `economy/`, `save/` e as decisões de `ai/` não importam Three.js, para poderem ser testados sem imagem.
- Nada é buscado por nome dentro da cena em tempo de jogo.

## O laço do jogo

```
a cada quadro
  ler ações do jogador
  enquanto houver tempo acumulado (passos fixos de 1/60 s, no máximo 4):
     IA que está na vez -> regras -> veículos e personagens -> física
  interpolar posições
  animação -> câmera -> som -> interface
  desenhar
```

O passo fixo faz carros se comportarem igual a 30 ou 60 quadros por segundo. Com a aba escondida, o jogo pausa e salva.

A física começa na linha principal. Só vai para um worker se passar do limite do documento 05, porque a mudança complica todo o resto.

## Mundo por partes

- Blocos de **128 × 128 m**, gerados por `tools/` a partir de dados e de uma semente fixa. O mapa é sempre o mesmo.
- Cada bloco tem três versões: **perto** (completa), **meio** (simplificada, sem física) e **longe** (silhueta).
- Prioridade pela direção e velocidade do jogador. A 200 km/h, um bloco é cruzado em 2,3 s; portanto deve ficar pronto em até 1,5 s.
- Montagem em fatias de até 2 ms por quadro para não travar.
- Descarregar só além de uma margem, evitando carregar e descarregar em vaivém.
- Se faltar um bloco à frente, a colisão simples do chão, sempre carregada, impede quedas.
- Pontes, túnel e rodovias escondem a troca entre regiões.
- Peças repetidas são desenhadas em grupo. Arquivos são reunidos em pacotes por região para respeitar os lotes de envio.

## Veículos

Quatro raios de suspensão (dois nas motos, com equilíbrio assistido) sobre um corpo rígido. Cada veículo é um arquivo de dados: massa, centro de massa, potência, marchas, aderência, freio, suspensão e **carga**. A carga soma massa e altera o centro de massa de verdade: a pista da história sai do mesmo cálculo. A lancha usa flutuação em quatro pontos.

Trânsito distante segue trilhos sem física; ganha física completa ao chegar perto ou sofrer contato.

## Inteligência

| Distância | Frequência | O que faz |
|---|---|---|
| Perto | 10 vezes/s | Vê, ouve, decide, desvia |
| Média | 2 vezes/s | Anda na rotina |
| Longe | Só números | Existe como contagem por rua |

- Decisões por estados simples e legíveis, com motivo registrado para depuração.
- **Percepção única:** todo fato (`viu`, `ouviu`, `recebeu pelo rádio`) tem origem, local, hora e certeza. Polícia e inimigos só usam esses fatos; não podem consultar a posição do jogador diretamente.
- A descrição policial é um objeto: roupa, veículo, placa, região e idade da informação.
- Caminhos: grafo de ruas e calçadas para a cidade; malha de navegação para combate e interiores.

## Missões

Cada missão é um arquivo de dados com etapas, objetivos, condições, falas e pontos de retorno. Um executor único interpreta todas.

```ts
interface MissionDef {
  id: string; act: 1 | 2 | 3;
  lead: 'marcus' | 'elena' | 'both';
  plans?: ('stealth' | 'loud')[];
  steps: StepDef[];          // objetivo, gatilhos, falas, consequências
  evidence?: EvidenceId;
}
```

Um teste percorre todas e acusa etapa sem saída, fala sem legenda, ponto de retorno ausente ou final inalcançável.

## Salvamento

- Três espaços e um automático, em IndexedDB, com `localStorage` como reserva.
- Na etapa 10, avaliar o armazenamento oferecido pelo próprio artifact para o progresso não depender de um só navegador.
- Todo arquivo tem `version`. Mudou o formato, escreve-se uma migração e **um teste com um salvamento antigo real**.
- Grava em um registro novo e só depois substitui o anterior; se a página fechar no meio, o anterior permanece.
- Se o navegador não permitir gravar, o jogo avisa na tela e oferece um **código de progresso** para copiar.
- Salva: protagonista, posição, missão e ponto de retorno, provas, decisões, dinheiro, bens, clima, hora e versão da semente. Não salva pedestres nem trânsito.

## Arquivos de arte

- Modelos `.glb` com malha comprimida (Meshopt); texturas em WebP na etapa 2. O plano de usar `.ktx2`, que ocupa menos memória no celular, fica para quando a memória for medida em aparelho real.
- Texturas em potência de dois, até 1024 px no celular e 2048 px no computador.
- `tools/` recusa arquivo acima do limite, sem licença registrada ou fora de escala (1 unidade = 1 metro).
- Um só esqueleto humano para todos, para reaproveitar animações.

## Testes

| Tipo | Cobre |
|---|---|
| Unidade | Condução com e sem carga, Sinal, economia, provas, finais, migração de salvamento |
| Conteúdo | Missões, falas, legendas, licenças |
| Navegador | Iniciar, andar, dirigir, salvar e continuar, em tela grande e de celular |
| Roteiro automático | Um jogador-robô percorre as ruas procurando travas e buracos |
| Desempenho | Limites do documento 05 |

O robô prova que a missão **pode** ser concluída. Se ela é divertida, só pessoas dizem.

Modo de depuração em `#debug`, porque o artifact não aceita parâmetros no endereço. Não aparece na versão final.

## Trabalho no GitHub

- Um ramo por etapa, com testes passando antes de juntar à `main`.
- A `main` sempre abre e roda.
- Nenhuma chave ou senha no repositório nem no jogo.

## Física do quarteirão (etapa 2, revisão)

- **Marcus:** o tronco usa o controlador do Rapier só na horizontal; os pés seguem a altura medida do piso. Usar o controlador também na vertical fazia ele afundar no asfalto e travar.
- **Ajustes de osso por cima da animação** são desfeitos antes do quadro seguinte. O mixer do Three.js não regrava um osso cujo valor não mudou, e os ajustes se somavam: foi isso que dobrou a coluna. `tests/jogo/corpo.spec.ts` protege contra a volta do defeito.
- **Objetos soltos** (lixeira 17 kg, caixa 3 kg, cone 3,2 kg) e **carros estacionados** (1.480 kg, freio de mão puxado) são corpos dinâmicos. Hidrantes, postes, árvores e caixas elétricas são fixos.
- **Carro do jogador:** aderência perto de 0,9 g, inclina em curva e em freada, 0 a 100 km/h em 7,1 s e 100 a 0 em 32 m, vazio.
- **Porta:** gira na dobradiça. A compressão do modelo leva a origem da peça para o meio dela; `carView.ts` recoloca o eixo. Marcus espera de lado enquanto ela abre e fecha.
- **Câmera:** desvia de paredes e carros. Sem espaço, Marcus fica transparente em vez de cobrir a tela.
- **Ritmo:** o jogo alcança o relógio até 6 quadros por segundo; abaixo disso desacelera.
- **Ações com atraso** (carga, som da porta) usam o tempo do jogo: param na pausa e somem ao recomeçar.
- **Mouse:** se a página não deixar prender o ponteiro, ele gira a câmera solto, e as bordas da tela continuam o giro.
- **Ainda simplificado:** a lataria não amassa, a tampa do porta-malas não abre, ninguém se machuca em batidas. Ainda não há pedestres nem trânsito.

`tests/unidade/cenario.test.ts` e `tests/jogo/bugs.spec.ts` guardam um teste para os defeitos achados jogando.
