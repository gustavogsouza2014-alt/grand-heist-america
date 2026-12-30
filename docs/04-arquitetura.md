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

**Situação na etapa 2:** o jogo roda em um artifact privado. No aplicativo do Claude para iPhone (iOS 18.7), WebAssembly, controle e dados locais estão disponíveis; tela cheia e captura do mouse, não. O relatório vem do "Teste de desempenho", no menu Opções; os números estão no [documento 05](05-desempenho.md).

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
| Física | Rapier 0.21 | Já traz controlador de veículo por raios e de personagem. **Decisão mantida:** o Jolt Physics não será instalado |
| Modelos leves | meshoptimizer 1.3 | Reduz triângulos e comprime os arquivos; em uso desde a etapa 2 |
| Partículas | Feitas no próprio Three.js | O Effekseer foi testado e não entrou; ver abaixo |
| Interface | HTML e CSS, sem framework | Texto nítido e acessível; poucas telas |
| Som | Web Audio | Camadas e som no espaço, sem biblioteca |
| Testes | Vitest e Playwright | Regras isoladas e jogo real no navegador |

**Tamanho medido** (compactado com gzip, com as peças principais): Three.js 240 KB com `WebGPURenderer`, contra 146 KB com `WebGLRenderer`; Rapier 1,65 MB na versão com tudo embutido.

### Decisão reversível: o renderizador
**Situação na etapa 2:** o padrão é `WebGLRenderer`. Os outros abrem com `#gl2` e `#webgpu`, sem os efeitos de imagem. Desde a melhoria de desempenho da etapa 3, paredes, luzes e o carro usam materiais feitos para o padrão, então esses dois modos abrem com aparência errada e já não servem para comparar. No ambiente de desenvolvimento, `#gl2` desenhou a cena corretamente e `#webgpu` falhou (tela vazia); lá não há placa de vídeo real, então isso não prova que falhe em aparelhos comuns. A comparação de velocidade em celulares está **não medida**.

O plano era: a etapa 2 compara, no mesmo quarteirão e em celulares reais, WebGPU, `WebGPURenderer` em modo WebGL 2 e `WebGLRenderer`. Se o último for ao menos 15% mais rápido no celular, trocamos **antes** da etapa 3. Para isso continuar barato, materiais e efeitos ficam só em `render/`.

## Bibliotecas por etapa

A lista veio do `FERRAMENTAS.md`, no ramo `ferramentas-do-video`. Esse ramo é só consulta: **não será juntado à `main`**. Cada biblioteca entra no projeto apenas quando a etapa dela começar, com versão exata e registro em `CREDITOS.md`.

| Biblioteca | Para quê | Quando | Situação |
|---|---|---|---|
| Rapier | Física | Etapa 2 | Em uso |
| meshoptimizer | Modelos com menos triângulos, versões "meio" e "longe", arquivos menores | Etapa 2 | Em uso: `tools/otimizar.mjs` prepara os modelos; o jogo só leva o leitor, que já vem no Three.js |
| FastNoise Lite 1.1.1 | Relevo da área rural | Etapa 3 | **Em uso** desde a etapa 3 |
| Recast Navigation | Caminhos de pedestres e polícia; depois, de inimigos em combate e interiores | Etapas 5 e 6 | Planejada, **não instalada** |
| Effekseer | Explosões, fumaça e faíscas | – | Testada em 29/12/2026, **não adotada** |
| Jolt Physics | Física | – | **Recusada**: faz o mesmo que o Rapier e obrigaria a refazer a condução |

Peso compactado: FastNoise Lite 1.1.1, 23 KB; planejada: Recast Navigation 0.44, cerca de 257 KB na versão com tudo embutido. As duas usam licença MIT.

**Como cada uma entra**
- **FastNoise Lite** roda no próprio aparelho, com a semente fixa do mapa, um pedaço de relevo por vez. Imagem e física leem as mesmas alturas. (O plano era gravar as alturas em `tools/`; calcular na hora custa poucos milissegundos por pedaço e poupa download.)
- **Recast Navigation** calcula a malha de caminhos em `tools/`, um pedaço por bloco. O jogo leva só a parte que consulta caminhos. Portas e carros parados entram como obstáculos. Na etapa 5, medir no celular o custo com a rua cheia.

