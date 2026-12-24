const fs = require('fs');
const path = require('path');
const source = fs.readFileSync(path.join(__dirname, '../src/config.ts'), 'utf8');
const missing = ['contactEmail', 'privacyUrl'].filter((k) => new RegExp(`${k}: ''`).test(source));
if (missing.length) {
  console.error(`À remplir dans src/config.ts : ${missing.join(', ')}`);
  process.exit(1);
}
console.log('Prêt pour l’App Store.');
