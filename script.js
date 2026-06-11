// =============================================
//   CADERNO DE RECEITAS — JAVASCRIPT
//   Substitua as duas constantes abaixo
//   com os dados do seu projeto no Supabase!
// =============================================

const SUPABASE_URL  = 'https://emzpuvnauhxpaevummkk.supabase.co';
const SUPABASE_KEY  = 'sb_publishable_rTMWf9iQgTRv1x6Rd2rYqw_2prYRmSt';
const BUCKET_FOTOS  = 'receitas'; // Nome do bucket que você criará

// Inicializa o cliente Supabase
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// =============================================
//   ESTADO GLOBAL
// =============================================
let todasReceitas   = [];    // Cache de todas as receitas
let receitaEditando = null;  // ID da receita em edição (null = nova)
let fotoArquivo     = null;  // Arquivo de foto selecionado
let categoriaAtiva  = 'todas';

// =============================================
//   NAVEGAÇÃO ENTRE PÁGINAS
// =============================================
function mostrarPagina(pagina) {
  document.querySelectorAll('.pagina').forEach(p => p.classList.remove('ativa'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  document.getElementById('pagina-' + pagina).classList.add('ativa');

  const btns = document.querySelectorAll('.nav-btn');
  const index = pagina === 'home' ? 0 : 1;
  btns[index].classList.add('active');

  if (pagina === 'home')  carregarReceitas();
  if (pagina === 'admin') carregarAdmin();
}

// =============================================
//   CARREGAR RECEITAS (PÁGINA INICIAL)
// =============================================
async function carregarReceitas() {
  mostrarLoading('loading', true);
  document.getElementById('grid-receitas').innerHTML = '';
  document.getElementById('sem-receitas').style.display = 'none';

  const { data, error } = await db
    .from('receitas')
    .select('*')
    .order('criado_em', { ascending: false });

  mostrarLoading('loading', false);

  if (error) {
    mostrarToast('Erro ao carregar receitas: ' + error.message, 'erro');
    return;
  }

  todasReceitas = data || [];
  construirFiltros(todasReceitas);
  renderizarCards(todasReceitas);
}

// =============================================
//   RENDERIZAR CARDS
// =============================================
function renderizarCards(receitas) {
  const grid = document.getElementById('grid-receitas');
  const sem  = document.getElementById('sem-receitas');

  grid.innerHTML = '';

  if (!receitas || receitas.length === 0) {
    sem.style.display = 'flex';
    return;
  }

  sem.style.display = 'none';

  receitas.forEach(r => {
    const card = document.createElement('div');
    card.className = 'card';
    card.onclick = () => verReceita(r);

    const fotoHTML = r.foto_url
      ? `<img class="card-foto" src="${r.foto_url}" alt="${r.titulo}" loading="lazy" />`
      : `<div class="card-foto-placeholder">🍽️</div>`;

    const badgeDif = badgeDificuldade(r.dificuldade);

    card.innerHTML = `
      ${fotoHTML}
      <div class="card-body">
        <span class="card-categoria">${r.categoria || 'Sem categoria'}</span>
        <h3 class="card-titulo">${r.titulo}</h3>
        <div class="card-meta">
          <div class="card-meta-item">
            <span>⏱️</span> ${r.tempo_preparo || '—'}
          </div>
          <div class="card-meta-item">
            ${badgeDif}
          </div>
        </div>
      </div>
    `;

    grid.appendChild(card);
  });
}

function badgeDificuldade(dif) {
  const mapa = {
    'Fácil':   'badge-dif badge-facil',
    'Médio':   'badge-dif badge-medio',
    'Difícil': 'badge-dif badge-dificil',
  };
  const cls = mapa[dif] || 'badge-dif badge-medio';
  return `<span class="${cls}">${dif || '—'}</span>`;
}

// =============================================
//   CONSTRUIR FILTROS DE CATEGORIA
// =============================================
function construirFiltros(receitas) {
  const container = document.getElementById('filtros-categorias');
  const categorias = [...new Set(receitas.map(r => r.categoria).filter(Boolean))].sort();

  // Mantém o botão "Todas"
  container.innerHTML = `<button class="filtro-btn ${categoriaAtiva === 'todas' ? 'ativo' : ''}" data-categoria="todas" onclick="selecionarCategoria(this)">Todas</button>`;

  categorias.forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'filtro-btn' + (categoriaAtiva === cat ? ' ativo' : '');
    btn.dataset.categoria = cat;
    btn.textContent = cat;
    btn.onclick = function() { selecionarCategoria(this); };
    container.appendChild(btn);
  });
}

