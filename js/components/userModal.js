/**
 * userModal.js — Componente modal de detalle de usuaria
 * Functional Fitness
 *
 * Uso:
 *   import { openUserModal } from '../components/userModal.js';
 *   openUserModal(user, allClients);  // allClients para actualizar estado en memoria
 *
 * Funcionalidades:
 * - Muestra todos los datos de la usuaria extraídos del JSON
 * - Botones Activar / Inactivar con persistencia en localStorage
 * - Sincronizado con dark mode activo
 * - Animación de entrada/salida
 * - Se cierra con ESC, clic en backdrop, o botón X
 * - Dispara evento personalizado 'ff:userUpdated' al cambiar estado
 */

import { getLocalUsers } from '../store.js';

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Formatear fecha ISO a legible
 * @param {string} dateStr — 'YYYY-MM-DD'
 * @returns {string}
 */
function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  const months = [
    'Enero','Febrero','Marzo','Abril','Mayo','Junio',
    'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'
  ];
  return `${parseInt(d)} de ${months[parseInt(m) - 1]} de ${y}`;
}

/**
 * Formatear fecha corta para mostrar mes/año
 * @param {string} dateStr
 * @returns {string}
 */
function formatMonthYear(dateStr) {
  if (!dateStr) return '—';
  const [y, m] = dateStr.split('-');
  const months = [
    'Enero','Febrero','Marzo','Abril','Mayo','Junio',
    'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'
  ];
  return `${months[parseInt(m) - 1]} ${y}`;
}

/**
 * Calcular tiempo desde una fecha hasta hoy
 * @param {string} dateStr — 'YYYY-MM-DD'
 * @returns {string}
 */
function timeAgo(dateStr) {
  if (!dateStr) return '—';
  const start = new Date(dateStr);
  const now   = new Date();
  const diffMs = now - start;
  const diffDays  = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears  = Math.floor(diffDays / 365);

  if (diffYears >= 1)   return `${diffYears} año${diffYears > 1 ? 's' : ''}`;
  if (diffMonths >= 1)  return `${diffMonths} mes${diffMonths > 1 ? 'es' : ''}`;
  return `${diffDays} día${diffDays !== 1 ? 's' : ''}`;
}

/**
 * Obtener iniciales de nombre
 * @param {string} name
 * @returns {string}
 */
function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

/**
 * Persistir cambio de estado en localStorage (ff_users)
 * Si el usuario vino del JSON hardcodeado, se agrega a ff_users con el nuevo estado
 * @param {string} userId
 * @param {'active'|'inactive'} newStatus
 * @param {Array} allClients — array completo para buscar el usuario
 */
