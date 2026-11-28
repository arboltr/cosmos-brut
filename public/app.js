/* =========================================================
   COSMOS//BRUT — LÓGICA FRONTEND (NASA APIS + IA + SUPABASE)
   ========================================================= */

// 1. CONFIGURACIÓN DE CREDENCIALES PÚBLICAS
// Nota: DEMO_KEY funciona al instante, pero te recomiendo cambiarla por tu API Key gratuita de api.nasa.gov
const NASA_API_KEY = 'JmjhdTPkwRLKWkcgbwRrq6NR7fpKgHwjmhdGKqNd';

// Estas dos constantes las rellenarás en el Paso 5 cuando crees tu proyecto gratis en Supabase
const SUPABASE_URL = 'https://etqeqkgyoniksqaltnaw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_IkYxB2kgjzVYWbRIudwd1Q_KcZplnoT';

// Inicialización segura del cliente Supabase (no rompe la app si aún no pones las llaves)
let supabaseClient = null;
if (window.supabase && SUPABASE_URL.startsWith('http')) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Estado global de la aplicación
const state = {
  user: null,
  apodItem: null,
  currentDiscovery: null,
  savedItems: []
};

// Referencias al DOM
const dom = {
  navBtns: document.querySelectorAll('.nav-btn'),
  views: {
    explorer: document.getElementById('view-explorer'),
    logbook: document.getElementById('view-logbook')
  },
  savedCount: document.getElementById('saved-count'),
  userBadge: document.getElementById('user-badge'),
  openAuthBtn: document.getElementById('open-auth-btn'),
  logoutBtn: document.getElementById('logout-btn'),

  // Hero APOD
  apodDate: document.getElementById('apod-date'),
  apodTitle: document.getElementById('apod-title'),
  apodExplanation: document.getElementById('apod-explanation'),
  apodMediaContainer: document.getElementById('apod-media-container'),
  apodInspectBtn: document.getElementById('apod-inspect-btn'),
  apodSaveBtn: document.getElementById('apod-save-btn'),

  // Búsqueda y grilla
  searchInput: document.getElementById('search-input'),
  searchBtn: document.getElementById('search-btn'),
  chips: document.querySelectorAll('.chip'),
  resultsStatus: document.getElementById('results-status'),
  discoveriesGrid: document.getElementById('discoveries-grid'),

  // Bitácora
  logbookEmpty: document.getElementById('logbook-empty'),
  logbookGrid: document.getElementById('logbook-grid'),

  // Modal Inspección + Astro-IA
  inspectModal: document.getElementById('inspect-modal'),
  closeInspectModal: document.getElementById('close-inspect-modal'),
  modalNasaId: document.getElementById('modal-nasa-id'),
  modalImg: document.getElementById('modal-img'),
  modalTitle: document.getElementById('modal-title'),
  modalDate: document.getElementById('modal-date'),
  modalDesc: document.getElementById('modal-desc'),
  aiPresets: document.querySelectorAll('.ai-preset'),
  aiResponseBox: document.getElementById('ai-response-box'),
  aiChatForm: document.getElementById('ai-chat-form'),
  aiUserQuestion: document.getElementById('ai-user-question'),

  // Modal Auth
  authModal: document.getElementById('auth-modal'),
  closeAuthModal: document.getElementById('close-auth-modal'),
  authForm: document.getElementById('auth-form'),
  registerBtn: document.getElementById('register-btn'),
  authEmail: document.getElementById('auth-email'),
  authPassword: document.getElementById('auth-password'),
  authFeedback: document.getElementById('auth-feedback')
};

/* =========================================================
   INICIALIZACIÓN Y ANIMACIONES DE SCROLL
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  initScrollReveal();
  bindEvents();
  initAuthSession();
  fetchApod();
  searchNasaArchive('nebula');
});

function initScrollReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  document.querySelectorAll('[data-animate="reveal"]').forEach((el) => observer.observe(el));
}

function escapeHTML(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(url = '') {
  const clean = String(url).trim();
  return clean.startsWith('https://') || clean.startsWith('http://')
    ? clean
    : 'https://images-assets.nasa.gov/image/PIA23122/PIA23122~medium.jpg';
}

/* =========================================================
   EVENTOS DE INTERFAZ Y NAVEGACIÓN
   ========================================================= */
