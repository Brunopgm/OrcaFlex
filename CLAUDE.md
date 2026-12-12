# OrcaFlex

Aplicação de orçamentos em Vue.js. Idioma do projeto: português (pt-BR).

## Produto (versão inicial)

- Tela de **simulação** de orçamento, sem salvar.
- O usuário pode **salvar** o orçamento depois, se quiser.
- Orçamento simples: calculado **somente por quantidade de produtos**.

## Fase atual

Só interface, com **dados fixos** e sem base de dados. Base, servidor de APIs, hospedagem e demais decisões ficam para depois.

## Como trabalhamos (princípios do Superpowers)

1. **Brainstorming antes de código.** Uma pergunta por vez, até o desenho estar claro e aprovado pelo usuário.
2. **Plano.** Tarefas pequenas, cada uma com arquivos, teste e verificação definidos.
3. **TDD.** Teste que falha, código mínimo, refatorar. YAGNI e DRY.
4. **Commits pequenos e frequentes**, um por passo.
5. **Verificação antes de declarar pronto.** Só se diz que funciona o que foi rodado.

## Agentes

- `executor` (`.claude/agents/executor.md`): executa um passo do plano por vez.
- `validator` (`.claude/agents/validator.md`): audita cada entrega, somente leitura.

Ciclo de cada passo: **executor entrega, validador audita**. Se reprovar, volta ao executor. Só avança quando aprovado.

### Regra do agente principal

O relatório do validador começa com o bloco `COMUNICAR AO USUÁRIO` (contrato de API e base, campos novos na base, segurança, dados sensíveis). O agente principal **repassa esse bloco ao usuário a cada validação**, sem resumir nem omitir, inclusive quando estiver vazio.

## Segurança

- Nenhum segredo no repositório. Configuração via variáveis de ambiente; `.env` no `.gitignore`; `.env.example` sem valores.
- Sem dados reais de clientes em testes, fixtures ou logs.
