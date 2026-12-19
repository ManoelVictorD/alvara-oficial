import { defineConfig } from 'vite';

// base './' (relativo): o mesmo build serve no GitHub Pages
// (/alvara-oficial/) e no preview local (/). Nenhum asset absoluto.
export default defineConfig({
  base: './',
  // Host fixado em loopback (A52): dev/preview nunca expõem na rede local.
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    // O service worker e o manifest vivem em public/ e são copiados
    // para a raiz do dist: o escopo do worker cobre o app inteiro.
    assetsInlineLimit: 0,
  },
});
