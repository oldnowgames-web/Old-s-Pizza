# Pizza Master 3D — v0.7.0

## Correção de pedestres e substituição das árvores — revisão 0.7.0
- Caminhos dos GLBs resolvidos relativamente ao módulo `js/city.js`, de modo que a localização da pasta aberta no Live Server não altere os caminhos dos assets.
- Pedestres posicionados diretamente nas duas calçadas; escala dos modelos normalizada a 1,72 m e meshes rigadas excluídas do frustum culling para evitar desaparecimento durante a animação.
- Clips `Man_Walk`, `Walk` e `Walking` ativados nos modelos enviados. Personagens provisórios permanecem visíveis quando algum GLB falha ou não tem clip de caminhada.
- Árvores procedurais do gramado e das calçadas substituídas pelos modelos `tree-jarlan.glb` e `tree-maverick.glb`, alternados entre 26 posições e com colisões.
- Modelos de personagens, veículos e árvores incluídos localmente em `assets/models/`; não foram adicionadas dependências.

## Versão 0.7.0 — Expansão Urbana

### Ajuste visual complementar — fachadas comerciais
- Janelas dos estabelecimentos comerciais laterais elevadas de Y=4.3 para Y=5.15, deixando um espaço visual claro entre os caixilhos e os letreiros posicionados abaixo.
- Janelas residenciais, portas, toldos, letreiros, colisões e demais elementos das fachadas permanecem inalterados.

### Bairro e exploração
- O cenário externo foi simplificado para manter somente a rua principal em frente à pizzaria.
- A exploração permite percorrer a rua frontal e seus passeios, sem acesso a ruas perpendiculares ou quarteirões laterais.
- Preservada a fileira de edifícios e lojas voltada para a rua frontal; removidas as construções exclusivas dos acessos laterais.
- Mantidos a faixa de pedestres, os passeios, postes, árvores e mobiliário urbano da rua frontal.
- Os edifícios, postes, bancos, lixeiras, mobiliário e veículos relevantes agora participam do sistema de colisões.

### Pizzaria e pátio
- Fachada aprimorada com faixas de tijolo, frisos arquitetônicos e arandelas quentes, preservando o letreiro PIZZA MASTER, a placa com pizza 3D, a janela e a porta automática.
- Pátio enriquecido com bancos laterais e floreiras de fundo, mantendo as mesas, cadeiras, vasos e o caminho central.

### Trânsito, atmosfera e desempenho
- Semáforos com ciclo visual verde/amarelo/vermelho.
- Veículos reduzem a velocidade para respeitar a travessia do jogador, mantêm distância entre si e têm colisores dinâmicos atualizados durante o movimento.
- Pedestres continuam circulando pelas calçadas da rua frontal e pela praça.
- Resolução das texturas procedurais do céu ajustada para 2048×1024, reduzindo em aproximadamente 56% o número de pixels processados na geração do céu e das nuvens.
- Geometrias repetidas das marcações viárias e dos postes laterais utilizam `InstancedMesh`.
- Limite de pixel ratio do renderizador ajustado para 1.6 para equilibrar nitidez e desempenho.
- Luz solar quente de preenchimento adicionada à área externa sem ampliar o custo das sombras da cozinha.

### Compatibilidade e preservação
- Mantidos os módulos de preparo, forno, corte automático em oito fatias, embalagem, manipulação de objetos, portas, salão, controles e menus.
- Nenhuma dependência adicional foi introduzida.

## Como executar

1. Extraia o ZIP do projeto.
2. Abra a pasta `pizza-master-3d` no VS Code.
3. Abra `index.html` com a extensão Live Server.
4. O navegador precisa acessar o CDN do Three.js declarado no import map do HTML.

Também é possível executar `npm start` em um terminal dentro da pasta do projeto, caso o ambiente tenha acesso para baixar/usar `serve` via `npx`.

## Verificação desta entrega

