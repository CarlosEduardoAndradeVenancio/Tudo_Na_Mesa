# Telas do frontend

Cada área do negócio tem uma pasta com o **mesmo nome** do módulo em `backend/src/modules/`.
Cada tela é uma página independente (multipágina, sem framework):

```text
features/<tela>/
├── index.html   cabeçalho vazio + <main id="conteudo"> + <script type="module" src="index.js">
├── index.js     começa com: const usuario = await abrirTela('<tela>');
├── index.css    (opcional) estilos só desta tela
└── dados-exemplo.js (temporário) dados em memória enquanto a API da HU não existe
```

- **`.card`** é o card da grade (ícone, número da mesa, item). Painel de conteúdo
  usa **`.painel`**. Modais usam `<dialog>` nativo com o estilo de `global.css`.
- Telas sem backend podem usar `dados-exemplo.js`; nunca `localStorage`. Deixe
  claro na tela que é exemplo e registre a HU responsável num toast.
- A landing (`/index.html`) já consulta a sessão; telas internas continuam
  começando por `abrirTela()`.

- **Quem pode abrir** cada tela fica em `/assets/js/navegacao.js` (`TELAS`), espelhando as rotas da API.
- Falar com a API **só** por `api()` (`/assets/js/api.js`): trata JSON, erros (`ErroApi`), sessão expirada e senha temporária.
- Telas que precisam de dados frescos (cozinha, mesas) usam `iniciarPolling(funcao, 3000)` de `/assets/js/polling.js`.
- **Nunca** use `innerHTML` com dados da API ou do usuário: use `textContent` / `createElement` (evita XSS).
- **Nada de** `<script>` ou `style=""` inline: a política de segurança (CSP) do Apache bloqueia. Use arquivos `.js` e `.css`.
- Caminhos sempre absolutos a partir da raiz do frontend: `/assets/js/api.js`, `/features/cardapio/`.
- `cardapio/index.js` é o modelo de tela de leitura; `autenticacao/login.js`, o de formulário.