function bindEvents() {
  // Cambio entre Explorador y Bitácora
  dom.navBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelector('[data-view-jump="explorer"]')?.addEventListener('click', () => {
    switchView('explorer');
  });

  // Búsqueda manual
  dom.searchBtn.addEventListener('click', () => {
    const query = dom.searchInput.value.trim();
    if (query) {
      dom.chips.forEach((c) => c.classList.remove('active'));
      searchNasaArchive(query);
    }
  });

  dom.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') dom.searchBtn.click();
  });

  // Chips de categorías rápidas
  dom.chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      dom.chips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      dom.searchInput.value = '';
      searchNasaArchive(chip.dataset.query);
    });
  });

  // Botones del Hero APOD
  dom.apodInspectBtn.addEventListener('click', () => {
    if (state.apodItem) openInspectModal(state.apodItem);
  });

  dom.apodSaveBtn.addEventListener('click', () => {
    if (state.apodItem) saveDiscoveryToLogbook(state.apodItem);
  });

  // Cierre de modales (botón, clic en fondo o tecla Escape)
  dom.closeInspectModal.addEventListener('click', () => dom.inspectModal.classList.add('hidden'));
  dom.closeAuthModal.addEventListener('click', () => dom.authModal.classList.add('hidden'));

  [dom.inspectModal, dom.authModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      dom.inspectModal.classList.add('hidden');
      dom.authModal.classList.add('hidden');
    }
  });

  // Prompts rápidos de Astro-IA
  dom.aiPresets.forEach((btn) => {
    btn.addEventListener('click', () => askAstroAI(btn.dataset.prompt));
  });

  // Chat libre de Astro-IA
  dom.aiChatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const question = dom.aiUserQuestion.value.trim();
    if (!question) return;
    dom.aiUserQuestion.value = '';
    askAstroAI(question);
  });

  // Autenticación
  dom.openAuthBtn.addEventListener('click', () => {
    dom.authFeedback.textContent = '';
    dom.authModal.classList.remove('hidden');
  });

  dom.authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await handleAuth('login');
  });

  dom.registerBtn.addEventListener('click', async () => {
    if (!dom.authForm.reportValidity()) return;
    await handleAuth('register');
  });

  dom.logoutBtn.addEventListener('click', handleLogout);
}

function switchView(viewName) {
  dom.navBtns.forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
  dom.views.explorer.classList.toggle('hidden', viewName !== 'explorer');
  dom.views.logbook.classList.toggle('hidden', viewName !== 'logbook');

  if (viewName === 'logbook') {
    loadUserLogbook();
  }
}

/* =========================================================
   API EXTERNA 1: NASA APOD (MARAVILLA DEL DÍA)
   ========================================================= */
async function fetchApod() {
  try {
    const res = await fetch(`https://api.nasa.gov/planetary/apod?api_key=${NASA_API_KEY}`);
    if (!res.ok) throw new Error('Límite de DEMO_KEY o error de red');
    const data = await res.json();

    const imageUrl = data.media_type === 'image'
      ? (data.hdurl || data.url)
      : 'https://images-assets.nasa.gov/image/PIA23122/PIA23122~medium.jpg';

    state.apodItem = {
      nasa_id: `APOD-${data.date}`,
      title: data.title,
      date: data.date,
      description: data.explanation,
      image_url: imageUrl
    };

    dom.apodDate.textContent = `FECHA: ${data.date}`;
    dom.apodTitle.textContent = data.title;
    dom.apodExplanation.textContent = data.explanation;

    if (data.media_type === 'video') {
      dom.apodMediaContainer.innerHTML = `<iframe src="${escapeHTML(data.url)}" title="${escapeHTML(data.title)}" frameborder="0" allowfullscreen></iframe>`;
    } else {
      dom.apodMediaContainer.innerHTML = `<img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(data.title)}" />`;
    }
  } catch (err) {
    // Respaldo elegante si la API tarda o DEMO_KEY alcanza su límite horario
    state.apodItem = {
      nasa_id: 'STScI-01GA6KNVZS3TEBFJSQ9X42',
      title: 'Acantilados Cósmicos en la Nebulosa de Carina (James Webb)',
      date: '2026-11-28',
      description: 'Esta región de formación estelar llamada NGC 3324 fue capturada en luz infrarroja por el Telescopio Espacial James Webb, revelando viveros estelares antes ocultos por el polvo cósmico.',
      image_url: 'https://images-assets.nasa.gov/image/PIA25433/PIA25433~medium.jpg'
    };
    dom.apodDate.textContent = `ARCHIVO DE RESPALDO // ${state.apodItem.date}`;
    dom.apodTitle.textContent = state.apodItem.title;
    dom.apodExplanation.textContent = state.apodItem.description;
    dom.apodMediaContainer.innerHTML = `<img src="${escapeHTML(state.apodItem.image_url)}" alt="${escapeHTML(state.apodItem.title)}" />`;
  }
}