function selecionarCategoria(btn) {
  document.querySelectorAll('.filtro-btn').forEach(b => b.classList.remove('ativo'));
  btn.classList.add('ativo');
  categoriaAtiva = btn.dataset.categoria;
  filtrarReceitas();
}

// =============================================
//   BUSCA E FILTRO
// =============================================
function filtrarReceitas() {
  const busca = document.getElementById('input-busca').value.trim().toLowerCase();

  let resultado = todasReceitas;

  if (categoriaAtiva !== 'todas') {
    resultado = resultado.filter(r => r.categoria === categoriaAtiva);
  }

  if (busca) {
    resultado = resultado.filter(r =>
      r.titulo.toLowerCase().includes(busca)
    );
  }

  renderizarCards(resultado);
}

// =============================================
//   VER RECEITA (MODAL)
// =============================================
function verReceita(r) {
  const overlay  = document.getElementById('modal-ver-overlay');
  const conteudo = document.getElementById('modal-ver-conteudo');

  const fotoHTML = r.foto_url
    ? `<img class="ver-foto" src="${r.foto_url}" alt="${r.titulo}" />`
    : `<div class="ver-foto-placeholder">🍽️</div>`;

  const obsHTML = r.observacoes
    ? `<div class="ver-section">
        <div class="ver-section-titulo">📌 Observações</div>
        <div class="ver-obs">${r.observacoes}</div>
       </div>`
    : '';

  conteudo.innerHTML = `
    ${fotoHTML}
    <div class="ver-body">
      <div class="ver-badges">
        <span class="ver-categoria">${r.categoria || 'Sem categoria'}</span>
        ${badgeDificuldade(r.dificuldade)}
      </div>
      <h2 class="ver-titulo">${r.titulo}</h2>
      <div class="ver-meta">
        <span>⏱️ ${r.tempo_preparo || '—'}</span>
      </div>
      <div class="ver-section">
        <div class="ver-section-titulo">🛒 Ingredientes</div>
        <div class="ver-texto">${r.ingredientes || '—'}</div>
      </div>
      <div class="ver-section">
        <div class="ver-section-titulo">👩‍🍳 Modo de Preparo</div>
        <div class="ver-texto">${r.modo_preparo || '—'}</div>
      </div>
      ${obsHTML}
    </div>
  `;

  overlay.classList.add('aberto');
}

function fecharVerReceita() {
  document.getElementById('modal-ver-overlay').classList.remove('aberto');
}

function fecharVerSeFora(event) {
  if (event.target === document.getElementById('modal-ver-overlay')) {
    fecharVerReceita();
  }
}

