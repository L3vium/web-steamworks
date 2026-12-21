// One-time: creates the RSA key that pins the extension ID (needed by the native push helper).
// Writes extension-key.pem (private, keep it, never ship) and prints the manifest "key" + extension ID.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const pemPath = path.join(__dirname, 'extension-key.pem');
let priv;
if (fs.existsSync(pemPath)) priv = crypto.createPrivateKey(fs.readFileSync(pemPath));
else {
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  priv = privateKey;
  fs.writeFileSync(pemPath, privateKey.export({ type: 'pkcs8', format: 'pem' }));
}
const der = crypto.createPublicKey(priv).export({ type: 'spki', format: 'der' });
const id = [...crypto.createHash('sha256').update(der).digest('hex').slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
console.log(JSON.stringify({ key: der.toString('base64'), id }));