- Sintaxe JavaScript e JSON verificadas localmente.
- Imports relativos, arquivos de destino e referências principais do HTML conferidos estaticamente.
- Não foi possível confirmar a execução visual em navegador nesta sessão; portanto, a apresentação 3D, o percurso completo e o comportamento em tempo real devem ser conferidos no Live Server.

---

# Histórico anterior

# Pizza Master 3D — v0.6.6

## Versão 0.6.6 — fachada, porta automática, céu e cidade

- A porta de madeira da direita foi removida: agora é parede cheia, com cardápio de giz, luminária, banco e vasos.
- A abertura central ficou mais larga (4,4 m) e ganhou uma porta de vidro automática: duas folhas deslizantes e duas laterais fixas, sensor com LED. Abre sozinha quando você se aproxima, de dentro ou de fora, e fecha logo depois. Não usa mais a tecla E.
- Letreiro no prédio da pizzaria: platibanda com placa "PIZZA MASTER", lâmpadas de marquise piscando, filetes de neon e duas pizzas 3D giratórias. Toldo listrado sobre a entrada, janela com adesivo e neon "ABERTO", jardineira e lanternas.
- Novo céu (`js/sky.js`): pôr do sol com gradiente por elevação, sol com halo e raios, nuvens iluminadas pelo sol que se movem devagar, estrelas e lua crescente do lado oposto.
- Nova cidade (`js/city.js`): três fileiras de prédios com quatro estilos de fachada e janelas que brilham, lojas no térreo, letreiros de neon (HOTEL, CINEMA), painel luminoso, luzes de aviso piscando, skyline distante com névoa, rua com faixa de pedestres, semáforos, abrigo de ônibus, árvores, carros em movimento e pedestres.
- Removida a placa solta do pátio; sobrou só o letreiro do prédio.
- Portão na cerca do pátio com caminho de pedra até a rua: dá para sair e passear pelas calçadas, praça e faixa de pedestres (a rua só se atravessa pela faixa, e os carros param quando você atravessa).
- A fachada agora bloqueia o jogador (antes só bloqueava objetos carregados).

# Pizza Master 3D — v0.6.5

## Versão 0.6.5 — céu, letreiro e cidade ao fundo

- Criado céu procedural de fim de tarde com gradiente atmosférico, sol com halo, camadas de nuvens e pássaros distantes.
- Adicionado letreiro externo Pizza Master com moldura iluminada, texto em textura própria e uma pizza gigante construída com geometria 3D, queijo, pepperoni, azeitonas e folhas de manjericão.
- Criada paisagem urbana além do pátio: rua, calçadas, postes, prédios de diferentes alturas, fachadas com janelas iluminadas, varandas, caixas técnicas e antenas.
- Deslocadas as árvores de fundo para as laterais, preservando a leitura visual do letreiro e da linha do horizonte.
- Aumentado o alcance da câmera e afastada a névoa para permitir ver a cidade sem alterar o interior da pizzaria.
- Mantidos os sistemas de cozinha, preparo, forno, corte, embalagem, salão, pátio e menu.

## Novidades da versão 0.6.4 — Pátio externo

- A porta dos fundos agora dá acesso a um pátio aberto e explorável.
- Piso de pedra, caminho de entrada e área gramada ao redor.
- Três mesas externas de madeira, com duas cadeiras cada.
- Cercas baixas, vasos, árvores e postes com lanternas.
- Colisões do mobiliário externo e limites de movimentação ampliados após a porta.
- A porta de saída mantém a interação pela tecla E.

## Como acessar o pátio

1. Vá até a porta de saída no fundo do salão.
2. Mire na porta e pressione E para abri-la.
3. Atravesse a porta usando WASD.
4. Explore o caminho, mesas e decoração do pátio.

# Pizza Master 3D — versão 0.6.3

## Novidades da 0.6.3 — HUD limpo e menu de controles

