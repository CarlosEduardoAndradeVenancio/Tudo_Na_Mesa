// Tela de backup (RNF04): o administrador baixa a cópia do banco em SQL e exporta os dados
// em JSON (tudo) ou planilha CSV (uma tabela por vez). O backup diário automático é o
// scripts/backup.sh; esta tela é para a cópia na hora.
import { api, ErroApi } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { PAGINAS, redirecionar } from '/assets/js/navegacao.js';
import { mostrarToast } from '/assets/js/toast.js';

await abrirTela('backup');

const corpoTabelas = document.getElementById('tabelas');

/**
 * Baixa um arquivo da API. Não usa api() porque a resposta é um arquivo, não JSON;
 * os erros (que vêm em JSON) viram toast em vez de baixar um arquivo com a mensagem.
 */
async function baixar(caminho, botao) {
  botao.disabled = true;
  try {
    const resposta = await fetch('/api' + caminho, { credentials: 'same-origin' });
    if (resposta.status === 401) {
      return redirecionar(PAGINAS.login);
    }
    if (!resposta.ok) {
      const dados = await resposta.json().catch(() => null);
      throw new ErroApi(resposta.status, dados?.erro ?? 'Erro inesperado.');
    }
    const disposicao = resposta.headers.get('Content-Disposition') ?? '';
    const nome = /filename="([^"]+)"/.exec(disposicao)?.[1] ?? 'tudonamesa-backup';

    const url = URL.createObjectURL(await resposta.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    mostrarToast(`Arquivo ${nome} baixado.`, 'sucesso');
  } catch (e) {
    mostrarToast(e.message);
  } finally {
    botao.disabled = false;
  }
}

for (const botao of document.querySelectorAll('[data-baixar]')) {
  botao.addEventListener('click', () => baixar(botao.dataset.baixar, botao));
}

function celula(texto) {
  const td = document.createElement('td');
  td.textContent = texto;
  return td;
}

try {
  const tabelas = await api('/backup/tabelas');
  for (const tabela of tabelas) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'btn-planilha';
    botao.textContent = 'Baixar planilha';
    botao.addEventListener('click', () => baixar(`/backup/planilha/${encodeURIComponent(tabela.nome)}`, botao));

    const acao = document.createElement('td');
    acao.append(botao);

    const linha = document.createElement('tr');
    linha.append(celula(tabela.nome), celula(tabela.linhas.toLocaleString('pt-BR')), acao);
    corpoTabelas.append(linha);
  }
} catch (e) {
  mostrarToast(e.message);
}
