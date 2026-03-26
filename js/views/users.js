/**
 * users.js — Vista de Gestión de Usuarias
 * Functional Fitness
 *
 * Responsabilidades:
 * 1. Guard de ruta (solo admin)
 * 2. Carga de datos desde users.json + localStorage
 * 3. Grid de cards de usuarias con datos reales
 * 4. Filtros por estado (Todas / Activas / Inactivas / Pendientes)
 * 5. Búsqueda en tiempo real
 * 6. Ordenación
 * 7. Paginación (6 cards por página)
 * 8. Métricas calculadas
 * 9. Apertura del modal al clic en card
 * 10. Toggle dark mode
 * 11. Escucha evento 'ff:userUpdated' para refrescar métricas sin recargar
 */

import { getSession, clearSession } from '../auth.js';
import { getSavedTheme, saveTheme } from '../store.js';
import { openUserModal } from '../components/userModal.js';

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTES
// ─────────────────────────────────────────────────────────────────────────────
const PAGE_SIZE = 6;

// Estado local de la vista (se recrea al renderizar)
let _state = {
  allClients:    [],
  filtered:      [],
  currentFilter: 'all',   // 'all' | 'active' | 'inactive' | 'pending'
  currentSort:   'recent', // 'recent' | 'name' | 'next-payment'
  currentPage:   1,
  searchQuery:   '',
};

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 1 — CARGA DE DATOS
// ─────────────────────────────────────────────────────────────────────────────

async function loadAllUsers() {
  const response = await fetch(new URL('../../data/users.json', import.meta.url));
  if (!response.ok) throw new Error('No se pudo cargar users.json');
  const jsonData = await response.json();

  const localUsers  = JSON.parse(localStorage.getItem('ff_users') || '[]');

  // Los usuarios de localStorage que tienen _overrideFromJson reemplazan
  // al original del JSON para reflejar cambios de estado
  const overrideIds = new Set(
    localUsers.filter(u => u._overrideFromJson).map(u => u.id)
  );
  const baseClients = (jsonData.clients || []).filter(c => !overrideIds.has(c.id));
  const allClients  = [...baseClients, ...localUsers];

  return allClients;
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 2 — HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  const months = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  return `${parseInt(d)} ${months[parseInt(m) - 1]} ${y}`;
}

function timeAgo(dateStr) {
  if (!dateStr) return '—';
  const diffMs     = new Date() - new Date(dateStr);
  const diffDays   = Math.floor(diffMs / 86400000);
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears  = Math.floor(diffDays / 365);
  if (diffYears  >= 1) return `${diffYears} año${diffYears  > 1 ? 's' : ''}`;
  if (diffMonths >= 1) return `${diffMonths} mes${diffMonths > 1 ? 'es' : ''}`;
  return `${diffDays} día${diffDays !== 1 ? 's' : ''}`;
}

/**
 * Determinar el estado efectivo de un cliente
 * 'active' | 'inactive' | 'pending'
 */
function getStatus(client) {
  const status = client.membership?.status;
  if (!status || status === 'pending') return 'pending';
  return status; // 'active' | 'inactive'
}

/**
 * Calcular métricas desde el array completo
 */
