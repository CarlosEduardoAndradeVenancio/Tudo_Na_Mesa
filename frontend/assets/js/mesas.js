const hoje = new Date().toISOString().split('T')[0];

const mesas = [
    { 
        numero: "001", 
        statusAtual: "reservas", 
        reservas: [
            { data: hoje, cliente: "Fulano de Tal", entrada: "19:00", saida: "21:00" }
        ] 
    },
    { 
        numero: "006", 
        statusAtual: "reservas", 
        reservas: [
            { data: hoje, cliente: "Ciclano", entrada: "20:00", saida: "22:00" }
        ] 
    },
    { numero: "012", statusAtual: "livres", reservas: [] },
    { numero: "024", statusAtual: "ocupadas", reservas: [] },
    { numero: "034", statusAtual: "livres", reservas: [] }
];

let filtroAtual = "reservas";
let dataFiltroAtual = hoje;
let mesaSendoEditada = null;

document.addEventListener("DOMContentLoaded", () => {
    const inputData = document.getElementById("filtro-data");
    if (inputData) {
        inputData.value = hoje;
    }
    mostrarMesas(filtroAtual);
});

function obterStatusNaData(mesa, dataSelecionada) {
    const temReserva = mesa.reservas.some(r => r.data === dataSelecionada);
    if (temReserva) return "reservas";
    if (dataSelecionada === hoje) return mesa.statusAtual;
    return "livres";
}

function mostrarMesas(statusFiltro) {
    const container = document.getElementById("lista-mesas");
    container.innerHTML = "";

    mesas.forEach(mesa => {
        const statusNaData = obterStatusNaData(mesa, dataFiltroAtual);

        if (statusNaData === statusFiltro) {
            const card = document.createElement("div");
            card.classList.add("card");
            
            card.onclick = function() {
                abrirModal(mesa);
            };

            let conteudoExtra = "";
            if (statusNaData === "reservas") {
                const reservaDoDia = mesa.reservas.find(r => r.data === dataFiltroAtual);
                if (reservaDoDia) {
                    conteudoExtra = `
                        <p><strong>${reservaDoDia.cliente}</strong></p>
                        <p class="info-reserva">${reservaDoDia.entrada}h - ${reservaDoDia.saida}h</p>
                    `;
                }
            }

            card.innerHTML = `
                <h2>${mesa.numero}</h2>
                ${conteudoExtra}
            `;

            container.appendChild(card);
        }
    });
}

function filtrarPorData(data) {
    dataFiltroAtual = data;
    mostrarMesas(filtroAtual);
}

function mudarFiltro(status, elementoBotao) {
    filtroAtual = status;

    const botoes = document.querySelectorAll(".filtros button");
    botoes.forEach(btn => btn.classList.remove("ativo"));
    elementoBotao.classList.add("ativo");

    mostrarMesas(status);
}

function abrirModal(mesa) {
    mesaSendoEditada = mesa.numero;

    document.getElementById("modal-titulo").innerText = `Mesa ${mesa.numero}`;
    
    const statusNaData = obterStatusNaData(mesa, dataFiltroAtual);
    const selectStatus = document.getElementById("select-status");
    
    // Se a mesa estiver reservada, adiciona temporariamente a opção de visualização de reserva no select
    if (statusNaData === "reservas") {
        if (![...selectStatus.options].some(opt => opt.value === "reservas")) {
            const optReserva = document.createElement("option");
            optReserva.value = "reservas";
            optReserva.innerText = "Reserva";
            selectStatus.appendChild(optReserva);
        }
        selectStatus.value = "reservas";
    } else {
        [...selectStatus.options].forEach(opt => {
            if (opt.value === "reservas") opt.remove();
        });
        selectStatus.value = statusNaData;
    }

    const reservaDoDia = mesa.reservas.find(r => r.data === dataFiltroAtual);
    document.getElementById("input-cliente").value = reservaDoDia ? reservaDoDia.cliente : "";

    verificarStatusReserva();
    document.getElementById("modal-editar").classList.add("aberto");
}

function fecharModal() {
    document.getElementById("modal-editar").classList.remove("aberto");
    mesaSendoEditada = null;
}

function verificarStatusReserva() {
    const status = document.getElementById("select-status").value;
    const grupoCliente = document.getElementById("grupo-cliente");
    grupoCliente.style.display = (status === "reservas") ? "block" : "none";
}

