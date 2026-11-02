
function formatarCpfProgressivo(evento) {
  const input = evento.target;
  const valor = input.value.replace(/\D/g, '');
  let formatado = '';
  for (let i = 0; i < valor.length && i < 11; i++) {
    if (i === 3 || i === 6) formatado += '.';
    if (i === 9) formatado += '-';
    formatado += valor[i];
  }
  input.value = formatado;
}

function bloquearNaoDigito(evento) {
  if (evento.key.length === 1 && !/[0-9]/.test(evento.key) &&
      !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
    evento.preventDefault();
  }
}

// Tela: funcionarios.
// Modelo de tela completa: /features/cardapio/index.js.

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { toast_sucesso, toast_erro } from '/assets/js/toast.js';

const usuario = await abrirTela('funcionarios');

const form        = document.getElementById('form-funcionario');
const erroEdicao  = document.getElementById('erro-edicao');
const erro        = document.getElementById('erro');
const aviso       = document.getElementById('aviso');
const blocoSenha  = document.getElementById('senha-gerada');
const valorSenha  = document.getElementById('valor-senha');
const botaoCopiar = document.getElementById('copiar-senha');
const lista       = document.getElementById('lista-funcionarios');
const botao       = form.querySelector('button[type="submit"]');
    const campoCpfCadastro = form.querySelector('input[name="cpf"]');
    campoCpfCadastro.addEventListener('input', formatarCpfProgressivo);
    campoCpfCadastro.addEventListener('keydown', bloquearNaoDigito);

const ROTULOS_FUNCAO = {
  garcom: 'Garçom',
  caixa: 'Caixa',
  cozinha: 'Cozinha',
  administrador: 'Administrador',
  administrador_master: 'Administrador Master'
};

function formatarCpf(cpf) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function criarCelula(texto, classe = '') {
  const celula = document.createElement('td');
  if (classe) celula.className = classe;
  celula.textContent = texto;
  return celula;
}

