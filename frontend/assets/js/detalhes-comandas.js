const params = new URLSearchParams(window.location.search);
const numeroComanda = Number(params.get("numero"));

const chaveComandas = "tudo-na-mesa.comandas";
const dadosSalvos = localStorage.getItem(chaveComandas);
let comandas = dadosSalvos ? JSON.parse(dadosSalvos) : [];
let comanda = comandas.find(c => c.numero === numeroComanda);

const tituloHeader = document.getElementById("titulo-header");
const subtituloHeader = document.getElementById("subtitulo-header");
const corpoTabela = document.getElementById("tabela-pedidos-corpo");

// Controle de estado para adição ou edição
let itensPedidoAtual = [];
let indiceEmEdicao = null; // null = criando novo, número = editando índice existente

// Catálogo de produtos
const catalogoProdutos = {
    "Pizzas": [
        { nome: "Pizza ½ Calabresa, ½ 4 Queijos", preco: 55.00 },
        { nome: "Pizza Margherita 35cm", preco: 48.00 }
    ],
    "Esfirras": [
        { nome: "Esfirra de Chocolate", preco: 8.00 },
        { nome: "Esfirra de Romeu e Julieta", preco: 8.50 }
    ],
    "Bebidas": [
        { nome: "Coca-Cola 350ml", preco: 6.00 },
        { nome: "Coca-Cola Zero 350ml", preco: 6.00 },
        { nome: "Guaraná Antártica 350ml", preco: 6.00 },
        { nome: "Fanta Laranja 350ml", preco: 6.00 }
    ],
    "Alcoólicas": [
        { nome: "1 Chopp Brahma 500ml", preco: 12.00 },
        { nome: "1 Chopp de Vinho 500ml", preco: 14.00 }
    ]
};

if (comanda) {
    tituloHeader.textContent = `Comanda ${String(comanda.numero).padStart(3, '0')}`;
    let infoTipo = comanda.tipo === "MESA" ? `Mesa ${comanda.mesa}` : (comanda.tipo === "BALCAO" ? "Balcão" : "Retirada");
    subtituloHeader.textContent = `${infoTipo} — Cliente: ${comanda.cliente}`;
    renderizarPedidos();
} else {
    tituloHeader.textContent = "NÃO ENCONTRADA";
    subtituloHeader.textContent = "Comanda não localizada.";
}

function renderizarPedidos() {
    const pedidos = comanda.pedidos || [];
    corpoTabela.innerHTML = "";

    if (pedidos.length === 0) {
        corpoTabela.innerHTML = `<tr><td colspan="4" style="text-align: center;">Nenhum pedido registrado.</td></tr>`;
        return;
    }

    pedidos.forEach((pedido, index) => {
        const tr = document.createElement("tr");
        let htmlItens = `<ul class="lista-itens-pedido">`;
        pedido.itens.forEach(item => {
            htmlItens += `<li>${item}</li>`;
        });
        htmlItens += `</ul>`;

        let acoesHtml = "";
        if (pedido.status === "Em andamento") {
            acoesHtml = `
                        <div class="acoes-linha">
                            <button class="btn-icone btn-editar" title="Editar pedido" onclick="abrirModalEditarPedido(${index})"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
</svg>
</button>
                            <button class="btn-icone btn-excluir" title="Excluir pedido" onclick="excluirPedido(${index})">✕</button>
                        </div>
                    `;
        }

        tr.innerHTML = `
                    <td>
                        <strong>${pedido.id}</strong>
                        ${htmlItens}
                    </td>
                    <td style="color: ${pedido.status === 'Finalizado' ? '#4ade80' : '#fbbf24'};">${pedido.status}</td>
                    <td>R$ ${pedido.valor.toFixed(2).replace('.', ',')}</td>
                    <td>${acoesHtml}</td>
                `;
        corpoTabela.appendChild(tr);
    });
}

// Funções de Abertura / Fechamento de Modais
function abrirModalNovoPedido() {
    indiceEmEdicao = null;
    document.getElementById("modal-titulo-pedido").textContent = "Novo Pedido";
    document.getElementById("btn-salvar-pedido").textContent = "Adicionar";
    itensPedidoAtual = [];
    atualizarListaItensModal();
    document.getElementById("modal-novo-pedido").classList.add("aberto");
}

function abrirModalEditarPedido(index) {
    indiceEmEdicao = index;
    const pedido = comanda.pedidos[index];
    document.getElementById("modal-titulo-pedido").textContent = `Editar ${pedido.id}`;
    document.getElementById("btn-salvar-pedido").textContent = "Salvar Alterações";

    // Converte os itens salvos do pedido para o formato temporário do modal
    itensPedidoAtual = pedido.itens.map(nomeItem => {
        // Tenta achar o preço correspondente no catálogo, senão assume preço padrão
        let precoEncontrado = 10.00;
        for (let cat in catalogoProdutos) {
            let prod = catalogoProdutos[cat].find(p => p.nome === nomeItem);
            if (prod) {
                precoEncontrado = prod.preco;
                break;
            }
        }
        return { nome: nomeItem, preco: precoEncontrado, obs: "" };
    });

    atualizarListaItensModal();
    document.getElementById("modal-novo-pedido").classList.add("aberto");
}