### Teste do Effekseer

Versão 1.80.8 para WebGL, a mesma do ramo de ferramentas, ligada ao `WebGLRenderer` em uma cópia do quarteirão fora do repositório, com três efeitos oficiais.

| Verificação | Resultado |
|---|---|
| Desenhar junto com o Three.js | Funciona nos dois níveis testados (Essencial e Cinema), some atrás de objetos e não estraga a imagem depois |
| Cor | **Reprovado.** O mesmo efeito fica forte no Essencial e lavado no Cinema, porque ignora nosso tratamento de cor |
| Distorção de ar quente | **Reprovado no Cinema.** Erro da placa de vídeo, porque a imagem tem suavização de bordas; o Equilibrado usa o mesmo caminho |
| Navegador reinicia a placa de vídeo (pode ocorrer no celular) | **Reprovado sem ajuste.** O jogo volta e os efeitos somem. Recriar tudo à mão resolveu no teste |
| Chamadas de desenho | 2 a 12 por efeito; seis do mais caro somaram 72. O Essencial usa 120 de 150 |
| Processador, tela de celular simulada e 4 vezes mais lento | 1,3 a 5,6 ms por quadro para um efeito, de 6 ms para preparar todo o desenho |
| Download | 409 KB compactado, mais os efeitos |
| Quadros por segundo e calor em celular real | **Não medido** |

Um protótipo de clarão, faíscas e fumaça no próprio Three.js usou **uma** chamada para seis explosões, tempo de processador abaixo do mensurável e nenhum arquivo extra. A cor muda menos entre os níveis, mas ainda precisa de ajuste. Os efeitos comparados não são iguais, então os números servem de ordem de grandeza.

