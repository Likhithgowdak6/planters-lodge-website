/** Add Astro's deployment base to a root-relative site path. */
export const withBase = (path: `/${string}`) =>
  import.meta.env.BASE_URL.replace(/\/$/, '') + path;
