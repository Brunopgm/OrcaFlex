# OrcaFlex

Aplicação de orçamentos em Vue.js. Idioma do projeto: português (pt-BR).

## Produto (versão inicial)

- App **genérico** de orçamento de produtos. O exemplo de uso é uma vidraçaria orçando janelas, mas o produto pode ser qualquer coisa composta de itens cadastrados.
- Cada orçamento tem **nome, telefone e e-mail do cliente** e a **data atual**, preenchida automaticamente.
- Tela de **simulação**: dá para simular sem salvar, e salvar depois se quiser.
- Em "Adicionar produto" o usuário escolhe um **modelo fechado** existente ou cria um **produto personalizado**, montado com itens previamente cadastrados. Pode criar vários personalizados.
- O preço é calculado por **quantidade** e **metragem quadrada (m²)**.
- Lista de **orçamentos salvos**: número, cliente, valor e lápis para editar (abre um modal com todos os dados), com filtro por telefone.

Detalhes e premissas em `docs/design.md`. Próximos passos em `docs/roadmap.md`.

## Stack

Vue 3 + Vite + TypeScript. Testes: Vitest + Vue Test Utils (unitário e componente) e **Playwright** (E2E automatizado). Firebase é **futuro e apenas documentado** em `docs/design.md`, ainda não implementado.

## Fase atual

Só interface, com **dados fixos** e sem base de dados. Base, servidor de APIs, hospedagem e demais decisões ficam para depois.

## Como trabalhamos (princípios do Superpowers)

1. **Brainstorming antes de código.** Uma pergunta por vez, até o desenho estar claro e aprovado pelo usuário.
2. **Plano.** Tarefas pequenas, cada uma com arquivos, teste e verificação definidos.
3. **TDD.** Teste que falha, código mínimo, refatorar. YAGNI e DRY.
4. **Commits pequenos e frequentes**, um por passo.
5. **Verificação antes de declarar pronto.** Só se diz que funciona o que foi rodado.
6. **Responsivo sempre.** Toda tela funciona em celular, iPad e desktop.

## Agentes

- `executor` (`.claude/agents/executor.md`): executa um passo do plano por vez.
- `validator` (`.claude/agents/validator.md`): audita cada entrega, somente leitura.

Ciclo de cada passo: **executor entrega, validador audita**. Se reprovar, volta ao executor. Só avança quando aprovado.

### Regra do agente principal

O relatório do validador começa com o bloco `COMUNICAR AO USUÁRIO` (contrato de API e base, campos novos na base, segurança, dados sensíveis). O agente principal **repassa esse bloco ao usuário a cada validação**, sem resumir nem omitir, inclusive quando estiver vazio.

## Segurança

- Nenhum segredo no repositório. Configuração via variáveis de ambiente; `.env` no `.gitignore`; `.env.example` sem valores.
- Nome, telefone e e-mail de clientes são dados pessoais: só dados fictícios em testes, fixtures e logs.
