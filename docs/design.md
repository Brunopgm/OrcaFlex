# Design: OrcaFlex (orçamento de produtos)

Status: rascunho com os ajustes pedidos até 12/12/2026. As **premissas assumidas** no fim precisam de confirmação.

## Objetivo

Aplicação genérica para simular e, se quiser, salvar orçamentos de produtos. O exemplo de uso é uma vidraçaria orçando janelas, mas o produto pode ser qualquer coisa composta de itens cadastrados (vidro, roldana, kit de instalação etc.).

## Escopo da fase 1

- **Simulação** sem salvar: dados do cliente, lista de produtos com quantidade e medidas, e total na hora.
- **Adicionar produto:** o usuário escolhe um **modelo fechado** existente ou cria um **produto personalizado**, montado com itens previamente cadastrados. Pode criar vários personalizados.
- **Salvar:** guarda o orçamento numa lista em **memória** (some ao recarregar).
- **Orçamentos salvos:** tabela com número, cliente, valor e lápis para editar. O lápis abre um modal com todos os dados. Há filtro por telefone.
- **Responsivo:** celular, iPad e desktop.
- Dados fixos, sem base, sem API, sem login. Preços e dados de clientes fictícios.

## Fora de escopo agora

Descontos, login, edição de preços pela interface, base de dados, servidor de APIs e hospedagem. Ver "Decisões pendentes".

## Stack

| Área | Escolha |
|---|---|
| Interface | Vue 3 + Vite + TypeScript |
| Testes unitários e de componente | Vitest + Vue Test Utils |
| Testes ponta a ponta (E2E) | Playwright, nos três tamanhos de tela |
| Qualidade | ESLint e checagem de tipos (`vue-tsc`) |
| Base de dados (futuro) | Firebase (Firestore), apenas documentado, **não implementado** |

## Modelo de dados (fase 1, dados fixos)

- **Item cadastrado** (também chamado de material ou componente): `id`, `nome`, `unidade` (`un` ou `m2`), `precoCentavos` (por unidade de medida).
  - Exemplos: Vidro A (`m2`), Vidro B (`m2`), kit de instalação padrão, kit de instalação Versolik (mais caro), fechadura/trinco, trilho, roldanas, puxador.
- **Modelo fechado:** `id`, `nome`, `itens` (lista de ids de itens cadastrados) e `precoFechadoCentavos` (opcional).
  - Padrão: Vidro A, kit padrão, fechadura/trinco.
  - Versolik: Vidro A, kit Versolik, fechadura/trinco.
  - Stanley: Vidro A, trilho, roldanas, fechadura/trinco.
- **Produto do orçamento:** `tipo` (`fechado` ou `personalizado`) e `quantidade` (inteiro ≥ 1).
  - `fechado`: `modeloId` e, se o modelo tiver item em `m2`, `areaCentesimosM2` (área por unidade; 150 = 1,50 m²).
  - `personalizado`: `nome` e `itens`, cada um com `itemId` e `quantidade` (item `un`) ou `areaCentesimosM2` (item `m2`).
- **Orçamento:** `id`, `numero` (sequencial), `criadoEm` (data atual, automática), `cliente` (`nome`, `telefone`, `email`), `produtos`, `totalCentavos`.

Dinheiro sempre em centavos inteiros. A área também é inteira (centésimos de m²), para evitar erro de ponto flutuante.

## Cálculo

Para cada produto: preço de uma unidade × quantidade. O total é a soma dos produtos.

- Modelo fechado com `precoFechadoCentavos`: o preço fechado vale no lugar da soma dos itens daquele modelo (inclusive a parte por m²) e não afeta os outros modelos.
- Caso contrário, o preço de uma unidade é a soma dos itens:
  - item `un`: `precoCentavos × quantidade do item`;
  - item `m2`: `precoCentavos × área em m²`.
- Arredondamento: meio para cima, uma vez por linha de produto, em centavos.

Função pura, escrita com TDD, sem dependência de Vue.

## Telas

### Simulação

