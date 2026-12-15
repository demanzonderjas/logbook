// Copies the web app into www/, which Capacitor packages into the iOS app.
import { rmSync, mkdirSync, cpSync } from 'node:fs';

const FILES = ['index.html', 'styles.css', 'app.js', 'store.js', 'sync.js', 'notify.js', 'config.js',
  'manifest.json', 'icon.svg', 'vendor'];

rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of FILES) cpSync(f, `www/${f}`, { recursive: true });
console.log(`www/ ready (${FILES.length} entries)`);
