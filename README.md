# Fluxo — Dashboard de finanças pessoais

[![Abrir a demo online](https://img.shields.io/badge/%E2%96%B6%20Abrir%20a%20demo%20online-clique%20aqui-2ea44f?style=for-the-badge)](https://ricfilipi.github.io/finance-dashboard/)

<!-- real-dashboard-screenshot:start -->
![Fluxo — dashboard financeiro](docs/dashboard.png)

Interface real — dados fictícios de demonstração, capturados da aplicação em execução.
<!-- real-dashboard-screenshot:end -->

> Aplicação full-stack de portfólio para acompanhar receitas, despesas, metas e fluxo de caixa. Uma interface responsiva, dados persistentes em SQLite e uma API pequena, sem dependências externas em produção.

**Stack:** Node.js 24 • TypeScript • SQLite (node:sqlite) • HTML/CSS • JavaScript (ES modules) • Node Test Runner

[Português](#português) · [English](#english) · [API](#api)

**Demo online / Live demo:** [Abrir Fluxo / Open Fluxo](https://ricfilipi.github.io/finance-dashboard/)

A demo online usa os mesmos componentes de interface e dados fictícios, com operações de cadastro, edição, filtros, metas, categorias e CSV no navegador. As alterações ficam no armazenamento local do navegador (ou apenas na sessão se indisponível), não usam SQLite ou servidor remoto e não são sincronizadas. Não insira dados financeiros reais. Para testar a versão full-stack, siga as instruções locais abaixo.

The hosted demo uses the same UI and synthetic data, with client-side CRUD, filters, goals, categories and CSV. Changes are stored in your browser only (or the current session if storage is unavailable). No remote API or SQLite; please do not enter real financial information. For the full-stack app, follow the local instructions below.

## Português

### O projeto

Fluxo reúne informações financeiras de forma clara, organizada e acionável. Ele foi desenhado como uma demonstração funcional de engenharia de software: o painel lê dados de um banco, operações de criação, edição e exclusão alteram registros reais no ambiente local, e os indicadores são calculados no servidor, não são números fixos no front-end.

### Funcionalidades

- Dashboard de saldo, receitas, despesas e taxa de economia no período selecionado.
- Gráfico de fluxo de caixa mensal e distribuição de despesas por categoria.
- Cadastro, edição e exclusão de lançamentos, com filtro por data, tipo e categoria e busca por nome.
- Categorias customizáveis para receitas e despesas; proteção contra exclusão quando vinculadas.
- Metas financeiras com valor-alvo, valor poupado, prazo e progresso.
- Exportação CSV do período, tipo e categoria selecionados (busca textual na interface não é aplicada ao arquivo). Proteção contra fórmulas executáveis em campos textuais.
- Persistência local com SQLite e dados iniciais fictícios espontaneamente gerados, relativos ao mês da primeira execução.
- Valores armazenados em centavos inteiros, consultas parametrizadas e validação dos campos no servidor.
- Layout para desktop e dispositivos móveis, sem bibliotecas de visualização externas.

### Executar localmente

Requisitos: Node.js **24 ou superior**. Não é preciso instalar bibliotecas para executar o aplicativo.

```bash
npm start
```

Abra `http://127.0.0.1:3000` (só no seu computador). Se quiser utilizar outra porta:

```bash
PORT=3100 npm start
```

O banco padrão é criado em `data/finance.sqlite`. Para iniciar uma demonstração com banco novo em outro local:

```bash
DB_PATH=data/nova-demo.sqlite npm start
```

Para iniciar **um banco novo** sem o histórico financeiro de exemplo, use `SEED=0`:

```bash
SEED=0 DB_PATH=data/vazio.sqlite npm start
```

O modo sem seed mantém as categorias padrão, mas não cria lançamentos nem metas iniciais. A inicialização ocorre uma única vez por banco. O arquivo de banco local e possíveis arquivos auxiliares não são versionados.

### Testes

Para regenerar os arquivos estáticos da demonstração após alterar a interface, execute `node scripts/build-demo.mjs` e versione o resultado em `docs/`. O adaptador `docs/demo-api.js` é testado pela suíte nativa.

```bash
npm test
```

A suíte nativa verifica regras de valores, transações, datas, categorias e metas, persistência após reinício, cálculos do painel, filtros, segurança do CSV e integração HTTP (rotas, validação e operações CRUD). O pipeline GitHub Actions executa a mesma suíte.

Teste visual e interativo opcional com Playwright:

```bash
npm install --no-save playwright
npx playwright install chromium
npm run test:browser
```

Para capturar imagens reais do aplicativo durante a execução da suíte de navegador:

```bash
SCREENSHOTS=1 npm run test:browser
```

Se já tiver uma instalação funcional do Chromium, pode indicar o binário com `CHROMIUM_PATH=/caminho/chromium`. O smoke test percorre o dashboard, filtros, CRUD, exportação e largura em viewport móvel. O ambiente de desenvolvimento não apresentava um executável Chromium funcional; por isso a suíte de navegador não foi concluída nesse ambiente. A suíte nativa foi executada com sucesso (6 testes).

### Arquitetura

```text
                         ┌─────────────────────┐
                         │  Browser responsivo │
                         │ HTML + CSS + JS     │
                         └──────────┬──────────┘
                                    │ JSON / CSV
                         ┌──────────▼──────────┐
                         │ API HTTP TypeScript │
                         │ validação + rotas   │
                         └──────────┬──────────┘
                                    │ consultas parametrizadas
                         ┌──────────▼──────────┐
                         │ SQLite + domínio    │
                         │ categorias          │
                         │ lançamentos · metas │
                         └─────────────────────┘
```

```text
src/
  server.ts           API HTTP, rotas e arquivos estáticos
  store.ts            SQLite, dados iniciais e regras de domínio
docs/               demo estática publicada no GitHub Pages
scripts/
  build-demo.mjs       regenera a interface da demo a partir de public/
public/
  index.html          estrutura acessível da aplicação
  app.js              interfaces e ações de usuário
  style.css           design responsivo
  favicon.svg         ícone vetorial
test/
  api.test.ts         integração HTTP
  store.test.ts       regras e persistência
  browser-smoke.mjs   teste opcional de interação no navegador
.github/workflows/   CI para testes nativos
```

### Limites e próximas etapas

- Demonstração local de usuário único, em português e BRL. Não há integração bancária, pagamentos, login, sincronização na nuvem nem conversão de moedas. A meta é mostrar fundamentos completos de uma aplicação funcional, não oferecer um serviço financeiro em produção.
- A data de conclusão dos objetivos é informativa; valores poupados são editados pelo usuário e não transferidos automaticamente dos lançamentos.
- Exposição externa exige implementação de autenticação e autorização, HTTPS, backups, política de privacidade, rate limiting, revisão de segurança e configuração de implantação. O servidor escuta no endereço local por padrão, aceita cabeçalhos Host somente de loopback e rejeita gravações de origens diferentes, reduzindo risco de DNS rebinding. Esses controles não substituem autenticação.
- A validação dos campos e a exportação CSV reduzem erros comuns; o aplicativo não é um serviço contábil e não fornece aconselhamento financeiro.
- Todos os dados de exemplo são fictícios. Nenhuma senha, chave ou dado de cliente é necessário.

## English

Fluxo is a full-stack personal finance portfolio demo. A responsive dashboard summarizes income, expenses, net cash flow and savings rate over a selected date range. Users can create, edit and delete transactions, customize income and expense categories, follow savings goals and export filtered data to CSV. All changes are persisted in a local SQLite database. Calculations and validation happen server-side with integer cents and parameterized SQL.

### Run locally

With Node.js 24+, run `npm start` and open `http://127.0.0.1:3000` (your computer only). There are no runtime package dependencies. The first startup creates a demo database at `data/finance.sqlite`; `DB_PATH` selects an alternate path. Use `SEED=0` with a **new** database to start without example transactions and goals.

Run `npm test` for six native unit and HTTP integration tests. For optional browser smoke testing, install Playwright (commands above). The smoke test covers browser interaction, exports, and responsive layout; browser execution was unavailable in the development environment. The native tests passed.

### Design decisions and limitations

The API is built with native Node HTTP and TypeScript, and SQLite supplies a persistent data layer. The ES-module front end is served directly by the API and requires no bundler. Native Node tests run without package installation. The local server rejects non-loopback Host headers and cross-origin writes as defense in depth against DNS rebinding, not as a substitute for authentication. The application stores money in integer minor units to avoid floating-point arithmetic errors. CSV text fields are escaped to reduce spreadsheet formula injection.

This is a local, single-user, BRL-only demo, not a banking or financial-advice product. There is no authentication, cloud sync, bank integration or online payment. Before any public deployment, add authentication and access controls, secure deployment, backups, privacy safeguards, and a security review. Data is fictional and credentials are not required.

## API

All HTTP routes below return JSON except the CSV download.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/summary?from&to` | Dashboard totals, monthly cash flow and expense categories |
| GET / POST | `/api/transactions?from&to&kind&categoryId` | List / create transactions |
| PUT / DELETE | `/api/transactions/:id` | Update / delete entry |
| GET / POST | `/api/categories` | List / create categories |
| DELETE | `/api/categories/:id` | Delete unused category |
| GET / POST | `/api/goals` | List / create goals |
| PUT / DELETE | `/api/goals/:id` | Update / delete goal |
| GET | `/api/export?from&to&kind&categoryId` | Download CSV |

Transaction payload:

```json
{
  "description": "Example project payment",
  "kind": "income",
  "cents": 12000,
  "date": "2026-12-31",
  "categoryId": 2
}
```

Dates follow ISO `YYYY-MM-DD` inclusive; `kind` is either `income` or `expense`; the example amount represents R$ 120,00. Invalid inputs return HTTP 400 and missing records return HTTP 404.

---

**License:** MIT. See [LICENSE](LICENSE).
