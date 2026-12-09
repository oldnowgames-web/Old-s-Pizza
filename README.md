# Old Pizza’s — v0.11.0

- Novo nome do jogo: **Old Pizza’s** (letreiros, caixa, balcão, capacho, neon, outdoor, HUD e menus).
- Nova tela inicial com pizza 3D giratória, **Créditos** e **Como jogar**.
- As chaves de save (`pizzaMaster3D.*`) foram mantidas para não perder o progresso.

# Old Pizza’s — v0.10.2

## Ajuste — tutorial e abertura da pizzaria
- A pizzaria começa **FECHADA** na primeira partida: nenhum cliente entra e o relógio do jogo fica parado até o tutorial ser concluído ou pulado. O HUD mostra `PIZZARIA FECHADA` / `FECHADA · TREINAMENTO` / `PIZZARIA ABERTA`.
- Ao chegar na etapa "Receba seu primeiro pedido", entra **um cliente de treino** (sem perda de paciência). Ao concluir ou pular, a loja abre e o relógio começa a correr.
- Refazer o tutorial pelo menu de pausa não fecha a loja depois que ele já foi concluído.
- Novo painel do tutorial: textos maiores, grupos de etapas (Básico, Preparo, Pedido, Forno, Entrega, Gestão), barra de progresso, teclas em destaque, animação de entrada e selo "Etapa concluída".
- Destaque pulsante no HUD citado pelo passo e marcador 3D flutuante sobre rolo, forno, balcão, computador e recebimento.
- Botão "Pular tutorial" agora pede um segundo clique de confirmação.
- Com o Painel Financeiro/Administração abertos, o guia vira uma faixa compacta no topo e deixa de cobrir botões como CONFIRMAR COMPRA.
- O marcador 3D agora acompanha cada ação: área de preparo, rolo, massa, potes de molho/muçarela/coberturas pedidas, pá, forno, cortador, bancada de finalização, caixa, balcão, computador e recebimento.
- Nova **tela inicial em tela cheia** com CONTINUAR (mostra dia, saldo e reputação salvos; desativado se não há save) e NOVO JOGO. Se houver progresso salvo, NOVO JOGO abre um aviso mostrando o que será apagado; ao confirmar, o save (economia, relógio, administração, reputação e tutorial) é apagado e a página recarrega com tudo zerado. Código em `js/saveGame.js`.
- O recebimento de mercadorias agora fica **na frente da pizzaria**, ao lado da porta (x ≈ 3,1; z ≈ 14,5): chega uma caixa por ingrediente, com a imagem (emoji) dele na frente. O tutorial leva o jogador até lá.
- No passo do forno, o guia vira um cartão compacto no canto inferior esquerdo e não cobre mais o painel do forno.
- O computador da pizzaria foi movido para a parede esquerda da cozinha, logo depois da divisória (x ≈ -4,53; z ≈ 3,1), virado para o centro da cozinha.


## Ajuste de disposição — computador e geladeira
- O terminal administrativo foi transferido para a parede do fundo da cozinha, no local indicado para o computador.
- A geladeira alta foi movida para o canto onde ficava o terminal, junto à parede direita.
- As áreas de interação e colisão acompanham as novas posições. O acabamento visual das melhorias da geladeira também foi reposicionado.
- A bancada de preparo e o freezer lateral permanecem nas posições da revisão anterior.


## Correção visual — bancada de preparo restaurada
- A bancada de madeira, o tampo de aço, a tábua de pizza, os utensílios e os pontos de colisão permanecem iguais à disposição da versão 0.9.0.
- O freezer que havia sido colocado muito próximo à frente da bancada foi reposicionado para a lateral esquerda da cozinha, junto à área de armazenamento.
- A área de interação do freezer acompanha a nova posição, mantendo o acesso ao estoque sem bloquear a fabricação das pizzas.

## Versão 0.10.2 — Tutorial prático guiado, administração e expansão

