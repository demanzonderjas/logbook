// Renders the iOS app icon (1024², no transparency) and launch images from the leaf mark.
import sharp from 'sharp';

const PAPER = '#f5f2ea';
const SAGE = '#5f8566';
const leaf = (size, scale) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${PAPER}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-260 -259)" fill="none" stroke="${SAGE}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">
    <path d="M140 380c0-130 80-218 240-242-16 160-112 242-240 242z"/>
    <path d="M140 380l128-128"/>
  </g>
</svg>`;

const ICON = 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png';
await sharp(Buffer.from(leaf(1024, 1.15))).flatten({ background: PAPER }).removeAlpha().png().toFile(ICON);

const SPLASH = 'ios/App/App/Assets.xcassets/Splash.imageset';
const splash = await sharp(Buffer.from(leaf(2732, 0.32))).flatten({ background: PAPER }).removeAlpha().png().toBuffer();
for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await sharp(splash).toFile(`${SPLASH}/${f}`);
console.log('icon + splash written');
