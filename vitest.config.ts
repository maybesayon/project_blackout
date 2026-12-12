import { defineConfig } from 'vitest/config';

// Root tests cover the engine only; the UI has its own Vitest setup in static/main-custom-ui.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
