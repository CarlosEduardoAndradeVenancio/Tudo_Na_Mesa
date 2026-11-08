// Lista simulada de comandas pendentes de pagamento
const comandasDisponiveis = [
    { idComanda: "Comanda 01", nome: "Mesa 04 - João", valor: 19.32, pedidos: [{ item: "X-Burger", quantidade: 1, preco: 15.00 }, { item: "Refrigerante", quantidade: 1, preco: 4.32 }] },
    { idComanda: "Comanda 02", nome: "Mesa 02 - Maria", valor: 18.48, pedidos: [{ item: "Pizza Média", quantidade: 1, preco: 18.48 }] },
    { idComanda: "Comanda 03", nome: "Balcão - Carlos", valor: 20.05, pedidos: [{ item: "Porção de Batata", quantidade: 1, preco: 20.05 }] },
    { idComanda: "Comanda 04", nome: "Mesa 08 - Ana", valor: 20.21, pedidos: [{ item: "Açaí 500ml", quantidade: 1, preco: 20.21 }] },
    { idComanda: "Comanda 05", nome: "Mesa 01 - Pedro", valor: 20.37, pedidos: [{ item: "Prato Executivo", quantidade: 1, preco: 20.37 }] },
    { idComanda: "Comanda 06", nome: "Mesa 05 - Lucas", valor: 20.54, pedidos: [{ item: "Lasanha", quantidade: 1, preco: 20.54 }] }
];

const pagamentos = [
    { 
        id: 102, 
        comandaId: "Comanda 01",
        data: "2024-10-04", 
        valor: 19.32, 
        forma: "Pix",
        pedidos: comandasDisponiveis[0].pedidos
    },
    { 
        id: 103, 
        comandaId: "Comanda 02",
        data: "2024-10-04", 
        valor: 18.48, 
        forma: "Cartão de crédito",
        pedidos: comandasDisponiveis[1].pedidos
    },
    { 
        id: 104, 
        comandaId: "Comanda 03",
        data: "2024-10-04", 
        valor: 20.05, 
        forma: "Dinheiro",
        pedidos: comandasDisponiveis[2].pedidos
    },
    { 
        id: 105, 
        comandaId: "Comanda 04",
        data: "2024-10-04", 
        valor: 20.21, 
        forma: "Cartão de débito",
        pedidos: comandasDisponiveis[3].pedidos
    },
    { 
        id: 106, 
        comandaId: "Comanda 05",
        data: "2024-10-04", 
        valor: 20.37, 
        forma: "Pix",
        pedidos: comandasDisponiveis[4].pedidos
    },
    { 
        id: 107, 
        comandaId: "Comanda 06",
        data: "2024-10-04", 
        valor: 20.54, 
        forma: "Cartão de crédito",
        pedidos: comandasDisponiveis[5].pedidos
    }
];

const listaPagamentos = document.getElementById("lista-pagamentos");
const modeloLinhaPagamento = document.getElementById("modelo-linha-pagamento");
const modalPagamento = document.getElementById("modal-pagamento");
const formPagamento = document.getElementById("form-pagamento");
const detalhesPagamento = document.getElementById("detalhes-pagamento");
const botaoSalvarPagamento = document.getElementById("btn-salvar-pagamento");
const tituloModalPagamento = document.getElementById("modal-titulo");
const selectComanda = document.getElementById("comanda-pagamento");
const inputValor = document.getElementById("valor-pagamento");

function formatarData(data) {
    return new Intl.DateTimeFormat("pt-BR").format(new Date(`${data}T00:00:00`));
}

function formatarValor(valor) {
    return new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL"
    }).format(valor);
}

function popularSelectComandas() {
    selectComanda.innerHTML = '<option value="">Selecione uma comanda</option>';
    comandasDisponiveis.forEach(comanda => {
        const option = document.createElement("option");
        option.value = comanda.idComanda;
        option.textContent = `${comanda.idComanda} - ${comanda.nome} (${formatarValor(comanda.valor)})`;
        selectComanda.appendChild(option);
    });
}

// Atualiza o valor automaticamente quando uma comanda é selecionada
selectComanda.addEventListener("change", () => {
    const idSelecionado = selectComanda.value;
    const comandaEncontrada = comandasDisponiveis.find(c => c.idComanda === idSelecionado);
    if (comandaEncontrada) {
        inputValor.value = comandaEncontrada.valor.toFixed(2);
    } else {
        inputValor.value = "";
    }
});

