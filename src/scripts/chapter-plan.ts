/**
 * ホームの章（Chapters.astro）を、profile.ts のデータから画面用の形に組み立てる。
 * 純粋関数だけを置き、tests/chapters.test.mjs で単体テストする。
 *
 * 文言は projects / timeline / openWorks から引き、ここで新しく書かない。
 */

type Bilingual = { ja: string; en: string };

type ChapterSpec = {
  kind: 'job' | 'client' | 'side';
  job?: number;
  project?: string;
  work?: string;
  bg: string;
  fg: string;
  device?: 'phone' | 'screen' | 'video';
  year?: string;
  /** chapterLabels のキー。job の既定は job（学歴などはここで変える） */
  label?: 'job' | 'education';
  /** false で「見る」を出さない */
  link?: false;
  /** projects / openWorks に無い章（自分のアプリの今の LP など）は、ここに中身を直接持つ */
  key?: string;
  title?: string;
  tagline?: Bilingual;
  story?: Bilingual;
  image?: string;
  imageAlt?: Bilingual;
  href?: string;
};

type ProjectLike = {
  id: string;
  role: Bilingual;
  title: Bilingual;
  description: Bilingual;
  href: string;
  image: string;
  imageAlt: Bilingual;
  video?: { src: string; poster: string } | null;
};

type TimelineLike = { title: string; focus: Bilingual; period: string };

type WorkLike = {
  id: string;
  title: Bilingual;
  description: Bilingual;
  image: string;
  href: string;
  live?: string;
};

export type Chapter = {
  key: string;
  kind: ChapterSpec['kind'];
  bg: string;
  fg: string;
  /** 暗い帯か。ナビの明暗切り替えと、文字の薄色に使う */
  dark: boolean;
  /** 帯の上端の波の形（0..WAVES-1）。隣り合う帯で同じ形が続かないよう順に回す */
  wave: number;
  label: Bilingual | string;
  year?: string;
  title: Bilingual | string;
  tagline?: Bilingual;
  story: Bilingual;
  link?: { href: string; external: boolean };
  visual?: {
    device: 'phone' | 'screen' | 'video';
    image: string;
    alt: Bilingual;
    video?: string;
    /** 実物の画面ではない。「CONCEPT VISUAL」を付ける */
    concept: boolean;
  };
};

export const WAVES = 3;

