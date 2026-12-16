# Jogos

Jogos para navegador feitos com HTML, CSS e JavaScript. Cada jogo fica numa pasta própria e a página inicial (`index.html`) reúne todos.

**[▶ Abrir a central de jogos](https://dgduarte7.github.io/jogos/)**

| Jogo | Descrição | Jogar |
|---|---|---|
| [DG: Protocolo Neon](DG-PROTOCOLO-NEON/) | FPS 3D futurista com o agente DG: 7 armas, 4 mapas e ondas de robôs | [abrir](https://dgduarte7.github.io/jogos/DG-PROTOCOLO-NEON/) |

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

---
Feito por **Douglas Duarte** · [Outros projetos](https://github.com/Dgduarte7)