/* =========================================================
   API EXTERNA 2: NASA IMAGE AND VIDEO LIBRARY
   ========================================================= */
async function searchNasaArchive(query) {
  dom.resultsStatus.textContent = `RASTREANDO: "${query.toUpperCase()}"...`;
  dom.discoveriesGrid.innerHTML = `<div class="skeleton-loader">ESCANEANDO SECTOR ESPACIAL...</div>`;

  try {
    const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Error consultando NASA Images API');

    const json = await res.json();
    const rawItems = (json.collection?.items || []).slice(0, 12);

    if (!rawItems.length) {
      dom.resultsStatus.textContent = '0 REGISTROS ENCONTRADOS';
      dom.discoveriesGrid.innerHTML = `<p class="mono-code">No se encontraron hallazgos para "${escapeHTML(query)}". Prueba con otro término.</p>`;
      return;
    }

    dom.resultsStatus.textContent = `MOSTRANDO ${rawItems.length} HALLAZGOS VERIFICADOS`;
    dom.discoveriesGrid.innerHTML = '';

    rawItems.forEach((raw, idx) => {
      const info = raw.data?.[0] || {};
      const thumb = raw.links?.find((l) => l.render === 'image')?.href || raw.links?.[0]?.href || '';

      const item = {
        nasa_id: info.nasa_id || `NASA-${idx}`,
        title: info.title || 'Objeto Celeste Sin Título',
        date: (info.date_created || '').split('T')[0] || 'N/A',
        description: info.description || 'Registro fotográfico del archivo abierto de la NASA.',
        image_url: thumb
      };

      const card = createDiscoveryCard(item, idx);
      dom.discoveriesGrid.appendChild(card);
    });
  } catch (err) {
    dom.resultsStatus.textContent = 'ERROR DE ENLACE';
    dom.discoveriesGrid.innerHTML = `<p class="mono-code">[ ! ] No se pudo conectar con la API de la NASA. Verifica tu conexión.</p>`;
  }
}

function createDiscoveryCard(item, index) {
  const article = document.createElement('article');
  article.className = 'space-card';
  // Animación escalonada tarjeta por tarjeta
  article.style.animationDelay = `${index * 55}ms`;

  article.innerHTML = `
    <div>
      <div class="card-top-bar">
        <span>ID: ${escapeHTML(item.nasa_id.slice(0, 16))}</span>
        <span>${escapeHTML(item.date)}</span>
      </div>
      <div class="card-thumb">
        <img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.title)}" loading="lazy" />
      </div>
      <div class="card-body">
        <h4 class="card-title">${escapeHTML(item.title)}</h4>
        <p class="card-excerpt">${escapeHTML(item.description)}</p>
      </div>
    </div>
    <div class="card-actions">
      <button class="btn-brut btn-accent btn-inspect">ASTRO-IA ✦</button>
      <button class="btn-brut btn-save">+ BITÁCORA</button>
    </div>
  `;

  article.querySelector('.btn-inspect').addEventListener('click', () => openInspectModal(item));
  article.querySelector('.btn-save').addEventListener('click', () => saveDiscoveryToLogbook(item));

  return article;
}

/* =========================================================
   INTELIGENCIA ARTIFICIAL: MODAL E INTEGRACIÓN CON BACKEND
   ========================================================= */
