# Ferramentas do jogo

Lista tirada do vídeo "10 repositórios grátis". O jogo roda no navegador com Three.js, então só entram as que funcionam nesse ambiente.

## Instaladas

| Ferramenta | Para que serve no jogo | Como importar |
| --- | --- | --- |
| [Jolt Physics](https://github.com/jrouwe/JoltPhysics.js) | Física de carros, batidas e objetos | `import initJolt from 'jolt-physics'` |
| [Recast Navigation](https://github.com/isaac-mason/recast-navigation-js) | Caminhos de pedestres, polícia e inimigos | `recast-navigation` e `@recast-navigation/three` |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | Modelos 3D mais leves, com versões simples para longe | `import { MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer'` |
| [FastNoise Lite](https://github.com/Auburn/FastNoiseLite) | Relevo da área rural e variação natural | `import FastNoiseLite from 'fastnoise-lite'` |
| [Effekseer](https://github.com/effekseer/EffekseerForWebGL) 1.80.8 | Explosões, fumaça e faíscas | `public/vendor/effekseer/` (script global `effekseer`) |

Todas usam licença MIT: pode usar em jogo comercial, mantendo os avisos de licença.

Teste: `npm install`, `npm run dev` e abrir `/testes/ferramentas.html`.

## Não instaladas

| Ferramenta | Motivo | No lugar dela |
| --- | --- | --- |
| Terrain3D | Só funciona no motor Godot | FastNoise Lite com Three.js |
| Voxel Tools | Só funciona no Godot e serve para mundo de blocos | Não é necessária |
| ozz-animation | Biblioteca em C++, sem pacote oficial para navegador | Animação do próprio Three.js |
| bgfx | Motor de imagem em C++ que faria o papel do Three.js | Three.js |
| Material Maker | Programa de computador para criar texturas | As texturas exportadas dele podem ser usadas no jogo |
