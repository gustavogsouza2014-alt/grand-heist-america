# Grand Heist America (GHA)
**Cenário:** Nova York, porto de Nova Jersey e interior.
**História:** Marcus Reed foi preso por um assalto de US$ 40 milhões que não cometeu. Ele se une a Elena Cruz, ex-investigadora federal, para derrubar o verdadeiro culpado, Victor Hale. Só que há um traidor na equipe.

## O que você precisa
- **Claude Code:** cria o jogo.
- **GitHub:** guarda o jogo. Já está conectado.
- **Mint:** modelos 3D gratuitos. Já está conectado.
- **ElevenLabs:** vozes e sons. Já está conectado, mas gasta seus créditos.

## Passo a passo
1. No GitHub, crie um repositório **privado** chamado `grand-heist-america`.
2. No app do Claude, abra o **Claude Code** e crie uma sessão com esse repositório.
3. Cole o prompt 1 e espere terminar.
4. Abra o link quando houver um e teste no celular: andar, dirigir, câmera, botões e travamentos.
5. Se algo falhar, use o prompt de conserto.
6. Quando estiver bom, cole o próximo. Siga até o 11.

## Prompts para copiar

**1. Projeto**
```
Atue como diretor de um estúdio de jogos. Vamos criar "Grand Heist America", jogo 3D de mundo aberto em terceira pessoa para navegador, com Three.js, TypeScript e Vite. Tom: thriller de crime adulto, sério e cinematográfico. Cenário: Nova York, porto de Nova Jersey e interior.
Protagonistas alternáveis: Marcus Reed, 36, ex-motorista de carro-forte preso por um assalto de US$ 40 milhões que não cometeu; e Elena Cruz, 33, ex-investigadora federal. Vilão: Victor Hale, 58, dono da empresa de segurança que planejou o assalto. Há um traidor na equipe.
Tudo original: não copie nomes, personagens, missões, mapas, logos, interface ou músicas da Rockstar, nem use marcas reais.
Leia FERRAMENTAS.md e use as ferramentas já instaladas: Jolt Physics para física, Recast Navigation para os caminhos de pessoas e polícia, meshoptimizer para deixar os modelos leves, FastNoise Lite para o relevo e Effekseer para os efeitos.
Antes de programar, escreva em docs/ o documento de design, a história em três atos, a direção de arte, a arquitetura e as metas de desempenho. Salve no GitHub e me mostre um resumo em português simples.
```

**2. Primeiro quarteirão**
```
Leia docs/. Crie um único quarteirão de Manhattan com qualidade final: Marcus com animações naturais, câmera cinematográfica, um carro com boa física, luz realista, sons e interface discreta. Deve funcionar no teclado, controle e toque. Não avance para o resto da cidade. Teste, mande prints e um link para jogar, e salve no GitHub.
```

**3. Mundo**
```
Leia docs/. Expanda o mundo com Manhattan, Brooklyn, Queens, porto de Nova Jersey e uma área rural, ligados por pontes, túnel e rodovias. Cada região precisa de arquitetura e moradores próprios. Carregue o mapa por partes, sem travar. Crie minimapa, mapa grande e rotas. Teste colisões e desempenho, mande prints e salve no GitHub.
```

**4. Veículos**
```
Leia docs/. Crie 12 veículos com nomes inventados: sedãs, esportivos, SUV, picape, van, caminhão, viatura, motos e lancha. Simule peso, tração, suspensão, derrapagem e danos visíveis. Adicione oficina com pintura e melhorias. Teste cada um no teclado e no toque e salve no GitHub.
```

**5. População e polícia**
```
Leia docs/. Crie trânsito e pedestres com rotinas, reações e aparência variada, sem repetir pessoas na mesma cena. A polícia deve investigar, ouvir testemunhas, perseguir, cercar e bloquear, em cinco níveis. Posso escapar trocando de carro, de roupa ou saindo da vista. Teste todos os níveis e salve no GitHub.
```

**6. Ação**
```
Leia docs/. Crie combate com cobertura, furtividade, luta corporal e quatro armas de nomes inventados. Os inimigos devem flanquear, se proteger e pedir reforço. Adicione a troca entre Marcus e Elena: ele dirige melhor; ela invade sistemas e age sem ser vista. Violência sem sangue explícito. Teste e salve no GitHub.
```

**7. História**
```
Leia docs/. Crie 12 missões em três atos, com cenas e diálogos maduros:
Ato 1: "Liberdade Condicional", "Contato Federal", "Carga Fria", "A Equipe".
Ato 2: "Linha Azul", "Cofre 17", "Porto Fechado", "Testemunha".
Ato 3: "O Traidor", "Queda Livre", "Quarenta Milhões", "América".
Em "Cofre 17", "Porto Fechado" e "Quarenta Milhões", deixe escolher entre plano furtivo e agressivo. Crie dois finais, conforme as decisões do jogador. Inclua pontos de retorno e salvamento automático. Faça quatro missões por vez. Jogue todas e os dois finais para testar e salve no GitHub.
```

**8. Economia e atividades**
```
Leia docs/. Adicione imóveis, empresas, garagem, roupas, corridas, contratos, roubos menores e colecionáveis. Equilibre preços e recompensas para o progresso não ser rápido nem cansativo. Preserve o progresso já salvo. Teste e salve no GitHub.
```

**9. Visual e som**
```
Leia docs/. Dê acabamento profissional: materiais realistas, dia e noite, neblina, chuva que molha as ruas só quando chove, reflexos, trilha original que muda com a tensão, quatro rádios originais e sons próprios de cada região. Crie três níveis de qualidade. Antes de gastar créditos do ElevenLabs, me diga o custo e espere eu aprovar. Meça o desempenho antes e depois e salve no GitHub.
```

**10. Interface**
```
Leia docs/. Crie abertura cinematográfica, menu, pausa, configurações, legendas, tutorial integrado à primeira missão e opções de acessibilidade. A interface deve ser elegante, original e legível no celular. Teste em telas pequenas e grandes, mande prints e salve no GitHub.
```

**11. Teste final e link**
```
Atue como equipe de testes. Jogue do início ao fim, tente quebrar o jogo e liste os erros por gravidade. Corrija, teste de novo e confirme que nada parou de funcionar. Depois crie um artifact com o jogo, me mande o link, salve no GitHub e diga o que não conseguiu testar.
```

**Conserto, a qualquer momento**
```
Tem um erro no jogo. Vou explicar e mandar um print. Descubra a causa, corrija sem mudar o resto, teste e me mostre o resultado.
```

**Continuar em uma conversa nova**
```
Leia docs/ e o histórico do GitHub. Diga em que etapa o jogo está, o que funciona e o que falta. Depois continue da próxima etapa.
```

## Antes de lançar
- Confira se o nome está livre. Eu ainda não verifiquei.
- Teste em pelo menos dois celulares diferentes.
- Mostre para algumas pessoas e anote onde elas travam ou desistem.

Comece criando o repositório e colando o **prompt 1**.