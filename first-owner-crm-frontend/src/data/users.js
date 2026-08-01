/*
 * Real user accounts for First Owner CRM (managed by Super Admin in User Management).
 * `role` maps to access rules in roles.js. `status` gates login.
 * Users are stored on the SERVER (api/crm/auth) — this list is only a reference
 * of who the starter accounts are; it is not what creates or authenticates them.
 */
// NOTE: passwords are NOT here on purpose — they live on the server
// (api/crm/auth DEFAULT_USERS) so they never ship in the browser bundle.
export const seedUsers = []