// =============================================
//   CARREGAR ADMIN
// =============================================
async function carregarAdmin() {
  mostrarLoading('loading-admin', true);
  document.getElementById('lista-admin').innerHTML = '';
  document.getElementById('sem-receitas-admin').style.display = 'none';

  const { data, error } = await db
    .from('receitas')
    .select('*')
    .order('criado_em', { ascending: false });

  mostrarLoading('loading-admin', false);

  if (error) {
    mostrarToast('Erro ao carregar receitas: ' + error.message, 'erro');
    return;
  }

  const receitas = data || [];
  const lista = document.getElementById('lista-admin');
  const sem   = document.getElementById('sem-receitas-admin');

  if (receitas.length === 0) {
    sem.style.display = 'flex';
    return;
  }

  receitas.forEach(r => {
    const item = document.createElement('div');
    item.className = 'admin-item';

    const fotoHTML = r.foto_url
      ? `<img class="admin-item-foto" src="${r.foto_url}" alt="${r.titulo}" />`
      : `<div class="admin-item-foto-placeholder">🍽️</div>`;

    item.innerHTML = `
      ${fotoHTML}
      <div class="admin-item-info">
        <div class="admin-item-titulo">${r.titulo}</div>
        <div class="admin-item-meta">${r.categoria || '—'} · ${r.tempo_preparo || '—'} · ${r.dificuldade || '—'}</div>
      </div>
      <div class="admin-item-acoes">
        <button class="btn btn-edit" onclick="editarReceita('${r.id}')">✏️ Editar</button>
        <button class="btn btn-delete" onclick="confirmarExclusao('${r.id}', '${escapar(r.titulo)}')">🗑️ Excluir</button>
      </div>
    `;

    lista.appendChild(item);
  });
}

function escapar(str) {
  return (str || '').replace(/'/g, "\\'");
}

// =============================================
//   ABRIR / FECHAR MODAL
// =============================================
function abrirModal(receita = null) {
  receitaEditando = receita ? receita.id : null;
  fotoArquivo = null;

  document.getElementById('modal-titulo').textContent = receita ? 'Editar Receita' : 'Nova Receita';
  document.getElementById('f-titulo').value       = receita?.titulo       || '';
  document.getElementById('f-categoria').value    = receita?.categoria    || '';
  document.getElementById('f-tempo').value        = receita?.tempo_preparo|| '';
  document.getElementById('f-ingredientes').value = receita?.ingredientes || '';
  document.getElementById('f-preparo').value      = receita?.modo_preparo || '';
  document.getElementById('f-obs').value          = receita?.observacoes  || '';

  // Dificuldade
  document.querySelectorAll('input[name="dificuldade"]').forEach(r => {
    r.checked = r.value === (receita?.dificuldade || '');
  });

  // Foto
  const preview = document.getElementById('preview-foto');
  const placeholder = document.getElementById('foto-placeholder');
  const infoAtual = document.getElementById('foto-atual-info');

  if (receita?.foto_url) {
    preview.src = receita.foto_url;
    preview.style.display = 'block';
    placeholder.style.display = 'none';
    infoAtual.textContent = 'Foto atual carregada. Clique para trocar.';
    infoAtual.style.display = 'block';
  } else {
    preview.src = '';
    preview.style.display = 'none';
    placeholder.style.display = 'flex';
    infoAtual.style.display = 'none';
  }

  document.getElementById('input-foto').value = '';
  document.getElementById('modal-overlay').classList.add('aberto');
}

function fecharModal() {
  document.getElementById('modal-overlay').classList.remove('aberto');
  receitaEditando = null;
  fotoArquivo = null;
}

function fecharModalSeFora(event) {
  if (event.target === document.getElementById('modal-overlay')) fecharModal();
}

// =============================================
//   PREVIEW DA FOTO
// =============================================
function previewFoto(event) {
  const arquivo = event.target.files[0];
  if (!arquivo) return;

  fotoArquivo = arquivo;

  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('preview-foto');
    preview.src = e.target.result;
    preview.style.display = 'block';
    document.getElementById('foto-placeholder').style.display = 'none';
    document.getElementById('foto-atual-info').textContent = `Nova foto: ${arquivo.name}`;
    document.getElementById('foto-atual-info').style.display = 'block';
  };
  reader.readAsDataURL(arquivo);
}

