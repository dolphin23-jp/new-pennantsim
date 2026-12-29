export default {
  base: './',
  build: {
    rollupOptions: {
      output: {
        // Cache the renderer independently of the game code and geometry.
        manualChunks(id: string) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core';
          if (id.includes('/node_modules/three/')) return 'three-renderer';
        },
      },
    },
  },
};
