/**
 * store.js — Lectura y escritura en localStorage
 * Abstrae las operaciones de persistencia local
 */

const USERS_KEY = 'ff_users';
const THEME_KEY = 'ff_theme';

/**
 * Obtener todos los usuarios registrados dinámicamente
 * @returns {Array}
 */
export function getLocalUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Guardar un nuevo usuario en localStorage
 * @param {Object} user
 */
export function saveLocalUser(user) {
  const users = getLocalUsers();
  users.push(user);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

/**
 * Guardar preferencia de tema
 * @param {'light' | 'dark'} theme
 */
export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

/**
 * Obtener preferencia de tema guardada
 * @returns {'light' | 'dark'}
 */
export function getSavedTheme() {
  return localStorage.getItem(THEME_KEY) || 'light';
}