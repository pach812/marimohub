#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function initialize(root, model) {
  const rawURL = model.services.hub.environment.MARIMOHUB_APP_BASE_URL;
  const project = model.name;
  const bindAddress = model.services.gateway.ports[0].host_ip;
  const base = new URL(rawURL);
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/') throw Error('Use an HTTPS origin without a path, credentials, query or fragment');
  if (!/^[a-z0-9][a-z0-9.-]*$/i.test(base.hostname) || /^\d+(\.\d+){3}$/.test(base.hostname)) throw Error('Use the VM DNS hostname, not a numeric IP address');
  if (!/^[a-z0-9][a-z0-9-]{1,55}$/.test(project)) throw Error('Invalid Compose project name');
  if (!['0.0.0.0', '127.0.0.1'].includes(bindAddress)) throw Error('Unsupported bind address');
  const origin = base.origin;
  const marker = path.join(root, 'state/install.json');
  const required = ['state/hub.env', 'state/identity.env', 'state/database.env', 'state/realm.json', 'state/admin-password.txt', 'state/gestion-admin-password.txt'];
  if (fs.existsSync(marker)) {
    const state = JSON.parse(fs.readFileSync(marker));
    if (state.origin !== origin || state.project !== project || state.bindAddress !== bindAddress) throw Error('Existing initialization uses different settings; do not regenerate its secrets');
    for (const file of required) if (!fs.existsSync(path.join(root, file))) throw Error('Existing initialization is incomplete: ' + file);
    return state;
  }
  for (const file of required) if (fs.existsSync(path.join(root, file))) throw Error('Refusing to overwrite existing private configuration: ' + file);
  if (!Object.values(model.services).every(s => s.image.startsWith('docker.io/'))) throw Error('All runtime images must be hosted on Docker Hub');
  const token = () => crypto.randomBytes(32).toString('base64url');
  const dbPassword = token(), clientSecret = token(), bootstrapPassword = token();
  const adminPassword = token(), managementPassword = token();
  for (const dir of ['state', 'state/ca']) fs.mkdirSync(path.join(root, dir), { recursive: true, mode: 0o700 });
  fs.chmodSync(path.join(root, 'state'), 0o700);
  function write(file, content, mode = 0o600) { fs.writeFileSync(path.join(root, file), content, { mode, flag: 'wx' }); }
  write('state/hub.env', `MARIMOHUB_AUTH_OIDC_CLIENT_SECRET=${clientSecret}\nMARIMOHUB_AUTH_SESSION_SECRET=${crypto.randomBytes(32).toString('hex')}\nMARIMOHUB_SECRETS_KEK=${crypto.randomBytes(32).toString('hex')}\n`);
  write('state/database.env', `POSTGRES_USER=keycloak\nPOSTGRES_DB=keycloak\nPOSTGRES_PASSWORD=${dbPassword}\n`);
  write('state/identity.env', `KC_DB_PASSWORD=${dbPassword}\nKC_BOOTSTRAP_ADMIN_USERNAME=bootstrap-admin\nKC_BOOTSTRAP_ADMIN_PASSWORD=${bootstrapPassword}\n`);
  write('state/keycloak-bootstrap-password.txt', bootstrapPassword + '\n');
  write('state/admin-password.txt', adminPassword + '\n');
  write('state/gestion-admin-password.txt', managementPassword + '\n');
  const realm = {
    realm: 'marimohub', enabled: true, displayName: 'Local Marimo Team',
    internationalizationEnabled: true, supportedLocales: ['en'], defaultLocale: 'en',
    registrationAllowed: false, resetPasswordAllowed: false, loginWithEmailAllowed: true, duplicateEmailsAllowed: false,
    clients: [{ clientId: 'marimohub', enabled: true, protocol: 'openid-connect', publicClient: false, secret: clientSecret,
      standardFlowEnabled: true, directAccessGrantsEnabled: false, redirectUris: [origin + '/api/auth/callback'], webOrigins: [origin],
      attributes: { 'post.logout.redirect.uris': origin + '/*' }, defaultClientScopes: ['web-origins', 'acr', 'profile', 'roles', 'email'] }],
    users: [{ username: 'admin', enabled: true, emailVerified: true, email: 'admin@hub.local', firstName: 'Hub', lastName: 'Administrator',
      attributes: { locale: ['en'] }, credentials: [{ type: 'password', value: adminPassword, temporary: false }] }]
  };
  write('state/realm.json', JSON.stringify(realm, null, 2) + '\n', 0o644);
  const state = { origin, project, bindAddress, initializedAt: new Date().toISOString(), version: 1 };
  write('state/install.json', JSON.stringify(state, null, 2) + '\n');
  return state;
}
module.exports = { initialize };
if (require.main === module) {
  try {
    const state = initialize(process.cwd(), JSON.parse(fs.readFileSync(0, 'utf8')));
    console.log('Private initialization ready: ' + state.origin + ' (project ' + state.project + ').');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