function renderizarPagamentos() {
    listaPagamentos.replaceChildren();

    if (pagamentos.length === 0) {
        const linhaVazia = document.createElement("tr");
        const celulaVazia = document.createElement("td");
        celulaVazia.className = "pagamentos-vazios";
        celulaVazia.colSpan = 5;
        celulaVazia.textContent = "Nenhum pagamento cadastrado.";
        linhaVazia.appendChild(celulaVazia);
        listaPagamentos.appendChild(linhaVazia);
        return;
    }

    pagamentos.forEach(pagamento => {
        const linha = modeloLinhaPagamento.content.firstElementChild.cloneNode(true);
        linha.querySelector(".pagamento-id").textContent = pagamento.comandaId;
        linha.querySelector(".pagamento-data").textContent = formatarData(pagamento.data);
        linha.querySelector(".pagamento-valor").textContent = formatarValor(pagamento.valor);
        linha.querySelector(".pagamento-forma").textContent = pagamento.forma;

        const botaoVisualizar = linha.querySelector(".pagamento-visualizar");
        botaoVisualizar.setAttribute("aria-label", `Ver detalhes do pagamento ${pagamento.id}`);
        botaoVisualizar.addEventListener("click", () => abrirDetalhesPagamento(pagamento));

        listaPagamentos.appendChild(linha);
    });
}

function abrirModalPagamento() {
    tituloModalPagamento.textContent = "Adicionar pagamento";
    detalhesPagamento.hidden = true;
    formPagamento.hidden = false;
    botaoSalvarPagamento.hidden = false;
    formPagamento.reset();
    popularSelectComandas();
    document.getElementById("mensagem-pagamento").textContent = "";
    modalPagamento.classList.add("aberto");
    modalPagamento.setAttribute("aria-hidden", "false");
    selectComanda.focus();
}

function abrirDetalhesPagamento(pagamento) {
    tituloModalPagamento.textContent = `Pagamento ${pagamento.id}`;
    formPagamento.hidden = true;
    botaoSalvarPagamento.hidden = true;
    detalhesPagamento.hidden = false;
    detalhesPagamento.replaceChildren();

    // Informações gerais incluindo a comanda de referência
    const dadosDetalhes = [
        ["Comanda", pagamento.comandaId || "Não informada"],
        ["Data", formatarData(pagamento.data)],
        ["Valor", formatarValor(pagamento.valor)],
        ["Forma de pagamento", pagamento.forma]
    ];

    dadosDetalhes.forEach(([rotulo, valor]) => {
        const paragrafo = document.createElement("p");
        const destaque = document.createElement("strong");
        destaque.textContent = `${rotulo}: `;
        paragrafo.append(destaque, document.createTextNode(valor));
        detalhesPagamento.appendChild(paragrafo);
    });

    // Seção do Histórico de Pedidos da Comanda
    const tituloPedidos = document.createElement("h3");
    tituloPedidos.textContent = "Histórico de Pedidos da Comanda";
    tituloPedidos.className = "titulo-pedidos-comanda";
    detalhesPagamento.appendChild(tituloPedidos);

    const listaPedidos = document.createElement("ul");
    listaPedidos.className = "lista-pedidos-comanda";

    if (pagamento.pedidos && pagamento.pedidos.length > 0) {
        pagamento.pedidos.forEach(pedido => {
            const itemLista = document.createElement("li");
            itemLista.textContent = `${pedido.quantidade}x ${pedido.item} — ${formatarValor(pedido.preco * pedido.quantidade)}`;
            listaPedidos.appendChild(itemLista);
        });
    } else {
        const itemLista = document.createElement("li");
        itemLista.textContent = "Nenhum pedido registrado nesta comanda.";
        listaPedidos.appendChild(itemLista);
    }

    detalhesPagamento.appendChild(listaPedidos);

    modalPagamento.classList.add("aberto");
    modalPagamento.setAttribute("aria-hidden", "false");
    document.getElementById("btn-fechar-pagamento").focus();
}

function fecharModalPagamento() {
    modalPagamento.classList.remove("aberto");
    modalPagamento.setAttribute("aria-hidden", "true");
}

document.getElementById("btn-adicionar-pagamento").addEventListener("click", abrirModalPagamento);
document.getElementById("btn-fechar-pagamento").addEventListener("click", fecharModalPagamento);

modalPagamento.addEventListener("click", evento => {
    if (evento.target === modalPagamento) fecharModalPagamento();
});

document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && modalPagamento.classList.contains("aberto")) {
        fecharModalPagamento();
    }
});

formPagamento.addEventListener("submit", evento => {
    evento.preventDefault();

    if (!formPagamento.reportValidity()) return;

    const dados = new FormData(formPagamento);
    const comandaSelecionadaId = dados.get("comanda");
    const comandaObj = comandasDisponiveis.find(c => c.idComanda === comandaSelecionadaId);

    pagamentos.push({
        id: Math.max(0, ...pagamentos.map(pagamento => pagamento.id)) + 1,
        comandaId: comandaSelecionadaId,
        data: dados.get("data"),
        valor: Number(dados.get("valor")),
        forma: dados.get("forma"),
        pedidos: comandaObj ? comandaObj.pedidos : []
    });

    renderizarPagamentos();
    fecharModalPagamento();
});

renderizarPagamentos();