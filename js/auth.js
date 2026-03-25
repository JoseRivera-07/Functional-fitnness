/**
 * auth.js — Gestión de sesión
 * Maneja sessionStorage para mantener la sesión del usuario
 */

const SESSION_KEY = 'ff_currentUser';

/**
 * Guardar usuario en sesión
 * @param {{ id: string, name: string, email: string, role: string }} user
 */
export function setSession(user) {
  const sessionData = {
    id: user.id || null,
    name: user.name,
    email: user.email,
    role: user.role
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
}

/**
 * Obtener usuario de sesión
 * @returns {{ id: string, name: string, email: string, role: string } | null}
 */
export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Eliminar sesión (logout)
 */
export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

/**
 * Verificar si hay sesión activa
 * @returns {boolean}
 */
export function isAuthenticated() {
  return getSession() !== null;
}

/**
 * Obtener ruta según rol del usuario
 * @param {string} role
 * @returns {string}
 */
export function getRedirectByRole(role) {
  return role === 'admin' ? '#/admin' : '#/dashboard';
}