function openInspectModal(item) {
  state.currentDiscovery = item;
  dom.modalNasaId.textContent = `ID // ${item.nasa_id}`;
  if (item.image_url) {
    dom.modalImg.src = item.image_url;
    dom.modalImg.alt = item.title;
    dom.modalImg.style.display = 'block';
  } else {
    dom.modalImg.removeAttribute('src');
    dom.modalImg.alt = '';
    dom.modalImg.style.display = 'none';
  }
  dom.modalTitle.textContent = item.title;
  dom.modalDate.textContent = `FECHA DE REGISTRO: ${item.date}`;
  dom.modalDesc.textContent = item.description;

  dom.aiResponseBox.innerHTML = `<p class="mono-code">&gt; OBJETIVO FIJADO: <strong>${escapeHTML(item.title)}</strong>.\n&gt; Elige un botón superior o escribe tu pregunta abajo.</p>`;
  dom.inspectModal.classList.remove('hidden');
}

function setAiControlsDisabled(disabled) {
  dom.aiPresets.forEach((btn) => { btn.disabled = disabled; });
  const submitBtn = dom.aiChatForm.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = disabled;
}

async function askAstroAI(promptText) {
  if (!state.currentDiscovery) return;

  setAiControlsDisabled(true);
  dom.aiResponseBox.innerHTML = `<p class="mono-code">&gt; TRANSMITIENDO DATOS A GEMINI ASTRO-COPILOT...\n&gt; Procesando espectros y contexto científico...</p>`;

  try {
    const response = await fetch('/api/astro-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: promptText,
        discovery: {
          title: state.currentDiscovery.title,
          date: state.currentDiscovery.date,
          description: state.currentDiscovery.description
        }
      })
    });

    const rawText = await response.text();
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = {};
    }

    if (!response.ok) {
      throw new Error(
        data.error ||
        `Error HTTP ${response.status}. Verifica que el servidor backend (/api/astro-ai) esté activo.`
      );
    }

    dom.aiResponseBox.innerHTML = `<strong>[ ASTRO-IA ]:</strong>\n\n${escapeHTML(data.reply || '')}`;
  } catch (err) {
    dom.aiResponseBox.innerHTML = `<strong style="color:#FF3B30">[ ERROR DE SISTEMA ]:</strong>\n${escapeHTML(err.message)}\n\nAsegúrate de tener el servidor iniciado y tu GEMINI_API_KEY configurada.`;
  } finally {
    setAiControlsDisabled(false);
  }
}

/* =========================================================
   BASE DE DATOS Y AUTENTICACIÓN (SUPABASE / POSTGRESQL)
   ========================================================= */
async function initAuthSession() {
  if (!supabaseClient) return;

  const { data } = await supabaseClient.auth.getSession();
  updateUserUI(data?.session?.user || null);

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    updateUserUI(session?.user || null);
  });
}

function updateUserUI(user) {
  state.user = user;
  if (user) {
    const label = user.email ? user.email.split('@')[0] : 'EXPLORADOR';
    dom.userBadge.textContent = `OPERADOR: ${label.toUpperCase()}`;
    dom.userBadge.classList.remove('hidden');
    dom.openAuthBtn.classList.add('hidden');
    dom.logoutBtn.classList.remove('hidden');
    loadUserLogbook();
  } else {
    dom.userBadge.classList.add('hidden');
    dom.openAuthBtn.classList.remove('hidden');
    dom.logoutBtn.classList.add('hidden');
    state.savedItems = [];
    dom.savedCount.textContent = '0';
    dom.logbookGrid.innerHTML = '';
    dom.logbookEmpty.classList.remove('hidden');
  }
}

async function handleAuth(mode) {
  if (!supabaseClient) {
    dom.authFeedback.textContent = 'Configura SUPABASE_URL y SUPABASE_ANON_KEY en app.js primero.';
    return;
  }

  const email = dom.authEmail.value.trim();
  const password = dom.authPassword.value;
  dom.authFeedback.textContent = 'VERIFICANDO CREDENCIALES...';

  const result = mode === 'login'
    ? await supabaseClient.auth.signInWithPassword({ email, password })
    : await supabaseClient.auth.signUp({ email, password });

  if (result.error) {
    dom.authFeedback.textContent = `ERROR: ${result.error.message}`;
  } else if (mode === 'register' && !result.data?.session) {
    dom.authFeedback.textContent = 'Cuenta creada. Revisa tu correo para confirmar el acceso antes de iniciar sesión.';
    dom.authForm.reset();
  } else {
    dom.authFeedback.textContent = '';
    dom.authModal.classList.add('hidden');
    dom.authForm.reset();
  }
}

