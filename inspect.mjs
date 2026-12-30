import crypto from 'node:crypto';
import fs from 'node:fs';

const key = Buffer.from(process.env.SESSION_KEY || '', 'hex');
if (key.length !== 32) { console.error('SESSION_KEY must be 64 hex chars'); process.exit(2); }
if (!fs.existsSync('state.enc')) { console.log('NO_STATE_FILE'); process.exit(0); }
const blob = JSON.parse(fs.readFileSync('state.enc', 'utf8'));
const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
d.setAuthTag(Buffer.from(blob.tag, 'base64'));
const state = JSON.parse(Buffer.concat([d.update(Buffer.from(blob.data, 'base64')), d.final()]).toString('utf8'));
const domains = {};
for (const c of state.cookies || []) {
  const domain = c.domain.replace(/^\./, '');
  domains[domain] = (domains[domain] || 0) + 1;
}
console.log(JSON.stringify({ totalCookies: (state.cookies || []).length, domains }, null, 2));
console.log('ORIGINS=' + JSON.stringify((state.origins || []).map(o => o.origin)));