function calcMetrics(clients) {
  const today     = new Date().toISOString().split('T')[0];
  const active    = clients.filter(c => getStatus(c) === 'active').length;
  const inactive  = clients.filter(c => getStatus(c) === 'inactive').length;
  const pending   = clients.filter(c => getStatus(c) === 'pending').length;

  // "Pagos pendientes" = inactivos + cuyo próximo pago ya venció
  const overdue = clients.filter(c => {
    const next = c.membership?.nextPayment;
    return next && next < today && getStatus(c) !== 'active';
  }).length;

  // "Bajas recientes" = inactivados en los últimos 30 días
  // (usamos registeredAt como proxy si no hay fecha de baja real)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
  const recentDrops = clients.filter(c =>
    getStatus(c) === 'inactive' &&
    c.membership?.lastPayment &&
    c.membership.lastPayment >= thirtyDaysAgo
  ).length;

  return { active, inactive, pending, overdue, recentDrops };
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 3 — FILTRADO, ORDENACIÓN Y PAGINACIÓN
// ─────────────────────────────────────────────────────────────────────────────

function applyFiltersAndSort() {
  let result = [..._state.allClients];

  // Búsqueda
  if (_state.searchQuery) {
    const q = _state.searchQuery.toLowerCase();
    result = result.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  }

  // Filtro por estado
  if (_state.currentFilter !== 'all') {
    result = result.filter(c => getStatus(c) === _state.currentFilter);
  }

  // Ordenación
  switch (_state.currentSort) {
    case 'name':
      result.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      break;
    case 'next-payment':
      result.sort((a, b) => {
        const da = a.membership?.nextPayment || '';
        const db = b.membership?.nextPayment || '';
        return da.localeCompare(db);
      });
      break;
    case 'recent':
    default:
      result.sort((a, b) => {
        const da = a.registeredAt || a.membership?.lastPayment || '';
        const db = b.registeredAt || b.membership?.lastPayment || '';
        return db.localeCompare(da);
      });
  }

  _state.filtered = result;
}

function getPageSlice() {
  const start = (_state.currentPage - 1) * PAGE_SIZE;
  return _state.filtered.slice(start, start + PAGE_SIZE);
}

function getTotalPages() {
  return Math.max(1, Math.ceil(_state.filtered.length / PAGE_SIZE));
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 4 — GENERACIÓN DE HTML
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generar una card de usuaria
 */
function buildUserCard(client) {
  const status      = getStatus(client);
  const isActive    = status === 'active';
  const isPending   = status === 'pending';
  const today       = new Date().toISOString().split('T')[0];
  const isOverdue   = !isActive && client.membership?.nextPayment < today;

  const statusLabel = isActive ? 'Activa' : isPending ? 'Pendiente' : 'Inactiva';
  const statusClass = isActive
    ? 'usr-badge--active'
    : isPending
      ? 'usr-badge--pending'
      : 'usr-badge--inactive';

  const lastPaymentDisplay = isActive
    ? `<p class="usr-card__data-val usr-card__data-val--primary">${formatDate(client.membership?.lastPayment)}</p>`
    : isPending
      ? `<p class="usr-card__data-val usr-card__data-val--muted">N/A</p>`
      : `<p class="usr-card__data-val usr-card__data-val--danger">${formatDate(client.membership?.lastPayment)}</p>`;

  const nextPaymentDisplay = isActive
    ? `<p class="usr-card__data-val">${formatDate(client.membership?.nextPayment)}</p>`
    : isOverdue
      ? `<p class="usr-card__data-val usr-card__data-val--danger usr-card__data-val--bold">VENCIDO</p>`
      : `<p class="usr-card__data-val">${formatDate(client.membership?.nextPayment)}</p>`;

  const avatarClass = isActive
    ? 'usr-avatar--active'
    : isPending
      ? 'usr-avatar--pending'
      : 'usr-avatar--inactive';

  return `
    <div
      class="usr-card"
      data-user-id="${client.id}"
      role="button"
      tabindex="0"
      aria-label="Ver detalles de ${client.name}"
    >
      <!-- Avatar -->
      <div class="usr-card__avatar-col">
        <div class="usr-card__avatar ${avatarClass}">
          ${getInitials(client.name)}
        </div>
      </div>

      <!-- Info -->
      <div class="usr-card__info">
        <!-- Nombre + badge -->
        <div class="usr-card__header">
          <div>
            <h4 class="usr-card__name">${client.name}</h4>
            <p class="usr-card__id">ID: ${(client.id || '').replace('usr_', 'FF-').toUpperCase()}</p>
          </div>
          <span class="usr-badge ${statusClass}">${statusLabel}</span>
        </div>

        <!-- Grid de datos -->
        <div class="usr-card__data-grid">
          <div class="usr-card__data-item">
            <p class="usr-card__data-label">Inscripción</p>
            <p class="usr-card__data-val">${formatDate(client.registeredAt)}</p>
          </div>
          <div class="usr-card__data-item">
            <p class="usr-card__data-label">Tiempo Reg.</p>
            <p class="usr-card__data-val">${timeAgo(client.registeredAt)}</p>
          </div>
          <div class="usr-card__data-item">
            <p class="usr-card__data-label">Último Pago</p>
            ${lastPaymentDisplay}
          </div>
          <div class="usr-card__data-item">
            <p class="usr-card__data-label">Próximo Pago</p>
            ${nextPaymentDisplay}
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Generar paginación
 */
function buildPagination() {
  const total   = getTotalPages();
  const current = _state.currentPage;
  if (total <= 1) return '';

  let pages = '';

  // Siempre mostrar primera, última y vecinos del actual
  const toShow = new Set([1, total, current, current - 1, current + 1]
    .filter(p => p >= 1 && p <= total));
  const sorted = [...toShow].sort((a, b) => a - b);

  sorted.forEach((page, i) => {
    if (i > 0 && sorted[i - 1] < page - 1) {
      pages += `<span class="usr-page-ellipsis">…</span>`;
    }
    pages += `
      <button
        class="usr-page-num ${page === current ? 'usr-page-num--active' : ''}"
        data-page="${page}"
        aria-label="Página ${page}"
        aria-current="${page === current ? 'page' : 'false'}"
      >${page}</button>`;
  });

  return `
    <div class="usr-pagination">
      <button
        class="usr-page-btn ${current === 1 ? 'usr-page-btn--disabled' : ''}"
        id="btn-prev-page"
        ${current === 1 ? 'disabled' : ''}
        aria-label="Página anterior"
      >
        <span class="material-symbols-outlined">chevron_left</span>
      </button>
      <div class="usr-page-nums">${pages}</div>
      <button
        class="usr-page-btn ${current === total ? 'usr-page-btn--disabled' : ''}"
        id="btn-next-page"
        ${current === total ? 'disabled' : ''}
        aria-label="Página siguiente"
      >
        <span class="material-symbols-outlined">chevron_right</span>
      </button>
    </div>`;
}

/**
 * HTML completo de la vista
 */
function getUsersHTML(metrics, session) {
  return `
    <div class="usr-layout">

      <!-- ════════════ SIDEBAR ════════════ -->
      <aside class="adm-sidebar">
        <div class="adm-sidebar__brand">
          <div class="adm-sidebar__logo">FF</div>
          <div class="adm-sidebar__brand-text">
            <span class="adm-sidebar__brand-name">Functional</span>
            <span class="adm-sidebar__brand-name">Fitness</span>
          </div>
        </div>
        <nav class="adm-sidebar__nav" aria-label="Navegación principal">
          <a href="#/admin" class="adm-nav-item" data-route="admin">
            <span class="material-symbols-outlined">dashboard</span>
            <span>Panel</span>
          </a>
          <a href="#/admin/users" class="adm-nav-item adm-nav-item--active" data-route="users">
            <span class="material-symbols-outlined">group</span>
            <span>Usuarias</span>
          </a>
          <a href="#/admin/settings" class="adm-nav-item" data-route="settings">
            <span class="material-symbols-outlined">settings</span>
            <span>Configuración</span>
          </a>
        </nav>
      </aside>

      <!-- ════════════ MAIN ════════════ -->
      <main class="adm-main">

        <!-- TopBar (reutiliza estilos de admin.css) -->
        <header class="adm-topbar">
          <div class="adm-topbar__search">
            <span class="material-symbols-outlined adm-topbar__search-icon">search</span>
            <input
              type="text"
              class="adm-topbar__search-input"
              id="usr-search"
              placeholder="Buscar usuarias..."
              aria-label="Buscar usuarias"
            />
          </div>
          <div class="adm-topbar__actions">
            <button class="adm-topbar__icon-btn" aria-label="Notificaciones">
              <span class="material-symbols-outlined">notifications</span>
              <span class="adm-topbar__notif-dot"></span>
            </button>
            <button class="adm-topbar__icon-btn" id="btn-theme-toggle" aria-label="Cambiar tema">
              <span class="material-symbols-outlined" id="theme-icon">dark_mode</span>
            </button>
            <div class="adm-topbar__profile">
              <div class="adm-topbar__profile-info">
                <p class="adm-topbar__profile-name">${session.name}</p>
              </div>
              <div class="adm-topbar__avatar" id="btn-logout" title="Cerrar sesión">
                ${getInitials(session.name)}
              </div>
            </div>
          </div>
        </header>

        <!-- Canvas -->
        <div class="adm-canvas">

          <!-- Encabezado -->
          <section class="usr-section-header">
            <div>
              <h1 class="adm-heading-xl">Gestión de Usuarias</h1>
              <p class="adm-subtext">Control centralizado de miembros y estados de suscripción.</p>
            </div>
            <button class="usr-btn-primary" id="btn-new-user" type="button">
              <span class="material-symbols-outlined">person_add</span>
              Nueva Usuaria
            </button>
          </section>

          <!-- Estadísticas -->
          <section class="usr-stats-grid" aria-label="Estadísticas de usuarias">
            <div class="usr-stat-card usr-stat-card--purple">
              <div class="usr-stat-card__top">
                <div>
                  <p class="usr-stat-card__label">Total Activas</p>
                  <h3 class="usr-stat-card__value" id="stat-active">${metrics.active}</h3>
                </div>
                <div class="usr-stat-card__icon usr-stat-card__icon--purple">
                  <span class="material-symbols-outlined">check_circle</span>
                </div>
              </div>
              <p class="usr-stat-card__sub">+12% vs mes anterior</p>
            </div>
            <div class="usr-stat-card usr-stat-card--red">
              <div class="usr-stat-card__top">
                <div>
                  <p class="usr-stat-card__label">Pagos Pendientes</p>
                  <h3 class="usr-stat-card__value" id="stat-overdue">${metrics.overdue || metrics.inactive}</h3>
                </div>
                <div class="usr-stat-card__icon usr-stat-card__icon--red">
                  <span class="material-symbols-outlined">warning</span>
                </div>
              </div>
              <p class="usr-stat-card__sub">Requiere acción inmediata</p>
            </div>
            <div class="usr-stat-card usr-stat-card--dark">
              <div class="usr-stat-card__top">
                <div>
                  <p class="usr-stat-card__label">Bajas Recientes</p>
                  <h3 class="usr-stat-card__value" id="stat-drops">${metrics.recentDrops}</h3>
                </div>
                <div class="usr-stat-card__icon usr-stat-card__icon--dark">
                  <span class="material-symbols-outlined">person_off</span>
                </div>
              </div>
              <p class="usr-stat-card__sub">Últimos 30 días</p>
            </div>
          </section>

          <!-- Filtros + ordenación -->
          <section class="usr-filters" role="toolbar" aria-label="Filtros de usuarias">
            <div class="usr-filter-tabs">
              <button class="usr-filter-tab usr-filter-tab--active" data-filter="all">Todas</button>
              <button class="usr-filter-tab" data-filter="active">Activas</button>
              <button class="usr-filter-tab" data-filter="inactive">Inactivas</button>
              <button class="usr-filter-tab" data-filter="pending">Pendientes</button>
            </div>
            <div class="usr-sort-wrap">
              <span class="usr-sort-label">Ordenar por:</span>
              <select class="usr-sort-select" id="usr-sort-select" aria-label="Ordenar usuarias">
                <option value="recent">Recientes</option>
                <option value="name">Nombre A-Z</option>
                <option value="next-payment">Próximo Pago</option>
              </select>
            </div>
          </section>

          <!-- Grid de cards -->
          <section class="usr-grid" id="usr-grid" aria-live="polite" aria-label="Lista de usuarias">
            <!-- Se renderiza dinámicamente -->
          </section>

          <!-- Paginación -->
          <div id="usr-pagination-wrap"></div>

        </div>
        <!-- /adm-canvas -->
      </main>

    </div>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 5 — RENDER PARCIAL (grid + paginación)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Renderizar solo el grid y la paginación (sin recrear toda la vista)
 */
function renderGrid() {
  const grid       = document.getElementById('usr-grid');
  const pagWrap    = document.getElementById('usr-pagination-wrap');
  if (!grid) return;

  applyFiltersAndSort();
  const pageClients = getPageSlice();

  if (pageClients.length === 0) {
    grid.innerHTML = `
      <div class="usr-empty">
        <span class="material-symbols-outlined">search_off</span>
        <p>No se encontraron usuarias con los filtros aplicados.</p>
      </div>`;
  } else {
    grid.innerHTML = pageClients.map(buildUserCard).join('');
    bindCardClicks();
  }

  if (pagWrap) {
    pagWrap.innerHTML = buildPagination();
    bindPaginationClicks();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 6 — BINDING DE EVENTOS
// ─────────────────────────────────────────────────────────────────────────────

function bindCardClicks() {
  document.querySelectorAll('.usr-card').forEach(card => {
    const handler = () => {
      const userId = card.dataset.userId;
      const user   = _state.allClients.find(c => c.id === userId);
      if (user) openUserModal(user, _state.allClients);
    };
    card.addEventListener('click', handler);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); }
    });
  });
}

function bindPaginationClicks() {
  document.getElementById('btn-prev-page')?.addEventListener('click', () => {
    if (_state.currentPage > 1) {
      _state.currentPage--;
      renderGrid();
    }
  });

  document.getElementById('btn-next-page')?.addEventListener('click', () => {
    if (_state.currentPage < getTotalPages()) {
      _state.currentPage++;
      renderGrid();
    }
  });

  document.querySelectorAll('.usr-page-num').forEach(btn => {
    btn.addEventListener('click', () => {
      _state.currentPage = parseInt(btn.dataset.page);
      renderGrid();
    });
  });
}

function initFilters() {
  document.querySelectorAll('.usr-filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.usr-filter-tab').forEach(t =>
        t.classList.remove('usr-filter-tab--active'));
      tab.classList.add('usr-filter-tab--active');
      _state.currentFilter = tab.dataset.filter;
      _state.currentPage   = 1;
      renderGrid();
    });
  });
}

