// Tela: funcionários — cadastro (HU09), edição, ativação e senha temporária (HU12).
// Lista em cards com filtro de ativos/inativos, no visual dos protótipos.

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { toast_sucesso, toast_erro } from '/assets/js/toast.js';

const usuario = await abrirTela('funcionarios');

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
  if (evento.key && evento.key.length === 1 && !/[0-9]/.test(evento.key) &&
      !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
    evento.preventDefault();
  }
}

const form         = document.getElementById('form-funcionario');
const erroEdicao   = document.getElementById('erro-edicao');
const erro         = document.getElementById('erro');
const aviso        = document.getElementById('aviso');
const blocoSenha   = document.getElementById('senha-gerada');
const valorSenha   = document.getElementById('valor-senha');
const botaoCopiar  = document.getElementById('copiar-senha');
const lista        = document.getElementById('lista-funcionarios');
const botao        = form.querySelector('button[type="submit"]');
const dialogNovo   = document.getElementById('dialog-novo');
const btnNovo      = document.getElementById('btn-novo-funcionario');
const btnCancelarNovo = document.getElementById('btn-cancelar-novo');
const dialogEditar = document.getElementById('dialog-editar');
const formEditar   = document.getElementById('form-editar');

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

let funcionariosCarregados = [];
let filtroAtual = 'ativos';

function formatarCpf(cpf) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

/** No card, o CPF aparece mascarado; só é revelado pelo olho ou no diálogo de edição. */
function ocultarCpf(cpf) {
  return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
}

