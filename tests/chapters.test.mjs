import test from 'node:test';
import assert from 'node:assert/strict';
import { blend, buildChapters, chapterLink, contrast, isActualVisual, parallaxY, splitTitle, TEXT_ALPHA, WAVES } from '../src/scripts/chapter-plan.ts';
import { chapters, chapterLabels, projects, timeline, openWorks } from '../src/data/profile.ts';

const built = () => buildChapters(chapters, { projects, timeline, works: openWorks.items, labels: chapterLabels });

test('every chapter resolves to real content', () => {
  const list = built();
  assert.equal(list.length, chapters.length);
  for (const c of list) {
    assert.ok(c.title, `${c.key} has a title`);
    assert.ok(c.story.ja && c.story.en, `${c.key} has a story in both languages`);
  }
});

test('unknown ids fail loudly instead of rendering an empty band', () => {
  const labels = chapterLabels;
  assert.throws(() => buildChapters([{ kind: 'client', project: 'nope', bg: '#fff', fg: '#000' }], { projects, timeline, works: [], labels }));
  assert.throws(() => buildChapters([{ kind: 'job', job: 9, bg: '#fff', fg: '#000' }], { projects, timeline, works: [], labels }));
});

test('only real screens drop the CONCEPT VISUAL tag', () => {
  const byKey = Object.fromEntries(built().map((c) => [c.key, c]));
  assert.equal(byKey.annoscene.visual.concept, false);
  assert.equal(byKey['ai-video'].visual.concept, false);
  assert.equal(byKey.lanclo.visual.concept, false);
  assert.equal(byKey.lanclo.link.href, 'https://lanclo.app/lp/');
  for (const id of ['factory-ai', 'saas-scrum', 'scada-viz', 'wellnesspet', 'helpkansai', 'canada-community']) {
    assert.equal(byKey[id].visual.concept, true, `${id} is a concept visual`);
  }
  assert.equal(isActualVisual({ imageAlt: { ja: '', en: 'Actual iPhone screen' }, video: null }), true);
  assert.equal(isActualVisual({ imageAlt: { ja: '', en: 'Concept view' }, video: null }), false);
});

test('chapter links never point at a LinkedIn profile', () => {
  assert.equal(chapterLink('https://www.linkedin.com/in/x/'), undefined);
  assert.deepEqual(chapterLink('https://annoscene.maepace.com'), { href: 'https://annoscene.maepace.com', external: true });
  assert.deepEqual(chapterLink('/works/lanclo-lp'), { href: '/works/lanclo-lp', external: false });
  for (const c of built()) assert.ok(!c.link || !/linkedin/.test(c.link.href), c.key);
});

test('band text keeps AA contrast on its colour', () => {
  for (const c of built()) assert.ok(contrast(c.bg, c.fg) >= 4.5, `${c.key} ${c.bg}/${c.fg} = ${contrast(c.bg, c.fg).toFixed(2)}`);
});

test('faded band text (label, story, caption) still keeps AA contrast as rendered', () => {
  for (const c of built()) {
    for (const [part, alpha] of Object.entries(TEXT_ALPHA)) {
      const shown = blend(c.fg, c.bg, alpha);
      assert.ok(contrast(c.bg, shown) >= 4.5, `${c.key} ${part} at ${alpha}: ${contrast(c.bg, shown).toFixed(2)}`);
    }
  }
  assert.equal(blend('#000000', '#ffffff', 0.5), '#808080');
});

test('labels say what the chapter is', () => {
  const byKey = Object.fromEntries(built().map((c) => [c.key, c]));
  assert.deepEqual(byKey['job-2'].label, chapterLabels.education);
  assert.deepEqual(byKey['job-0'].label, chapterLabels.job);
  assert.match(byKey.annoscene.label.en, /^Side project · /);
  assert.equal(byKey['factory-ai'].label.en, projects.find((p) => p.id === 'factory-ai').role.en);
});

test('link: false hides the link (ai-video only has another product\'s site)', () => {
  const byKey = Object.fromEntries(built().map((c) => [c.key, c]));
  assert.equal(byKey['ai-video'].link, undefined);
  assert.ok(byKey.annoscene.link);
});

test('neighbouring bands never repeat a wave shape', () => {
  const list = built();
  for (let i = 1; i < list.length; i++) assert.notEqual(list[i].wave, list[i - 1].wave);
  assert.ok(list.every((c) => c.wave >= 0 && c.wave < WAVES));
});

test('titles split into a name and a tagline', () => {
  assert.deepEqual(splitTitle({ ja: 'Lanclo — 自分の声を、お手本に。', en: 'Lanclo — Your voice becomes the model' }), {
    name: 'Lanclo',
    tagline: { ja: '自分の声を、お手本に。', en: 'Your voice becomes the model' },
  });
  assert.deepEqual(splitTitle({ ja: 'AnnoScene', en: 'AnnoScene' }), { name: 'AnnoScene' });
});

test('parallax runs from +range to -range and scales with depth', () => {
  assert.equal(parallaxY(0, 1, 60), 60);
  assert.equal(parallaxY(0.5, 1, 60), 0);
  assert.equal(parallaxY(1, 1, 60), -60);
  assert.equal(parallaxY(1, 0.5, 60), -30);
  assert.equal(parallaxY(2, 1, 60), -60);
  assert.equal(parallaxY(0.25, 0, 60), 0);
});
