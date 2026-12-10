// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";

// 静的ビルド。Cloudflare アダプタは使わない — このサイトにサーバー処理は無く、
// アダプタを入れると output:'server' になって全ページに prerender を撒くことになる。
// dist/ を Workers の静的アセットとして配信する（wrangler.jsonc 参照）。
export default defineConfig({
  site: "https://maepace.com",
  // React only for the one interactive island (the React Flow map on /guides/reel-shikumi); every other page ships no JS framework.
  integrations: [react()],
  trailingSlash: "never",
  build: {
    inlineStylesheets: "auto",
  },
  // Local payment API; the website itself stays static.
  vite: {
    server: { proxy: { "/api/payments": "http://127.0.0.1:8787" } },
    // pnpm keeps react-dom as CommonJS; without pre-bundling the dev server cannot hydrate the React Flow island (no `createRoot` export)
    optimizeDeps: { include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "@xyflow/react"] },
  },
  prefetch: {
    prefetchAll: false,
  },
});