function mostrarLista(funcionarios, usuario) {
  lista.replaceChildren();

  if (funcionarios.length === 0) {
    const vazio = document.createElement('p');
    vazio.textContent = 'Nenhum funcionário cadastrado.';
    lista.append(vazio);
    return;
  }

  const tabela = document.createElement('table');
  const cabecalho = tabela.createTHead().insertRow();
  for (const titulo of ['Nome', 'CPF', 'Funções', 'Situação', 'Ações']) {
    const th = document.createElement('th');
    th.textContent = titulo;
    cabecalho.append(th);
  }

  const corpo = tabela.createTBody();
  const funcoesLogado = usuario ? (usuario.funcoes || []) : [];
  const ehMaster = funcoesLogado.includes('administrador_master');
  const proprioId = usuario ? usuario.id : null;

  for (const funcionario of funcionarios) {
    const linha = corpo.insertRow();
    linha.append(criarCelula(`${funcionario.nome} ${funcionario.sobrenome}`, 'celula-nome'));
    linha.append(criarCelula(formatarCpf(funcionario.cpf), 'celula-cpf'));

    const funcoes = funcionario.funcoes
      .map((funcao) => ROTULOS_FUNCAO[funcao] ?? funcao)
      .join(', ');
    linha.append(criarCelula(funcoes, 'celula-funcoes'));

    const situacao = document.createElement('td');
    situacao.className = 'celula-situacao';
    const selo = document.createElement('span');
    selo.className = `selo ${funcionario.ativo ? 'selo-sucesso' : 'selo-neutro'}`;
    selo.textContent = funcionario.ativo ? 'Ativo' : 'Inativo';
    situacao.append(selo);
    linha.append(situacao);

    const celulaAcoes = document.createElement('td');
    celulaAcoes.className = 'celula-acoes';
    const acoes = document.createElement('div');
    acoes.className = 'grupo-acoes';
    const btnEditar = document.createElement('button');
    btnEditar.innerHTML = '<i class="fas fa-edit" aria-hidden="true"></i>';
    btnEditar.className = 'btn btn-secundario btn-redondo btn-alerta';
    btnEditar.title = 'Editar dados do funcionário';
    btnEditar.setAttribute('aria-label', `Editar ${funcionario.nome} ${funcionario.sobrenome}`);
    btnEditar.addEventListener('click', () => { carregarEdicao(funcionario); });
    acoes.append(btnEditar);

    if (ehMaster && (funcionario.id_funcionario !== proprioId)) {
      const btnToggle = document.createElement('button');
      btnToggle.innerHTML = funcionario.ativo ? '<i class="fas fa-ban" aria-hidden="true"></i>' : '<i class="fas fa-check" aria-hidden="true"></i>';
      btnToggle.className = 'btn btn-secundario btn-redondo ' + (funcionario.ativo ? 'btn-perigo' : 'btn-sucesso');
      btnToggle.title = funcionario.ativo ? 'Inativar o acesso ao sistema' : 'Reativar o acesso ao sistema';
      btnToggle.setAttribute('aria-label', `${btnToggle.textContent} ${funcionario.nome} ${funcionario.sobrenome}`);
      btnToggle.addEventListener('click', async () => {
        const acao = funcionario.ativo ? 'inativar' : 'ativar';
        const nomeCompleto = `${funcionario.nome} ${funcionario.sobrenome}`;
        const confirmado = await mostrarConfirmacao(
          `Confirmar ${acao}`,
          `Tem certeza que deseja ${acao} o acesso de <strong>${nomeCompleto}</strong> ao sistema?`
        );
        if (!confirmado) return;
        await api(`/funcionarios/${funcionario.id_funcionario}`, {
          metodo: 'PUT',
          corpo: { ativo: !funcionario.ativo },
        });
        await carregarFuncionarios();
      });
      acoes.append(btnToggle);
    }

    const btnRedefinir = document.createElement('button');
    btnRedefinir.innerHTML = '<i class="fas fa-key" aria-hidden="true"></i>';
    btnRedefinir.className = 'btn btn-secundario btn-redondo btn-alerta';
    btnRedefinir.title = 'Gerar uma nova senha temporária';
    btnRedefinir.setAttribute('aria-label', `Redefinir senha de ${funcionario.nome} ${funcionario.sobrenome}`);
    btnRedefinir.addEventListener('click', async () => {
      const nomeCompleto = `${funcionario.nome} ${funcionario.sobrenome}`;
      const confirmado = await mostrarConfirmacao(
        'Confirmar redefinição',
        `Tem certeza que deseja gerar uma nova senha temporária para <strong>${nomeCompleto}</strong>?`
      );
      if (!confirmado) return;
      try {
        const resultado = await api(`/funcionarios/${funcionario.id_funcionario}/redefinir-senha`, {
          metodo: 'POST',
        });
        valorSenha.textContent = resultado.senha_temporaria;
        blocoSenha.hidden = false;
        toast_sucesso(`Senha temporária redefinida para ${funcionario.nome} ${funcionario.sobrenome}. Entregue a senha.`);
      } catch (e) {
        toast_erro('Erro ao redefinir senha: ' + e.message);
      }
    });
    acoes.append(btnRedefinir);

    celulaAcoes.append(acoes);
    linha.append(celulaAcoes);
  }

  lista.append(tabela);
}

function mostrarConfirmacao(titulo, mensagem) {
  return new Promise((resolve) => {
    const dialog = document.getElementById('dialog-confirmacao');
    document.getElementById('dialog-confirmacao-titulo').textContent = titulo;
    document.getElementById('dialog-confirmacao-mensagem').innerHTML = mensagem;
    dialog.showModal();

    const btnConfirmar = document.getElementById('btn-confirmacao-confirmar');
    const btnCancelar = document.getElementById('btn-confirmacao-cancelar');

    function confirmar() {
      dialog.close();
      resolve(true);
      btnConfirmar.removeEventListener('click', confirmar);
      btnCancelar.removeEventListener('click', cancelar);
    }

    function cancelar() {
      dialog.close();
      resolve(false);
      btnConfirmar.removeEventListener('click', confirmar);
      btnCancelar.removeEventListener('click', cancelar);
    }

    btnConfirmar.addEventListener('click', confirmar);
    btnCancelar.addEventListener('click', cancelar);
  });
}

