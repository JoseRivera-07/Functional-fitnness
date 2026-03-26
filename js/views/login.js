/**
 * login.js — Vista + lógica del Login
 * Functional Fitness — Plataforma de gestión de membresías
 *
 * Orden de implementación:
 * 1. Lógica de autenticación (handleLogin, validaciones)
 * 2. Renderizado HTML
 * 3. Binding de eventos
 */

import { setSession, getSession, getRedirectByRole } from '../auth.js';
import { getLocalUsers, saveTheme, getSavedTheme } from '../store.js';

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 1 — LÓGICA DE AUTENTICACIÓN
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validar formato de email con regex básico
 * @param {string} email
 * @returns {boolean}
 */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Mostrar error inline bajo un campo específico
 * @param {string} fieldId - 'email' | 'password'
 * @param {string} message
 */
function showFieldError(fieldId, message) {
  const errorEl = document.getElementById(`error-${fieldId}`);
  const inputEl = document.getElementById(`input-${fieldId}`);
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }
  if (inputEl) {
    inputEl.classList.add('input--error');
  }
}

/**
 * Limpiar error de un campo específico
 * @param {string} fieldId
 */
function clearFieldError(fieldId) {
  const errorEl = document.getElementById(`error-${fieldId}`);
  const inputEl = document.getElementById(`input-${fieldId}`);
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.remove('visible');
  }
  if (inputEl) {
    inputEl.classList.remove('input--error');
  }
}

/**
 * Mostrar u ocultar la alerta global de credenciales incorrectas
 * @param {boolean} visible
 */
function toggleGlobalAlert(visible) {
  const alertEl = document.getElementById('login-alert');
  if (alertEl) {
    alertEl.classList.toggle('visible', visible);
  }
}

/**
 * Cambiar estado del botón de submit
 * @param {boolean} loading
 */
function setSubmitLoading(loading) {
  const btn = document.getElementById('btn-submit');
  if (!btn) return;
  btn.disabled = loading;
  btn.textContent = loading ? 'Verificando...' : 'Iniciar Sesión';
}

/**
 * Validar los campos del formulario ANTES de hacer el fetch
 * @param {string} email
 * @param {string} password
 * @returns {boolean} — true si el formulario es válido
 */
function validateForm(email, password) {
  let isValid = true;

  // Limpiar errores previos
  clearFieldError('email');
  clearFieldError('password');
  toggleGlobalAlert(false);

  // Validar email
  if (!email.trim()) {
    showFieldError('email', 'El correo electrónico es obligatorio.');
    isValid = false;
  } else if (!isValidEmail(email)) {
    showFieldError('email', 'Ingresa un correo electrónico válido.');
    isValid = false;
  }

  // Validar contraseña
  if (!password) {
    showFieldError('password', 'La contraseña es obligatoria.');
    isValid = false;
  } else if (password.length < 6) {
    showFieldError('password', 'La contraseña debe tener al menos 6 caracteres.');
    isValid = false;
  }

  return isValid;
}

/**
 * Flujo principal de autenticación
 * @param {string} email
 * @param {string} password
 */
