// Lista de dados fictícios dos funcionários
const funcionarios = [
    { id: 1, nome: "Fulano de Tal", cpf: "111.111.111-11", senha: "1234", funcao: "Garçom", funcao2: "", status: "ativos" },
    { id: 2, nome: "Ciclana da Silva", cpf: "222.222.222-22", senha: "1234", funcao: "Caixa", funcao2: "Atendente", status: "ativos" },
    { id: 3, nome: "Beltrano Souza", cpf: "333.333.333-33", senha: "1234", funcao: "Cozinheiro", funcao2: "", status: "inativos" }
];

// Variáveis globais de controle
let filtroAtual = "ativos";
let funcionarioSendoEditado = null; // null = cadastrando um novo
let proximoId = 4;

// Renderiza os funcionários na tela
function mostrarFuncionarios(statusFiltro) {
    const container = document.getElementById("lista-funcionarios");
    container.innerHTML = "";

    const filtrados = funcionarios.filter(f => f.status === statusFiltro);

    if (filtrados.length === 0) {
        container.innerHTML = "<p>Nenhum funcionário encontrado.</p>";
        return;
    }

    filtrados.forEach(func => {
        const card = document.createElement("div");
        card.classList.add("card");
        card.onclick = function () {
            abrirModalEditar(func);
        };

        const funcoes = func.funcao2 ? `${func.funcao} / ${func.funcao2}` : func.funcao;

        card.innerHTML = `
          <h2>${func.nome}</h2>
          <p>${funcoes}</p>
        `;

        container.appendChild(card);
    });
}

// Clique nos botões de filtro
function mudarFiltro(status, elementoBotao) {
    filtroAtual = status;

    document.querySelectorAll(".filtros button").forEach(btn => btn.classList.remove("ativo"));
    elementoBotao.classList.add("ativo");

    mostrarFuncionarios(status);
}

// ---------- Modal ----------

function limparFormulario() {
    document.getElementById("input-nome").value = "";
    document.getElementById("input-cpf").value = "";
    document.getElementById("input-senha").value = "";
    document.getElementById("input-funcao").value = "";
    document.getElementById("input-funcao2").value = "";
    document.getElementById("radio-ativo").checked = true;
    mostrarErro("");
}

function mostrarErro(texto) {
    const p = document.getElementById("msg-erro");
    p.innerText = texto;
    p.style.display = texto ? "block" : "none";
}

// Botão "+ Novo funcionário"
function abrirModalNovo() {
    funcionarioSendoEditado = null;
    limparFormulario();

    document.getElementById("btn-excluir").hidden = true;
    document.getElementById("modal-titulo").innerText = "Novo Funcionário";
    document.getElementById("input-senha").placeholder = "Digite a senha do funcionário";
    document.getElementById("modal-editar").classList.add("aberto");
}

// Clique em um card
function abrirModalEditar(func) {
    funcionarioSendoEditado = func.id;
    limparFormulario();

    document.getElementById("btn-excluir").hidden = false;
    document.getElementById("modal-titulo").innerText = "Editar Funcionário";
    document.getElementById("input-nome").value = func.nome;
    document.getElementById("input-cpf").value = func.cpf;
    document.getElementById("input-senha").placeholder = "Deixe em branco para manter a senha atual";
    document.getElementById("input-funcao").value = func.funcao;
    document.getElementById("input-funcao2").value = func.funcao2 || "";
    document.getElementById(func.status === "ativos" ? "radio-ativo" : "radio-inativo").checked = true;

    document.getElementById("modal-editar").classList.add("aberto");
}

function fecharModal() {
    document.getElementById("modal-editar").classList.remove("aberto");
    funcionarioSendoEditado = null;
    document.getElementById("btn-excluir").hidden = true;
}

function excluirFuncionario() {
    if (funcionarioSendoEditado === null) {
        return;
    }

    const indice = funcionarios.findIndex(func => func.id === funcionarioSendoEditado);
    if (indice === -1) {
        mostrarErro("Não foi possível encontrar este funcionário.");
        return;
    }

    const funcionario = funcionarios[indice];
    const confirmou = window.confirm(`Deseja excluir o funcionário ${funcionario.nome}?`);
    if (!confirmou) {
        return;
    }

    funcionarios.splice(indice, 1);
    fecharModal();
    mostrarFuncionarios(filtroAtual);
}

// Salva (cria ou atualiza)
function salvarFuncionario() {
    const nome = document.getElementById("input-nome").value.trim();
    const cpf = document.getElementById("input-cpf").value.trim();
    const senha = document.getElementById("input-senha").value;
    const funcao = document.getElementById("input-funcao").value.trim();
    const funcao2 = document.getElementById("input-funcao2").value.trim();
    const status = document.querySelector('input[name="atividade"]:checked').value;

    // Validações básicas (podem ser melhoradas depois)
    if (!nome || !cpf || !funcao) {
        mostrarErro("Preencha nome, CPF e função.");
        return;
    }
    if (cpf.replace(/\D/g, "").length !== 11) {
        mostrarErro("O CPF deve ter 11 dígitos.");
        return;
    }
    if (funcionarioSendoEditado === null && !senha) {
        mostrarErro("Informe uma senha para o novo funcionário.");
        return;
    }

    if (funcionarioSendoEditado === null) {
        // Novo funcionário
        funcionarios.push({ id: proximoId++, nome, cpf, senha, funcao, funcao2, status });
    } else {
        // Edição
        const func = funcionarios.find(f => f.id === funcionarioSendoEditado);
        if (func) {
            func.nome = nome;
            func.cpf = cpf;
            if (senha) func.senha = senha; // só troca se digitou algo
            func.funcao = funcao;
            func.funcao2 = funcao2;
            func.status = status;
        }
    }

    fecharModal();
    mostrarFuncionarios(filtroAtual);
}

// Máscara simples de CPF enquanto digita
document.getElementById("input-cpf").addEventListener("input", function () {
    let v = this.value.replace(/\D/g, "").slice(0, 11);
    v = v.replace(/(\d{3})(\d)/, "$1.$2")
         .replace(/(\d{3})(\d)/, "$1.$2")
         .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
    this.value = v;
});

// Inicializa mostrando "ativos" por padrão
mostrarFuncionarios(filtroAtual);