### Estoque físico e consumo durante a fabricação
- Criado `js/inventory.js` com os oito ingredientes que já existiam no jogo: molho, muçarela, pepperoni, calabresa, cogumelos, azeitonas, pimentão e bacon. Cada item tem quantidade em gramas, mínimo, capacidade, custo médio de aquisição e qualidade média do lote.
- A cozinha conserva geladeira, freezer físico, prateleiras e caixas de recebimento. Geladeira, freezer e prateleiras abrem a mesma consulta integrada de estoque.
- O estoque inicial funciona como carga de abertura da pizzaria. Molho e muçarela são consumidos ao preencher novas células da pizza; coberturas são consumidas à medida que cada peça é colocada. O jogador não consegue consumir além do disponível e a cobertura não avança no medidor quando o ingrediente acaba.
- O painel exibe estoque disponível, mínimo recomendado, capacidade, qualidade, custo médio, reserva para entregas e alertas de nível baixo/esgotado. O relatório financeiro também discrimina consumo, energia, manutenção de equipamentos e folha de pagamento. Geladeira e prateleiras também abrem a aba de estoque por interação no cenário.
- A capacidade combina equipamento de refrigeração e bônus do auxiliar. Não há estoque negativo.

### Fornecedores, compras e recebimento
- Criado `js/suppliers.js` com três fornecedores fictícios: Distribuidora Econômica (mais barata, mínimo de três pacotes e entrega lenta), Distribuidora Express (pedido de um pacote e entrega rápida) e Fornecedor Premium (preço maior e qualidade superior).
- O jogador escolhe um fornecedor e pode montar um único pedido com vários ingredientes e quantidades. O painel mostra o subtotal de cada item e o total geral antes da confirmação. Compra sem saldo ou sem capacidade reservada é recusada.
- A compra desconta dinheiro no momento da confirmação e reserva o espaço para a mercadoria em trânsito. O estoque não aumenta antes da chegada. Quando o prazo termina, caixas aparecem na área física de recebimento; o jogador precisa ir até elas e pressionar E para guardar os itens.
- O recebimento pré-valida a capacidade de todas as mercadorias prontas, evitando que uma entrega seja parcialmente adicionada e duplicada numa nova tentativa.

### Qualidade dos lotes e contabilidade de estoque
- Os lotes Econômico, Padrão e Premium possuem pontuações de qualidade diferentes. Ao misturar lotes, o inventário calcula uma média ponderada pela quantidade. Essa qualidade compõe a avaliação da pizza, sem substituir a receita correta, cobertura, cozimento, corte ou atendimento.
- A compra do estoque é registrada como aquisição de ativo e reduz o caixa, mas não entra imediatamente como despesa operacional. O custo do ingrediente passa a compor o custo das mercadorias vendidas no momento em que é realmente consumido. Assim, a compra e o consumo não são cobrados duas vezes.
- O custo fixo da massa continua sendo reconhecido na venda da pizza. Ingredientes desperdiçados em uma preparação descartada permanecem como custo de consumo, mesmo sem venda.

### Equipamentos, manutenção e equipe
- Criado `js/upgrades.js`: forno profissional/industrial reduz o tempo de preparo, geladeira intermediária/avançada amplia a capacidade por ingrediente e bancada ampliada/profissional reduz o deslocamento necessário do rolo. As melhorias também recebem acabamentos físicos adicionais no ambiente 3D.
- Forno, geladeira e bancada sofrem desgaste gradual conforme a produção. A aba Equipamentos mostra condição e valor de manutenção; o reparo restaura a condição e é lançado no sistema financeiro.
- Criado `js/staff.js` com Atendente, Pizzaiolo e Auxiliar. Cada cargo fornece bônus passivos nesta versão: mais paciência para clientes, preparo mais eficiente ou capacidade de armazenamento. Contratação e demissão são salvas; salários são lançados uma vez ao fechar cada expediente ativo. A contratação é bloqueada quando o caixa não cobre o primeiro salário e o fechamento é impedido se não houver saldo para a folha.