function mostrarLista(funcionarios, usuarioLogado) {
  lista.replaceChildren();

  const filtrados = funcionarios.filter((funcionario) =>
    filtroAtual === 'ativos' ? funcionario.ativo : !funcionario.ativo
  );

  if (filtrados.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = filtroAtual === 'ativos'
      ? 'Nenhum funcionário ativo cadastrado.'
      : 'Nenhum funcionário inativo cadastrado.';
    lista.append(vazio);
    return;
  }

  const funcoesLogado = usuarioLogado ? (usuarioLogado.funcoes || []) : [];
  const ehMaster = funcoesLogado.includes('administrador_master');
  const proprioId = usuarioLogado ? usuarioLogado.id : null;

  for (const funcionario of filtrados) {
    const cartao = document.createElement('article');
    cartao.className = 'card card-funcionario';

    const nome = document.createElement('h2');
    nome.textContent = `${funcionario.nome} ${funcionario.sobrenome}`;

    const funcoes = document.createElement('p');
    funcoes.className = 'card-funcoes';
    funcoes.textContent = funcionario.funcoes
      .map((funcao) => ROTULOS_FUNCAO[funcao] ?? funcao)
      .join(' · ');

    const selo = document.createElement('span');
    selo.className = `selo ${funcionario.ativo ? 'selo-sucesso' : 'selo-neutro'}`;
    selo.textContent = funcionario.ativo ? 'Ativo' : 'Inativo';

    const acoes = document.createElement('div');
    acoes.className = 'card-acoes';

    // O cadastro do Administrador Master só é editado por outro master (o backend também confere).
    if (ehMaster || !funcionario.funcoes.includes('administrador_master')) {
      const btnEditar = document.createElement('button');
      btnEditar.innerHTML = '<i class="fas fa-edit" aria-hidden="true"></i>';
      btnEditar.className = 'btn btn-secundario btn-redondo btn-alerta';
      btnEditar.type = 'button';
      btnEditar.title = 'Editar dados do funcionário';
      btnEditar.setAttribute('aria-label', `Editar ${funcionario.nome} ${funcionario.sobrenome}`);
      btnEditar.addEventListener('click', () => { carregarEdicao(funcionario); });
      acoes.append(btnEditar);
    }

    if (ehMaster && (funcionario.id_funcionario !== proprioId)) {
      const btnToggle = document.createElement('button');
      btnToggle.innerHTML = funcionario.ativo
        ? '<i class="fas fa-ban" aria-hidden="true"></i>'
        : '<i class="fas fa-check" aria-hidden="true"></i>';
      btnToggle.className = 'btn btn-secundario btn-redondo ' + (funcionario.ativo ? 'btn-perigo' : 'btn-sucesso');
      btnToggle.type = 'button';
      btnToggle.title = funcionario.ativo ? 'Inativar o acesso ao sistema' : 'Reativar o acesso ao sistema';
      btnToggle.setAttribute('aria-label', `${funcionario.ativo ? 'Inativar' : 'Reativar'} ${funcionario.nome} ${funcionario.sobrenome}`);
      btnToggle.addEventListener('click', async () => {
        const acao = funcionario.ativo ? 'inativar' : 'ativar';
        const nomeCompleto = `${funcionario.nome} ${funcionario.sobrenome}`;
        const confirmado = await mostrarConfirmacao(
          `Confirmar ${acao}`,
          `Tem certeza que deseja ${acao} o acesso de ${nomeCompleto} ao sistema?`
        );
        if (!confirmado) return;
        try {
          await api(`/funcionarios/${funcionario.id_funcionario}`, {
            metodo: 'PUT',
            corpo: { ativo: !funcionario.ativo },
          });
          await carregarFuncionarios();
        } catch (e) {
          toast_erro(`Erro ao ${acao} funcionário: ` + e.message);
        }
      });
      acoes.append(btnToggle);
    }

    if (ehMaster) {
      const btnRedefinir = document.createElement('button');
      btnRedefinir.innerHTML = '<i class="fas fa-key" aria-hidden="true"></i>';
      btnRedefinir.className = 'btn btn-secundario btn-redondo btn-alerta';
      btnRedefinir.type = 'button';
      btnRedefinir.title = 'Gerar uma nova senha temporária';
      btnRedefinir.setAttribute('aria-label', `Redefinir senha de ${funcionario.nome} ${funcionario.sobrenome}`);
      btnRedefinir.addEventListener('click', async () => {
        const nomeCompleto = `${funcionario.nome} ${funcionario.sobrenome}`;
        const confirmado = await mostrarConfirmacao(
          'Confirmar redefinição',
          `Tem certeza que deseja gerar uma nova senha temporária para ${nomeCompleto}?`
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
    }

    const dados = document.createElement('p');
    dados.className = 'card-dados';

    const valorCpf = document.createElement('span');
    valorCpf.textContent = ocultarCpf(funcionario.cpf);

    const btnVerCpf = document.createElement('button');
    btnVerCpf.type = 'button';
    btnVerCpf.innerHTML = '<i class="fas fa-eye" aria-hidden="true"></i>';
    btnVerCpf.title = 'Mostrar o CPF completo';
    btnVerCpf.setAttribute('aria-label', `Mostrar o CPF de ${funcionario.nome} ${funcionario.sobrenome}`);
    btnVerCpf.addEventListener('click', () => {
      const ocultado = valorCpf.textContent === ocultarCpf(funcionario.cpf);
      valorCpf.textContent = ocultado ? formatarCpf(funcionario.cpf) : ocultarCpf(funcionario.cpf);
      btnVerCpf.innerHTML = ocultado
        ? '<i class="fas fa-eye-slash" aria-hidden="true"></i>'
        : '<i class="fas fa-eye" aria-hidden="true"></i>';
      btnVerCpf.title = ocultado ? 'Ocultar o CPF' : 'Mostrar o CPF completo';
      btnVerCpf.setAttribute('aria-label', `${ocultado ? 'Ocultar' : 'Mostrar'} o CPF de ${funcionario.nome} ${funcionario.sobrenome}`);
    });

    dados.append(valorCpf, btnVerCpf);

    cartao.append(nome, funcoes, dados, selo, acoes);
    lista.append(cartao);
  }
}

function mostrarConfirmacao(titulo, mensagem) {
  return new Promise((resolve) => {
    const dialog = document.getElementById('dialog-confirmacao');
    document.getElementById('dialog-confirmacao-titulo').textContent = titulo;
    document.getElementById('dialog-confirmacao-mensagem').textContent = mensagem;
    dialog.showModal();

    const btnConfirmar = document.getElementById('btn-confirmacao-confirmar');
    const btnCancelar = document.getElementById('btn-confirmacao-cancelar');

    function encerrar(confirmado) {
      btnConfirmar.removeEventListener('click', confirmar);
      btnCancelar.removeEventListener('click', cancelar);
      dialog.removeEventListener('close', aoFechar);
      resolve(confirmado);
    }

    function confirmar() {
      encerrar(true);
      dialog.close();
    }

    function cancelar() {
      encerrar(false);
      dialog.close();
    }

    // Fechamento por Esc/fora do diálogo: resolve como cancelamento.
    function aoFechar() {
      encerrar(false);
    }

    btnConfirmar.addEventListener('click', confirmar);
    btnCancelar.addEventListener('click', cancelar);
    dialog.addEventListener('close', aoFechar);
  });
}

async function carregarFuncionarios() {
  const { funcionarios } = await api('/funcionarios');
  funcionariosCarregados = funcionarios;
  mostrarLista(funcionariosCarregados, usuario);
}

// Filtros ativos/inativos: só o administrador_master vê quem está desativado (HU09);
// o administrador comum vê apenas os ativos, sem os botões de filtro.
const filtrosPeloMaster = (usuario.funcoes || []).includes('administrador_master');
document.querySelector('.filtros').hidden = !filtrosPeloMaster;

for (const botaoFiltro of document.querySelectorAll('.filtros [data-filtro]')) {
  botaoFiltro.addEventListener('click', () => {
    filtroAtual = botaoFiltro.dataset.filtro;
    for (const outro of document.querySelectorAll('.filtros [data-filtro]')) {
      outro.classList.toggle('ativo', outro === botaoFiltro);
    }
    mostrarLista(funcionariosCarregados, usuario);
  });
}

// Abrir/fechar o cadastro
btnNovo.addEventListener('click', () => {
  form.reset();
  erro.textContent = '';
  aviso.textContent = '';
  blocoSenha.hidden = true;
  botao.disabled = false;
  dialogNovo.showModal();
});

btnCancelarNovo.addEventListener('click', () => {
  dialogNovo.close();
  form.reset();
  erro.textContent = '';
  aviso.textContent = '';
});

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erro.textContent = '';
  aviso.textContent = '';
  blocoSenha.hidden = true;
  botao.disabled = true;

  const dados = new FormData(form);
  const funcoes = dados.getAll('funcoes');

  if (funcoes.length === 0) {
    erro.textContent = 'Selecione pelo menos uma função.';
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
    dialogNovo.close();
    valorSenha.textContent = criado.senha_temporaria;
    blocoSenha.hidden = false;
    toast_sucesso(`Funcionário ${nome} cadastrado. Entregue a senha temporária.`);
    await carregarFuncionarios();
  } catch (e) {
    toast_erro(e.message);
    erro.textContent = e.message;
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

const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');

const campoCpfEdicao = document.getElementById('edit-cpf');
if (campoCpfEdicao) {
  campoCpfEdicao.addEventListener('input', formatarCpfProgressivo);
  campoCpfEdicao.addEventListener('keydown', bloquearNaoDigito);
}

const ehMasterLogado = (usuario.funcoes || []).includes('administrador_master');
let funcionarioEmEdicao = null;

// O HTML já vem bloqueado: só o Administrador Master libera o CPF (o backend também confere).
if (ehMasterLogado) {
  campoCpfEdicao.readOnly = false;
  campoCpfEdicao.setAttribute('aria-describedby', 'edit-cpf-aviso-login');
  document.getElementById('edit-cpf-bloqueado').hidden = true;
  document.getElementById('edit-cpf-aviso-login').hidden = false;
}

function carregarEdicao(funcionario) {
  funcionarioEmEdicao = funcionario;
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
  if (erroEdicao) erroEdicao.textContent = '';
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

  // O Administrador Master não tem caixinha: a função dele é mantida pelo backend.
  const alvoEhMaster = funcionarioEmEdicao.funcoes.includes('administrador_master');
  if (funcoes.length === 0 && !alvoEhMaster) {
    if (erroEdicao) erroEdicao.textContent = 'Selecione pelo menos uma função.';
    return;
  }

  try {
    await api(`/funcionarios/${id}`, {
      metodo: 'PUT',
      corpo: ehMasterLogado
        ? { nome, sobrenome, cpf: campoCpfEdicao.value, funcoes, ativo }
        : { nome, sobrenome, funcoes, ativo },
    });
    dialogEditar.close();
    formEditar.reset();
    await carregarFuncionarios();
  } catch (e) {
    if (erroEdicao) erroEdicao.textContent = e.message;
  }
});
