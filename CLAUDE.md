# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

The personal portfolio of Tetsuya Maeda ("Ted") — a fullstack developer in Vancouver, Canada,
working across factory automation, real-time data analytics and AI. **MaePace** is the umbrella
brand (屋号) the site operates under; it is served from `maepace.com`, with other apps planned
on subdomains.

Built with **Astro 7**, output as a static site, served as **Cloudflare Workers static assets**.
There is no UI framework, with one exception: `/guides/reel-shikumi` mounts a single React island (`components/SystemMap.tsx`, React Flow) because the owner asked for an interactive tree; `@astrojs/react` is configured for that page only, and the page also renders the same tree as plain HTML for no-JS readers. Do not use React elsewhere. Learn also loads a shared, cached English translation catalog; the portfolio does not load that catalog.

## Commands

```bash
pnpm dev        # Astro dev server — http://localhost:4321
pnpm check      # astro check (types + template diagnostics)
pnpm test:home  # unit tests for the home chapters (node --test)
pnpm build      # emit dist/
pnpm preview    # build, then serve dist/ through workerd — matches production
pnpm run deploy # manual deploy. `run` is NOT optional (see gotchas)
```

## Editing content

**All copy, numbers, links and pricing live in `src/data/profile.ts`.** Components hold layout
only. When changing what the site *says*, that is the one file to touch — do not scatter strings
back into components, and do not make an exception "just for this section".

Bilingual fields are `{ ja, en }`. Both languages are rendered into the markup and CSS shows one
(`[data-lang]` in `global.css`), so the page stays readable with JS disabled.

## Architecture

```
src/
  data/profile.ts       all content
  layouts/Base.astro    head, meta, JSON-LD, language bootstrap
  components/           one per section; layout only
  scripts/              lang.ts / reveal.ts / home-motion.ts / chapter-plan.ts
  styles/tokens.css     brand tokens
  styles/global.css     reset + shared classes
```

## Decisions worth not re-litigating

- **No adapter.** `@astrojs/cloudflare` forces `output: 'server'`, which would mean sprinkling
  `prerender` everywhere to undo it. `wrangler.jsonc` serves pages as static assets. The small `server/payments.mjs` Worker
  handles only `/api/payments/*`; do not convert the whole site to SSR.
- **Motion (motion.dev), vanilla API only, home page only.** Added in the 2026-12 redesign at the
  owner's request; it replaced the earlier "no animation library" rule. `scripts/home-motion.ts` runs
  the intro, the chapter parallax and video play/pause. Do not use the React build. The hero's
  hidden intro state is CSS under `html.js` with a 1.2 s CSS time-out that reveals it anyway; chapter
  text is hidden by JS only for bands below the fold and revealed on any intersection
  (`amount: 'some'`). Parallax is transform-only; reduced motion skips it all. Other sections keep IntersectionObserver reveals (`reveal.ts`).
  CSS `animation-timeline: view()` was tried and **rejected**: `animation-range` is sensitive to
  element height and to whether an ancestor is a scroll container, and when conditions line up the
  progress never advances, leaving elements stuck at `opacity: 0`. It made whole sections vanish.
  IntersectionObserver behaves identically everywhere, which is cheaper to own.
- **Icons are inlined** (`components/Icon.astro`) rather than loaded from the lucide CDN — that
  would be an external script with no SRI, plus a network round trip for a dozen glyphs.
- **Client work shows no real screens.** Most real output (plant control screens, internal SaaS)
  cannot be shown. The home chapters (`Chapters.astro`) tag every non-real image "CONCEPT VISUAL";
  `chapter-plan.ts` decides by `projects[].imageAlt.en` starting with "Actual" (videos and the
  owner's own app LPs count as real). Tested in `tests/chapters.test.mjs`.
- **The visible name is the person, not the brand.** Nav, footer, page titles and the home hero say
  `displayName` ("Tetsuya Maeda"). `site.brand` (MaePace) stays as the business name, domain and in
  legal/payment pages only.

## The reel-shikumi tree

`src/data/reel-shikumi-map.json` is generated from the private repo tetsuya-creative-motions (`docs/system-map.json` →
`node scripts/system-map.mjs --site <this checkout>`); edit it there, never here. Its `--check` mode fails when this copy is stale.

## Gotchas

- **Never put `overflow-x: hidden` on `body`.** It makes body a scroll container and breaks
  viewport-relative scroll behaviour. Let whichever element overflows clip itself.
- **`pnpm run deploy`, not `pnpm deploy`.** `deploy` is pnpm's own workspace-deploy builtin and
  fails with `ERR_PNPM_CANNOT_DEPLOY`.
- **Chapter bands overlap on purpose.** Each band's wave sits above its own top edge and its
  visual straddles into the previous band; later bands paint over earlier ones, so no z-index is
  needed. Horizontal bleed is clipped on `.chapters` (`overflow-x: clip`), never on `body`.

## Deployment

Deploy by hand from a clean `main`: `pnpm run deploy`. Work on a branch, merge to `main`, then deploy.
**Workers Builds** (push to `main`) has failed on every build since 2026-07, so it does not deploy;
fix it from the Cloudflare build log before relying on it again.

`www` → apex is a Cloudflare **Redirect Rule**, not code — there is no Worker to put it in.

## Brand

`docs/brand/maepace.md` is canonical for the name, logo meaning and usage rules. Assets are in
`public/brand/` with `fill="currentColor"`. **Do not tilt, distort, recolour beyond a single
tone, or lengthen the tail.** Read the doc before touching anything brand-related.

## History

This repo previously held a Next.js site synced from v0.dev and deployed on Vercel. All of that
was removed. If you find references to Next.js, v0.dev, Vercel, or `@opennextjs/cloudflare`, they
are stale.


## Learnのコンテンツ管理

自己紹介・共通UI文言は `src/data/profile.ts`。記事・講座・レッスンの原本は `src/content/` のContent Collectionsへ分離しています。本文をprofile.tsやコンポーネントに追加しないでください。予約連携は `src/data/integrations.ts`。詳細は [運用ガイド](docs/learning-content.md) を参照。既存の「全内容をprofile.tsへ」という規則は、Learnの本文には適用しません。

## 日英対応

共通の言語設定は `LanguageBootstrap.astro` と `src/scripts/lang.ts`。Learnの日本語原稿は `src/content/`、英訳は `src/data/i18n/en.json`、複数行の依頼例は `examples.en.json`。翻訳のためにページや講座IDを複製しないでください。本文変更時は対応する英訳を更新し、`pnpm build && pnpm check:i18n` を実行します。詳細は `docs/localization.md`。
