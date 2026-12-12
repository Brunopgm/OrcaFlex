# Roadmap

Ordem definida pelo usuário. Cada etapa terá um **plano detalhado próprio**, que o usuário vai escrever depois. Até lá, cada uma tem só objetivo e dependências. Todas seguem o mesmo fluxo: brainstorming, plano, e então executor e validador passo a passo.

## 1. Fundação do projeto (convenções, padrões e agentes)

- **Objetivo:** configurar o projeto (Vue 3 + Vite + TypeScript, lint, testes com Vitest e Playwright) e definir convenções de código, padrões de projeto, estrutura de pastas e regras de trabalho com IA e agentes.
- **Já existe:** agentes `executor` e `validator` e o `CLAUDE.md`.
- **Depende de:** nada.
- **Detalhamento:** a cargo do usuário.

## 2. Esboço visual

- **Objetivo:** mostrar como será a interface (telas e fluxo) antes de implementar, para validar o que estamos construindo.
- **Depende de:** nada (informa as etapas 4 e 5).
- **Detalhamento:** a cargo do usuário.

## 3. Configuração do Firestore

- **Objetivo:** Firestore é o banco de dados do Firebase. Configurar o projeto e as coleções para materiais (componentes), modelos e orçamentos, com regras de segurança e variáveis de ambiente.
- **Depende de:** etapa 1.
- **Detalhamento:** a cargo do usuário.

## 4. Cadastro de materiais e modelos

- **Objetivo:** tela para cadastrar itens (materiais, como Vidro A com preço por m² ou roldana com preço por unidade) e modelos fechados, incluindo os de preço fechado. Os itens cadastrados alimentam os produtos personalizados da simulação.
- **Depende de:** etapas 2 e 3.
- **Detalhamento:** a cargo do usuário.

## 5. Tela de orçamento (simulação)

- **Objetivo:** tela de simulação com dados do cliente, adição de produto (modelo fechado ou personalizado), quantidade e metragem, subtotais e total na hora, e opção de salvar. Inclui a lista de orçamentos salvos, com filtro por telefone e edição pelo lápis.
- **Depende de:** etapas 1 e 2; para usar dados reais, também 3 e 4.
- **Detalhamento:** a cargo do usuário.

## 6. Login

- **Objetivo:** autenticação de usuários.
- **Depende de:** etapa 3.
- **Detalhamento:** a cargo do usuário.

## 7. Usuários, perfis e permissões

- **Objetivo:** cadastro de usuários, perfis e o que cada perfil pode fazer.
- **Depende de:** etapa 6.
- **Detalhamento:** a cargo do usuário.

## Observação de segurança

Pela ordem acima, as telas (4 e 5) chegam antes do login (6). Enquanto não houver login, a base só deve ter **dados fictícios** (ou usar o emulador local do Firebase), e as regras do Firestore nunca devem ficar abertas (`if true`). Dados reais entram depois do login. O validador avisa sobre qualquer ponto de segurança nesse sentido.
