// Exemplos temporários; a primeira visita os guarda no navegador para o protótipo.
const chaveComandas = "tudo-na-mesa.comandas";
const comandasIniciais = [
    { numero: 104, tipo: "MESA", mesa: 3, cliente: "Ana Souza", situacao: "ABERTA" },
    { numero: 102, tipo: "MESA", mesa: 2, cliente: "Bruno Lima", situacao: "ABERTA" },
    { numero: 103, tipo: "MESA", mesa: 3, cliente: "Beatriz Costa", situacao: "ABERTA" },
    { numero: 101, tipo: "MESA", mesa: 2, cliente: "Alice Santos", situacao: "ABERTA" },
    { numero: 105, tipo: "MESA", mesa: 1, cliente: "Carlos Oliveira", situacao: "ABERTA" }
];

const listaComandas = document.getElementById("lista-comandas");
const campoBusca = document.getElementById("busca-comanda");
const botaoBuscar = document.getElementById("btn-buscar");
let comandas = [];

function carregarComandas() {
    const dadosSalvos = localStorage.getItem(chaveComandas);

    if (dadosSalvos === null) {
        localStorage.setItem(chaveComandas, JSON.stringify(comandasIniciais));
        return comandasIniciais;
    }

    const comandasSalvas = JSON.parse(dadosSalvos);
    if (!Array.isArray(comandasSalvas)) {
        throw new Error("Os dados salvos de comandas não estão em um formato válido.");
    }

    return comandasSalvas;
}

// POPUP NOVA COMANDA
function abrirModal(comanda) {
    mesaSendoEditada = mesa.numero;

    document.getElementById("modal-titulo").innerText = `Comanda ${mesa.numero}`;
    document.getElementById("select-status").value = mesa.status;
    document.getElementById("input-cliente").value = mesa.cliente || "";

    verificarStatusReserva(); // Exibe ou esconde o campo de cliente
    
    // Adiciona a classe que torna o modal visível
    const modal = document.getElementById("modal-editar");
    modal.classList.add("aberto");
}

function fecharModal() {
    document.getElementById("modal-editar").classList.remove("aberto");
    mesaSendoEditada = null;
}

// Exibe o campo de cliente APENAS se o status selecionado for 'reservas'
function verificarStatusReserva() {
    const status = document.getElementById("select-status").value;
    const grupoCliente = document.getElementById("grupo-cliente");

    if (status === "reservas") {
        grupoCliente.style.display = "block";
    } else {
        grupoCliente.style.display = "none";
    }
}

// Salva as alterações feitas no modal
function salvarEdicao() {
    if (!mesaSendoEditada) return;

    const novoStatus = document.getElementById("select-status").value;
    const novoCliente = document.getElementById("input-cliente").value;

    // Encontra a mesa na lista original e atualiza
    const mesa = mesas.find(m => m.numero === mesaSendoEditada);
    if (mesa) {
        mesa.status = novoStatus;
        mesa.cliente = (novoStatus === "reservas") ? novoCliente : "";
    }

    fecharModal();
    // Atualiza a visualização mantendo o filtro atual
    mostrarMesas(filtroAtual);
}

//FIM POPUP








function mostrarComandas(comandasParaMostrar) {
    listaComandas.replaceChildren();

    if (comandas.length === 0) {
        listaComandas.textContent = "Nenhuma comanda cadastrada.";
        return;
    }

    if (comandasParaMostrar.length === 0) {
        listaComandas.textContent = "Nenhuma comanda encontrada.";
        return;
    }








    // O planejamento define ordenação por mesa e, depois, pelo nome do cliente.
    const comandasOrdenadas = [...comandasParaMostrar].sort((a, b) => {
        const mesaA = a.mesa ?? Number.MAX_SAFE_INTEGER;
        const mesaB = b.mesa ?? Number.MAX_SAFE_INTEGER;

        if (mesaA !== mesaB) {
            return mesaA - mesaB;
        }

        return a.cliente.localeCompare(b.cliente, "pt-BR");
    });

    comandasOrdenadas.forEach(comanda => {
        listaComandas.appendChild(criarCartao(comanda));
    });
}








function buscarComanda() {
    const valorBusca = campoBusca.value.trim();

    if (valorBusca === "") {
        mostrarComandas(comandas);
        return;
    }

    const numeroBusca = Number(valorBusca);
    const resultado = comandas.filter(comanda => comanda.numero === numeroBusca);
    mostrarComandas(resultado);
}

try {
    comandas = carregarComandas();
    mostrarComandas(comandas);
} catch (erro) {
    listaComandas.textContent = "Não foi possível carregar as comandas salvas neste navegador.";
    console.error(erro);
}

botaoBuscar.addEventListener("click", buscarComanda);

campoBusca.addEventListener("keydown", evento => {
    if (evento.key === "Enter") {
        buscarComanda();
    }
});
