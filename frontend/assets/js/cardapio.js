// Lista de dados fictícios do cardápio
// categoria: "pizzas" | "esfirras" | "bebidas" | "alcolicas"
const itens = [
    { id: 1, nome: "Calabresa", descricao: "Molho, mussarela, calabresa e cebola", preco: 45.0, categoria: "pizzas" },
    { id: 2, nome: "Margherita", descricao: "Molho, mussarela, tomate e manjericão", preco: 42.0, categoria: "pizzas" },
    { id: 3, nome: "Esfirra de carne", descricao: "Carne temperada com tomate", preco: 6.5, categoria: "esfirras" },
    { id: 4, nome: "Esfirra de queijo", descricao: "Queijo mussarela derretido", preco: 6.0, categoria: "esfirras" },
    { id: 5, nome: "Refrigerante 2L", descricao: "Coca-Cola, Guaraná ou Fanta", preco: 12.0, categoria: "bebidas" },
    { id: 6, nome: "Suco de laranja", descricao: "Copo de 400 ml", preco: 8.0, categoria: "bebidas" },
    { id: 7, nome: "Cerveja long neck", descricao: "355 ml", preco: 10.0, categoria: "alcolicas" },
    {id: 8, nome: "pizza calabreza", descricao: "pizza com calabresa", preco: 25.00, categoria: "pizzas"},
    {id: 9, nome: "esfirra de carne", descricao: "esfirra com recheio de carne", preco: 10.00, categoria: "esfirras"},
    {id: 10, nome: "coca-cola", descricao: "refrigerante de cola", preco: 5.00, categoria: "bebidas"},
    {id: 11, nome: "cerveja", descricao: "cerveja gelada", preco: 8.00, categoria: "alcolicas"},
    {id: 12, nome: "pizza marguerita", descricao: "pizza com molho de tomate e queijo", preco: 20.00, categoria: "pizzas"},
    {id: 13, nome: "esfirra de queijo", descricao: "esfirra com recheio de queijo", preco: 12.00, categoria: "esfirras"},
    {id: 14, nome: "suco de laranja", descricao: "suco natural de laranja", preco: 6.00, categoria: "bebidas"},
    {id: 15, nome: "vinho tinto", descricao: "vinho de uva tinto", preco: 15.00, categoria: "alcolicas"},
    {id: 16, nome: "pizza quatro queijos", descricao: "pizza com quatro tipos de queijo", preco: 30.00, categoria: "pizzas"},
    {id: 17, nome: "esfirra de frango", descricao: "esfirra com recheio de frango", preco: 11.00, categoria: "esfirras"},
    {id: 18, nome: "água mineral", descricao: "água sem gás", preco: 3.00, categoria: "bebidas"},
    {id: 19, nome: "whisky", descricao: "bebida alcoólica destilada", preco: 20.00, categoria: "alcolicas"}
];

// Variáveis globais de controle
let filtroAtual = "pizzas";
let itemSendoEditado = null; // null = cadastrando um novo item
let proximoId = 19;

