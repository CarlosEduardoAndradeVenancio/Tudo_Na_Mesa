# Telas do frontend

Cada área do negócio tem uma pasta com o **mesmo nome** do módulo em `backend/src/modules/`.
Cada tela é uma página independente (multipágina, sem framework), com o visual da branch
`frontend` do grupo (tema escuro e laranja):

```text
features/<tela>/
├── index.html   <header id="cabecalho"> vazio + conteúdo + <script type="module" src="index.js">
├── index.js     começa com: const usuario = await abrirTela('<tela>');
└── index.css    (opcional) estilos só desta tela
```

Telas secundárias da mesma área ficam na mesma pasta com nome próprio (ex.: `pagamentos/relatorio.html`)
e uma chave própria em `TELAS` (ex.: `relatorio-pagamentos`).

- **Estilos base** em `/assets/css/global.css` (cores em variáveis): `.card`, `.filtros`, `.btn-novo`,
  `.btn-relatorio`, `.campo-grupo`, `.btn-cancelar`/`.btn-salvar`, `.msg-erro` e o modal
  (`.modal-overlay` + `.modal-conteudo`, aberto com a classe `aberto`).
- **Erros** aparecem num `<p class="msg-erro" hidden>` dentro do modal; quando não há modal, num toast.
- **Nada de `alert`, `confirm` ou `prompt`** (o navegador desenha do jeito dele): use
  `mostrarToast(mensagem, 'erro' | 'sucesso' | 'aviso')` de `/assets/js/toast.js` e
  `confirmar({...})` / `pedirTexto({...})` de `/assets/js/dialogo.js`, que montam um modal com as classes acima.
  Com `aoConfirmar`, a ação roda com o diálogo aberto e o erro aparece nele.
- **Quem pode abrir** cada tela fica em `/assets/js/navegacao.js` (`TELAS`), espelhando as rotas da API.
- Falar com a API **só** por `api()` (`/assets/js/api.js`): trata JSON, erros (`ErroApi`), e sessão expirada.
- Telas que precisam de dados frescos (cozinha, mesas, comandas, pedidos) usam `iniciarPolling(funcao, 3000)`
  de `/assets/js/polling.js`.
- **Nunca** use `innerHTML` com dados da API ou do usuário: use `textContent` / `createElement` (evita XSS).
- **Nada de** `<script>` ou `style=""` inline: a política de segurança (CSP) do Apache bloqueia. Use arquivos
  `.js` e `.css`.
- Caminhos sempre absolutos a partir da raiz do frontend: `/assets/js/api.js`, `/features/cardapio/`.
- `cardapio/index.js` é o modelo de tela com lista e modal; `autenticacao/login.js`, o de formulário.
