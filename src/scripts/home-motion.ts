/**
 * ホームの動き（Motion: https://motion.dev の vanilla API）。
 *
 * 守ること（CLAUDE.md「動き」）:
 * - 隠すのは JS が見えなくなる要素を自分で決めたときだけ。CSS 側にも時間切れで戻す保険がある。
 * - 視差は transform だけ。opacity をスクロールに結び付けない（止まると消えたままになる）。
 * - 動きを減らす設定では何もしない（最初から完成した状態で見えている）。
 */
import { animate, inView, scroll, stagger } from 'motion';
import { parallaxY } from './chapter-plan';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = [0.16, 1, 0.3, 1] as const;

function intro() {
  const items = document.querySelectorAll<HTMLElement>('.hello [data-intro]');
  const portrait = document.querySelector<HTMLElement>('.hello [data-portrait]');
  if (items.length) {
    animate(items, { opacity: [0, 1], y: [28, 0] }, { duration: 0.9, delay: stagger(0.09), ease: EASE });
  }
  if (portrait) {
    animate(portrait, { opacity: [0, 1] }, { duration: 0.8, delay: 0.25 });
    const img = portrait.querySelector('img');
    if (img) {
      // 同じ要素の y を2つの動きで同時に持つと後のほうが前を止めるので、登場が終わってからスクロールに結ぶ
      animate(img, { y: [60, 0], scale: [0.96, 1] }, { duration: 1.1, delay: 0.25, ease: EASE }).finished.then(() => {
        // 下へ進むと、人型が少し沈んで帯の向こうへ下がる
        scroll(animate(img, { y: [0, 70] }, { ease: 'linear' }), {
          target: document.querySelector('.hello') ?? undefined,
          offset: ['start start', 'end start'],
        });
      });
    }
  }
}

function rises() {
  const vh = innerHeight;
  for (const el of document.querySelectorAll<HTMLElement>('[data-rise]')) {
    // 既に画面内にあるものは隠さない（読み込み直後にちらつかせない）
    if (el.getBoundingClientRect().top < vh * 0.92) continue;
    const children = [...el.children] as HTMLElement[];
    for (const c of children) {
      c.style.opacity = '0';
      c.style.transform = 'translateY(26px)';
    }
    // 少しでも画面に入れば見せる（背の高い帯でも必ず発火する）
    inView(
      el,
      () => {
        animate(children, { opacity: 1, y: 0 }, { duration: 0.8, delay: stagger(0.07), ease: EASE });
      },
      { amount: 'some' },
    );
  }
}

function parallax() {
  for (const fig of document.querySelectorAll<HTMLElement>('[data-depth]')) {
    const band = fig.closest<HTMLElement>('[data-band]');
    const depth = Number(fig.dataset.depth) || 1;
    if (!band) continue;
    scroll(
      (progress: number) => {
        fig.style.transform = `translate3d(0, ${parallaxY(progress, depth)}px, 0)`;
      },
      { target: band, offset: ['start end', 'end start'] },
    );
  }
}

function videos() {
  for (const v of document.querySelectorAll<HTMLVideoElement>('video[data-autoplay]')) {
    // 操作ボタンは JS なし・動きを減らす設定のための既定。自動で流すときだけ外す
    v.controls = false;
    inView(
      v,
      () => {
        // 自動再生を止められた時は、自分で再生できるよう操作ボタンを戻す
        v.play().catch(() => {
          v.controls = true;
        });
        return () => v.pause();
      },
      { amount: 0.3 },
    );
  }
}

export function initHomeMotion() {
  if (reduced) return;
  intro();
  rises();
  parallax();
  videos();
}
