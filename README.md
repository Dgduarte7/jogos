# Jogos

Jogos para navegador feitos com HTML, CSS e JavaScript. Cada jogo fica numa pasta própria e a página inicial (`index.html`) reúne todos.

**[▶ Abrir a central de jogos](https://dgduarte7.github.io/jogos/)**

| Jogo | Descrição | Jogar |
|---|---|---|
| [DG: Protocolo Neon](DG-PROTOCOLO-NEON/) | FPS 3D futurista com o agente DG: 7 armas, 4 mapas e ondas de robôs | [abrir](https://dgduarte7.github.io/jogos/DG-PROTOCOLO-NEON/) |
| [Craque da Vila](CRAQUE-DA-VILA/) | Mundo aberto 3D com carreira de futebol: da várzea à final pela Seleção, de bike pela cidade | [abrir](https://dgduarte7.github.io/jogos/CRAQUE-DA-VILA/) |

## DG: Protocolo Neon

Jogo de tiro em primeira pessoa que roda direto no navegador, sem instalar nada.

- **7 armas**, incluindo a pistola Faísca P-7 e a Lâmina Arco, uma lâmina de combate corpo a corpo que corta os tiros inimigos.
- **4 mapas**: Halo-7, Distrito Neon, Posto Ares e Metrópole Aurora (inspirado na arte de cidade do menu).
- **Recorde por mapa** salvo no navegador (`localStorage`).
- **Desempenho**: 3 níveis de qualidade, resolução que se ajusta sozinha ao FPS, partículas na GPU,
  reaproveitamento de objetos (pool) e junção da geometria estática do mapa para reduzir chamadas de desenho.

### Controles
- **W A S D** mover · **Mouse** mirar · **Clique** atirar · **Botão direito** mira fina
- **Espaço** pular · **Shift** dash · **R** recarregar
- **1 a 7** ou **roda do mouse** trocar arma · **Q** arma anterior
- **Setas** mirar e **F** atirar sem mouse · **M** som · **Esc** pausa

### Tecnologias
JavaScript · [Three.js](https://threejs.org/) r128 (WebGL) · Web Audio · HTML5 · CSS3.
Artes do menu e do arsenal geradas com IA no Canva.

## Craque da Vila

Jogo de mundo aberto em 3D com uma carreira de futebol: o craque começa no Campo da Vila, de terra batida,
recebe propostas de clubes maiores e chega à final da Copa Continental pela Seleção.

- **Cidade aberta**: bairro de casas, centro com prédios, praça, pista de skate, praia com calçadão de ondas e trânsito que freia para você.
- **Bike de verdade**: pedale tocando **Shift** várias vezes (em pé no pedal), bunny hop, empinar, rampas, manobras que pagam e tombos.
- **Carreira**: partidas jogadas em lances contra zagueiros e goleiro, faltas e pênaltis, nota por partida, propostas e contratos.
- **Dia a dia**: entregas de pizza de bike, treinos de finalização e de cones, embaixadinhas por gorjeta, loja e açaí.
- **Celular**: joystick e botões na tela; salva o progresso no navegador (`localStorage`).

### Controles
- **Cidade**: **W A S D** andar · **Shift** correr · **Espaço** pular · **E** entrar · **F** bike · **M** mapa · **Esc** pausa
- **Bike**: **W** pedalar · **toques no Shift** acelerar · **S** frear · **Espaço** bunny hop · **Q** empinar · **H** campainha
- **Jogo**: segure **Espaço** para chutar (com **A**/**D** apertado, chuta no canto) · **E** passe · **Q** drible

### Tecnologias
JavaScript · [Three.js](https://threejs.org/) r149 (WebGL) · Web Audio (sons e rádio sintetizados) · HTML5 · CSS3.
Tudo é desenhado em código: sem modelos nem imagens externas.

---
Feito por **Douglas Duarte** · [Outros projetos](https://github.com/Dgduarte7)