// Formata número como moeda brasileira
function formatarPreco(valor) {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Renderiza os itens na tela
function mostrarItens(categoria) {
    const container = document.getElementById("lista-itens");
    container.innerHTML = "";

    const filtrados = itens.filter(item => item.categoria === categoria);

    if (filtrados.length === 0) {
        const vazio = document.createElement("p");
        vazio.innerText = "Nenhum item nesta categoria.";
        container.appendChild(vazio);
        return;
    }

    filtrados.forEach(item => {
        const card = document.createElement("div");
        card.classList.add("card");
        card.onclick = function () {
            abrirModalEditar(item);
        };

        // textContent evita problemas se o nome/descrição tiver caracteres como < ou >
        const titulo = document.createElement("h2");
        titulo.textContent = item.nome;

        const descricao = document.createElement("p");
        descricao.textContent = item.descricao;

        const preco = document.createElement("p");
        preco.textContent = formatarPreco(item.preco);

        card.append(titulo, descricao, preco);
        container.appendChild(card);
    });
}

// Clique nos botões de filtro
function mudarFiltro(categoria, elementoBotao) {
    filtroAtual = categoria;

    document.querySelectorAll(".filtros button").forEach(btn => btn.classList.remove("ativo"));
    elementoBotao.classList.add("ativo");

    mostrarItens(categoria);
}

// ---------- Modal ----------

function mostrarErro(texto) {
    const p = document.getElementById("msg-erro");
    p.innerText = texto;
    p.style.display = texto ? "block" : "none";
}

function limparFormulario() {
    document.getElementById("input-nome").value = "";
    document.getElementById("input-descricao").value = "";
    document.getElementById("input-preco").value = "";
    // Já deixa marcada a categoria do filtro que está aberto
    const radio = document.querySelector(`input[name="categoria"][value="${filtroAtual}"]`);
    if (radio) radio.checked = true;
    mostrarErro("");
}

// Botão "+ Novo item"
function abrirModalNovo() {
    itemSendoEditado = null;
    limparFormulario();

    document.getElementById("modal-titulo").innerText = "Novo Item";
    document.getElementById("btn-excluir").style.display = "none"; // não existe ainda, então esconde
    document.getElementById("modal-editar").classList.add("aberto");
}

// Clique em um card
function abrirModalEditar(item) {
    itemSendoEditado = item.id;
    limparFormulario();

    document.getElementById("modal-titulo").innerText = "Editar Item";
    document.getElementById("input-nome").value = item.nome;
    document.getElementById("input-descricao").value = item.descricao;
    document.getElementById("input-preco").value = item.preco;
    document.querySelector(`input[name="categoria"][value="${item.categoria}"]`).checked = true;

    document.getElementById("btn-excluir").style.display = "inline-block";
    document.getElementById("modal-editar").classList.add("aberto");
}

function fecharModal() {
    document.getElementById("modal-editar").classList.remove("aberto");
    itemSendoEditado = null;
}

// Salva (cria ou atualiza)
function salvarItem() {
    const nome = document.getElementById("input-nome").value.trim();
    const descricao = document.getElementById("input-descricao").value.trim();
    const preco = parseFloat(document.getElementById("input-preco").value);
    const categoria = document.querySelector('input[name="categoria"]:checked').value;

    // Validações básicas (podem ser melhoradas depois)
    if (!nome) {
        mostrarErro("Informe o nome do item.");
        return;
    }
    if (isNaN(preco) || preco <= 0) {
        mostrarErro("Informe um preço válido, maior que zero.");
        return;
    }

    if (itemSendoEditado === null) {
        // Novo item
        itens.push({ id: proximoId++, nome, descricao, preco, categoria });
    } else {
        // Edição
        const item = itens.find(i => i.id === itemSendoEditado);
        if (item) {
            item.nome = nome;
            item.descricao = descricao;
            item.preco = preco;
            item.categoria = categoria;
        }
    }

    fecharModal();

    // Se o item foi para outra categoria, abre a aba dele para o usuário ver onde foi parar
    if (categoria !== filtroAtual) {
        const botoes = document.querySelectorAll(".filtros button");
        botoes.forEach(btn => {
            btn.classList.remove("ativo");
            if (btn.getAttribute("onclick").includes(`'${categoria}'`)) {
                btn.classList.add("ativo");
            }
        });
        filtroAtual = categoria;
    }

    mostrarItens(filtroAtual);
}

// Exclui o item que está sendo editado
function excluirItem() {
    if (itemSendoEditado === null) return;

    const item = itens.find(i => i.id === itemSendoEditado);
    if (!item) return;

    if (!confirm(`Excluir "${item.nome}" do cardápio?`)) return;

    const indice = itens.findIndex(i => i.id === itemSendoEditado);
    itens.splice(indice, 1);

    fecharModal();
    mostrarItens(filtroAtual);
}

// Inicializa mostrando "pizzas" por padrão
mostrarItens(filtroAtual);