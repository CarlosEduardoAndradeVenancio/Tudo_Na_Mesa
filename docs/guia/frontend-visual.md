# Frontend visual — o que veio dos protótipos

> Registro das mudanças feitas na branch `style/frontend-visual` (criada a partir
> da `dev`) para aplicar a identidade visual e as telas do protótipo
> `telas-front/`, sem antecipar backend. A referência de escopo continua sendo
> a [especificação](../arquitetura/especificacao.md); convenções gerais estão no
> [guia do desenvolvedor](guia-do-desenvolvedor.md).

## 1. Escopo e limites

- O protótipo (`telas-front/`) é **referência visual**, não código para copiar:
  tinha marcadores de conflito de merge, JS duplicado, `api.js` copiado de
  `mesas.js`, CSS inline, handlers `onclick` e dados em `localStorage`.
- Só foram implementadas as telas que a `dev` já sustenta. As APIs de `mesas`,
  `comandas`, `cozinha`, `pedidos`, `reservas` e `pagamentos` continuam stubs de
  seis linhas e **não** foram criadas rotas novas.
- O que não tem backend usa **dados de exemplo em memória** e ações marcadas com
  toast, sempre indicando a HU responsável.
- Nenhum dado de exemplo é gravado: recarregar a página volta ao estado inicial.

## 2. O que foi criado além da `dev`

### 2.1 Página de abertura

| Arquivo | O que faz |
| --- | --- |
| `frontend/index.html` | Landing com logo, frase de efeito e botão "Acessar sistema". |
| `frontend/index.js` | Consulta `/autenticacao/me`; com sessão, vai para o início ou para a troca de senha; sem sessão, permanece na abertura. |
| `frontend/assets/css/entrada.css` | Fundo com `fundo-inicio.png`, sobreposição escura e tipografia do protótipo. |

A consulta de sessão usa a opção nova `naoRedirecionar` de `api()`, para não
mandar o visitante para o login antes de ele clicar em "Acessar sistema".

### 2.2 `api()` — opção `naoRedirecionar`

`frontend/assets/js/api.js` ganhou o parâmetro opcional `naoRedirecionar`
(padrão `false`). Quando `true`, o `401` vira `ErroApi` em vez de redirecionar
para o login. Só a landing usa essa opção; as demais telas continuam com o
comportamento antigo.

### 2.3 Identidade visual

`frontend/assets/css/global.css` foi reescrito com os tokens do protótipo:

- fundo preto, superfície `#1f1f23`, destaque laranja `#f98000`;
- fonte **Questrial** em todo o sistema (decisão 4: "se estiver em tudo coloque
  em tudo"); o arquivo está em `frontend/assets/fonts/Questrial-Regular.ttf`;
- cabeçalho fixo com botão redondo de voltar, título centralizado e nome do
  funcionário + Sair à direita;
- componentes novos: `.app-header`, `.header-title`, `.botao-voltar`, `.card`,
  `.painel`, `.grade`, `.grade-mesas`, `.filtros`, `.btn*`, `.campo-grupo`,
  `.form-grid`, `.selo-info`, `dialog` e `.sr-only`.

**Atenção ao nome `.card`:** ele agora é o card da grade (ícone/número), como no
protótipo. Os painéis de conteúdo que antes usavam `.card` passaram a usar
`.painel`. O `<dialog>` nativo recebeu o visual do modal do protótipo (overlay
via `::backdrop`), mantendo foco e fechamento por `Esc`.

### 2.4 Cabeçalho e mapa de telas

- `frontend/assets/js/layout.js` monta o cabeçalho novo em todas as telas via
  `abrirTela()`, sem HTML repetido.
- `frontend/assets/js/navegacao.js` ganhou `imagem` (PNG em `/assets/img`),
  `icone` (Font Awesome, usado em Reservas) e `voltar` por tela.
- A tela `inicio` troca o título por `Olá, <nome>!`, como no protótipo.

### 2.5 Telas redesenhadas

| Tela | Estado |
| --- | --- |
| `autenticacao/login.html` | Logo, boas-vindas, campos em pílula; comportamento, guard e máscara de CPF preservados. |
| `autenticacao/trocar-senha.html` | Mesmo visual, mantendo a troca obrigatória. |
| `inicio/` | Grade de cards com ícones e descrição, filtrada por permissão (CA01). |
| `funcionarios/` | Tabela virou grade de cards com filtros ativos/inativos, diálogos de cadastro/edição, confirmação e bloco de senha temporária. Toda a lógica da HU09/HU12 foi mantida. |
| `cardapio/` | Cards de item com categoria dinâmica, preço e selo de adicional; leitura pela API. |
| `mesas/` | Grade de mesas com filtros livre/reservada/ocupada e dados de exemplo. |
| `comandas/` | Cards ordenados por mesa + cliente, busca por número e criação em memória. |
| `cozinha/` | Fila em tabela (cards no celular), filtros por status e avanço de status. |

Correção feita de passagem em `funcionarios/index.js`: a mensagem "Selecione pelo
menos uma função" do cadastro escrevia em `erroEdicao` (elemento do diálogo de
edição); agora usa `erro`, o parágrafo do próprio formulário.

### 2.6 Arquivos de dados de exemplo