// =============================================
//   SALVAR RECEITA (CRIAR OU EDITAR)
// =============================================
async function salvarReceita() {
  const titulo      = document.getElementById('f-titulo').value.trim();
  const categoria   = document.getElementById('f-categoria').value;
  const tempo       = document.getElementById('f-tempo').value.trim();
  const ingredientes= document.getElementById('f-ingredientes').value.trim();
  const preparo     = document.getElementById('f-preparo').value.trim();
  const obs         = document.getElementById('f-obs').value.trim();
  const dificuldade = document.querySelector('input[name="dificuldade"]:checked')?.value || '';

  // Validação básica
  if (!titulo)       { mostrarToast('Informe o título da receita.', 'erro'); return; }
  if (!categoria)    { mostrarToast('Selecione uma categoria.', 'erro'); return; }
  if (!tempo)        { mostrarToast('Informe o tempo de preparo.', 'erro'); return; }
  if (!ingredientes) { mostrarToast('Informe os ingredientes.', 'erro'); return; }
  if (!preparo)      { mostrarToast('Informe o modo de preparo.', 'erro'); return; }
  if (!dificuldade)  { mostrarToast('Selecione a dificuldade.', 'erro'); return; }

  const btn = document.getElementById('btn-salvar');
  btn.disabled = true;
  btn.textContent = 'Salvando...';

  try {
    let foto_url = null;

    // Se tem foto nova, faz upload
    if (fotoArquivo) {
      foto_url = await uploadFoto(fotoArquivo);
      if (!foto_url) throw new Error('Erro no upload da foto.');
    }

    const dados = {
      titulo,
      categoria,
      tempo_preparo: tempo,
      ingredientes,
      modo_preparo: preparo,
      observacoes: obs,
      dificuldade,
    };

    if (foto_url) dados.foto_url = foto_url;

    let resultado;

    if (receitaEditando) {
      // Atualizar
      resultado = await db
        .from('receitas')
        .update(dados)
        .eq('id', receitaEditando);
    } else {
      // Inserir
      resultado = await db
        .from('receitas')
        .insert([dados]);
    }

    if (resultado.error) throw resultado.error;

    mostrarToast(receitaEditando ? 'Receita atualizada!' : 'Receita cadastrada!', 'sucesso');
    fecharModal();
    carregarAdmin();

  } catch (err) {
    mostrarToast('Erro: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar Receita';
  }
}

// =============================================
//   UPLOAD DE FOTO
// =============================================
async function uploadFoto(arquivo) {
  const extensao = arquivo.name.split('.').pop();
  const nomeArquivo = `receita_${Date.now()}.${extensao}`;

  const { data, error } = await db.storage
    .from(BUCKET_FOTOS)
    .upload(nomeArquivo, arquivo, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    mostrarToast('Erro no upload: ' + error.message, 'erro');
    return null;
  }

  const { data: urlData } = db.storage
    .from(BUCKET_FOTOS)
    .getPublicUrl(nomeArquivo);

  return urlData.publicUrl;
}

// =============================================
//   EDITAR RECEITA
// =============================================
async function editarReceita(id) {
  const { data, error } = await db
    .from('receitas')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    mostrarToast('Erro ao carregar receita: ' + error.message, 'erro');
    return;
  }

  abrirModal(data);
}

// =============================================
//   EXCLUIR RECEITA
// =============================================
function confirmarExclusao(id, titulo) {
  if (confirm(`Tem certeza que deseja excluir "${titulo}"?\nEsta ação não pode ser desfeita.`)) {
    excluirReceita(id);
  }
}

async function excluirReceita(id) {
  const { error } = await db
    .from('receitas')
    .delete()
    .eq('id', id);

  if (error) {
    mostrarToast('Erro ao excluir: ' + error.message, 'erro');
    return;
  }

  mostrarToast('Receita excluída!', 'sucesso');
  carregarAdmin();
}

// =============================================
//   UTILITÁRIOS
// =============================================
function mostrarLoading(id, visivel) {
  const el = document.getElementById(id);
  if (el) el.style.display = visivel ? 'flex' : 'none';
}

let toastTimer = null;
function mostrarToast(mensagem, tipo = '') {
  const toast = document.getElementById('toast');
  toast.textContent = mensagem;
  toast.className = 'toast visivel ' + tipo;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('visivel');
  }, 3500);
}

// =============================================
//   INICIALIZAÇÃO
// =============================================
document.addEventListener('DOMContentLoaded', () => {
  carregarReceitas();
});