async function handleLogout() {
  if (!supabaseClient) return;
  await supabaseClient.auth.signOut();
  switchView('explorer');
}

// CREATE: Guardar descubrimiento en PostgreSQL
async function saveDiscoveryToLogbook(item) {
  if (!supabaseClient || !state.user) {
    dom.authFeedback.textContent = 'Inicia sesión para guardar hallazgos en tu bitácora.';
    dom.authModal.classList.remove('hidden');
    return;
  }

  const { error } = await supabaseClient.from('discoveries_logbook').insert({
    user_id: state.user.id,
    nasa_id: item.nasa_id,
    title: item.title,
    discovery_date: item.date,
    description: item.description,
    image_url: item.image_url,
    user_notes: 'Hallazgo registrado para observación.'
  });

  if (error) {
    alert(`No se pudo guardar: ${error.message}`);
  } else {
    loadUserLogbook();
    alert('✦ Hallazgo guardado en tu Bitácora Espacial.');
  }
}

// READ: Leer bitácora del usuario
async function loadUserLogbook() {
  if (!supabaseClient || !state.user) {
    dom.logbookEmpty.classList.remove('hidden');
    dom.logbookGrid.innerHTML = '';
    return;
  }

  const { data, error } = await supabaseClient
    .from('discoveries_logbook')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error cargando bitácora:', error);
    return;
  }

  state.savedItems = data || [];
  dom.savedCount.textContent = String(state.savedItems.length);

  if (!state.savedItems.length) {
    dom.logbookEmpty.classList.remove('hidden');
    dom.logbookGrid.innerHTML = '';
    return;
  }

  dom.logbookEmpty.classList.add('hidden');
  dom.logbookGrid.innerHTML = '';

  state.savedItems.forEach((record, idx) => {
    const card = document.createElement('article');
    card.className = 'space-card';
    card.style.animationDelay = `${idx * 55}ms`;

    card.innerHTML = `
      <div>
        <div class="card-top-bar">
          <span>BITÁCORA #${record.id}</span>
          <span>${escapeHTML(record.discovery_date || '')}</span>
        </div>
        <div class="card-thumb">
          <img src="${escapeHTML(record.image_url)}" alt="${escapeHTML(record.title)}" />
        </div>
        <div class="card-body">
          <h4 class="card-title">${escapeHTML(record.title)}</h4>
          <div class="note-box">
            <label class="mono-code"><strong>NOTAS DE INVESTIGACIÓN:</strong></label>
            <textarea class="note-input">${escapeHTML(record.user_notes || '')}</textarea>
          </div>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn-brut btn-accent btn-update-note">GUARDAR NOTA</button>
        <button class="btn-brut btn-dark btn-delete-item">ELIMINAR</button>
      </div>
    `;

    // UPDATE: Actualizar notas personales
    card.querySelector('.btn-update-note').addEventListener('click', async () => {
      const newNote = card.querySelector('.note-input').value;
      const { error: upErr } = await supabaseClient
        .from('discoveries_logbook')
        .update({ user_notes: newNote })
        .eq('id', record.id);

      if (upErr) {
        alert(`Error al actualizar nota: ${upErr.message}`);
      } else {
        alert('✓ Nota actualizada en PostgreSQL.');
      }
    });

    // DELETE: Eliminar registro
    card.querySelector('.btn-delete-item').addEventListener('click', async () => {
      const { error: delErr } = await supabaseClient
        .from('discoveries_logbook')
        .delete()
        .eq('id', record.id);

      if (delErr) {
        alert(`Error al eliminar registro: ${delErr.message}`);
      } else {
        loadUserLogbook();
      }
    });

    dom.logbookGrid.appendChild(card);
  });
}