function salvarEdicao() {
    if (!mesaSendoEditada) return;

    const novoStatus = document.getElementById("select-status").value;
    const mesa = mesas.find(m => m.numero === mesaSendoEditada);

    if (mesa) {
        if (novoStatus === "ocupadas" || novoStatus === "livres") {
            if (dataFiltroAtual === hoje) {
                mesa.statusAtual = novoStatus;
            }
            // Limpa a reserva desta data específica caso o garçom mude manualmente para livre ou ocupada
            mesa.reservas = mesa.reservas.filter(r => r.data !== dataFiltroAtual);
        }
    }

    fecharModal();
    mostrarMesas(filtroAtual);
}

function mostrarErroNovo(texto) {
    const p = document.getElementById("msg-erro-novo");
    p.innerText = texto;
    p.style.display = texto ? "block" : "none";
}

function abrirModalNovo() {
    document.getElementById("input-numero").value = "";
    document.getElementById("input-status-nova").value = "livres";
    mostrarErroNovo("");
    document.getElementById("modal-novo").classList.add("aberto");
}

function fecharModalNovo() {
    document.getElementById("modal-novo").classList.remove("aberto");
}

function salvarNovaMesa() {
    const numeroDigitado = parseInt(document.getElementById("input-numero").value, 10);
    const status = document.getElementById("input-status-nova").value;

    if (isNaN(numeroDigitado) || numeroDigitado < 1) {
        mostrarErroNovo("Informe um número de mesa válido, maior que zero.");
        return;
    }

    const numero = String(numeroDigitado).padStart(3, "0");

    if (mesas.some(m => m.numero === numero)) {
        mostrarErroNovo(`A mesa ${numero} já está cadastrada.`);
        return;
    }

    mesas.push({ numero, statusAtual: status, reservas: [] });
    mesas.sort((a, b) => a.numero.localeCompare(b.numero));

    fecharModalNovo();
    mostrarMesas(filtroAtual);
}

function abrirModalReserva() {
    const selectMesa = document.getElementById("reserva-mesa");
    selectMesa.innerHTML = "";

    mesas.forEach(m => {
        const opt = document.createElement("option");
        opt.value = m.numero;
        opt.innerText = `Mesa ${m.numero}`;
        selectMesa.appendChild(opt);
    });

    document.getElementById("reserva-responsavel").value = "";
    document.getElementById("reserva-data").value = dataFiltroAtual;
    document.getElementById("reserva-entrada").value = "19:00";
    document.getElementById("reserva-saida").value = "21:00";
    mostrarErroReserva("");

    document.getElementById("modal-reserva").classList.add("aberto");
}

function fecharModalReserva() {
    document.getElementById("modal-reserva").classList.remove("aberto");
}

function mostrarErroReserva(texto) {
    const p = document.getElementById("msg-erro-reserva");
    p.innerText = texto;
    p.style.display = texto ? "block" : "none";
}

function salvarNovaReserva() {
    const numMesa = document.getElementById("reserva-mesa").value;
    const responsavel = document.getElementById("reserva-responsavel").value.trim();
    const dataReserva = document.getElementById("reserva-data").value;
    const entrada = document.getElementById("reserva-entrada").value;
    const saida = document.getElementById("reserva-saida").value;

    if (!responsavel || !dataReserva || !entrada || !saida) {
        mostrarErroReserva("Por favor, preencha todos os campos.");
        return;
    }

    const mesa = mesas.find(m => m.numero === numMesa);
    if (mesa) {
        const reservaExistente = mesa.reservas.find(r => r.data === dataReserva);
        if (reservaExistente) {
            mostrarErroReserva(`A Mesa ${numMesa} já está reservada no dia ${dataReserva}.`);
            return;
        }

        mesa.reservas.push({
            data: dataReserva,
            cliente: responsavel,
            entrada: entrada,
            saida: saida
        });

        if (dataReserva === hoje) {
            mesa.statusAtual = "reservas";
        }
    }

    fecharModalReserva();
    filtrarPorData(dataReserva);
}

document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("click", evento => {
        if (evento.target === evento.currentTarget) {
            overlay.classList.remove("aberto");
        }
    });
});