### Personalização e painel administrativo
- Criado `js/management.js`, que coordena estoque, fornecedores, melhorias, equipe, personalizações e salvamento.
- O terminal físico da pizzaria e a opção **ADMINISTRAÇÃO DA PIZZARIA** no menu de pausa abrem o painel com Visão geral, Estoque, Fornecedores, Equipamentos, Funcionários e Personalização.
- Cinco decorações compráveis são instaladas como objetos 3D e reaparecem após carregar o jogo. A interface também apresenta a estrutura de futuras expansões de cozinha, salão e pátio; as grandes reformas continuam planejadas para atualizações posteriores.
- A área de recebimento é ativada somente quando há mercadorias prontas. Geladeira e prateleiras podem ser usadas para abrir diretamente a consulta de estoque.

### Salvamento e compatibilidade
- Os dados de administração são salvos separadamente na chave versionada `pizzaMaster3D.management.v1`. O save financeiro `pizzaMaster3D.economy.v1` e a reputação `pizzaMaster3D.reputation.v1` da versão 0.9.0 são preservados; ao iniciar a 0.10.1 pela primeira vez, o inventário e os equipamentos recebem valores iniciais sem apagar saldo, histórico ou reputação.
- O salvamento inclui quantidades, custo médio, qualidade, frações de centavo acumuladas, compras, entregas pendentes, upgrades, condição dos equipamentos, funcionários, folha já paga e personalizações.
- Dados ausentes ou corrompidos retornam a valores iniciais seguros. O salvamento é atualizado periodicamente e antes de sair da página.

### Verificação da versão 0.10.2
- `npm test`: 27 testes automatizados aprovados, incluindo consumo real e bloqueio de estoque insuficiente, contabilização sem duplicidade, compra e reserva de capacidade, recebimento físico, limite de saldo, qualidade de lotes, upgrades, manutenção, funcionários, folha, decoração, persistência e compatibilidade com saves da 0.9.0.
- Sintaxe dos módulos JavaScript, imports locais, estrutura HTML e caminhos dos assets foram verificados estaticamente.
- A execução visual completa em navegador/WebGL não foi confirmada nesta sessão. O painel, a interação com geladeira/prateleiras, as caixas de recebimento e a aparência dos upgrades devem ser conferidos pelo Live Server.

---

# Pizza Master 3D — v0.9.0

## Versão 0.9.0 — Sistema financeiro, economia e reputação

### Dinheiro, vendas e pagamentos
- Criado `js/economy.js` como fonte central de saldo, vendas, gorjetas, custos de ingredientes, despesas operacionais, lucro, transações, histórico de vendas e fechamento de expediente.
- Saldo inicial de R$ 500,00. Os valores são armazenados em centavos e exibidos com formatação brasileira.
- Tabela de preços por receita: Pepperoni R$ 32,00; Calabresa R$ 30,00; Vegetariana R$ 34,00; Especial R$ 42,00; Da Casa R$ 38,00; Suprema R$ 44,00.
- O pagamento só é processado depois da entrega válida da caixa ao pedido ativo. A qualidade final ajusta o valor recebido; cada ID de pedido é registrado como pago e guardado em uma lista persistente para impedir duplicidade.
- Gorjetas são independentes das vendas e têm chance variável apenas para avaliações altas. Qualidade e paciência restante influenciam a chance e o valor.
- O custo dos ingredientes usa a cobertura de molho e queijo e as quantidades reais de coberturas registradas no snapshot da pizza. Ingredientes extras ou desperdício aumentam o custo do pedido.

### Despesas e fechamento de expediente
- Na versão 0.9.0, os custos eram reconhecidos na entrega; desde a 0.10.1, os ingredientes do estoque são reconhecidos no consumo real durante o preparo, e o custo fixo da massa continua na venda.
- Energia elétrica e manutenção são registradas no fechamento manual do expediente. Há uma parcela fixa diária e um adicional calculado pelo tempo real de forno ativo.
- O fechamento gera um relatório com quantidade de pedidos, faturamento, gorjetas, custo dos ingredientes, despesas operacionais, lucro líquido, saldo final e reputação.
- O fechamento não apaga o saldo acumulado. Um expediente sem atividade não gera cobrança; fechar novamente após o fechamento não duplica as despesas do dia anterior.
- Lucro líquido segue: vendas + gorjetas − custos dos ingredientes − despesas operacionais.

