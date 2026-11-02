// ===== Dados =====
const chaveComandas = "tudo-na-mesa.comandas";
const comandasIniciais = [
    { numero: 104, tipo: "MESA", mesa: 3, cliente: "Ana Souza", situacao: "ABERTA" },
    { numero: 102, tipo: "MESA", mesa: 2, cliente: "Bruno Lima", situacao: "ABERTA" },
    { numero: 103, tipo: "MESA", mesa: 3, cliente: "Beatriz Costa", situacao: "ABERTA" },
    { numero: 101, tipo: "MESA", mesa: 2, cliente: "Alice Santos", situacao: "ABERTA" },
    { numero: 105, tipo: "MESA", mesa: 1, cliente: "Carlos Oliveira", situacao: "ABERTA" }
];

// ===== Elementos =====
const listaComandas = document.getElementById("lista-comandas");
const campoBusca = document.getElementById("busca-comanda");
const botaoBuscar = document.getElementById("btn-buscar");

// Modal nova comanda
const modalNova = document.getElementById("modal-nova");
const formNova = document.getElementById("form-nova-comanda");
const tipoNova = document.getElementById("tipo-comanda");
const grupoMesaNova = document.getElementById("grupo-mesa");
const campoMesaNova = document.getElementById("mesa-comanda");
const mensagemNova = document.getElementById("mensagem-form-comanda");

// Modal editar comanda (ainda sem nada que o abra; fica pronto para uso futuro)
const modalEditar = document.getElementById("modal-editar");
const formEditar = document.getElementById("form-editar-comanda");
const numeroEditar = document.getElementById("numero-comanda-editar");
const tipoEditar = document.getElementById("tipo-comanda-editar");
const grupoMesaEditar = document.getElementById("grupo-mesa-editar");
const campoMesaEditar = document.getElementById("mesa-comanda-editar");
const clienteEditar = document.getElementById("cliente-comanda-editar");
const mensagemEditar = document.getElementById("mensagem-form-comanda-editar");

let comandas = [];
let numeroEmEdicao = null;

// ===== Abrir/fechar modal (mesma classe usada na tela de Funcionários) =====
function abrirModal(modal) {
    modal.classList.add("aberto");
}

function fecharModal(modal) {
    modal.classList.remove("aberto");
}

// ===== Armazenamento =====
function carregarComandas() {
    const dadosSalvos = localStorage.getItem(chaveComandas);

    if (dadosSalvos === null) {
        localStorage.setItem(chaveComandas, JSON.stringify(comandasIniciais));
        return [...comandasIniciais];
    }

    const comandasSalvas = JSON.parse(dadosSalvos);
    if (!Array.isArray(comandasSalvas)) {
        throw new Error("Os dados salvos de comandas não estão em um formato válido.");
    }

    return comandasSalvas;
}