function persistUserStatus(userId, newStatus, allClients) {
  const localUsers = getLocalUsers();
  const existsInLocal = localUsers.findIndex(u => u.id === userId);

  if (existsInLocal !== -1) {
    // Ya está en localStorage → actualizar
    localUsers[existsInLocal].membership = {
      ...localUsers[existsInLocal].membership,
      status: newStatus,
    };
  } else {
    // Viene del JSON hardcodeado → crear copia en localStorage con override
    const original = allClients.find(c => c.id === userId);
    if (original) {
      localUsers.push({
        ...original,
        membership: {
          ...(original.membership || {}),
          status: newStatus,
        },
        _overrideFromJson: true,
      });
    }
  }

  localStorage.setItem('ff_users', JSON.stringify(localUsers));
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML DEL MODAL
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generar el HTML del modal con los datos del usuario
 * @param {Object} user
 * @returns {string}
 */
function getModalHTML(user) {
  const isActive       = user.membership?.status === 'active';
  const lastPayment    = user.membership?.lastPayment;
  const nextPayment    = user.membership?.nextPayment;
  const registeredAt   = user.registeredAt;
  const memberIdShort  = user.id ? user.id.replace('usr_', 'FF-').toUpperCase() : 'FF-???';

  // Estado de pago
  const statusColor  = isActive ? '#22c55e' : '#ef4444';
  const statusLabel  = isActive ? 'Al día' : 'Vencido';
  const statusPulse  = isActive ? 'modal__status-dot--green' : 'modal__status-dot--red';

  // Determinar si el próximo pago está vencido
  const today = new Date().toISOString().split('T')[0];
  const isOverdue = nextPayment && nextPayment < today && !isActive;

  return `
    <!-- Backdrop -->
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-label="Detalles de ${user.name}">

      <!-- Contenedor del modal -->
      <div class="modal-card" id="modal-card">

        <!-- Banner superior con gradiente púrpura -->
        <div class="modal-card__banner">
          <button
            class="modal-card__close"
            id="modal-close-btn"
            type="button"
            aria-label="Cerrar modal"
            title="Cerrar"
          >
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <!-- Cuerpo del modal -->
        <div class="modal-card__body">

          <!-- Avatar + nombre -->
          <div class="modal-card__profile">
            <div class="modal-card__avatar-wrap">
              <div class="modal-card__avatar" aria-hidden="true">
                ${getInitials(user.name)}
              </div>
              <span
                class="modal-card__status-dot ${statusPulse}"
                aria-label="Estado: ${statusLabel}"
              ></span>
            </div>
            <div class="modal-card__profile-info">
              <h2 class="modal-card__name">${user.name}</h2>
              <p class="modal-card__member-id">${memberIdShort}</p>
            </div>
          </div>

          <!-- Info Cards -->
          <div class="modal-card__info-list">

          

            <!-- Teléfono -->
            ${user.phone ? `
            <div class="modal-card__info-item">
              <div class="modal-card__info-icon modal-card__info-icon--secondary">
                <span class="material-symbols-outlined">phone</span>
              </div>
              <div>
                <p class="modal-card__info-label">Teléfono</p>
                <p class="modal-card__info-value">${user.phone}</p>
              </div>
            </div>` : ''}

           

            <!-- Último mes pagado -->
            <div class="modal-card__info-item">
              <div class="modal-card__info-icon modal-card__info-icon--primary">
                <span class="material-symbols-outlined">calendar_today</span>
              </div>
              <div>
                <p class="modal-card__info-label">Último mes pagado</p>
                <p class="modal-card__info-value">${formatMonthYear(lastPayment)}</p>
              </div>
            </div>

            <!-- Próxima fecha -->
            <div class="modal-card__info-item">
              <div class="modal-card__info-icon modal-card__info-icon--tertiary">
                <span class="material-symbols-outlined">event</span>
              </div>
              <div>
                <p class="modal-card__info-label">Próxima fecha de pago</p>
                <p class="modal-card__info-value ${isOverdue ? 'modal-card__info-value--danger' : ''}">
                  ${isOverdue ? 'VENCIDO — ' : ''}${formatDate(nextPayment)}
                </p>
              </div>
            </div>

            <!-- Estado de pago -->
            <div class="modal-card__status-card" id="modal-status-card">
              <p class="modal-card__info-label" style="text-align:center">Estado de pago</p>
              <div class="modal-card__status-row">
                <span class="modal-card__status-dot ${statusPulse}" id="modal-status-dot-main"></span>
                <span
                  class="modal-card__status-label"
                  id="modal-status-label"
                  style="color: ${statusColor}"
                >
                  ${statusLabel}
                </span>
              </div>
            </div>

          </div>
          <!-- /modal-card__info-list -->

          <!-- Botones de acción -->
          <div class="modal-card__actions">
            <button
              class="modal-card__action-btn modal-card__action-btn--activate ${isActive ? 'modal-card__action-btn--disabled' : ''}"
              id="modal-btn-activate"
              type="button"
              ${isActive ? 'disabled aria-disabled="true"' : ''}
              aria-label="Activar membresía de ${user.name}"
            >
              Activar
            </button>
            <button
              class="modal-card__action-btn modal-card__action-btn--inactivate ${!isActive ? 'modal-card__action-btn--disabled' : ''}"
              id="modal-btn-inactivate"
              type="button"
              ${!isActive ? 'disabled aria-disabled="true"' : ''}
              aria-label="Inactivar membresía de ${user.name}"
            >
              Inactivar
            </button>
          </div>

        </div>
        <!-- /modal-card__body -->

      </div>
      <!-- /modal-card -->

    </div>
    <!-- /modal-backdrop -->
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// LÓGICA DE APERTURA / CIERRE
// ─────────────────────────────────────────────────────────────────────────────

/** Referencia al listener de teclado para poder removerlo al cerrar */
let _keyHandler = null;

/**
 * Cerrar y destruir el modal del DOM
 */
function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  const card     = document.getElementById('modal-card');

  if (!backdrop) return;

  // Animación de salida
  if (card) {
    card.style.animation = 'modal-exit 0.2s cubic-bezier(0.4, 0, 1, 1) forwards';
  }
  backdrop.style.animation = 'backdrop-exit 0.2s ease forwards';

  setTimeout(() => {
    backdrop.parentNode?.removeChild(backdrop);
    // Restaurar scroll del body
    document.body.style.overflow = '';
  }, 200);

  // Limpiar listener de teclado
  if (_keyHandler) {
    document.removeEventListener('keydown', _keyHandler);
    _keyHandler = null;
  }
}

/**
 * Actualizar la UI del modal después de cambiar el estado
 * @param {'active'|'inactive'} newStatus
 */
function updateModalUI(newStatus) {
  const isActive     = newStatus === 'active';
  const statusColor  = isActive ? '#22c55e' : '#ef4444';
  const statusLabel  = isActive ? 'Al día' : 'Vencido';
  const dotClass     = isActive ? 'modal__status-dot--green' : 'modal__status-dot--red';

  // Actualizar label de estado
  const labelEl = document.getElementById('modal-status-label');
  const dotEl   = document.getElementById('modal-status-dot-main');
  if (labelEl) { labelEl.textContent = statusLabel; labelEl.style.color = statusColor; }
  if (dotEl)   { dotEl.className = `modal-card__status-dot ${dotClass}`; }

  // Actualizar botones
  const btnActivate   = document.getElementById('modal-btn-activate');
  const btnInactivate = document.getElementById('modal-btn-inactivate');

  if (btnActivate) {
    btnActivate.disabled = isActive;
    btnActivate.setAttribute('aria-disabled', isActive);
    btnActivate.classList.toggle('modal-card__action-btn--disabled', isActive);
  }
  if (btnInactivate) {
    btnInactivate.disabled = !isActive;
    btnInactivate.setAttribute('aria-disabled', !isActive);
    btnInactivate.classList.toggle('modal-card__action-btn--disabled', !isActive);
  }

  // Actualizar dot del encabezado del perfil
  document.querySelectorAll('.modal__status-dot--green, .modal__status-dot--red').forEach(el => {
    el.className = `modal-card__status-dot ${dotClass}`;
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// FUNCIÓN PRINCIPAL EXPORTABLE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Abrir el modal de detalle de usuaria
 * @param {Object} user — datos completos de la usuaria
 * @param {Array}  allClients — lista completa para persistir cambios
 */
export function openUserModal(user, allClients = []) {
  // Evitar duplicados
  const existing = document.getElementById('modal-backdrop');
  if (existing) existing.parentNode?.removeChild(existing);

  // Bloquear scroll del body
  document.body.style.overflow = 'hidden';

  // Crear contenedor e inyectar HTML
  const container = document.createElement('div');
  container.innerHTML = getModalHTML(user);
  document.body.appendChild(container.firstElementChild);

  // Estado mutable en memoria (para la sesión actual)
  let currentStatus = user.membership?.status || 'inactive';

  // ── Cerrar: botón X ──
  document.getElementById('modal-close-btn')
    ?.addEventListener('click', closeModal);

  // ── Cerrar: clic en backdrop (fuera del card) ──
  document.getElementById('modal-backdrop')
    ?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    });

  // ── Cerrar: tecla ESC ──
  _keyHandler = (e) => { if (e.key === 'Escape') closeModal(); };
  document.addEventListener('keydown', _keyHandler);

  // ── Activar ──
  document.getElementById('modal-btn-activate')
    ?.addEventListener('click', () => {
      currentStatus = 'active';
      persistUserStatus(user.id, 'active', allClients);
      updateModalUI('active');

      // Notificar a las vistas que un usuario fue actualizado
      document.dispatchEvent(new CustomEvent('ff:userUpdated', {
        detail: { userId: user.id, newStatus: 'active' }
      }));
    });

  // ── Inactivar ──
  document.getElementById('modal-btn-inactivate')
    ?.addEventListener('click', () => {
      currentStatus = 'inactive';
      persistUserStatus(user.id, 'inactive', allClients);
      updateModalUI('inactive');

      document.dispatchEvent(new CustomEvent('ff:userUpdated', {
        detail: { userId: user.id, newStatus: 'inactive' }
      }));
    });
}