### Reputação e influência sobre o negócio
- Criado `js/reputation.js` com reputação de 0 a 100, estrelas, média de avaliações, histórico e persistência própria.
- Cada avaliação concluída altera a reputação por média móvel ponderada de 6%, evitando mudanças bruscas causadas por um único cliente.
- A reputação influencia gradualmente a frequência de chegada de novos clientes e a paciência inicial, sem impedir a continuidade do jogo.

### Painel financeiro
- Opção **PAINEL FINANCEIRO** adicionada ao menu de pausa (ESC).
- O painel mostra saldo, faturamento do expediente, gorjetas, custo dos ingredientes, despesas operacionais, lucro diário e acumulado, reputação, média de avaliações, pedidos vendidos, receita mais vendida, histórico de vendas, despesas, evolução da reputação e relatórios anteriores.
- O painel inclui a ação **FECHAR EXPEDIENTE E REGISTRAR DESPESAS**. O relatório é calculado a partir das movimentações reais registradas.
- O HUD também mostra saldo e reputação; o painel de pedidos informa o preço da receita solicitada.

### Salvamento e compatibilidade
- Economia salva em `localStorage` na chave versionada `pizzaMaster3D.economy.v1`; reputação salva separadamente em `pizzaMaster3D.reputation.v1`.
- Dados ausentes ou inválidos são recuperados com valores padrão seguros. O sistema não sobrescreve o salvamento de outros sistemas do jogo.
- O saldo, transações, vendas, gorjetas, custos, despesas, relatórios, IDs de pedidos pagos e reputação continuam salvos entre sessões.
- Mantidos os módulos de clientes, fila, portas, fabricação, forno, corte em oito fatias, embalagem, entrega, cidade, modelos, controles e menu da versão 0.8.0. Nenhuma dependência foi adicionada.

### Verificação da versão 0.9.0
- Sintaxe dos módulos JavaScript, JSON do `package.json`, imports relativos, IDs do HTML e caminhos locais foram verificados.
- Testes automatizados em Node (`npm test`) validaram o saldo inicial, cálculo de venda, gorjeta, custo de ingredientes, bloqueio de pagamento duplicado inclusive após reload, fechamento de expediente, persistência entre instâncias, recuperação de armazenamento corrompido, atualização gradual da reputação e integração do callback de conclusão de pedido.
- A execução visual completa em navegador/WebGL não foi confirmada nesta sessão. A interface financeira e o ciclo completo de atendimento devem ser conferidos no Live Server.

---

# Pizza Master 3D — v0.8.0

## Versão 0.8.0 — Clientes NPC, pedidos e atendimento

### Clientes e circulação
- Criado `js/customers.js` para gerenciar até quatro clientes simultâneos usando clones esqueléticos dos dez modelos GLB que `js/city.js` já carrega para os pedestres. Os recursos dos modelos são compartilhados; cada cliente possui seu próprio `AnimationMixer`.
- Clientes chegam pela calçada frontal, atravessam o pátio e a porta automática, caminham até uma fila de quatro posições no lado dos clientes do balcão, recebem a caixa, reagem à avaliação e saem pela mesma rota.
- Animações de caminhada usam os clips `Walk`, `Walking` ou nomes equivalentes disponíveis no GLB. Em espera, a caminhada para; clips Idle existentes e movimentos suaves de cabeça/postura são usados quando disponíveis. Personagens provisórios são utilizados como fallback se nenhum modelo carregado estiver disponível.
- A porta automática agora considera as posições dos NPCs e mantém o vão livre durante a entrada e a saída. Os clientes são atualizados somente durante a partida; o menu de pausa com ESC congela a simulação.