<<<<<<< HEAD
// POPUP NOVA COMANDA
function abrirModal(comanda) {
    mesaSendoEditada = mesa.numero;
=======
function salvarComandas() {
    localStorage.setItem(chaveComandas, JSON.stringify(comandas));
}

// ===== Listagem =====
function textoAtendimento(comanda) {
    if (comanda.tipo === "MESA") return `Mesa ${comanda.mesa}`;
    return comanda.tipo === "BALCAO" ? "Balcão" : "Retirada";
}

// Chamado ao clicar em uma comanda. A tela da comanda será planejada depois.
function abrirComanda(numero) {
    // TODO: abrir a tela da comanda (ex.: window.location.href = `comanda.html?numero=${numero}`)
}

function criarCartao(comanda) {
    const cartao = document.createElement("article");
    cartao.classList.add("card");
    cartao.style.cursor = "pointer";
>>>>>>> 89ef92fa3db40428305251a4087b94e9c8e81745

    document.getElementById("modal-titulo").innerText = `Comanda ${mesa.numero}`;
    document.getElementById("select-status").value = mesa.status;
    document.getElementById("input-cliente").value = mesa.cliente || "";

<<<<<<< HEAD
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
=======
    const atendimento = document.createElement("p");
    atendimento.textContent = textoAtendimento(comanda);

    const cliente = document.createElement("p");
    cliente.textContent = comanda.cliente;

    const situacao = document.createElement("p");
    situacao.textContent = comanda.situacao === "ABERTA" ? "Aberta" : comanda.situacao;

    cartao.append(titulo, atendimento, cliente, situacao);
    cartao.addEventListener("click", () => abrirComanda(comanda.numero));
    return cartao;
>>>>>>> 89ef92fa3db40428305251a4087b94e9c8e81745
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

<<<<<<< HEAD







    // O planejamento define ordenação por mesa e, depois, pelo nome do cliente.
=======
    // Ordena por mesa e, depois, pelo nome do cliente.
>>>>>>> 89ef92fa3db40428305251a4087b94e9c8e81745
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

<<<<<<< HEAD







function buscarComanda() {
=======
function atualizarLista() {
>>>>>>> 89ef92fa3db40428305251a4087b94e9c8e81745
    const valorBusca = campoBusca.value.trim();

    if (valorBusca === "") {
        mostrarComandas(comandas);
        return;
    }

    const numeroBusca = Number(valorBusca);
    mostrarComandas(comandas.filter(comanda => comanda.numero === numeroBusca));
}

function buscarComanda() {
    atualizarLista();
}

// ===== Campo de mesa (aparece só quando o tipo é MESA) =====
function atualizarCampoMesa(tipoSelect, grupo, campo) {
    const ehMesa = tipoSelect.value === "MESA";
    grupo.hidden = !ehMesa;
    campo.required = ehMesa;

    if (!ehMesa) {
        campo.value = "";
    }
}

// ===== Validação compartilhada =====
function lerFormulario(form, numeroOriginal = null) {
    const numero = Number(form.elements.numero.value);
    const tipo = form.elements.tipo.value;
    const mesa = tipo === "MESA" ? Number(form.elements.mesa.value) : null;
    const cliente = form.elements.cliente.value.trim();

    if (!Number.isInteger(numero) || numero < 1 || !tipo || !cliente ||
        (tipo === "MESA" && (!Number.isInteger(mesa) || mesa < 1))) {
        return { erro: "Preencha os campos obrigatórios com valores válidos." };
    }

    const numeroDuplicado = comandas.some(
        comanda => comanda.numero === numero && comanda.numero !== numeroOriginal
    );
    if (numeroDuplicado) {
        return { erro: "Já existe uma comanda com esse número." };
    }

    return { dados: { numero, tipo, mesa, cliente } };
}

// ===== Modal: nova comanda =====
function abrirModalNovaComanda() {
    formNova.reset();
    mensagemNova.textContent = "";
    atualizarCampoMesa(tipoNova, grupoMesaNova, campoMesaNova);
    abrirModal(modalNova);
}

function fecharModalNova() {
    fecharModal(modalNova);
}

// ===== Modal: editar comanda (não é chamado por nenhum botão por enquanto) =====
function abrirModalEditar(numero) {
    const comanda = comandas.find(item => item.numero === numero);
    if (!comanda) return;

    numeroEmEdicao = comanda.numero;
    mensagemEditar.textContent = "";

    numeroEditar.value = comanda.numero;
    tipoEditar.value = comanda.tipo;
    campoMesaEditar.value = comanda.mesa ?? "";
    clienteEditar.value = comanda.cliente;
    atualizarCampoMesa(tipoEditar, grupoMesaEditar, campoMesaEditar);

    abrirModal(modalEditar);
}

function fecharModalEditar() {
    fecharModal(modalEditar);
    numeroEmEdicao = null;
}

// ===== Eventos =====
tipoNova.addEventListener("change", () =>
    atualizarCampoMesa(tipoNova, grupoMesaNova, campoMesaNova));

tipoEditar.addEventListener("change", () =>
    atualizarCampoMesa(tipoEditar, grupoMesaEditar, campoMesaEditar));

formNova.addEventListener("submit", evento => {
    evento.preventDefault();
    mensagemNova.textContent = "";

    const resultado = lerFormulario(formNova);
    if (resultado.erro) {
        mensagemNova.textContent = resultado.erro;
        return;
    }

    comandas.push({ ...resultado.dados, situacao: "ABERTA" });

    try {
        salvarComandas();
    } catch (erro) {
        comandas.pop();
        mensagemNova.textContent = "Não foi possível salvar a comanda neste navegador.";
        console.error(erro);
        return;
    }

    fecharModalNova();
    atualizarLista();
});

formEditar.addEventListener("submit", evento => {
    evento.preventDefault();
    mensagemEditar.textContent = "";

    const resultado = lerFormulario(formEditar, numeroEmEdicao);
    if (resultado.erro) {
        mensagemEditar.textContent = resultado.erro;
        return;
    }

    const indice = comandas.findIndex(item => item.numero === numeroEmEdicao);
    if (indice === -1) {
        mensagemEditar.textContent = "Comanda não encontrada.";
        return;
    }

    const comandaAnterior = comandas[indice];
    comandas[indice] = { ...comandaAnterior, ...resultado.dados };

    try {
        salvarComandas();
    } catch (erro) {
        comandas[indice] = comandaAnterior;
        mensagemEditar.textContent = "Não foi possível salvar as alterações neste navegador.";
        console.error(erro);
        return;
    }

    fecharModalEditar();
    atualizarLista();
});

// Fecha o modal ao clicar no fundo escuro (fora do formulário).
modalNova.addEventListener("click", evento => {
    if (evento.target === modalNova) fecharModalNova();
});
modalEditar.addEventListener("click", evento => {
    if (evento.target === modalEditar) fecharModalEditar();
});

botaoBuscar.addEventListener("click", buscarComanda);
campoBusca.addEventListener("keydown", evento => {
    if (evento.key === "Enter") {
        buscarComanda();
    }
});

// ===== Início =====
try {
    comandas = carregarComandas();
    mostrarComandas(comandas);
} catch (erro) {
    listaComandas.textContent = "Não foi possível carregar as comandas salvas neste navegador.";
    console.error(erro);
}