- Removido o quadro central “CARDÁPIO” que ficava entre os dois pôsteres do salão.
- Removida a faixa permanente de instruções e atalhos do HUD.
- A tecla `ESC` abre o menu de pausa, que oferece as opções “Continuar” e “Controles”.
- A tela “Controles” reúne movimentação, interação com objetos, ferramentas, preparo, forno e tecla de pausa.

## Novidades da 0.6.0 — correções e acabamento

**Correções**
- Corrigido o cache de destaque das fatias clonadas (material inválido ao mirar numa fatia, que podia quebrar o render e "sumir" partes da cena).
- Corrigido o colisor da bancada de finalização (maxY 1.06 → 1.0): agora é possível soltar o cortador sobre a bancada.
- A massa original deixa de ser um obstáculo fantasma depois do corte.
- Mensagem correta ao clicar com o cortador depois da pizza já cortada.
- Utensílios não podem mais ser soltos dentro da caixa aberta; soltar usa o mesmo deslocamento lateral da mão.
- Colisores estáticos agora são calculados uma vez (menos custo por quadro).

**Usabilidade**
- Marcador de colocação (verde = local exato, âmbar = espaço livre mais próximo).
- Mira acende ao apontar para algo interativo.
- Clique com objeto na mão não solta mais por engano (soltar é com E).
- Cortador com animação e roda girando a cada corte; fatias se afastam levemente após o corte.
- Menu do jogo com opção de consultar controles; HUD sem instruções permanentes.

**Visual**
- Azulejos metrô, rodapés, tapete, letreiro de neon, quadros, lâmpada pendente sobre a bancada e vinheta.
- Bancada de finalização com frisos de inox, placa, aro e cabo da tábua, temperos e guardanapos.
- Caixa de pizza com estampa de marca; cortador com protetor e argola.
- Tela inicial com etapas do jogo.

---

## Base anterior — 0.5.4

## Correção da divisão da pizza e alinhamento da bancada

Esta versão continua a partir da 0.4.8 e adiciona o ciclo de finalização: retirar a pizza do forno, levar à bancada, cortar em fatias, embalar e entregar.

## O que há nesta versão

- Ambiente de pizzaria em 3D com câmera e movimentação em primeira pessoa.
- Manipulação livre de objetos com mouse, setas, scroll e colisões deslizantes.
- Massa fina, rolo com movimento de vai e volta e cobertura limitada ao disco da pizza.
- Molho, muçarela e seis coberturas individuais: pepperoni, calabresa, cogumelos, azeitonas, pimentão e bacon.
- Pá de pizza para transportar a pizza até o forno e retirar quando estiver pronta.
- Forno com porta articulada, temperatura ajustável, cronômetro e estados de cozimento.
- Nova bancada de finalização com cortador e caixa de pizza articulada. A caixa fica apoiada dentro da área útil do tampo; a pizza é alinhada ao centro exato da tábua de finalização.
- Quantidade fixa de 8 fatias, sem menu ou teclas de seleção.
- Corte simplificado: com o cortador na mão, clique quatro vezes em qualquer parte da pizza. Cada clique cria automaticamente um corte completo pelo centro; ao concluir os quatro cortes, cada uma das 8 fatias passa a ser um objeto 3D separado.
- Colocação individual das fatias na caixa, fechamento da tampa e entrega no balcão.
- Feedback de conclusão do primeiro pedido, com avaliação básica do ponto do forno.

## Como executar

1. Extraia o ZIP.
2. Abra a pasta no VS Code.
3. Execute `index.html` com Live Server.

Alternativa com Python:

```bash
python -m http.server 8000
```

Abra `http://localhost:8000` no navegador. É necessária conexão com a internet para carregar o Three.js pelo CDN.

## Controles

Pressione `ESC` para abrir o menu de pausa e escolha **CONTROLES** para consultar os comandos durante o jogo.