**Decisão:** a condição era funcionar bem no celular, e isso não foi demonstrado. As partículas serão feitas no Three.js, em `render/`, quando uma etapa precisar delas. Reavaliar só se faltar qualidade nos efeitos da etapa 9; nesse caso, testar o [EffekseerForWeb](https://github.com/effekseer/EffekseerForWeb), que os autores indicam como sucessor, em celular real.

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
  enquanto houver tempo acumulado (passos fixos de 1/60 s, no máximo 10):
     IA que está na vez -> regras -> veículos e personagens -> física
  interpolar posições
  animação -> câmera -> som -> interface
  desenhar
```

O passo fixo faz carros se comportarem igual a 30 ou 60 quadros por segundo. Com a aba escondida, o jogo pausa e salva.

A física começa na linha principal. Só vai para um worker se passar do limite do documento 05, porque a mudança complica todo o resto.

## Mundo por partes

Como está feito na etapa 3, com as cinco regiões.

- **O mapa são regras, não arquivos.** Ruas, quadras, lugares e uma semente fixa; o prédio é montado no próprio aparelho. O mapa é sempre o mesmo e quase não aumenta o download. (O plano era gerar os blocos em `tools/`.)

| Arquivo em `src/world/` | Guarda |
|---|---|
| `grid.ts` | O que é uma região de quadras: ruas, quadras, orla, entradas |
| `city.ts`, `brooklyn.ts`, `queens.ts`, `porto.ts` | As quatro regiões de quadras e suas construções |
| `terrain.ts`, `interior.ts`, `land.ts` | Relevo, estradas, vila, fazendas e mata |
| `link.ts`, `crossings.ts` | Pontes, túnel e estradas |
| `climate.ts` | Céu, neblina, sol ou lua de cada região e a mistura entre elas |
| `atlas.ts` | Junta tudo: onde fica cada lugar, nome da rua, altura da pista |
| `catalog.ts` | Lista de tudo que existe e como montar cada peça, sem depender do Three.js |
| `builder.ts` | Processo separado que monta as malhas |
| `stream.ts` | Pede, recebe, carrega e descarrega em volta do jogador |
| `batch.ts` | Peças repetidas: desenha só as que a câmera vê |
| `masonry.ts` | Texturas empilhadas: paredes e pisos em um material só |

- **Peças de longe:** setor de ruas (forma dos prédios, janelas, calçadas), trecho de ponte ou estrada (cerca de 96 m) e pedaço de relevo. Existem até 430 m (320 m no Essencial) e somem 90 m depois disso.
- **Peças de perto:** fachada com relevo, vitrines, escadas, meio-fio, capim. O alcance muda com o nível: 22 m no Essencial, 80 no Equilibrado, 100 no Cinema.
- **Colisão:** entra a 90 m do jogador e sai a 120 m. A borda das ilhas e o limite do mundo são permanentes. O chão em volta do carro do jogador também fica carregado, mesmo com o jogador longe.
- **Montagem em um processo separado** (Web Worker), com entrega dosada à placa de vídeo. O relevo volta junto com a malha, para a física usar as mesmas alturas. Se o aparelho não permitir, a montagem volta para o processo do jogo.
- **Reserva: montagem em fatias** com meta de 2,5 ms por quadro, da peça mais próxima para a mais distante, olhando 2,2 s à frente na direção do movimento. Uma fatia isolada pode passar da meta; os números estão no documento 05. Não há tela de carregamento entre regiões.
- **Relevo:** o FastNoise Lite dá a forma dos morros; estradas e terrenos das casas são nivelados por cima. Rampa de no máximo 7,8%, e os cruzamentos são planos.
- **Clima:** a mistura entre duas regiões ocupa a travessia inteira. Um teste garante que a noite não vira dia de repente.
- **Móveis de rua e carros parados são reaproveitados:** os que ficam para trás reaparecem adiante. Nada surge em cima do carro do jogador.
- Quem cai na água volta para a rua ou estrada mais próxima, em qualquer região.
- Peças repetidas são desenhadas em grupo, inclusive as quatro rodas do carro.
- **Rotas:** `route.ts` acha o caminho por ruas, pontes, túnel e estradas; `nav.ts` recalcula quando o jogador sai dele. Minimapa e mapa grande (`src/ui/map.ts`) desenham os mesmos dados do mundo, por isso nunca discordam dele.

## Veículos

Quatro raios de suspensão (dois nas motos, com equilíbrio assistido) sobre um corpo rígido. Cada veículo é um arquivo de dados: massa, centro de massa, potência, marchas, aderência, freio, suspensão e **carga**. A carga soma massa e altera o centro de massa de verdade: a pista da história sai do mesmo cálculo. A lancha usa flutuação em quatro pontos.

**Pedido do diretor para a etapa 4:** lataria que amassa onde bateu e porta-malas que abre e fecha ao carregar. Feito nos 12 veículos.

### Como ficou (etapa 4, 12 veículos)

| Veículo | Tipo | Peso | Tração | 0 a 80 km/h | Máxima | 80 a 0 | Carga |
|---|---|---|---|---|---|---|---|
| Calder Norte | Sedã | 1.560 kg | Traseira | 4,8 s | 226 km/h | 24 m | 500 kg |
| Tamsin Vanta 8 | Esportivo | 1.420 kg | Traseira | 2,7 s | 300 km/h | 18 m | 120 kg |
| Brack Omner | Caminhão-baú | 6.400 kg | Traseira dupla | 20,8 s (32,6 s carregado) | 107 km/h | 34 m | 3.000 kg |
| Tamsin Ferrel | Moto estradeira | 242 kg | Traseira | 2,9 s | 186 km/h | 25 m | 20 kg |
| Orvane Selm | Sedã de luxo | 1.820 kg | Dianteira | 5,7 s | 222 km/h | 25 m | 420 kg |
| Orvane Kestra | Esportivo compacto | 1.260 kg | Nas quatro | 3,1 s | 256 km/h | 20 m | 220 kg |
| Calder Bastio | SUV | 2.380 kg | Nas quatro | 6,6 s | 193 km/h | 28 m | 700 kg |
| Brack Ridgel | Picape | 2.150 kg | Traseira | 6,5 s (9,3 s carregada) | 183 km/h | 30 m | 900 kg |
| Brack Dolven | Van | 2.380 kg | Traseira | 10,1 s | 140 km/h | 31 m | 1.200 kg |
| Calder Norte Patrulha | Viatura | 1.720 kg | Traseira | 3,9 s | 243 km/h | 21 m | 300 kg |
| Tamsin Cobre | Moto esportiva | 195 kg | Traseira | 2,1 s | 230 km/h | 24 m | 8 kg |
| Marisk 24 | Lancha | 1.950 kg | Hélice | 0 a 54 km/h em 5,2 s | 81 km/h | cerca de 50 m | 250 kg |

Medidas na física do jogo, vazio e em pista plana, por `tests/unidade/veiculos.test.ts` e `lancha.test.ts`.

- **Dados:** `content/veiculos/*.json` traz física, medidas, lugar do banco, tampas, câmera, pintura e voz do motor. `vehicles/specs.ts` lista os prontos. Um veículo novo precisa do JSON, do modelo e de uma linha ali.
- **`vehicles/ride.ts`:** junta corpo físico, imagem, vaga e o que a oficina fez. O jogo guarda uma lista, e o veículo *atual* é o que Marcus dirige ou o mais perto dele. Os outros dormem a mais de 82 m.
- **Amassados (`vehicles/dent.ts`):** depois do passo da física, a batida vira pontos de contato, direção e mudança de velocidade. Uma função de posição empurra os pontos da lataria, então peças vizinhas se movem juntas. Triângulos grandes perto da batida são divididos. A tinta sai no miolo, lanternas apagam e vidros trincam. O estrago tem limite, e só o trecho mudado vai para a placa de vídeo.
- **Moto:** duas rodas em linha com equilíbrio assistido. Só a imagem inclina. Batida forte derruba Marcus, que rola e levanta; a moto fica caída até alguém levantá-la.
- **Empinada:** com a roda da frente no ar, o piloto joga o peso para a frente. Vale também com motor preparado.
- **Lancha (`vehicles/boat.ts`):** não tem rodas. Seis pontos do casco empurram para cima conforme afundam, por isso a carga a faz assentar. O motor empurra pela popa e vira com o volante; sem motor nem velocidade ela quase não vira. Levanta a proa, plana, deita para dentro da curva e demora a parar. A esteira de espuma (`wake.ts`) é um desenho só.
- **Cais (`world/harbor.ts`):** cinco, no mapa: Oeste e Leste em Manhattan, Brooklyn, Queens e Cais 9. Uma abertura na grade com dois postes deixa passar gente e não carro. Só se desce da lancha num cais. `world/channel.ts` guarda o que há na água: muros, pilares, píeres e o navio. No fim do mar uma corrente empurra de volta.
- **Viatura:** a buzina liga e desliga a sirene e as luzes. Ainda não há perseguição: é da etapa 5.
- **Porta-malas:** primeiro abre, depois carrega ou descarrega, e fecha sozinho quando Marcus se afasta.
- **Oficina Boone (Queens):** 12 cores, 4 acabamentos e melhorias de motor, freios, pneus e suspensão em 3 níveis, que mudam os números da física (`vehicles/tuning.ts`). Grátis até a etapa 8. Pintura e melhorias ficam guardadas no aparelho, quando ele deixa.
- **Som:** todo sintetizado. Cada veículo tem harmônicos, batida, válvulas, turbo e buzina próprios; o caminhão solta ar do freio e apita na ré.
- **Ainda simplificado:** quem cai na água volta para a rua, porque nadar não existe; as ondas balançam o casco, mas a superfície da água é plana; a lancha não vai à oficina; carros estacionados na rua não amassam, só empurram e são empurrados; amassado não muda a direção do carro; as rodas não furam.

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
- **Pedido do diretor para a etapa 5:** pessoas que reagem às batidas. Os pedestres também ficam para essa etapa.
- Caminhos: grafo de ruas para o trânsito; malha do Recast Navigation para quem anda a pé, na rua (etapa 5), em combate e em interiores (etapa 6).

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

- Modelos `.glb` reduzidos e comprimidos com meshoptimizer; texturas em WebP na etapa 2. O plano de usar `.ktx2`, que ocupa menos memória no celular, fica para quando a memória for medida em aparelho real.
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
- **Tela no celular:** se a moldura da página ficar em pé (rotação travada ou aplicativo que não gira), `core/view.ts` gira o jogo inteiro 90° e converte os toques. Não há mais aviso bloqueando a tela.
- **Ainda simplificado:** não há pedestres, trânsito nem reação das pessoas às batidas (etapa 5).

`tests/unidade/cenario.test.ts` e `tests/jogo/bugs.spec.ts` guardam um teste para os defeitos achados jogando.
