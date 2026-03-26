/**
 * router.js — Hash Router SPA
 * Functional Fitness
 *
 * Rutas registradas:
 *   #/            → login (pública)
 *   #/login       → login (pública)
 *   #/admin       → dashboard admin (protegida: solo role=admin)
 *   #/admin/users → gestión usuarias (protegida: solo role=admin)
 *
 * Protección de rutas:
 *   Todas las rutas bajo #/admin/* verifican sesión activa con role='admin'.
 *   Si no hay sesión  → redirige a #/login
 *   Si hay sesión pero role≠admin → redirige a #/dashboard (futuro panel cliente)
 *
 * CSS por vista:
 *   Cada vista inyecta su propio <link> en el <head> si aún no existe,
 *   evitando duplicados entre navegaciones.
 */

import { renderLogin }  from './views/login.js';
import { renderAdmin }  from './views/admin.js';
import { renderUsers }  from './views/users.js';
import { getSession }   from './auth.js';

// ─────────────────────────────────────────────────────────────────────────────
// GESTIÓN DE CSS POR VISTA
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Hojas de estilo que deben estar siempre presentes (se cargan en index.html)
 * Las vistas con CSS propio se registran aquí para inyección dinámica.
 */
const VIEW_STYLES = {
  login:       ['css/login.css'],
  admin:       ['css/admin.css', 'css/userModal.css'],
  adminUsers:  ['css/admin.css', 'css/users.css', 'css/userModal.css'],
};

/**
 * Inyectar un <link rel="stylesheet"> en el <head> si no existe ya
 * @param {string} href
 */
function injectStylesheet(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link  = document.createElement('link');
  link.rel    = 'stylesheet';
  link.href   = href;
  document.head.appendChild(link);
}

/**
 * Cargar todos los CSS necesarios para una clave de vista
 * @param {keyof VIEW_STYLES} viewKey
 */
function loadViewStyles(viewKey) {
  (VIEW_STYLES[viewKey] || []).forEach(injectStylesheet);
}

// ─────────────────────────────────────────────────────────────────────────────
// GUARDS DE RUTA
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Guard para rutas protegidas de admin.
 * Redirige si no cumple la condición y devuelve false para detener el render.
 * @returns {boolean} — true si puede continuar, false si fue redirigido
 */
function guardAdmin() {
  const session = getSession();

  if (!session) {
    window.location.hash = '#/login';
    return false;
  }

  if (session.role !== 'admin') {
    window.location.hash = '#/dashboard';
    return false;
  }

  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// TABLA DE RUTAS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cada entrada define:
 *   render   — función async que monta la vista en #app
 *   guard    — función que devuelve true si puede renderizar (null = sin guard)
 *   styleKey — clave en VIEW_STYLES para inyectar CSS antes de renderizar
 */
const ROUTES = {
  '':              { render: renderLogin, guard: null,       styleKey: 'login'      },
  '#/':            { render: renderLogin, guard: null,       styleKey: 'login'      },
  '#/login':       { render: renderLogin, guard: null,       styleKey: 'login'      },
  '#/admin':       { render: renderAdmin, guard: guardAdmin, styleKey: 'admin'      },
  '#/admin/users': { render: renderUsers, guard: guardAdmin, styleKey: 'adminUsers' },

  // Rutas no implementadas aún → stub
  '#/dashboard':       { render: () => renderStub('Panel de Cliente',     '#/dashboard'),       guard: null,       styleKey: null },
  '#/register':        { render: () => renderStub('Registro',              '#/register'),        guard: null,       styleKey: null },
  '#/forgot-password': { render: () => renderStub('Recuperar Contraseña', '#/forgot-password'), guard: null,       styleKey: null },
  '#/admin/settings':  { render: () => renderStub('Configuración',        '#/admin/settings'),  guard: guardAdmin, styleKey: 'admin' },
};

// ─────────────────────────────────────────────────────────────────────────────
// STUB TEMPORAL
// ─────────────────────────────────────────────────────────────────────────────

function renderStub(title, hash) {
  const app = document.getElementById('app');
  if (!app) return;

  const isAdminRoute = hash.startsWith('#/admin');
  const backHash     = isAdminRoute ? '#/admin' : '#/login';
  const backLabel    = isAdminRoute ? '← Volver al Panel' : '← Volver al Login';

  app.innerHTML = `
    <div style="
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      min-height:100vh; gap:16px; font-family:'DM Sans',sans-serif;
      background:var(--color-bg,#f9f9f9); color:var(--color-text-primary,#2f3334);
      padding:24px; text-align:center;
    ">
      <div style="
        width:64px; height:64px; border-radius:16px; background:#742fe5; color:#fff;
        display:flex; align-items:center; justify-content:center;
        font-family:'Syne',sans-serif; font-weight:800; font-size:1.25rem; margin-bottom:8px;
      ">FF</div>
      <h1 style="font-family:'Syne',sans-serif;font-size:1.75rem;font-weight:800;letter-spacing:-0.02em;">
        ${title}
      </h1>
      <p style="color:#5b6061;font-size:0.9rem;">
        Vista en construcción —
        <code style="background:#f0f0f0;padding:2px 8px;border-radius:6px;">${hash}</code>
      </p>
      <a href="${backHash}" style="
        margin-top:8px; color:#742fe5; font-weight:700; font-size:0.9rem;
        text-decoration:none; padding:10px 20px;
        border:1.5px solid rgba(116,47,229,0.3); border-radius:10px;
      ">${backLabel}</a>
    </div>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// RESOLUCIÓN DE RUTA
// ─────────────────────────────────────────────────────────────────────────────

function clearApp() {
  const app = document.getElementById('app');
  if (app) app.innerHTML = '';
}

async function resolveRoute() {
  const hash  = window.location.hash || '';
  const route = ROUTES[hash];

  // Ruta no encontrada → redirigir según sesión
  if (!route) {
    const session = getSession();
    if (session?.role === 'admin') {
      window.location.hash = '#/admin';
    } else if (session) {
      window.location.hash = '#/dashboard';
    } else {
      window.location.hash = '#/login';
    }
    return;
  }

  // Ejecutar guard
  if (route.guard && !route.guard()) return;

  // Inyectar CSS de la vista
  if (route.styleKey) loadViewStyles(route.styleKey);

  // Limpiar contenido previo
  clearApp();

  // Renderizar
  try {
    await route.render();
  } catch (err) {
    console.error('[Router] Error al renderizar ruta:', hash, err);
    const app = document.getElementById('app');
    if (app) {
      app.innerHTML = `
        <div style="
          display:flex;flex-direction:column;align-items:center;justify-content:center;
          min-height:100vh;gap:12px;font-family:'DM Sans',sans-serif;
          color:#2f3334;padding:24px;text-align:center;
        ">
          <span style="font-size:3rem;">⚠️</span>
          <h2 style="font-family:'Syne',sans-serif;">Error al cargar la vista</h2>
          <p style="color:#5b6061;font-size:0.875rem;">${err.message}</p>
          <button
            onclick="window.location.hash='#/login'"
            style="
              margin-top:8px;padding:10px 24px;background:#742fe5;color:#fff;
              border:none;border-radius:10px;cursor:pointer;
              font-family:'DM Sans',sans-serif;font-weight:700;
            "
          >Volver al inicio</button>
        </div>`;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// INICIALIZACIÓN
// ─────────────────────────────────────────────────────────────────────────────

export function initRouter() {
  window.addEventListener('hashchange', resolveRoute);
  resolveRoute();
}