### Pedidos, painel e avaliações
- Criado `js/orders.js` com receitas aleatórias compostas por molho, muçarela e coberturas reais (`pepperoni`, `calabresa`, `mushroom`, `olive`, `pepper`, `bacon`). Nenhum novo ingrediente foi adicionado.
- A fila tem limite de quatro clientes, incluindo o cliente em atendimento. Cada pedido possui identificador exclusivo, tempo de espera, paciência e status de preparo. A paciência diminui desde a chegada do cliente e influencia a avaliação.
- Novo painel compacto mostra pedido atual, ingredientes, tempo, paciência e quantidade na fila; uma pequena avaliação pós-entrega mostra estrelas e os critérios de ingredientes, cobertura, cozimento, corte e tempo. O HUD e o menu de controles anteriores foram preservados.

### Integração com a fabricação e entregas repetidas
- `js/pizza.js` mantém o fluxo original: abrir massa, molho, queijo, coberturas, forno, pá, corte em oito fatias, embalagem e entrega. O pedido é associado à caixa e uma caixa sem vínculo ou vinculada a outro pedido é recusada.
- A avaliação compara as coberturas solicitadas com os IDs realmente registrados na pizza, cobertura, cozimento, oito fatias embaladas e tempo de atendimento.
- Após a entrega, a bancada, massa, caixa, máscaras de progresso e estado do forno são reiniciados para o próximo pedido. Geometrias e materiais gerados para fatias e marcas de corte são liberados sem descartar recursos compartilhados. Materiais da massa são isolados por ciclo para evitar que o cozimento anterior altere a próxima pizza.
- `js/main.js` integra clientes e pedidos ao loop de atualização, e ambos pausam quando o jogador abre o menu com ESC.

### Compatibilidade e execução
- Versão, título da página e HUD atualizados para 0.8.0. O `package.json` mantém o comando `npm start` e não adiciona dependências.
- Para executar: extraia o ZIP, abra a pasta `pizza-master-3d` no VS Code e inicie `index.html` com Live Server. O navegador precisa acessar o CDN do Three.js declarado no import map.

### Verificação da versão 0.8.0
- Sintaxe dos módulos JavaScript, JSON, imports relativos, existência dos dez modelos de personagens e referências HTML verificadas estaticamente.
- A execução visual completa em navegador/WebGL não foi confirmada nesta sessão. A movimentação dos clientes dentro da cena, o percurso junto a móveis e o ciclo completo de fabricação/entrega devem ser conferidos no Live Server.

---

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

## Tutorial inicial e relógio do jogo — versão 0.10.1

Na primeira inicialização, o jogo abre automaticamente um tutorial em nove etapas. Ele explica movimentação, interações, fabricação, forno, corte em oito fatias, clientes, pedidos, economia, estoque, fornecedores, administração e fechamento do expediente. O tutorial pode ser pulado e reaberto pelo menu de pausa em **Tutorial do jogo**.

O HUD exibe o dia do expediente, o dia da semana e o horário da pizzaria. O relógio começa às 08:00 e avança um minuto do jogo por segundo real enquanto a partida está ativa, até 23:59. Ao atingir esse horário, o jogo orienta o jogador a fechar o expediente pelo painel financeiro. Menus e pausa congelam o relógio. O fechamento válido do expediente avança o número do dia e reinicia o horário às 08:00. O horário é salvo em `localStorage` separadamente dos dados financeiros e administrativos.


## Tutorial prático guiado — versão 0.10.2

O tutorial deixou de ser uma sequência de telas explicativas. Ele acontece durante a partida e avança automaticamente quando o jogador conclui ações reais. O percurso orienta a movimentação, o recebimento do primeiro pedido, a retirada das ferramentas, a abertura da massa, aplicação de molho e queijo, coberturas corretas, forno, corte em oito fatias, embalagem e entrega. Depois, conduz o jogador pelos painéis financeiro e administrativo, incluindo estoque, fornecedores, equipamentos, funcionários e personalização.

O guia permanece discreto na tela, informa a tarefa atual e oferece dicas contextuais. Pode ser pulado ou reaberto pelo menu de pausa. As etapas de produção são verificadas pelos estados reais da pizza e do pedido; as etapas administrativas são verificadas pela abertura dos painéis e seleção das respectivas abas.
