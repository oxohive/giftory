/**
 * The Open Mercato start page (`/start`) is a local-development landing page. It is public and
 * reveals database status, user/tenant/organization counts and every installed module with its
 * version, so it must never be served by a deployed instance: in production `/` goes straight to
 * the login page (or the backend when signed in) and `/start` redirects to `/login`.
 */
export function isStartPageEnabled(): boolean {
  return process.env.NODE_ENV !== 'production'
}
