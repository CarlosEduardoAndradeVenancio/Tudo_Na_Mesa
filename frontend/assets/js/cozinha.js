const pedidos = [
    {
        numero: "01",
        mesa: "001",
        status: "em-andamento",
        itens: ["1 chopp brahma 500 ml", "1 chopp de vinho 500 ml"]
    },
    {
        numero: "02",
        mesa: "012",
        status: "em-andamento",
        itens: ["½ calabresa, ½ 4 queijos", "1 coca cola zero 2L"]
    },
    {
        numero: "03",
        mesa: "045",
        status: "em-andamento",
        itens: ["Esfirra de chocolate", "Esfirra de romeu e julieta"]
    },
    {
        numero: "04",
        mesa: "003",
        status: "nao-iniciado",
        itens: ["Pizza de mussarela", "1 refrigerante"]
    }
];

const nomesStatus = {
    "nao-iniciado": "Não iniciado",
    "em-andamento": "Em andamento",
    finalizado: "Finalizado"
};

let filtroAtual = "em-andamento";

function mostrarPedidos(statusFiltro) {
    const container = document.getElementById("lista-pedidos");
    const modeloLinha = document.getElementById("modelo-linha-pedido");
    const pedidosFiltrados = pedidos.filter(pedido => pedido.status === statusFiltro);

    container.innerHTML = "";

    if (pedidosFiltrados.length === 0) {
        const linhaVazia = document.createElement("tr");
        const celulaVazia = document.createElement("td");
        const mensagem = document.createElement("p");
        celulaVazia.className = "pedidos-vazios-celula";
        celulaVazia.colSpan = 4;
        mensagem.className = "pedidos-vazios";
        mensagem.textContent = "Nenhum pedido nesta categoria.";
        celulaVazia.appendChild(mensagem);
        linhaVazia.appendChild(celulaVazia);
        container.appendChild(linhaVazia);
        return;
    }

    pedidosFiltrados.forEach(pedido => {
        const linha = modeloLinha.content.firstElementChild.cloneNode(true);
        const titulo = linha.querySelector(".pedido-nome");
        const listaItens = linha.querySelector(".pedido-itens");

        titulo.textContent = `Pedido ${pedido.numero}`;
        pedido.itens.forEach(item => {
            const itemLista = document.createElement("li");
            itemLista.textContent = item;
            listaItens.appendChild(itemLista);
        });

        linha.querySelector(".pedido-mesa").textContent = pedido.mesa;
        linha.querySelector(".pedido-status").textContent = nomesStatus[pedido.status];

        linha.querySelectorAll(".pedido-formulario").forEach(formulario => {
            formulario.querySelector('[name="pedido_id"]').value = pedido.numero;
            formulario.hidden = formulario.dataset.statusOrigem !== pedido.status;
            formulario.addEventListener("submit", alterarStatusPedido);
        });

        container.appendChild(linha);
    });
}

function mudarFiltro(status, elementoBotao) {
    filtroAtual = status;

    document.querySelectorAll(".cozinha-filtros button").forEach(botao => botao.classList.remove("ativo"));
    elementoBotao.classList.add("ativo");

    mostrarPedidos(filtroAtual);
}

function alterarStatusPedido(evento) {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const numeroPedido = formulario.elements.pedido_id.value;
    const novoStatus = formulario.elements.status.value;
    const pedido = pedidos.find(item => item.numero === numeroPedido);
    if (!pedido) return;

    pedido.status = novoStatus;
    mostrarPedidos(filtroAtual);
}

mostrarPedidos(filtroAtual);
