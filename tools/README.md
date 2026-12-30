# Ferramentas

Nada daqui vai para o jogo. Os originais baixados não ficam no repositório; as origens estão em [CREDITOS.md](../CREDITOS.md).

| Arquivo | Para que serve |
|---|---|
| `texturas.py FONTES SAIDA` | Gera texturas, janelas e placas |
| `vitrines.py SAIDA.webp` | Desenha o interior das lojas |
| `personagem/marcus.py FONTES SAIDA.glb` | Monta Marcus |
| `veiculos/{calder_norte,tamsin_vanta,brack_omner,tamsin_ferrel}.py SAIDA.glb` | Modela cada veículo (precisa do módulo `bpy`). `comum.py` e `carro.py` guardam o que eles dividem |
| `veiculos/foto.mjs SAIDA.jpg modelo.glb cor "x,y,z,alvoY"` | Fotografa um modelo para conferir |
| `otimizar.mjs` | Reduz e comprime os modelos |
| `ver.mjs` | Tira fotos da versão construída |
| `jogador.mjs SAIDA ROTEIRO.mjs` | Joga um roteiro com teclado, mouse ou toque de verdade e fotografa a tela do jogador |
| `jogar.sh PASTA` | Joga sozinho com teclado e toque, e fotografa |

Python: `bpy`, `numpy`, `pillow`, `scipy` e `fonttools`.