async function carregarFuncionarios() {
  const { funcionarios } = await api('/funcionarios');
  mostrarLista(funcionarios, usuario);
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erro.textContent = '';
  aviso.textContent = '';
  blocoSenha.hidden = true;
  botao.disabled = true;

  const dados = new FormData(form);
  const funcoes = dados.getAll('funcoes');

  if (funcoes.length === 0) {
    if (erroEdicao) erroEdicao.textContent = 'Selecione pelo menos uma função.';
    botao.disabled = false;
    return;
  }

  const nome = dados.get('nome');

  try {
    const criado = await api('/funcionarios', {
      metodo: 'POST',
      corpo: {
        nome,
        sobrenome: dados.get('sobrenome'),
        cpf: dados.get('cpf'),
        funcoes,
      },
    });

    form.reset();
    valorSenha.textContent = criado.senha_temporaria;
    blocoSenha.hidden = false;
    toast_sucesso(`Funcionário ${nome} cadastrado. Entregue a senha temporária.`);
    await carregarFuncionarios();
  } catch (e) {
    toast_erro(e.message);
  } finally {
    botao.disabled = false;
  }
});

botaoCopiar.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(valorSenha.textContent);
    botaoCopiar.textContent = 'Copiado!';
    setTimeout(() => { botaoCopiar.textContent = 'Copiar'; }, 2000);
  } catch {
    const selecao = window.getSelection();
    const intervalo = document.createRange();
    intervalo.selectNodeContents(valorSenha);
    selecao.removeAllRanges();
    selecao.addRange(intervalo);
    aviso.textContent = 'Selecione o texto e copie manualmente.';
  }
});

await carregarFuncionarios();

const dialogAdmin = document.getElementById('dialog-admin');
const btnConfirmarAdmin = document.getElementById('btn-confirmar-admin');
const btnCancelarAdmin = document.getElementById('btn-cancelar-admin');
const checkboxAdmin = form.querySelector('input[name="funcoes"][value="administrador"]');

checkboxAdmin.addEventListener('change', () => {
  if (checkboxAdmin.checked) {
    dialogAdmin.showModal();
  }
});

btnCancelarAdmin.addEventListener('click', () => {
  checkboxAdmin.checked = false;
  dialogAdmin.close();
});

btnConfirmarAdmin.addEventListener('click', () => {
  dialogAdmin.close();
});

const dialogEditar = document.getElementById('dialog-editar');
const formEditar = document.getElementById('form-editar');
const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');

const campoCpfEdicao = document.getElementById('edit-cpf');
    if (campoCpfEdicao) {
      campoCpfEdicao.addEventListener('input', formatarCpfProgressivo);
      campoCpfEdicao.addEventListener('keydown', bloquearNaoDigito);
    }

function carregarEdicao(funcionario) {
  if (erroEdicao) erroEdicao.textContent = '';
  document.getElementById('edit-id').value = funcionario.id_funcionario;
  document.getElementById('edit-nome').value = funcionario.nome;
  document.getElementById('edit-sobrenome').value = funcionario.sobrenome;
  document.getElementById('edit-cpf').value = formatarCpf(funcionario.cpf);
  document.getElementById('edit-ativo').checked = funcionario.ativo;

  const checkboxes = formEditar.querySelectorAll('input[name="funcoes"]');
  checkboxes.forEach(cb => {
    cb.checked = funcionario.funcoes.includes(cb.value);
  });

  dialogEditar.showModal();
}

btnCancelarEdicao.addEventListener('click', () => {
  dialogEditar.close();
  formEditar.reset();
  erro.textContent = '';
});

formEditar.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (erroEdicao) erroEdicao.textContent = '';
  const id = document.getElementById('edit-id').value;
  const nome = document.getElementById('edit-nome').value.trim();
  const sobrenome = document.getElementById('edit-sobrenome').value.trim();
  const funcoes = Array.from(formEditar.querySelectorAll('input[name="funcoes"]:checked'))
    .map(cb => cb.value);
  const ativo = document.getElementById('edit-ativo').checked;

  if (funcoes.length === 0) {
    if (erroEdicao) erroEdicao.textContent = 'Selecione pelo menos uma função.';
    return;
  }

  try {
    await api(`/funcionarios/${id}`, {
      metodo: 'PUT',
      corpo: { nome, sobrenome, funcoes, ativo },
    });
    dialogEditar.close();
    formEditar.reset();
    erro.textContent = '';
    await carregarFuncionarios();
  } catch (e) {
    if (erroEdicao) erroEdicao.textContent = e.message;
  }
});
