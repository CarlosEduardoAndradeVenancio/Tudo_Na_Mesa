// Tela de funcionários: cadastro (HU09), edição com CPF e senha (HU12) e inativação ou reativação pelo botão do modal.
// Cards filtrados por ativos/inativos; um modal serve para cadastrar e para editar.
import { api } from '/assets/js/api.js';
import { confirmar } from '/assets/js/dialogo.js';
import { abrirTela } from '/assets/js/layout.js';
import { rotuloFuncoes } from '/assets/js/navegacao.js';
import { ativarMostrarSenha } from '/assets/js/senha.js';
import { mostrarToast } from '/assets/js/toast.js';

await abrirTela('funcionarios');

const lista = document.getElementById('lista-funcionarios');
const modal = document.getElementById('modal-editar');
const form = document.getElementById('form-funcionario');
const tituloModal = document.getElementById('modal-titulo');
const campoNome = document.getElementById('input-nome');
const campoCpf = document.getElementById('input-cpf');
const campoSenha = document.getElementById('input-senha');
ativarMostrarSenha(campoSenha);
const campoFuncao = document.getElementById('input-funcao');
const campoFuncao2 = document.getElementById('input-funcao2');
const msgErro = document.getElementById('msg-erro');
const botaoAtividade = document.getElementById('btn-atividade');

let funcionarios = [];
let filtroAtual = 'ativos';
let funcionarioSendoEditado = null; // null = cadastrando um novo

function mostrarErro(texto) {
  msgErro.textContent = texto;
  msgErro.hidden = !texto;
}

function nomeCompleto(funcionario) {
  return `${funcionario.nome} ${funcionario.sobrenome}`;
}

function formatarCpf(cpf) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function mostrarFuncionarios() {
  lista.replaceChildren();

  const filtrados = funcionarios.filter((f) => (filtroAtual === 'ativos' ? f.ativo : !f.ativo));

  if (filtrados.length === 0) {
    const vazio = document.createElement('p');
    vazio.textContent = 'Nenhum funcionário encontrado.';
    lista.append(vazio);
    return;
  }

  for (const funcionario of filtrados) {
    const card = document.createElement('div');
    card.className = 'card';
    card.addEventListener('click', () => abrirModalEditar(funcionario));

    const titulo = document.createElement('h2');
    titulo.textContent = nomeCompleto(funcionario);

    const funcoes = document.createElement('p');
    funcoes.textContent = rotuloFuncoes(funcionario.funcoes);

    card.append(titulo, funcoes);
    lista.append(card);
  }
}

async function carregarFuncionarios() {
  ({ funcionarios } = await api('/funcionarios'));
  mostrarFuncionarios();
}

// ---------- Filtros ----------

for (const botao of document.querySelectorAll('.filtros button')) {
  botao.addEventListener('click', () => {
    filtroAtual = botao.dataset.filtro;
    for (const outro of document.querySelectorAll('.filtros button')) {
      outro.classList.toggle('ativo', outro === botao);
    }
    mostrarFuncionarios();
  });
}

// ---------- Modal ----------

function limparFormulario() {
  form.reset();
  campoFuncao.value = 'garcom';
  campoFuncao2.value = '';
  mostrarErro('');
}

function abrirModalNovo() {
  funcionarioSendoEditado = null;
  limparFormulario();

  botaoAtividade.hidden = true;
  tituloModal.textContent = 'Novo Funcionário';
  campoSenha.placeholder = 'Digite a senha do funcionário';
  modal.classList.add('aberto');
}

