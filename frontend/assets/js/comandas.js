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

function criarCartao(comanda) {
    const cartao = document.createElement("article");
    cartao.classList.add("card");

    const titulo = document.createElement("h2");
    titulo.textContent = `Comanda ${String(comanda.numero).padStart(3, "0")}`;

    const atendimento = document.createElement("p");
    if (comanda.tipo === "MESA") {
        atendimento.textContent = `Mesa ${comanda.mesa}`;
    } else {
        atendimento.textContent = comanda.tipo === "BALCAO" ? "Balcão" : "Retirada";
    }

    const cliente = document.createElement("p");
    cliente.textContent = comanda.cliente;

    const situacao = document.createElement("p");
    situacao.textContent = comanda.situacao === "ABERTA" ? "Aberta" : comanda.situacao;

    cartao.append(titulo, atendimento, cliente, situacao);
    return cartao;
}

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
