/**
 * admin.js — Vista del Panel de Administración
 * Functional Fitness
 *
 * Fixes aplicados:
 * - fetch con URL absoluta via import.meta.url (GitHub Pages compatible)
 * - loadAllUsers deduplica overrides de localStorage igual que users.js
 */

import { getSession, clearSession } from '../auth.js';
import { getSavedTheme, saveTheme } from '../store.js';
import { openUserModal } from '../components/userModal.js';

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 1 — CARGA DE DATOS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cargar y combinar usuarios de ambas fuentes.
 * Usa import.meta.url para construir un path absoluto compatible
 * con GitHub Pages independientemente del subfolder del repo.
 */
async function loadAllUsers() {
  // FIX: path absoluto desde la raíz del módulo → funciona en GitHub Pages
  const base     = new URL('../../data/users.json', import.meta.url);
  const response = await fetch(base);
  if (!response.ok) throw new Error('No se pudo cargar users.json');
  const jsonData = await response.json();

  const localUsers = JSON.parse(localStorage.getItem('ff_users') || '[]');

  // FIX: deduplicar overrides — igual que users.js
  // Los registros con _overrideFromJson reemplazan al original del JSON
  const overrideIds = new Set(
    localUsers.filter(u => u._overrideFromJson).map(u => u.id)
  );
  const baseClients = (jsonData.clients || []).filter(c => !overrideIds.has(c.id));
  const allClients  = [...baseClients, ...localUsers];

  return { admin: jsonData.admin, clients: allClients };
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 2 — CÁLCULO DE MÉTRICAS
// ─────────────────────────────────────────────────────────────────────────────

const MONTHLY_FEE = 80000;

function calcMetrics(clients) {
  const active   = clients.filter(c => c.membership?.status === 'active').length;
  const inactive = clients.filter(c => c.membership?.status !== 'active').length;
  const total    = clients.length;
  return {
    total,
    active,
    inactive,
    balanceActive:  active   * MONTHLY_FEE,
    balancePending: inactive * MONTHLY_FEE,
  };
}

function formatCOP(n) {
  return '$' + n.toLocaleString('es-CO');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  const months = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  return `${parseInt(d)} ${months[parseInt(m) - 1]} ${y}`;
}

function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 3 — GENERACIÓN DE HTML
// ─────────────────────────────────────────────────────────────────────────────

function buildTableRows(clients) {
  if (!clients.length) {
    return `
      <tr>
        <td colspan="4" class="adm-table__empty">
          <span class="material-symbols-outlined">inbox</span>
          <p>No hay registros disponibles.</p>
        </td>
      </tr>`;
  }

  const sorted = [...clients]
    .sort((a, b) => {
      const da = a.membership?.lastPayment || '';
      const db = b.membership?.lastPayment || '';
      return db.localeCompare(da);
    })
    .slice(0, 8);

  return sorted.map(client => {
    const isActive    = client.membership?.status === 'active';
    const lastPayment = client.membership?.lastPayment;
    const statusClass = isActive ? 'adm-badge--active' : 'adm-badge--inactive';
    const statusLabel = isActive ? 'Activa' : 'Inactiva';
    const paymentLabel = isActive
      ? formatDate(lastPayment)
      : `<span class="adm-table__overdue">Pago Pendiente</span>`;

    return `
      <tr class="adm-table__row" data-user-id="${client.id}">
        <td class="adm-table__cell adm-table__cell--name">
          <div class="adm-user-row">
            <div class="adm-avatar adm-avatar--${isActive ? 'active' : 'inactive'}">
              ${getInitials(client.name)}
            </div>
            <div>
              <p class="adm-user-row__name">${client.name}</p>
              <p class="adm-user-row__email">${client.email}</p>
            </div>
          </div>
        </td>
        <td class="adm-table__cell">
          <span class="adm-badge ${statusClass}">${statusLabel}</span>
        </td>
        <td class="adm-table__cell adm-table__cell--date">${paymentLabel}</td>
        <td class="adm-table__cell adm-table__cell--actions">
          <button
            class="adm-table__action-btn"
            data-action="view"
            data-user-id="${client.id}"
            aria-label="Ver detalles de ${client.name}"
            title="Ver detalles"
          >
            <span class="material-symbols-outlined">more_vert</span>
          </button>
        </td>
      </tr>`;
  }).join('');
}

function getDashboardHTML(metrics, clients, sessionUser) {
  const tableRows = buildTableRows(clients);

  return `
    <div class="adm-layout">
      <aside class="adm-sidebar" id="adm-sidebar">
        <div class="adm-sidebar__brand">
          <div class="adm-sidebar__logo">FF</div>
          <div class="adm-sidebar__brand-text">
            <span class="adm-sidebar__brand-name">Functional</span>
            <span class="adm-sidebar__brand-name">Fitness</span>
          </div>
        </div>
        <nav class="adm-sidebar__nav" aria-label="Navegación principal">
          <a href="#/admin" class="adm-nav-item adm-nav-item--active" data-route="admin">
            <span class="material-symbols-outlined">dashboard</span>
            <span>Panel</span>
          </a>
          <a href="#/admin/users" class="adm-nav-item" data-route="users">
            <span class="material-symbols-outlined">group</span>
            <span>Usuarias</span>
          </a>
          <a href="#/admin/settings" class="adm-nav-item" data-route="settings">
            <span class="material-symbols-outlined">settings</span>
            <span>Configuración</span>
          </a>
        </nav>
        <button class="adm-sidebar__cta" id="btn-new-member" type="button">
          Nueva Miembro
        </button>
      </aside>

      <main class="adm-main" id="adm-main">
        <header class="adm-topbar" id="adm-topbar">
          <div class="adm-topbar__search">
            <span class="material-symbols-outlined adm-topbar__search-icon">search</span>
            <input
              type="text"
              class="adm-topbar__search-input"
              id="dash-search"
              placeholder="Buscar miembros..."
              aria-label="Buscar miembros"
            />
          </div>
          <div class="adm-topbar__actions">
            <button class="adm-topbar__icon-btn" aria-label="Notificaciones" title="Notificaciones">
              <span class="material-symbols-outlined">notifications</span>
              <span class="adm-topbar__notif-dot" aria-hidden="true"></span>
            </button>
            <button class="adm-topbar__icon-btn" id="btn-theme-toggle" aria-label="Cambiar tema" title="Cambiar tema">
              <span class="material-symbols-outlined" id="theme-icon">dark_mode</span>
            </button>
            <div class="adm-topbar__profile">
              <div class="adm-topbar__profile-info">
                <p class="adm-topbar__profile-name">${sessionUser.name}</p>
              </div>
              <div class="adm-topbar__avatar" aria-label="Cerrar sesión" title="Cerrar sesión" role="button" tabindex="0">
                ${getInitials(sessionUser.name)}
              </div>
            </div>
          </div>
        </header>

        <div class="adm-canvas">
          <section class="adm-section-header">
            <div>
              <h1 class="adm-heading-xl">Resumen del Panel</h1>
              <p class="adm-subtext">Visión operativa de Functional Fitness.</p>
            </div>
            <button class="adm-btn-ghost" id="btn-export" type="button">
              Exportar Reporte
            </button>
          </section>

          <section class="adm-stats-grid" aria-label="Métricas principales">
            <div class="adm-stat-card adm-stat-card--green">
              <div class="adm-stat-card__top">
                <div>
                  <span class="adm-stat-card__label">Balance Activo</span>
                  <h3 class="adm-stat-card__value adm-stat-card__value--green" id="stat-balance-active">
                    ${formatCOP(metrics.balanceActive)}
                  </h3>
                  <p class="adm-stat-card__desc" id="stat-active-desc">
                    ${metrics.active} Miembros × ${formatCOP(MONTHLY_FEE)}
                  </p>
                </div>
                <div class="adm-stat-card__icon adm-stat-card__icon--green">
                  <span class="material-symbols-outlined">account_balance_wallet</span>
                </div>
              </div>
              <div class="adm-stat-card__badge adm-stat-card__badge--green">
                <span class="material-symbols-outlined">trending_up</span>
                <span>+12.5% vs mes anterior</span>
              </div>
            </div>

            <div class="adm-stat-card adm-stat-card--red">
              <div class="adm-stat-card__top">
                <div>
                  <span class="adm-stat-card__label">Balance Pendiente</span>
                  <h3 class="adm-stat-card__value adm-stat-card__value--red" id="stat-balance-pending">
                    ${formatCOP(metrics.balancePending)}
                  </h3>
                  <p class="adm-stat-card__desc" id="stat-inactive-desc">
                    ${metrics.inactive} Inactivas × ${formatCOP(MONTHLY_FEE)}
                  </p>
                </div>
                <div class="adm-stat-card__icon adm-stat-card__icon--red">
                  <span class="material-symbols-outlined">pending_actions</span>
                </div>
              </div>
              <div class="adm-stat-card__badge adm-stat-card__badge--red">
                <span class="material-symbols-outlined">warning</span>
                <span>Requiere seguimiento</span>
              </div>
            </div>

            <div class="adm-metrics-row">
              <div class="adm-metric-chip">
                <div class="adm-metric-chip__icon">
                  <span class="material-symbols-outlined">groups</span>
                </div>
                <div>
                  <p class="adm-metric-chip__label">Total Usuarias</p>
                  <h4 class="adm-metric-chip__value" id="stat-total">${metrics.total}</h4>
                </div>
              </div>
              <div class="adm-metric-chip">
                <div class="adm-metric-chip__icon adm-metric-chip__icon--primary">
                  <span class="material-symbols-outlined">verified</span>
                </div>
                <div>
                  <p class="adm-metric-chip__label">Membresías Activas</p>
                  <h4 class="adm-metric-chip__value" id="stat-active">${metrics.active}</h4>
                </div>
              </div>
              <div class="adm-metric-chip">
                <div class="adm-metric-chip__icon adm-metric-chip__icon--muted">
                  <span class="material-symbols-outlined">person_off</span>
                </div>
                <div>
                  <p class="adm-metric-chip__label">Membresías Inactivas</p>
                  <h4 class="adm-metric-chip__value" id="stat-inactive">${metrics.inactive}</h4>
                </div>
              </div>
            </div>
          </section>

          <section class="adm-table-section">
            <div class="adm-table-section__header">
              <h2 class="adm-heading-lg">Registros Activos</h2>
              <div class="adm-table-section__controls">
                <button class="adm-btn-outline" id="btn-filter" type="button">
                  <span class="material-symbols-outlined">filter_list</span>
                  Filtrar
                </button>
                <button class="adm-btn-outline" id="btn-sort" type="button">
                  <span class="material-symbols-outlined">sort</span>
                  Ordenar
                </button>
              </div>
            </div>

            <div class="adm-table-wrap">
              <table class="adm-table" aria-label="Registros de miembros">
                <thead class="adm-table__head">
                  <tr>
                    <th class="adm-table__th">Nombre</th>
                    <th class="adm-table__th">Estado</th>
                    <th class="adm-table__th">Último Pago</th>
                    <th class="adm-table__th adm-table__th--right">Acciones</th>
                  </tr>
                </thead>
                <tbody class="adm-table__body" id="dash-table-body">
                  ${tableRows}
                </tbody>
              </table>
              <div class="adm-table__footer">
                <span class="adm-table__footer-text">
                  Mostrando ${Math.min(8, clients.length)} de ${clients.length} miembros
                </span>
                <div class="adm-table__pagination">
                  <button class="adm-page-btn adm-page-btn--disabled" disabled aria-label="Página anterior">
                    <span class="material-symbols-outlined">chevron_left</span>
                  </button>
                  <button class="adm-page-btn" aria-label="Página siguiente">
                    <span class="material-symbols-outlined">chevron_right</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>

    <button class="adm-fab" id="btn-fab" type="button" aria-label="Agregar nueva miembro">
      <span class="material-symbols-outlined">add</span>
    </button>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 4 — BINDING DE EVENTOS
// ─────────────────────────────────────────────────────────────────────────────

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

function initSearch(clients) {
  const input = document.getElementById('dash-search');
  const body  = document.getElementById('dash-table-body');
  if (!input || !body) return;

  input.addEventListener('input', () => {
    const query    = input.value.trim().toLowerCase();
    const filtered = query
      ? clients.filter(c =>
          c.name.toLowerCase().includes(query) ||
          c.email.toLowerCase().includes(query)
        )
      : clients;

    body.innerHTML = buildTableRows(filtered);
    bindTableActions(clients);
  });
}

function bindTableActions(clients) {
  document.querySelectorAll('[data-action="view"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const user = clients.find(c => c.id === btn.dataset.userId);
      if (user) openUserModal(user, clients);
    });
  });

  document.querySelectorAll('.adm-table__row').forEach(row => {
    row.addEventListener('click', () => {
      const user = clients.find(c => c.id === row.dataset.userId);
      if (user) openUserModal(user, clients);
    });
  });
}

function initLogout() {
  const avatar = document.querySelector('.adm-topbar__avatar');
  if (!avatar) return;
  const doLogout = () => { clearSession(); window.location.hash = '#/login'; };
  avatar.addEventListener('click', doLogout);
  avatar.addEventListener('keydown', e => { if (e.key === 'Enter') doLogout(); });
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 5 — FUNCIÓN PRINCIPAL EXPORTABLE
// ─────────────────────────────────────────────────────────────────────────────

export async function renderAdmin() {
  const session = getSession();
  if (!session)                  { window.location.hash = '#/login';     return; }
  if (session.role !== 'admin')  { window.location.hash = '#/dashboard'; return; }

  const appEl = document.getElementById('app');
  if (!appEl) return;

  appEl.innerHTML = `
    <div class="adm-loading" aria-live="polite">
      <div class="adm-loading__spinner"></div>
      <p>Cargando panel...</p>
    </div>`;

  try {
    const { clients } = await loadAllUsers();
    const metrics     = calcMetrics(clients);

    appEl.innerHTML = getDashboardHTML(metrics, clients, session);

    initThemeToggle();
    initSearch(clients);
    bindTableActions(clients);
    initLogout();

  } catch (err) {
    console.error('[Admin] Error:', err);
    appEl.innerHTML = `
      <div class="adm-error">
        <span class="material-symbols-outlined">error</span>
        <h2>Error al cargar el panel</h2>
        <p>${err.message}</p>
        <button onclick="window.location.reload()">Reintentar</button>
      </div>`;
  }
}