function initSort() {
  const sel = document.getElementById('usr-sort-select');
  if (!sel) return;
  sel.addEventListener('change', () => {
    _state.currentSort  = sel.value;
    _state.currentPage  = 1;
    renderGrid();
  });
}

function initSearch() {
  const input = document.getElementById('usr-search');
  if (!input) return;
  input.addEventListener('input', () => {
    _state.searchQuery = input.value.trim();
    _state.currentPage = 1;
    renderGrid();
  });
}

function initThemeToggle() {
  const btn  = document.getElementById('btn-theme-toggle');
  const icon = document.getElementById('theme-icon');
  if (!btn || !icon) return;

  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    icon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
    saveTheme(theme);
  };

  applyTheme(getSavedTheme());

  btn.addEventListener('click', () => {
    const curr = document.documentElement.getAttribute('data-theme');
    applyTheme(curr === 'dark' ? 'light' : 'dark');
  });
}

function initLogout() {
  document.getElementById('btn-logout')?.addEventListener('click', () => {
    clearSession();
    window.location.hash = '#/login';
  });
}

/**
 * Escuchar actualizaciones del modal para refrescar métricas inline
 * sin necesidad de recargar toda la página
 */
function initUserUpdatedListener() {
  document.addEventListener('ff:userUpdated', (e) => {
    const { userId, newStatus } = e.detail;

    // Actualizar en memoria el array local
    const idx = _state.allClients.findIndex(c => c.id === userId);
    if (idx !== -1) {
      _state.allClients[idx] = {
        ..._state.allClients[idx],
        membership: {
          ..._state.allClients[idx].membership,
          status: newStatus,
        },
      };
    }

    // Recalcular métricas y actualizar DOM
    const metrics = calcMetrics(_state.allClients);
    const statActive  = document.getElementById('stat-active');
    const statOverdue = document.getElementById('stat-overdue');
    const statDrops   = document.getElementById('stat-drops');
    if (statActive)  statActive.textContent  = metrics.active;
    if (statOverdue) statOverdue.textContent = metrics.overdue || metrics.inactive;
    if (statDrops)   statDrops.textContent   = metrics.recentDrops;

    // Re-renderizar grid para reflejar nuevo estado en la card
    renderGrid();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 7 — FUNCIÓN PRINCIPAL EXPORTABLE
// ─────────────────────────────────────────────────────────────────────────────

export async function renderUsers() {
  // Guard
  const session = getSession();
  if (!session) { window.location.hash = '#/login'; return; }
  if (session.role !== 'admin') { window.location.hash = '#/dashboard'; return; }

  const appEl = document.getElementById('app');
  if (!appEl) return;

  // Loading
  appEl.innerHTML = `
    <div class="adm-loading">
      <div class="adm-loading__spinner"></div>
      <p>Cargando usuarias...</p>
    </div>`;

  try {
    const clients = await loadAllUsers();

    // Resetear estado
    _state = {
      allClients:    clients,
      filtered:      [],
      currentFilter: 'all',
      currentSort:   'recent',
      currentPage:   1,
      searchQuery:   '',
    };

    const metrics = calcMetrics(clients);

    // Inyectar estructura HTML
    appEl.innerHTML = getUsersHTML(metrics, session);

    // Renderizar grid inicial
    renderGrid();

    // Bindear todos los eventos
    initFilters();
    initSort();
    initSearch();
    initThemeToggle();
    initLogout();
    initUserUpdatedListener();

  } catch (err) {
    console.error('[Users] Error:', err);
    appEl.innerHTML = `
      <div class="adm-error">
        <span class="material-symbols-outlined">error</span>
        <h2>Error al cargar usuarias</h2>
        <p>${err.message}</p>
        <button onclick="window.location.reload()">Reintentar</button>
      </div>`;
  }
}