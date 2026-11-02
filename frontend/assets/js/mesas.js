// Lista de dados fictícios das mesas
const mesas = [
    { numero: "001", status: "reservas", cliente: "Fulano de tal" },
    { numero: "006", status: "reservas", cliente: "Fulano de tal" },
    { numero: "012", status: "livres", cliente: "" },
    { numero: "024", status: "ocupadas", cliente: "" },
    { numero: "034", status: "livres", cliente: "" }
];

// Variáveis globais de controle
let filtroAtual = "reservas";
let mesaSendoEditada = null;

// Função para renderizar as mesas na tela
function mostrarMesas(statusFiltro) {
    const container = document.getElementById("lista-mesas");
    container.innerHTML = ""; // Limpa a tela antes de desenhar

    // Filtra a lista com base no status escolhido
    const mesasFiltradas = mesas.filter(mesa => mesa.status === statusFiltro);

    // Cria o HTML para cada mesa filtrada
    mesasFiltradas.forEach(mesa => {
        const card = document.createElement("div");
        card.classList.add("card");
        
        // Atribui a função de clique diretamente ao card
        card.onclick = function() {
            abrirModal(mesa);
        };

        // Se for reserva, mostra o nome do cliente. Se não, mostra apenas o número.
        let conteudoExtra = mesa.status === "reservas" ? `<p>${mesa.cliente || 'Sem nome'}</p>` : "";

        card.innerHTML = `
          <h2>${mesa.numero}</h2>
          ${conteudoExtra}
        `;

        container.appendChild(card);
    });
}

// Função chamada quando o utilizador clica em um botão de filtro
function mudarFiltro(status, elementoBotao) {
    filtroAtual = status;

    // Remove a classe 'ativo' de todos os botões
    const botoes = document.querySelectorAll(".filtros button");
    botoes.forEach(btn => btn.classList.remove("ativo"));

    // Adiciona a classe 'ativo' apenas no botão clicado
    elementoBotao.classList.add("ativo");

    // Atualiza as mesas exibidas na tela
    mostrarMesas(status);
}

// Funções do Modal
function abrirModal(mesa) {
    mesaSendoEditada = mesa.numero;

    document.getElementById("modal-titulo").innerText = `Mesa ${mesa.numero}`;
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

// ---------- Modal: nova mesa ----------

function mostrarErroNovo(texto) {
    const p = document.getElementById("msg-erro-novo");
    p.innerText = texto;
    p.style.display = texto ? "block" : "none";
}

// Botão "+ Nova Mesa"
function abrirModalNovo() {
    document.getElementById("input-numero").value = "";
    document.getElementById("input-status-nova").value = "livres";
    mostrarErroNovo("");

    document.getElementById("modal-novo").classList.add("aberto");
}

function fecharModalNovo() {
    document.getElementById("modal-novo").classList.remove("aberto");
}

// Salva a nova mesa
function salvarNovaMesa() {
    const numeroDigitado = parseInt(document.getElementById("input-numero").value, 10);
    const status = document.getElementById("input-status-nova").value;

    if (isNaN(numeroDigitado) || numeroDigitado < 1) {
        mostrarErroNovo("Informe um número de mesa válido, maior que zero.");
        return;
    }

    // Mantém o mesmo formato das mesas existentes ("001", "012"...)
    const numero = String(numeroDigitado).padStart(3, "0");

    if (mesas.some(m => m.numero === numero)) {
        mostrarErroNovo(`A mesa ${numero} já está cadastrada.`);
        return;
    }

    mesas.push({ numero, status, cliente: "" });
    mesas.sort((a, b) => a.numero.localeCompare(b.numero));

    fecharModalNovo();

    // Se a mesa nova não aparece no filtro atual, troca para o filtro dela
    if (status !== filtroAtual) {
        document.querySelectorAll(".filtros button").forEach(btn => {
            btn.classList.remove("ativo");
            if (btn.getAttribute("onclick").includes(`'${status}'`)) {
                btn.classList.add("ativo");
            }
        });
        filtroAtual = status;
    }

    mostrarMesas(filtroAtual);
}

// Fecha o modal ao clicar no fundo escuro
document.getElementById("modal-novo").addEventListener("click", evento => {
    if (evento.target === evento.currentTarget) fecharModalNovo();
});

// Inicializa a tela mostrando "reservas" por padrão ao carregar a página
mostrarMesas(filtroAtual);