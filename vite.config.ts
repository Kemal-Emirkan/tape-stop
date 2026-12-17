import { defineConfig } from 'vite';

/** Vite mode of the web demo build (`vite build --mode demo`). */
const DEMO_MODE = 'demo';

/** Base path of the demo: relative, so the build works under any subpath of a website. */
const DEMO_BASE = './';

/** Base path of all other builds. */
const DEFAULT_BASE = '/';

export default defineConfig(({ mode }) => {
  const isDemo = mode === DEMO_MODE;
  return {
    base: isDemo ? DEMO_BASE : DEFAULT_BASE,
    define: {
      __DEMO__: JSON.stringify(isDemo),
    },
  };
});