async function handleLogin(email, password) {
  // Paso 1 — Validar formulario antes del fetch
  if (!validateForm(email, password)) return;

  // Paso 2 — Activar estado loading
  setSubmitLoading(true);

  try {
    // Paso 3 — Fetch del archivo users.json (hardcodeados)
    const response = await fetch('./data/users.json');
    if (!response.ok) throw new Error('No se pudo cargar la base de usuarios.');
    const jsonData = await response.json();

    // Paso 4 — Leer usuarios registrados dinámicamente desde localStorage
    const localUsers = getLocalUsers();

    // Paso 5 — Combinar clientes: JSON + localStorage
    const allClients = [...(jsonData.clients || []), ...localUsers];

    // Paso 6 — Verificar contra admin primero
    const { admin } = jsonData;
    if (
      admin &&
      email.trim().toLowerCase() === admin.email.toLowerCase() &&
      password === admin.password
    ) {
      // ✅ Admin autenticado
      setSession({
        id: 'admin',
        name: admin.name,
        email: admin.email,
        role: admin.role
      });
      window.location.hash = '#/admin';
      return;
    }

    // Paso 7 — Buscar en el array combinado de clientes
    const matchedClient = allClients.find(
      (client) =>
        client.email.toLowerCase() === email.trim().toLowerCase() &&
        client.password === password
    );

    if (matchedClient) {
      // ✅ Cliente autenticado
      setSession({
        id: matchedClient.id,
        name: matchedClient.name,
        email: matchedClient.email,
        role: matchedClient.role
      });
      window.location.hash = '#/dashboard';
      return;
    }

    // ❌ No hubo match — mostrar error (sin alert())
    toggleGlobalAlert(true);

  } catch (err) {
    console.error('[Login] Error en autenticación:', err);
    toggleGlobalAlert(true);
  } finally {
    // Siempre restaurar el botón (salvo que ya hayamos redirigido)
    setSubmitLoading(false);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 2 — RENDERIZADO HTML
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generar el HTML de la vista de login
 * @returns {string}
 */
function getLoginHTML() {
  return `
    <div class="login-root">

      <!-- ══════════════════════════════════════
           PANEL IZQUIERDO — Decorativo
           ══════════════════════════════════════ -->
      <aside class="login-panel">

        <!-- Logo -->
        <div class="login-panel__logo">
          <div class="login-panel__logo-badge" aria-hidden="true">
            <span>FF</span>
          </div>
          <span class="login-panel__logo-name">Functional Fitness</span>
        </div>

        <!-- Tagline + separador -->
        <div class="login-panel__tagline-wrap">
          <p class="login-panel__tagline">Tu progreso, bajo control.</p>
          <hr class="login-panel__divider" aria-hidden="true" />
        </div>

        <!-- Tarjeta de estadística (posición absoluta) -->
        <div class="login-panel__stat-card" role="complementary" aria-label="Estadística de comunidad">
          <div class="login-panel__stat-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
              <polyline points="17 6 23 6 23 12"/>
            </svg>
          </div>
          <div class="login-panel__stat-content">
            <span class="login-panel__stat-main">Más de 200 usuarias activas</span>
            <span class="login-panel__stat-sub">Comunidad en crecimiento</span>
          </div>
        </div>

      </aside>

      <!-- ══════════════════════════════════════
           PANEL DERECHO — Formulario
           ══════════════════════════════════════ -->
      <main class="login-form-panel">

        <!-- Toggle dark mode -->
        <button
          class="login-dark-toggle"
          id="btn-dark-toggle"
          type="button"
          aria-label="Cambiar tema"
          title="Cambiar tema"
        >
          <svg id="icon-dark" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
          <svg id="icon-light" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:none">
            <circle cx="12" cy="12" r="5"/>
            <line x1="12" y1="1" x2="12" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="23"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
            <line x1="1" y1="12" x2="3" y2="12"/>
            <line x1="21" y1="12" x2="23" y2="12"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
          </svg>
        </button>

        <!-- Contenido centrado -->
        <div class="login-form-inner">

          <!-- Logo pequeño -->
          <div class="login-form__logo-badge" aria-hidden="true">
            <span>FF</span>
          </div>

          <!-- Textos de bienvenida -->
          <h1 class="login-form__heading">Bienvenida de nuevo</h1>
          <p class="login-form__subheading">
            Ingresa tus credenciales para continuar con tu entrenamiento.
          </p>

          <!-- ── Formulario ── -->
          <form
            class="login-form"
            id="login-form"
            novalidate
            aria-label="Formulario de inicio de sesión"
          >

            <!-- Campo: Email -->
            <div class="login-form__field">
              <label class="login-form__label" for="input-email">
                Correo electrónico
              </label>
              <div class="login-form__input-wrap">
                <input
                  class="login-form__input"
                  id="input-email"
                  type="email"
                  name="email"
                  placeholder="tu@email.com"
                  autocomplete="email"
                  aria-describedby="error-email"
                  aria-required="true"
                />
              </div>
              <span
                class="login-form__field-error"
                id="error-email"
                role="alert"
                aria-live="polite"
              ></span>
            </div>

            <!-- Campo: Contraseña -->
            <div class="login-form__field">
              <div class="login-form__label-row">
                <label class="login-form__label" for="input-password">
                  Contraseña
                </label>
                <a
                  href="#/forgot-password"
                  class="login-form__forgot"
                  tabindex="0"
                >
                  ¿Olvidaste tu contraseña?
                </a>
              </div>
              <div class="login-form__input-wrap">
                <input
                  class="login-form__input login-form__input--password"
                  id="input-password"
                  type="password"
                  name="password"
                  placeholder="••••••••"
                  autocomplete="current-password"
                  aria-describedby="error-password"
                  aria-required="true"
                />
                <!-- Botón toggle mostrar/ocultar contraseña -->
                <button
                  class="login-form__eye-btn"
                  type="button"
                  id="btn-eye-toggle"
                  aria-label="Mostrar contraseña"
                  aria-pressed="false"
                >
                  <!-- Ícono ojo abierto (contraseña oculta) -->
                  <svg id="eye-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                  <!-- Ícono ojo cerrado (contraseña visible) -->
                  <svg id="eye-closed" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                </button>
              </div>
              <span
                class="login-form__field-error"
                id="error-password"
                role="alert"
                aria-live="polite"
              ></span>
            </div>

            <!-- Botón submit -->
            <button
              class="login-form__submit"
              type="submit"
              id="btn-submit"
            >
              Iniciar Sesión
            </button>

            <!-- Alerta global de error (credenciales incorrectas) -->
            <div
              class="login-alert"
              id="login-alert"
              role="alert"
              aria-live="assertive"
            >
              <span class="login-alert__icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
              </span>
              <span class="login-alert__text">
                Credenciales incorrectas. Intenta de nuevo.
              </span>
            </div>

          </form>
          <!-- /login-form -->

          <!-- Link de registro -->
          <p class="login-form__register">
            ¿No tienes cuenta?
            <a href="#/register">Regístrate ahora</a>
          </p>

        </div>
        <!-- /login-form-inner -->

        <!-- Footer -->
        <footer class="login-footer">
          <span>© 2026 Functional Fitness. Tu progreso, bajo control. (Slogan demo)</span>
          <a href="#/privacy">Privacidad</a>
          <a href="#/support">Soporte</a>
        </footer>

      </main>
      <!-- /login-form-panel -->

    </div>
    <!-- /login-root -->
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 3 — BINDING DE EVENTOS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Inicializar el toggle de mostrar/ocultar contraseña
 */
function initPasswordToggle() {
  const eyeBtn = document.getElementById('btn-eye-toggle');
  const passwordInput = document.getElementById('input-password');
  const eyeOpen = document.getElementById('eye-open');
  const eyeClosed = document.getElementById('eye-closed');

  if (!eyeBtn || !passwordInput) return;

  eyeBtn.addEventListener('click', () => {
    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';

    // Alternar íconos
    eyeOpen.style.display = isHidden ? 'none' : 'block';
    eyeClosed.style.display = isHidden ? 'block' : 'none';

    // Actualizar accesibilidad
    eyeBtn.setAttribute('aria-label', isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña');
    eyeBtn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
  });
}

/**
 * Inicializar el toggle de dark mode
 */
function initDarkModeToggle() {
  const toggleBtn = document.getElementById('btn-dark-toggle');
  const iconDark = document.getElementById('icon-dark');
  const iconLight = document.getElementById('icon-light');

  if (!toggleBtn) return;

  // Aplicar tema guardado al cargar
  const savedTheme = getSavedTheme();
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcons(savedTheme === 'dark', iconDark, iconLight);

  toggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', newTheme);
    saveTheme(newTheme);
    updateThemeIcons(newTheme === 'dark', iconDark, iconLight);
  });
}

/**
 * Actualizar visibilidad de íconos del toggle de tema
 * @param {boolean} isDark
 * @param {HTMLElement} iconDark
 * @param {HTMLElement} iconLight
 */
function updateThemeIcons(isDark, iconDark, iconLight) {
  if (!iconDark || !iconLight) return;
  // En modo dark → mostrar ícono de sol (para volver a light)
  // En modo light → mostrar ícono de luna (para activar dark)
  iconDark.style.display = isDark ? 'none' : 'block';
  iconLight.style.display = isDark ? 'block' : 'none';
}

/**
 * Limpiar errores de un campo cuando el usuario comienza a escribir
 */
function initInputListeners() {
  const emailInput = document.getElementById('input-email');
  const passwordInput = document.getElementById('input-password');

  if (emailInput) {
    emailInput.addEventListener('input', () => {
      clearFieldError('email');
      toggleGlobalAlert(false);
    });
  }

  if (passwordInput) {
    passwordInput.addEventListener('input', () => {
      clearFieldError('password');
      toggleGlobalAlert(false);
    });
  }
}

/**
 * Inicializar el submit del formulario
 */
function initFormSubmit() {
  const form = document.getElementById('login-form');

  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const email = document.getElementById('input-email')?.value || '';
    const password = document.getElementById('input-password')?.value || '';

    handleLogin(email, password);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// SECCIÓN 4 — FUNCIÓN PRINCIPAL EXPORTABLE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * renderLogin() — Punto de entrada del router
 * Renderiza la vista de login en #app y bindea todos los eventos
 */
export function renderLogin() {
  // ── Guard: si hay sesión activa, redirigir sin renderizar el login ──
  const session = getSession();
  if (session) {
    window.location.hash = getRedirectByRole(session.role);
    return;
  }

  // ── Inyectar HTML en el contenedor principal ──
  const appEl = document.getElementById('app');
  if (!appEl) {
    console.error('[Login] No se encontró el elemento #app en el DOM.');
    return;
  }

  appEl.innerHTML = getLoginHTML();

  // ── Bindear todos los eventos ──
  initFormSubmit();
  initPasswordToggle();
  initDarkModeToggle();
  initInputListeners();
}
