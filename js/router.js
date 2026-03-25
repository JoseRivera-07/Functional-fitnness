/**
 * router.js — Hash router SPA
 * Functional Fitness
 */

import { renderLogin } from './views/login.js';

/**
 * Mapa de rutas disponibles
 * Cada clave es un hash, el valor es la función de renderizado
 */
const routes = {
  '#/login': renderLogin,
  '#/': renderLogin,
  '': renderLogin,
  // Rutas futuras (stubs por ahora):
  '#/admin': () => renderStub('Panel de Administración', '#/admin'),
  '#/dashboard': () => renderStub('Dashboard de Cliente', '#/dashboard'),
  '#/register': () => renderStub('Registro', '#/register'),
  '#/forgot-password': () => renderStub('Recuperar Contraseña', '#/forgot-password'),
};

/**
 * Stub temporal para rutas no implementadas
 * @param {string} title
 * @param {string} hash
 */
function renderStub(title, hash) {
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:'Syne',sans-serif;gap:16px;">
      <h1 style="font-size:2rem;color:#6B21E8;">${title}</h1>
      <p style="color:#6b7280;font-family:'DM Sans',sans-serif;">Vista en construcción — ruta: <code>${hash}</code></p>
      <a href="#/login" style="color:#7c3aed;font-weight:600;font-family:'DM Sans',sans-serif;">← Volver al Login</a>
    </div>
  `;
}

/**
 * Resolver y renderizar la ruta actual
 */
function resolveRoute() {
  const hash = window.location.hash || '';
  const renderFn = routes[hash] || renderLogin;
  renderFn();
}

/**
 * Inicializar el router
 */
export function initRouter() {
  // Escuchar cambios de hash
  window.addEventListener('hashchange', resolveRoute);
  // Resolver la ruta inicial al cargar
  resolveRoute();
}