#!/usr/bin/env node
const fs = require('node:fs');
(async () => {
  const base = 'http://identity:8080/auth';
  const password = fs.readFileSync('state/gestion-admin-password.txt', 'utf8').trim();
  async function login(username, value) {
    const response = await fetch(base + '/realms/master/protocol/openid-connect/token', {
      method: 'POST', body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username, password: value }), signal: AbortSignal.timeout(30000)
    });
    const result = await response.json();
    if ([400, 401].includes(response.status) && result.error === 'invalid_grant') return null;
    if (!response.ok) throw Error('Administrative sign-in failed: HTTP ' + response.status + ' ' + (result.error || ''));
    return result.access_token;
  }
  async function api(token, endpoint, method = 'GET', body) {
    const response = await fetch(base + '/admin/realms/master' + endpoint, {
      method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw Error('Identity setup failed: ' + method + ' ' + endpoint + ' HTTP ' + response.status);
    return [201, 204].includes(response.status) ? null : response.json();
  }
  let token = await login('gestion-admin', password);
  if (!token) {
    token = await login('bootstrap-admin', fs.readFileSync('state/keycloak-bootstrap-password.txt', 'utf8').trim());
    if (!token) throw Error('Neither permanent nor temporary administrator could sign in');
    let users = await api(token, '/users?username=gestion-admin&exact=true');
    if (!users.length) {
      await api(token, '/users', 'POST', { username: 'gestion-admin', enabled: true, firstName: 'Identity', lastName: 'Administrator', email: 'gestion-admin@hub.local', emailVerified: true, requiredActions: [], attributes: { locale: ['en'] } });
      users = await api(token, '/users?username=gestion-admin&exact=true');
    }
    if (users.length !== 1) throw Error('Expected one permanent administrator');
    await api(token, '/users/' + users[0].id + '/reset-password', 'PUT', { type: 'password', value: password, temporary: false });
    await api(token, '/users/' + users[0].id + '/role-mappings/realm', 'POST', [await api(token, '/roles/admin')]);
    token = await login('gestion-admin', password);
    if (!token) throw Error('Permanent administrator verification failed');
  }
  await api(token, '/users?username=gestion-admin&exact=true');
  const realm = await api(token, '');
  await api(token, '', 'PUT', { ...realm, displayName: 'Local Identity Administration', internationalizationEnabled: true, supportedLocales: ['en'], defaultLocale: 'en' });
  const bootstrap = await api(token, '/users?username=bootstrap-admin&exact=true');
  for (const user of bootstrap) await api(token, '/users/' + user.id, 'DELETE');
  const env = fs.readFileSync('state/identity.env', 'utf8').split('\n').filter(line => !line.startsWith('KC_BOOTSTRAP_ADMIN_')).join('\n');
  fs.writeFileSync('state/identity.env', env, { mode: 0o600 });
  if (fs.existsSync('state/keycloak-bootstrap-password.txt')) fs.unlinkSync('state/keycloak-bootstrap-password.txt');
  fs.writeFileSync('state/identity-admin-ready.json', JSON.stringify({ administrator: 'gestion-admin', loginVerified: true, temporaryAdministratorRemoved: true, completedAt: new Date().toISOString() }, null, 2) + '\n', { mode: 0o600 });
  console.log('Permanent administrator gestion-admin verified; temporary administrator removed.');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
