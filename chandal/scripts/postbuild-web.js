// Inserta manifiesto PWA, íconos y service worker en dist/index.html (Expo "single" no usa +html).
const fs = require('fs'); const f = 'dist/index.html'; let h = fs.readFileSync(f, 'utf8');
const tags = `<link rel="manifest" href="/manifest.webmanifest"/><meta name="theme-color" content="#07080A"/>
<meta name="mobile-web-app-capable" content="yes"/><meta name="apple-mobile-web-app-capable" content="yes"/>
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"/><meta name="apple-mobile-web-app-title" content="Chandal"/>
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>
<style>html,body{background:#07080A}@media (prefers-color-scheme: light){html,body{background:#E9ECEF}}</style>
<script>if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js')})}</script>`;
h = h.replace(/<html[^>]*>/, '<html lang="es">').replace(/<title>[^<]*<\/title>/, '<title>Chandal</title>');
if (!h.includes('rel="manifest"')) h = h.replace('</head>', tags + '</head>');
fs.writeFileSync(f, h); console.log('PWA inyectada en', f);