function abrirModalEditar(funcionario) {
  funcionarioSendoEditado = funcionario;
  limparFormulario();

  // Ativo: botão vermelho Inativar; inativo: botão laranja Reativar.
  botaoAtividade.hidden = false;
  botaoAtividade.textContent = funcionario.ativo ? 'Inativar' : 'Reativar';
  botaoAtividade.classList.toggle('btn-excluir', funcionario.ativo);
  botaoAtividade.classList.toggle('btn-salvar', !funcionario.ativo);
  tituloModal.textContent = 'Editar Funcionário';
  campoNome.value = nomeCompleto(funcionario);
  campoCpf.value = formatarCpf(funcionario.cpf);
  campoSenha.placeholder = 'Deixe em branco para manter a senha atual';
  campoFuncao.value = funcionario.funcoes[0] ?? 'garcom';
  campoFuncao2.value = funcionario.funcoes[1] ?? '';

  modal.classList.add('aberto');
}

function fecharModal() {
  modal.classList.remove('aberto');
  funcionarioSendoEditado = null;
  botaoAtividade.hidden = true;
}

/** "Ana Maria Souza" → nome "Ana", sobrenome "Maria Souza" (o backend guarda os dois separados). */
function separarNome(texto) {
  const partes = texto.trim().split(/\s+/);
  return { nome: partes[0], sobrenome: partes.slice(1).join(' ') };
}

async function salvarFuncionario() {
  const { nome, sobrenome } = separarNome(campoNome.value);
  const cpf = campoCpf.value.trim();
  const senha = campoSenha.value;
  const funcoes = [...new Set([campoFuncao.value, campoFuncao2.value].filter(Boolean))];

  if (!nome || !cpf) {
    mostrarErro('Preencha nome, CPF e função.');
    return;
  }
  if (!sobrenome) {
    mostrarErro('Informe o nome completo (nome e sobrenome).');
    return;
  }
  if (cpf.replace(/\D/g, '').length !== 11) {
    mostrarErro('O CPF deve ter 11 dígitos.');
    return;
  }
  if (funcionarioSendoEditado === null && !senha) {
    mostrarErro('Informe uma senha para o novo funcionário.');
    return;
  }

  try {
    if (funcionarioSendoEditado === null) {
      await api('/funcionarios', { metodo: 'POST', corpo: { nome, sobrenome, cpf, senha, funcoes } });
    } else {
      // Sem "ativo": salvar mantém a atividade; quem muda é o botão Inativar/Reativar.
      const corpo = { nome, sobrenome, cpf, funcoes };
      if (senha) corpo.senha = senha; // em branco mantém a senha atual
      await api(`/funcionarios/${funcionarioSendoEditado.id_funcionario}`, { metodo: 'PUT', corpo });
    }
  } catch (e) {
    mostrarErro(e.message);
    return;
  }

  fecharModal();
  await carregarFuncionarios();
}

async function alternarAtividade() {
  const funcionario = funcionarioSendoEditado;
  if (funcionario === null) return;

  const ativo = funcionario.ativo;
  const confirmou = await confirmar({
    titulo: ativo ? 'Inativar funcionário' : 'Reativar funcionário',
    mensagem: ativo
      ? `${nomeCompleto(funcionario)} não vai mais conseguir entrar no sistema.`
      : `${nomeCompleto(funcionario)} volta a entrar no sistema.`,
    textoConfirmar: ativo ? 'Inativar' : 'Reativar',
    perigo: ativo,
    aoConfirmar: () => api(`/funcionarios/${funcionario.id_funcionario}`, { metodo: 'PUT', corpo: { ativo: !ativo } }),
  });
  if (!confirmou) return;

  fecharModal();
  mostrarToast(ativo ? 'Funcionário inativado.' : 'Funcionário reativado.', 'sucesso');
  await carregarFuncionarios();
}

document.getElementById('btn-novo').addEventListener('click', abrirModalNovo);
document.getElementById('btn-cancelar').addEventListener('click', fecharModal);
botaoAtividade.addEventListener('click', alternarAtividade);
form.addEventListener('submit', (evento) => {
  evento.preventDefault();
  salvarFuncionario();
});

// Máscara simples de CPF enquanto digita
campoCpf.addEventListener('input', () => {
  campoCpf.value = campoCpf.value.replace(/\D/g, '').slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
});

await carregarFuncionarios();
