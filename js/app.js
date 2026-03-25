/**
 * app.js — Entry point
 * Inicializa el router de la SPA Functional Fitness
 */

import { initRouter } from './router.js';

// Arrancar la aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
  initRouter();
});