/** 色の明るさ（0..1）。sRGB の相対輝度 */
export function luminance(hex: string): number {
  const n = hex.replace('#', '');
  const full = n.length === 3 ? [...n].map((c) => c + c).join('') : n;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * 帯の上で薄く出す文字の不透明度。Chapters.astro の CSS と同じ値にすること
 * （tests/chapters.test.mjs が、この不透明度で混ぜた色のコントラストを確かめる）。
 */
export const TEXT_ALPHA = { label: 0.78, story: 0.88, caption: 0.8 } as const;

/** 文字色 fg を不透明度 alpha で背景 bg に重ねた色 */
export function blend(fg: string, bg: string, alpha: number): string {
  const rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
  const [f, b] = [rgb(fg), rgb(bg)];
  return '#' + f.map((c, i) => Math.round(c * alpha + b[i] * (1 - alpha)).toString(16).padStart(2, '0')).join('');
}

/** 2色のコントラスト比（WCAG） */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * 実物の画面か。projects の imageAlt は実物なら "Actual ..." で始める決まり。
 * 動画（AIで生成した実際の作品）も実物として扱う。
 */
export function isActualVisual(p: Pick<ProjectLike, 'imageAlt' | 'video'>): boolean {
  return Boolean(p.video) || /^actual\b/i.test(p.imageAlt.en.trim());
}

/**
 * 外へのリンクとして出してよいか。LinkedIn は案件の中身ではなくプロフィールなので、
 * 章の「見る」には使わない（押しても案件に着かない）。
 */
export function chapterLink(href: string | undefined): Chapter['link'] {
  if (!href) return undefined;
  if (/linkedin\.com/i.test(href)) return undefined;
  return { href, external: /^https?:\/\//.test(href) };
}

/** "Lanclo — Your voice becomes the model" を名前と一言に分ける */
export function splitTitle(t: Bilingual): { name: string; tagline?: Bilingual } {
  const [name, ...rest] = t.en.split(' — ');
  if (!rest.length) return { name: t.en };
  const ja = t.ja.split(' — ').slice(1).join(' — ');
  return { name, tagline: { ja: ja || rest.join(' — '), en: rest.join(' — ') } };
}

export function buildChapters(
  specs: readonly ChapterSpec[],
  data: {
    projects: readonly ProjectLike[];
    timeline: readonly TimelineLike[];
    works: readonly WorkLike[];
    labels: { job: Bilingual; client: Bilingual; side: Bilingual; education: Bilingual };
  },
): Chapter[] {
  return specs.map((s, i) => {
    const base = {
      kind: s.kind,
      bg: s.bg,
      fg: s.fg,
      dark: luminance(s.bg) < 0.2,
      wave: i % WAVES,
    };

    if (s.kind === 'job') {
      const t = data.timeline[s.job ?? -1];
      if (!t) throw new Error(`chapter ${i}: timeline[${s.job}] not found`);
      return { ...base, key: `job-${s.job}`, label: data.labels[s.label ?? 'job'], year: t.period, title: t.title, story: t.focus };
    }

    if (s.title && s.story && s.image && s.imageAlt) {
      return {
        ...base,
        key: s.key ?? s.title.toLowerCase(),
        label: data.labels[s.kind as 'side' | 'client'],
        year: s.year,
        title: s.title,
        tagline: s.tagline,
        story: s.story,
        link: s.link === false ? undefined : chapterLink(s.href),
        visual: { device: s.device ?? 'screen', image: s.image, alt: s.imageAlt, concept: !/^actual\b/i.test(s.imageAlt.en) },
      };
    }

    if (s.work) {
      const w = data.works.find((x) => x.id === s.work);
      if (!w) throw new Error(`chapter ${i}: work "${s.work}" not found`);
      const { name, tagline } = splitTitle(w.title);
      return {
        ...base,
        key: w.id,
        label: data.labels[s.kind],
        year: s.year,
        title: name,
        tagline,
        story: w.description,
        link: s.link === false ? undefined : chapterLink(w.live ?? w.href),
        // 自分のアプリのLPのスクリーンショットなので実物
        visual: { device: s.device ?? 'screen', image: w.image, alt: w.title, concept: false },
      };
    }

    const p = data.projects.find((x) => x.id === s.project);
    if (!p) throw new Error(`chapter ${i}: project "${s.project}" not found`);
    const device = s.device ?? 'screen';
    return {
      ...base,
      key: p.id,
      // 個人開発は「個人開発 · 役割」、案件は役割だけ
      label: s.kind === 'side' ? { ja: `${data.labels.side.ja} · ${p.role.ja}`, en: `${data.labels.side.en} · ${p.role.en}` } : p.role,
      year: s.year,
      title: p.title,
      story: p.description,
      link: s.link === false ? undefined : chapterLink(p.href),
      visual: {
        device,
        image: p.video?.poster ?? p.image,
        alt: p.imageAlt,
        video: device === 'video' ? p.video?.src : undefined,
        concept: !isActualVisual(p),
      },
    };
  });
}

/**
 * 画面の視差。帯が画面の下端から上端まで通過する間（progress 0..1）に、
 * 奥行き depth（0..1）に応じて y を +range → -range へ動かす。
 * 動きを減らす設定では呼ばない（呼び出し側で判定）。
 */
export function parallaxY(progress: number, depth: number, range = 64): number {
  const p = Math.min(1, Math.max(0, progress));
  const d = Math.min(1, Math.max(0, depth));
  return Math.round((1 - 2 * p) * range * d * 100) / 100;
}
