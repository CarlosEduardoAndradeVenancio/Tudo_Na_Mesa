const chaveComandas = "tudo-na-mesa.comandas";
const comandasIniciais = [
    { numero: 104, tipo: "MESA", mesa: 3, cliente: "Ana Souza", situacao: "ABERTA" },
    { numero: 102, tipo: "MESA", mesa: 2, cliente: "Bruno Lima", situacao: "ABERTA" },
    { numero: 103, tipo: "MESA", mesa: 3, cliente: "Beatriz Costa", situacao: "ABERTA" },
    { numero: 101, tipo: "MESA", mesa: 2, cliente: "Alice Santos", situacao: "ABERTA" },
    { numero: 105, tipo: "MESA", mesa: 1, cliente: "Carlos Oliveira", situacao: "ABERTA" }
];
const formularioComanda = document.getElementById("form-nova-comanda");
const tipoComanda = document.getElementById("tipo-comanda");
const grupoMesa = document.getElementById("grupo-mesa");
const campoMesa = document.getElementById("mesa-comanda");
const mensagemFormulario = document.getElementById("mensagem-form-comanda");

function atualizarCampoMesa() {
    const comandaDeMesa = tipoComanda.value === "MESA";
    grupoMesa.hidden = !comandaDeMesa;
    campoMesa.required = comandaDeMesa;

    if (!comandaDeMesa) {
        campoMesa.value = "";
    }
}

function carregarComandas() {
    const dadosSalvos = localStorage.getItem(chaveComandas);

    if (dadosSalvos === null) {
        return comandasIniciais;
    }

    const comandasSalvas = JSON.parse(dadosSalvos);
    if (!Array.isArray(comandasSalvas)) {
        throw new Error("Os dados salvos de comandas não estão em um formato válido.");
    }

    return comandasSalvas;
}

tipoComanda.addEventListener("change", atualizarCampoMesa);

formularioComanda.addEventListener("submit", evento => {
    evento.preventDefault();
    mensagemFormulario.textContent = "";

    const numero = Number(formularioComanda.elements.numero.value);
    const tipo = tipoComanda.value;
    const mesa = tipo === "MESA" ? Number(campoMesa.value) : null;
    const cliente = formularioComanda.elements.cliente.value.trim();

    if (!Number.isInteger(numero) || numero < 1 || !cliente ||
        (tipo === "MESA" && (!Number.isInteger(mesa) || mesa < 1))) {
        mensagemFormulario.textContent = "Preencha os campos obrigatórios com valores válidos.";
        return;
    }

    let comandasSalvas;
    try {
        comandasSalvas = carregarComandas();
    } catch (erro) {
        mensagemFormulario.textContent = "Não foi possível ler as comandas salvas neste navegador.";
        console.error(erro);
        return;
    }

    if (comandasSalvas.some(comanda => comanda.numero === numero)) {
        mensagemFormulario.textContent = "Já existe uma comanda com esse número.";
        return;
    }

    comandasSalvas.push({
        numero,
        tipo,
        mesa,
        cliente,
        situacao: "ABERTA"
    });

    try {
        localStorage.setItem(chaveComandas, JSON.stringify(comandasSalvas));
    } catch (erro) {
        mensagemFormulario.textContent = "Não foi possível salvar a comanda neste navegador.";
        console.error(erro);
        return;
    }

    window.location.href = "comandas.html";
});

atualizarCampoMesa();