| Tecla / ação | Função |
|---|---|
| WASD | Movimentar |
| Mouse | Olhar |
| Shift | Correr |
| Clique esquerdo ou E | Pegar objeto sob a mira |
| Clique esquerdo + mover mouse | Usar rolo, molho e coberturas |
| Clique esquerdo com cortador na mão | Fazer automaticamente o próximo corte |
| E | Soltar objeto, abrir/fechar forno, encaixar pizza na pá ou interagir com caixa/balcão |
| Setas | Mover o objeto segurado ao redor da visão |
| Shift + setas | Ajuste maior da posição do objeto |
| R | Girar objetos compatíveis enquanto estiver segurando |
| Scroll / PageUp / PageDown | Aproximar ou afastar o objeto segurado |
| Home | Centralizar e restaurar a distância padrão |
| `[` e `]` | Diminuir/aumentar temperatura ao mirar no forno |
| ESC | Abrir o menu de pausa |

## Fluxo completo da primeira pizza

### Preparar

1. Pegue o rolo, mantenha o clique esquerdo pressionado e mova o mouse repetidamente para cima e para baixo sobre a massa. Faça passadas de ida e volta; ficar parado não gera progresso.
2. Pegue a tigela de molho e faça passadas em faixas até o medidor chegar a 100%.
3. Distribua a muçarela por toda a pizza até chegar a 100%.
4. Escolha os potes de coberturas e passe cada cobertura por toda a superfície. O medidor precisa alcançar 100%.

### Assar

5. Pegue a pá de pizza, aproxime-se da bancada de preparo e pressione `E`. A pizza encaixa automaticamente.
6. Leve a pá carregada até o forno. Mire na estação e pressione `E`. Se a porta estiver fechada, o primeiro toque abre; o segundo coloca a pizza no forno.
7. Aguarde o cozimento. Ajuste a temperatura com `[` e `]` enquanto mira no forno. A 230°C, o ponto ideal leva aproximadamente 27 segundos.
8. Quando a pizza estiver pronta, aproxime-se com a pá, mire no forno e pressione `E`. Se a porta estiver fechada, o primeiro toque abre e o segundo retira a pizza.

### Finalizar e entregar — novidade da 0.5

9. Com a pá carregada, aproxime-se da bancada central de finalização e pressione `E` para colocar a pizza na tábua.
10. Pegue o cortador. A pizza sempre será dividida em 8 fatias; não é necessário escolher a quantidade.
11. Mire em qualquer parte da pizza e dê quatro cliques esquerdos. Cada clique cria automaticamente um corte completo que passa pelo centro. Não é necessário arrastar o mouse nem acertar as bordas.
12. Quando a pizza for dividida, pegue cada fatia individualmente e mire na caixa aberta. Pressione `E` para colocar a fatia dentro dela.
13. Depois de guardar todas as fatias, mire na caixa aberta e pressione `E` para fechar a tampa.
14. Pegue a caixa fechada, leve-a ao balcão de atendimento e pressione `E` para concluir a entrega.

## Estrutura

- `index.html`: estrutura e HUD.
- `css/style.css`: interface e apresentação.
- `js/main.js`: inicialização e loop de animação.
- `js/scene.js`: cenário, equipamentos e modelos do ambiente.
- `js/player.js`: câmera e movimentação.
- `js/interaction.js`: seleção, manipulação e uso das ferramentas.
- `js/pizza.js`: preparo, cobertura, forno, cortes, fatias, caixa e entrega.
- `js/ui.js`: HUD, menu de pausa, guia de controles, barras de progresso e painéis do forno/finalização.
- `js/utils.js`: geometrias e texturas auxiliares.

## Observações

- A pizza é sempre dividida em 8 fatias. Com o cortador na mão, quatro cliques em qualquer ponto da pizza criam quatro linhas completas pelo centro, distribuídas automaticamente para formar oito fatias iguais.
- A caixa só pode ser fechada depois que todas as fatias estiverem dentro dela.
- A entrega do primeiro pedido encerra o ciclo de finalização desta versão. Clientes, pedidos dinâmicos, dinheiro e estoque serão adicionados em versões posteriores.
- Ao liberar o mouse com `ESC`, a simulação também pausa; o forno e a animação da tampa não avançam enquanto o jogo estiver pausado.