| Arquivo | Conteúdo |
| --- | --- |
| `frontend/features/mesas/dados-exemplo.js` | Seis mesas do seed, com situação e cliente da reserva. |
| `frontend/features/comandas/dados-exemplo.js` | Cinco comandas abertas e as mesas ativas do seed. |
| `frontend/features/cozinha/dados-exemplo.js` | Cinco pedidos em estágios diferentes do RF06. |

Como trocar por dados reais (quando as HUs forem implementadas):

1. **Mesas (HU13):** trocar `MESAS_EXEMPLO` por `api('/mesas')` e apagar
   `dados-exemplo.js`.
2. **Comandas (HU04/HU10):** trocar `COMANDAS_EXEMPLO` por
   `api('/comandas?status=aberta')`; as mesas do formulário vêm de `api('/mesas')`.
   A busca e a ordenação (RN01/CA04) podem ficar no cliente, mas o `POST` passa a
   devolver o número gerado.
3. **Cozinha (HU06):** trocar `FILA_EXEMPLO` por `api('/cozinha/fila')` com
   `iniciarPolling()`, e cada botão por `PUT /cozinha/pedidos/{id}/status`.

### 2.7 Ações marcadas com toast

Enquanto a HU não existe, estes controles explicam a pendência em vez de fingir
que gravaram algo:

- Cardápio → "+ Novo item": HU02.
- Mesas → "+ Nova mesa": HU13.
- Comandas → "Ver pedidos": HU05.
- Comandas → criação: aviso de que a gravação real entra com a HU04.
- Cozinha → mudança de status: aviso de que a fila real entra com a HU06.
- Cozinha → faixa "Dados de exemplo" acima da tabela.

### 2.8 Imagens e fonte

Copiados de `telas-front/` para `frontend/assets/`:

- `img/chef.png`, `dining-table.png`, `funcionario.png`, `logo.png`,
  `menu.png`, `order.png`, `save-money.png`;
- `img/fundo-inicio.png` (era `fundo_index.png`);
- `fonts/Questrial-Regular.ttf`.

Os PNGs de ícone são pretos e ficam laranja por filtro CSS na tela inicial; no
hover voltam a preto, como no protótipo. `Reservas` usa Font Awesome porque o
protótipo não tinha imagem própria para ela.

## 3. Divergências conscientes do protótipo

| Protótipo | Aqui | Motivo |
| --- | --- | --- |
| Mesa com status editável | Situação somente leitura | RF10: a situação é calculada pela view `vw_situacao_mesas`. |
| Comanda com tipo `RETIRADA` | Só `mesa` e `balcao` | Decisão 7 da especificação: um único tipo de balcão. |
| Campo "Número da comanda" | Número gerado pelo sistema | Decisão 7: o número é o `id_comanda`; evita duplicidade. |
| Senha digitada no cadastro de funcionário | Só senha temporária exibida uma vez | HU12/RNF03: a senha é gerada pelo servidor. |
| Status "Não iniciado/Em andamento/Finalizado" | `pendente/em_preparo/pronto/entregue` | Decisão 9: nomes do RF06. |
| Dados em `localStorage` | Dados em memória | Evita parecer persistência real e não suja o navegador. |
| CSS/JS inline e `onclick` | Arquivos externos e `addEventListener` | CSP do Apache. |
| Modais em `<div>` | `<dialog>` nativo estilizado | Foco, `Esc` e acessibilidade sem código extra. |
| Cards clicáveis sem destino | Botões com ação explícita | Evita link morto. |

## 4. Pendências e cuidados

- **Backend:** `mesas`, `comandas`, `cozinha`, `pedidos`, `reservas` e
  `pagamentos` continuam fora de `routes.php`. Nenhuma tela chama essas rotas.
- **Polling:** a cozinha ainda não usa `iniciarPolling()`; entra junto com a HU06.
- **Peso dos assets:** `fundo-inicio.png` tem ~1,6 MB e `logo.png` ~239 KB.
  Foram mantidos em resolução original para fidelidade; otimizar depois de
  validar o visual.
- **Questrial:** só existe o peso 400. Negrito é sintetizado pelo navegador
  (aceito na decisão 4).
- **Telas ainda stub:** `pedidos`, `reservas` e `pagamentos` continuam com o
  conteúdo mínimo da `dev`, mas já herdam o cabeçalho e o CSS novos.
- **`telas-front/`** permanece como referência não versionada nesta branch; não
  faz parte da entrega.

## 5. Como validar

```bash
# sintaxe dos módulos (o navegador aceita import; o node precisa de .mjs)
for f in $(git diff --name-only dev -- 'frontend/**/*.js'); do
  cp "$f" "/tmp/$(basename "$f").mjs" && node --check "/tmp/$(basename "$f").mjs"
done

# CSP: não deve haver estilo/handler inline no frontend
grep -rn 'style=\|onclick=\|<style' frontend/ --include='*.html'

# subir o ambiente e conferir no navegador
docker compose up -d --build
```

Checklist manual:

- [ ] Landing sem sessão mostra o botão; com sessão, redireciona.
- [ ] Login, guard, troca de senha e logout continuam funcionando.
- [ ] Funcionários: cadastrar, editar, filtrar ativos/inativos, redefinir senha.
- [ ] Cardápio: categorias e itens vindos da API.
- [ ] Mesas, comandas e cozinha: dados de exemplo, filtros e busca.
- [ ] Cozinha: status só avança, nunca volta.
- [ ] Layout em 360 px, 768 px e 1280 px sem rolagem horizontal.
- [ ] Console sem erros de CSP.
