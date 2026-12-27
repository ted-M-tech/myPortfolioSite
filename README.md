# maepace.com

前田哲也（Tetsuya Maeda）のポートフォリオサイト。屋号 **MaePace** の下で運営している。

**Astro 7** の静的ビルドを **Cloudflare Workers の静的アセット**として配信する。
UI フレームワークは入れていない。動きはホームだけ Motion（motion.dev）を使う。

## 開発

```sh
pnpm install
pnpm dev        # http://localhost:4321
pnpm check      # 型チェック（astro check）
pnpm build      # dist/ を生成
pnpm preview    # ビルドして workerd 上で配信（本番と同じ経路）
```

## 中身を書き換えるとき

**`src/data/profile.ts` だけを触る。** 文言・数値・リンク・料金はすべてここにある。
コンポーネントは形しか持っていないので、コピーを探して回る必要はない。
日本語と英語を持つ項目は `{ ja, en }` で書く。表示側が CSS で出し分ける。

## 構成

```
src/
  data/profile.ts       ← 内容はすべてここ
  layouts/Base.astro    ← head・メタ・JSON-LD・言語の初期化
  components/           ← 各セクション（形だけを持つ）
  scripts/              ← lang / reveal / home-motion / chapter-plan
  styles/tokens.css     ← ブランドトークン（色・間隔・動き）
  styles/global.css     ← リセットと共通クラス
```

## 判断の記録

技術選定の理由は、後から「なぜこうなっているのか」を掘り返さずに済むよう残しておく。

- **Astro / フレームワークなし** — 内容がほぼ静的で、対話するのは言語トグルだけ。
  React を積む理由がない。JS は合計 2.5 KB 程度に収まっている。
- **アダプタを使わない** — `@astrojs/cloudflare` は `output: 'server'` にしてしまい、
  全ページに `prerender` を撒くことになる。`wrangler.jsonc` に `main` を書かず、
  `dist/` を静的アセットとして配るだけで足りる。運用する Worker コードがゼロになる。
- **動きは Motion（motion.dev）の vanilla API だけ** — 2026-12 の作り直しで、本人の依頼で入れた。
  ホームの登場・視差・動画の再生は `scripts/home-motion.ts`。React 版は使わない。
  表紙の初期状態は CSS（1.2 秒で必ず見せる保険つき）、章の文字は画面外のものだけ JS が隠し、
  少しでも画面に入れば見せる。視差は transform だけ。
  ほかの節のリビールは従来どおり IntersectionObserver（`reveal.ts`）。
  CSS の `animation-timeline: view()` も試したが**採用しなかった**:
  `animation-range` の解釈が要素の高さやスクロールコンテナの有無に敏感で、
  条件が揃うと progress が進まず要素が `opacity: 0` のまま残る。実際にセクションが
  丸ごと消える不具合を踏んだ。数 KB を惜しんでデバッグしづらい仕組みを抱えるより、
  全ブラウザで同じ挙動をする IntersectionObserver のほうが結果的に手がかからない。
- **アイコンは自前でインライン** — CDN の lucide を読むと SRI 無しの外部スクリプトに
  なる。十数個のアイコンのためにネットワーク往復を増やす価値もない。
- **仕事の案件は実物の画面を出さない** — 工場の制御画面や社内 SaaS は出せないものが多い。
  ホームの章（`Chapters.astro`）では、実物でない画像に「CONCEPT VISUAL」を付ける。
  実物かどうかは `projects[].imageAlt.en` が "Actual" で始まるかで決める（動画と自作アプリのLPは実物）。

### 踏むと痛い箇所

- `body` に `overflow-x: hidden` を書かないこと。body がスクロールコンテナになり、
  スクロール連動の基準がビューポートからずれる。横のはみ出しは、はみ出す当人が切る。
- `pnpm deploy` ではなく **`pnpm run deploy`**。`deploy` は pnpm 組み込みの
  workspace deploy に食われて `ERR_PNPM_CANNOT_DEPLOY` になる。

## デプロイ

`main` への push で **Workers Builds** が自動ビルド・デプロイする。

| 項目 | 値 |
|---|---|
| Build command | `pnpm build` |
| Deploy command | `pnpm exec wrangler deploy` |
| Production branch | `main` |

`www` → apex の 301 は Cloudflare の **Redirect Rule** で処理している。
`main` を持たない（＝ Worker コードがない）構成のため、コード側では扱えない。

## ブランド

ロゴ・命名・使用ルールの正典は [`docs/brand/maepace.md`](docs/brand/maepace.md)。
アセットは `public/brand/`。`fill="currentColor"` なので親の `color` で単色化する。
**傾けない・歪めない・単色のみ・尾を伸ばさない。** 触る前に必ず読むこと。


## Learnのコンテンツ管理

自己紹介・共通UI文言は `src/data/profile.ts`。記事・講座・レッスンの原本は `src/content/` のContent Collectionsへ分離しています。本文をprofile.tsやコンポーネントに追加しないでください。予約連携は `src/data/integrations.ts`。詳細は [運用ガイド](docs/learning-content.md) を参照。既存の「全内容をprofile.tsへ」という規則は、Learnの本文には適用しません。
