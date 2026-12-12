# Design: OrcaFlex (orçamento de janelas)

Status: rascunho com os ajustes pedidos em 11/12/2026. As premissas foram confirmadas pelo usuário (ver o fim do documento).

## Objetivo

Aplicação para uma vidraçaria simular e, se quiser, salvar orçamentos de janelas. Cada modelo de janela é composto por componentes, e o preço vem da soma deles.

## Escopo da fase 1

- Tela de simulação: o usuário informa a quantidade e a metragem (m²) de cada modelo e vê subtotais e total na hora, sem salvar.
- Botão "Salvar": guarda o orçamento numa lista "Orçamentos salvos" **em memória** (some ao recarregar).
- Dados fixos, sem base, sem API, sem login.
- Preços fictícios, trocados por valores reais mais adiante.

## Fora de escopo agora

Descontos, clientes, login, edição de preços pela interface, base de dados, servidor de APIs e hospedagem. Ver "Decisões pendentes".

## Stack

| Área | Escolha |
|---|---|
| Interface | Vue 3 + Vite + TypeScript |
| Testes unitários e de componente | Vitest + Vue Test Utils |
| Testes ponta a ponta (E2E) | Playwright |
| Qualidade | ESLint e checagem de tipos (`vue-tsc`) |
| Base de dados (futuro) | Firebase (Firestore), apenas documentado, **não implementado** |

## Modelo de dados (fase 1, dados fixos)

- **Componente:** `id`, `nome`, `unidade` (`un` ou `m2`), `precoCentavos` (por unidade de medida).
  - Exemplos: vidro (`m2`), kit de instalação padrão, kit de instalação Versolik (mais caro), fechadura/trinco, trilho, roldanas.
- **Modelo de janela:** `id`, `nome`, `componentes` (lista de ids) e `precoFechadoCentavos` (opcional).
  - Padrão: vidro, kit padrão, fechadura/trinco.
  - Versolik: vidro, kit Versolik, fechadura.
  - Stanley: vidro, trilho, roldanas, fechadura.
- **Item do orçamento:** `modeloId`, `quantidade` (inteiro ≥ 1) e `areaCentesimosM2` (área por janela, em centésimos de m²; 150 = 1,50 m²).
- **Orçamento:** `id`, `criadoEm`, `itens`, `totalCentavos`.

Dinheiro sempre em centavos inteiros. A área também é inteira (centésimos de m²), para evitar erro de ponto flutuante.

## Cálculo

Para cada item: preço de uma janela × quantidade. O total é a soma dos itens.

- Se o modelo tem `precoFechadoCentavos`, ele vale no lugar da soma dos componentes.
- Senão, o preço de uma janela é a soma dos componentes:
  - componente `un`: `precoCentavos`;
  - componente `m2`: `precoCentavos × área em m²`.
- Arredondamento: meio para cima, uma vez por linha de item, em centavos.

Função pura, escrita com TDD, sem dependência de Vue.

## Tela de simulação

Lista dos modelos. Cada um mostra seus componentes, campos de quantidade e metragem, subtotal e, no rodapé, o total geral. Botões "Limpar" e "Salvar". Entradas inválidas (negativo, vazio, texto) são tratadas e mostram mensagem clara.

## Camada de acesso a dados

As telas não leem os dados fixos diretamente. Elas usam uma interface (repositório) que hoje devolve dados fixos e guarda os orçamentos em memória. Mais adiante, ela é trocada por uma implementação com API/Firebase sem mexer nas telas. Mudanças nessa interface são avisadas pelo validador, por serem o futuro contrato de API/base.

## Firebase (futuro, apenas documentado)

Quando houver base, a intenção é usar Firestore com coleções `componentes`, `modelos` e `orcamentos`, espelhando o modelo de dados acima.

- A configuração web do Firebase não é segredo, mas **as regras do Firestore são a proteção**: nada de regra aberta (`if true`); exigir autenticação.
- Configuração por variáveis de ambiente (`VITE_*`), nunca valores fixos no código; `.env` fora do git e `.env.example` sem valores.
- Qualquer coleção ou campo novo é avisado pelo validador.
- Hospedagem (por exemplo Firebase Hosting) ainda não decidida.

## Estratégia de testes

- **Unitários (Vitest):** cálculo de preço, arredondamento, entradas inválidas.
- **Componente (Vitest + Vue Test Utils):** campos, subtotais, total, botões.
- **E2E (Playwright):** abrir a tela, preencher quantidade e metragem, conferir subtotal e total, salvar e ver o orçamento na lista, limpar.
- Cada passo do plano nasce com teste que falha antes do código (TDD).

## Premissas confirmadas

1. **Metragem:** por ora, só o vidro é cobrado por m²; os demais componentes dependem só da quantidade. A área é informada por janela.
2. **Preço fechado:** definido por modelo. Quando existe, substitui a soma inteira daquele modelo (inclusive a parte por m²) e não afeta os outros modelos.

## Decisões pendentes

Base de dados, servidor de APIs, hospedagem, autenticação, edição de preços pela interface e integração com Firebase. Os próximos passos estão em `docs/roadmap.md`.
