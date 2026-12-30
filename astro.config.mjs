import { defineConfig } from 'astro/config';
import { readdir, readFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

/** Leaves photos that no page uses out of the finished site. */
const onlyUsedPhotos = {
  name: 'only-used-photos',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const root = fileURLToPath(dir);
      const files = await readdir(root, { recursive: true });
      let text = '';
      for (const f of files.filter((f) => /\.(html|js|css)$/.test(f))) text += await readFile(join(root, f), 'utf8');
      let n = 0;
      for (const f of await readdir(join(root, 'photos'))) if (!text.includes(`/photos/${f}`)) { await unlink(join(root, 'photos', f)); n++; }
      logger.info(`${n} unused photo files left out`);
    },
  },
};

// Set SITE_URL to the real address before going live: it feeds canonical and share links.
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || '/',
  output: 'static',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'auto' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  integrations: [onlyUsedPhotos],
});