## Correção 0.5.4 — fatias alinhadas na bancada

- Alinhado o ponto de apoio da pizza ao centro geométrico e à altura superior da tábua circular de finalização; removida a folga vertical extra para a pizza repousar corretamente no tampo.
- Substituída a geometria extrudada das fatias por setores 3D horizontais com topo, fundo, parede curva e laterais fechadas.
- Removido o pequeno deslocamento radial independente de cada fatia; as oito partes permanecem reunidas e alinhadas após o corte.
- Mantidos o cortador, a caixa articulada, os controles e as demais etapas.


## Versão 0.6.1 — Salão de clientes e nova divisória

- Removido o balcão isolado e aberta a antiga parede frontal da cozinha.
- Criado um balcão comprido no lugar da antiga parede, dividindo a cozinha e o salão.
- Criadas laterais de divisória e uma portinhola funcional no canto direito (tecla E).
- Ampliada a loja para a frente, criando um pequeno salão de clientes com três mesas e cadeiras de madeira.
- Adicionados vasos, plantas, aparador, cardápio e luminárias pendentes na área de clientes.
- Criada uma porta de saída no fundo do salão (tecla E), com soleira externa neutra pronta para receber o futuro espaço ao ar livre.
- O jogador começa na cozinha e pode passar ao salão pela portinhola.

Abra `index.html` com um servidor local (por exemplo, Live Server).


## Versão 0.6.2 — salão ampliado e cadeiras orientadas

- Aumentada a profundidade do salão de clientes, mantendo a cozinha e a divisória na posição original.
- Reorganizadas quatro mesas pequenas de madeira ao longo das paredes laterais, com oito cadeiras viradas para as mesas e corredor central livre.
- Cadeiras giradas para ficarem de frente para a mesa, com os encostos voltados para fora.
- Reposicionados aparador, plantas, cardápio e luminárias para evitar bloqueios e sobreposições.
- Tapete central transformado em passadeira longitudinal para destacar o caminho livre.
- Porta de saída e abertura da fachada movidas para o novo fundo do salão; ampliados os limites de movimentação do jogador.
- Mantidos os sistemas da cozinha, corte, embalagem, interações e pedidos da versão anterior.

### Correção visual do céu (0.7.0)

- Removido o disco solar exagerado; permanece um brilho atmosférico suave de fim de tarde.
- As cúpulas do céu e das nuvens acompanham a posição da câmera para evitar paralaxe durante a exploração.

## Ajuste de layout — Rua frontal
- Removidas as duas ruas perpendiculares, os edifícios e o mobiliário que existiam exclusivamente nessas áreas.
- Mantida uma única rua contínua em frente à pizzaria, com trânsito, semáforos, faixa de pedestres, árvores e passeios.
- Limites de exploração ajustados para manter o jogador na área da rua frontal e permitir o retorno pela travessia central.

## Vida urbana animada — modelos GLB

- Substituídos os pedestres geométricos por 10 personagens 3D baseados nos sete modelos enviados (quatro masculinos e três femininos). As animações `Man_Walk`, `Walk` e `Walking` existentes nos arquivos são reproduzidas por `AnimationMixer`.
- Substituídos os carros procedurais por nove modelos GLB variados: sedãs, SUV, viatura, táxi, esportivos, hatchback e station wagon.
- As rodas dos veículos são destacadas dos nós originais e recebem pivôs no próprio centro geométrico. A rotação é calculada pela velocidade efetiva de cada carro, inclusive quando reduz a velocidade ou para nos semáforos.
- Os modelos são carregados localmente de `assets/models/` com `GLTFLoader`, clonados de forma segura para personagens com esqueleto e normalizados para dimensões coerentes no cenário.
- Caso um arquivo GLB falhe ao carregar, a cena mantém os personagens e veículos procedurais de reserva, evitando interromper a inicialização.
- Créditos e organização dos arquivos estão em `assets/models/README.md`.