function fecharModalNovoPedido() {
    document.getElementById("modal-novo-pedido").classList.remove("aberto");
}

function abrirModalCategorias() {
    document.getElementById("modal-produtos").classList.remove("aberto");
    document.getElementById("modal-novo-pedido").classList.remove("aberto");
    document.getElementById("modal-categorias").classList.add("aberto");
}

function voltarParaNovoPedido() {
    document.getElementById("modal-categorias").classList.remove("aberto");
    document.getElementById("modal-novo-pedido").classList.add("aberto");
}

function selecionarCategoria(categoria) {
    document.getElementById("modal-categorias").classList.remove("aberto");
    document.getElementById("titulo-categoria-modal").textContent = categoria;

    const listaProdutosConteudo = document.getElementById("lista-produtos-conteudo");
    listaProdutosConteudo.innerHTML = "";

    catalogoProdutos[categoria].forEach(produto => {
        const div = document.createElement("div");
        div.classList.add("produto-linha");
        div.innerHTML = `
                    <span class="produto-nome">${produto.nome} (R$ ${produto.preco.toFixed(2).replace('.', ',')})</span>
                    <button type="button" class="btn-adicionar-plus" onclick="adicionarItemAoPedido('${produto.nome}', ${produto.preco})">+</button>
                `;
        listaProdutosConteudo.appendChild(div);
    });

    document.getElementById("modal-produtos").classList.add("aberto");
}

function adicionarItemAoPedido(nome, preco) {
    itensPedidoAtual.push({ nome, preco, obs: "" });
    document.getElementById("modal-produtos").classList.remove("aberto");
    document.getElementById("modal-novo-pedido").classList.add("aberto");
    atualizarListaItensModal();
}

function removerItemModal(index) {
    itensPedidoAtual.splice(index, 1);
    atualizarListaItensModal();
}

function atualizarListaItensModal() {
    const container = document.getElementById("lista-itens-pedido-atual");
    container.innerHTML = "";

    if (itensPedidoAtual.length === 0) {
        container.innerHTML = `<p style="color: #777; text-align: center; font-size: 0.9rem;">Nenhum item adicionado ainda.</p>`;
        return;
    }

    itensPedidoAtual.forEach((item, index) => {
        const div = document.createElement("div");
        div.classList.add("item-modal-linha");
        div.innerHTML = `
                    <div class="item-info">
                        <span class="item-nome">${item.nome}</span>
                        <span class="item-obs">${item.obs || 'Nenhuma observação'}</span>
                    </div>
                    <div class="item-acoes-direita">
                        <span class="item-preco">R$ ${item.preco.toFixed(2).replace('.', ',')}</span>
                        <button type="button" class="btn-remover-item" onclick="removerItemModal(${index})">X</button>
                    </div>
                `;
        container.appendChild(div);
    });
}

// Salvar (Novo ou Edição)
function salvarPedido() {
    if (itensPedidoAtual.length === 0) {
        alert("Adicione pelo menos um item ao pedido.");
        return;
    }

    if (!comanda.pedidos) comanda.pedidos = [];

    const valorTotal = itensPedidoAtual.reduce((acc, curr) => acc + curr.preco, 0);
    const nomesItens = itensPedidoAtual.map(i => i.nome);

    if (indiceEmEdicao !== null) {
        // Editando pedido existente
        comanda.pedidos[indiceEmEdicao].itens = nomesItens;
        comanda.pedidos[indiceEmEdicao].valor = valorTotal;
    } else {
        // Criando novo pedido
        const novoId = `Pedido 0${comanda.pedidos.length + 1}`;
        comanda.pedidos.push({
            id: novoId,
            status: "Em andamento",
            valor: valorTotal,
            itens: nomesItens
        });
    }

    // Atualiza no localStorage
    const indexComanda = comandas.findIndex(c => c.numero === numeroComanda);
    comandas[indexComanda] = comanda;
    localStorage.setItem(chaveComandas, JSON.stringify(comandas));

    fecharModalNovoPedido();
    renderizarPedidos();
}

// Excluir pedido
function excluirPedido(index) {
    if (confirm("Deseja realmente excluir este pedido?")) {
        comanda.pedidos.splice(index, 1);
        const indexComanda = comandas.findIndex(c => c.numero === numeroComanda);
        comandas[indexComanda] = comanda;
        localStorage.setItem(chaveComandas, JSON.stringify(comandas));
        renderizarPedidos();
    }
}