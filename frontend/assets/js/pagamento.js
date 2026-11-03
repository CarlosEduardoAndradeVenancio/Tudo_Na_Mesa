const pagamentos = [
    { id: 102, data: "2024-10-04", valor: 19.32, forma: "Pix" },
    { id: 103, data: "2024-10-04", valor: 18.48, forma: "Cartão de crédito" },
    { id: 104, data: "2024-10-04", valor: 20.05, forma: "Dinheiro" },
    { id: 105, data: "2024-10-04", valor: 20.21, forma: "Cartão de débito" },
    { id: 106, data: "2024-10-04", valor: 20.37, forma: "Pix" },
    { id: 107, data: "2024-10-04", valor: 20.54, forma: "Cartão de crédito" }
];

const listaPagamentos = document.getElementById("lista-pagamentos");
const modeloLinhaPagamento = document.getElementById("modelo-linha-pagamento");
const modalPagamento = document.getElementById("modal-pagamento");
const formPagamento = document.getElementById("form-pagamento");
const detalhesPagamento = document.getElementById("detalhes-pagamento");
const botaoSalvarPagamento = document.getElementById("btn-salvar-pagamento");
const tituloModalPagamento = document.getElementById("modal-titulo");

function formatarData(data) {
    return new Intl.DateTimeFormat("pt-BR").format(new Date(`${data}T00:00:00`));
}

function formatarValor(valor) {
    return new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL"
    }).format(valor);
}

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
        linha.querySelector(".pagamento-id").textContent = pagamento.id;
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
    document.getElementById("mensagem-pagamento").textContent = "";
    modalPagamento.classList.add("aberto");
    modalPagamento.setAttribute("aria-hidden", "false");
    document.getElementById("data-pagamento").focus();
}

function abrirDetalhesPagamento(pagamento) {
    tituloModalPagamento.textContent = `Pagamento ${pagamento.id}`;
    formPagamento.hidden = true;
    botaoSalvarPagamento.hidden = true;
    detalhesPagamento.hidden = false;
    detalhesPagamento.replaceChildren();

    [
        ["Data", formatarData(pagamento.data)],
        ["Valor", formatarValor(pagamento.valor)],
        ["Forma de pagamento", pagamento.forma]
    ].forEach(([rotulo, valor]) => {
        const paragrafo = document.createElement("p");
        const destaque = document.createElement("strong");
        destaque.textContent = `${rotulo}: `;
        paragrafo.append(destaque, document.createTextNode(valor));
        detalhesPagamento.appendChild(paragrafo);
    });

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
    pagamentos.push({
        id: Math.max(0, ...pagamentos.map(pagamento => pagamento.id)) + 1,
        data: dados.get("data"),
        valor: Number(dados.get("valor")),
        forma: dados.get("forma")
    });

    renderizarPagamentos();
    fecharModalPagamento();
});

renderizarPagamentos();
