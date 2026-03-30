/**
 * Client-side permission cache.
 *
 * Usage:
 *   import { loadPermissions, can, clearPermissionsCache } from '../lib/permissions';
 *
 *   const perms = await loadPermissions();
 *   if (can(perms, 'courses', 'delete')) { ... }
 *
 * Super admin always returns true for every check.
 * Permissions are cached in localStorage for 5 minutes.
 */

import { getUser } from './api';

const CACHE_KEY = 'lms_role_permissions';
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export function clearPermissionsCache() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(CACHE_KEY);
  }
}

let _inFlight = null; // dedup simultaneous fetches

export async function loadPermissions() {
  if (typeof window === 'undefined') return null;

  const user = getUser();
  if (!user?.role) return null;
  if (user.role === 'super_admin') return null; // super admin → all checks return true

  // Try cache
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached.role === user.role && Date.now() - cached.ts < CACHE_TTL) {
        return cached.data;
      }
    }
  } catch { /* ignore parse errors */ }

  // Deduplicate in-flight requests
  if (_inFlight) return _inFlight;

  _inFlight = (async () => {
    try {
      const { rolePermissionsAPI } = await import('./api');
      const data = await rolePermissionsAPI.getMy();
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), role: user.role, data }));
      return data;
    } catch {
      return null;
    } finally {
      _inFlight = null;
    }
  })();

  return _inFlight;
}

/**
 * Check if a set of loaded permissions allows an action.
 * @param {Array|null} permissions - result of loadPermissions()
 * @param {string}     resource   - e.g. 'courses', 'users'
 * @param {string}     action     - 'view' | 'create' | 'update' | 'delete'
 * @returns {boolean}
 */
export function can(permissions, resource, action) {
  // null means super admin (all allowed) or permissions not yet loaded (optimistic allow)
  if (!permissions) return true;
  const perm = permissions.find(p => p.resource === resource);
  if (!perm) return false;
  return perm[`can_${action}`] === true;
}

/**
 * Synchronous check using cached permissions only (no fetch).
 * Returns true when cache is empty (optimistic) so the UI doesn't flicker.
 */
export function canSync(resource, action) {
  if (typeof window === 'undefined') return true;
  const user = getUser();
  if (!user?.role || user.role === 'super_admin') return true;

  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return true; // not loaded yet — optimistic
    const cached = JSON.parse(raw);
    if (cached.role !== user.role) return true;
    return can(cached.data, resource, action);
  } catch {
    return true;
  }
}