- **Dados do cliente:** nome, telefone, e-mail e data do orçamento. A data é preenchida automaticamente.
- **Lista de produtos:** cada produto mostra seus itens e preços, com campo de quantidade, área por unidade quando houver item em m², preço por unidade, subtotal e botão para remover.
- **Adicionar produto:** abre um modal com duas opções.
  - *Modelo fechado:* lista os modelos cadastrados; um modelo já adicionado aparece desabilitado.
  - *Personalizado:* nome do produto e lista de itens cadastrados. O usuário marca os itens e informa a quantidade (item `un`) ou a área (item `m2`). Mostra o preço por unidade antes de adicionar.
- **Resumo:** linhas, total, botões Salvar e Limpar. Entradas inválidas (negativo, vazio, texto) mostram mensagem clara.

### Orçamentos salvos

- Tabela com as colunas **Nº, Cliente, Valor** e **Editar** (botão de lápis).
- Campo de filtro por telefone. O filtro compara só os dígitos, ignorando parênteses, espaços e traços.
- O lápis abre um modal com todos os dados do orçamento: número, data, dados do cliente (editáveis), produtos e total.

### Responsividade

Todas as telas e modais funcionam em celular (cerca de 390 px), iPad (768 a 1024 px) e desktop (1280 px ou mais). Layout fluido, sem rolagem horizontal da página (a tabela larga rola dentro de uma caixa), alvos de toque de pelo menos 44 px.

## Camada de acesso a dados

As telas não leem os dados fixos diretamente. Elas usam uma interface (repositório) que hoje devolve dados fixos e guarda os orçamentos em memória. Mais adiante, ela é trocada por uma implementação com API/Firebase sem mexer nas telas. Mudanças nessa interface são avisadas pelo validador, por serem o futuro contrato de API/base.

## Firebase (futuro, apenas documentado)

Quando houver base, a intenção é usar Firestore com coleções `itens`, `modelos` e `orcamentos`, espelhando o modelo de dados acima.

- A configuração web do Firebase não é segredo, mas **as regras do Firestore são a proteção**: nada de regra aberta (`if true`); exigir autenticação.
- Nome, telefone e e-mail de clientes são **dados pessoais**: regras de acesso restritas, nada deles em logs, e só dados fictícios em testes e fixtures.
- O filtro por telefone vai precisar de um campo normalizado (só dígitos) e, provavelmente, de um índice.
- Configuração por variáveis de ambiente (`VITE_*`), nunca valores fixos no código; `.env` fora do git e `.env.example` sem valores.
- Qualquer coleção ou campo novo é avisado pelo validador.
- Hospedagem (por exemplo Firebase Hosting) ainda não decidida.

## Estratégia de testes

- **Unitários (Vitest):** cálculo de preço (fechado, personalizado, preço fechado), arredondamento, entradas inválidas, filtro por telefone.
- **Componente (Vitest + Vue Test Utils):** campos, subtotais, total, modal de adicionar produto, tabela, modal de edição.
- **E2E (Playwright), em celular, iPad e desktop:** preencher cliente, ajustar quantidade e área, adicionar modelo fechado, criar dois produtos personalizados, salvar, filtrar por telefone, editar pelo lápis.
- Cada passo do plano nasce com teste que falha antes do código (TDD).

## Premissas confirmadas

1. **Metragem:** por ora, só o vidro é cobrado por m²; os demais itens dependem só da quantidade.
2. **Preço fechado:** definido por modelo. Quando existe, substitui a soma inteira daquele modelo e não afeta os outros.

## Premissas assumidas (a confirmar)

1. Para salvar, **nome e telefone são obrigatórios**; o e-mail é opcional.
2. O produto **personalizado** é sempre a soma dos itens; preço fechado existe só em modelo fechado.
3. No modal de edição, os **dados do cliente** são editáveis. A edição dos produtos reaproveita os controles da simulação (a detalhar).
4. O **número** do orçamento é sequencial e automático.
5. No modelo fechado, a quantidade de cada item é uma só por unidade; no personalizado, o usuário define a quantidade de cada item.

## Decisões pendentes

Base de dados, servidor de APIs, hospedagem, autenticação, edição de preços pela interface e integração com Firebase. Os próximos passos estão em `docs/roadmap.md`.
