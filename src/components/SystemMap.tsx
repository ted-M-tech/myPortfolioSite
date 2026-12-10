// The reel system as a mind map: the root brief in the middle, eight branches out to the left and right on curved lines,
// each branch's items in one row running outward. "How a film is made" has five stages in a row, each with its steps
// hanging below. Everything starts open but compact (icon, name, who does it, the AI's skill), so the whole picture fits;
// clicking a card opens its details (rule, tools, kit file). The only React on the site: one client-only island on
// /guides/reel-shikumi. Data: src/data/reel-shikumi-map.json (generated from tetsuya-creative-motions
// docs/system-map.json) and src/data/reel-shikumi-icons.json (Phosphor, MIT). Do not edit either by hand.
// Phones: a plain accordion (no canvas), so swiping always scrolls the page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, Background, Controls, Handle, Position, useReactFlow, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/style.css';
import map from '../data/reel-shikumi-map.json';
import icons from '../data/reel-shikumi-icons.json';

type Lang = 'ja' | 'en';
type Text = { ja: string; en: string };
type MapNode = { id: string; parent?: string; icon?: string; label: Text; rule: Text; example?: Text; tools?: Text[]; kit: string };
type Side = 'left' | 'right';
type Kind = 'root' | 'branch' | 'leaf' | 'stage' | 'step';
type Card = { node: MapNode; lang: Lang; kind: Kind; open?: boolean; detail: boolean; onToggle?: (id: string) => void; onDetail?: (id: string) => void };

const NODES = map.nodes as MapNode[];
const ROOT = NODES.find((n) => !n.parent)!;
const BRANCHES = NODES.filter((n) => n.parent === ROOT.id);
const kids = (id: string) => NODES.filter((n) => n.parent === id);
const LEFT = new Set(['account', 'series', 'form', 'materials']);
// numbers follow the reading order on screen: the right side top to bottom (01–04), then the left side (05–08)
const ORDER = [...BRANCHES.filter((b) => !LEFT.has(b.id)), ...BRANCHES.filter((b) => LEFT.has(b.id))];
const num = (id: string) => String(ORDER.findIndex((b) => b.id === id) + 1).padStart(2, '0');
const T = {
  eg: { ja: '例：', en: 'e.g. ' }, file: { ja: 'キットのファイル', en: 'In the kit' },
  whole: { ja: '全体を見る', en: 'Fit all' }, detailsOn: { ja: '詳細を全部開く', en: 'Show all details' }, detailsOff: { ja: '詳細を閉じる', en: 'Hide details' },
  open: { ja: '開く', en: 'Open' }, close: { ja: '閉じる', en: 'Close' }, more: { ja: '詳しく', en: 'Details' },
};

function Icon({ name, size = 22 }: { name?: string; size?: number }) {
  const inner = name ? (icons as Record<string, string>)[name] : undefined;
  if (!inner) return null;
  return <svg className="sm-icon" width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: inner }} />;
}

function useLang(): Lang {
  const read = (): Lang => (document.documentElement.dataset.lang === 'en' ? 'en' : 'ja');
  const [lang, setLang] = useState<Lang>(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setLang(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang', 'lang'] });
    return () => mo.disconnect();
  }, []);
  return lang;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches);   // client-only island: no SSR to match
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

const isSkill = (s: string) => /^(スキル：|Skill: )/.test(s), isWho = (s: string) => /^(やる人：|Who: )/.test(s);
const tagClass = (s: string) => (isSkill(s) ? 'sm-skill' : isWho(s) ? 'sm-ai' : undefined);
const Tags = ({ list, lang }: { list: Text[]; lang: Lang }) =>
  list.length ? <ul className="sm-tools">{list.map((t, i) => <li key={i} className={tagClass(t[lang])}>{t[lang]}</li>)}</ul> : null;

// the full card text, on the canvas (when opened) and in the phone list
function Body({ node, lang }: { node: MapNode; lang: Lang }) {
  return (
    <>
      <p className="sm-rule">{node.rule[lang]}</p>
      {node.example && <p className="sm-example">{T.eg[lang]}{node.example[lang]}</p>}
      {node.tools && <Tags list={node.tools} lang={lang} />}
      <p className="sm-file"><span>{T.file[lang]}</span><code>{node.kit}</code></p>
    </>
  );
}

const H = (type: 'source' | 'target', pos: Position, id: string, top?: number) =>
  <Handle type={type} position={pos} id={id} className="sm-h" isConnectable={false} style={top === undefined ? undefined : { top }} />;
function CardNode({ data }: NodeProps<Node<Card>>) {
  const { node, lang, kind, open, detail, onToggle, onDetail } = data;
  const compact = kind !== 'root' && kind !== 'branch' && !detail;
  const keyTags = (node.tools ?? []).filter((t) => isWho(t[lang]) || isSkill(t[lang]));
  return (
    <div className={`sm-card sm-${kind}${compact ? ' sm-compact' : ''}`} onClick={() => (kind === 'branch' ? onToggle?.(node.id) : kind !== 'root' ? onDetail?.(node.id) : undefined)}>
      {H('target', Position.Left, 'tl', 30)}{H('target', Position.Right, 'tr', 30)}{H('source', Position.Left, 'sl', 30)}{H('source', Position.Right, 'sr', 30)}
      {H('target', Position.Top, 'tt')}{H('source', Position.Bottom, 'sb')}
      <div className="sm-head">
        <span className="sm-ico"><Icon name={node.icon} size={kind === 'step' || kind === 'leaf' ? 20 : 26} /></span>
        <span className="sm-title">
          {kind === 'branch' && <span className="sm-num">{num(node.id)}</span>}
          {kind === 'stage' && <span className="sm-num">STAGE</span>}
          <span className="sm-label">{node.label[lang]}</span>
        </span>
        {kind === 'branch' && kids(node.id).length > 0 && (
          <button type="button" className="sm-toggle nodrag" onClick={(e) => { e.stopPropagation(); onToggle?.(node.id); }} aria-expanded={open}
            aria-label={`${node.label[lang]}：${(open ? T.close : T.open)[lang]}`}>{open ? '−' : '+'}</button>
        )}
        {kind !== 'root' && kind !== 'branch' && (
          <button type="button" className="sm-more-btn nodrag" onClick={(e) => { e.stopPropagation(); onDetail?.(node.id); }} aria-expanded={detail}
            aria-label={`${node.label[lang]}：${T.more[lang]}`}>{detail ? '−' : 'i'}</button>
        )}
      </div>
      {compact ? (
        <>
          {kind === 'stage' && <p className="sm-rule">{node.rule[lang]}</p>}
          {kind === 'stage'
            ? <ol className="sm-steps">{kids(node.id).map((st) => <li key={st.id}><Icon name={st.icon} size={15} /><span>{st.label[lang]}</span></li>)}</ol>
            : <Tags list={keyTags} lang={lang} />}
        </>
      ) : (kind === 'root' || kind === 'branch') ? <p className="sm-rule">{node.rule[lang]}</p> : <Body node={node} lang={lang} />}
    </div>
  );
}
const nodeTypes = { card: CardNode };

const PAD = { top: 40, bottom: 40, left: 40, right: 40 };
const RW = 260, BW = 240, W = 240, GAP = 26, CGAP = 18, BRANCH_GAP = 120, ROW_GAP = 40, CELL_GAP = 16, STEP_GAP = 14, COLS = 2, ORANGE = '#de4513', LINE = '#c9c2b8';
const width = (k: Kind) => (k === 'root' ? RW : k === 'branch' ? BW : W);

function Flow({ lang }: { lang: Lang }) {
  const [closed, setClosed] = useState<Set<string>>(new Set());          // branches start open: the whole picture first
  const [detail, setDetail] = useState<Set<string>>(new Set());          // cards start compact
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [tick, setTick] = useState(0);
  const ready = tick > 0;   // cards have been measured at least once (useNodesInitialized never fires for these controlled nodes)
  const rf = useReactFlow<Node<Card>, Edge>();
  const moved = useRef(false), auto = useRef(false);
  const cam = (p: Promise<boolean> | undefined) => { auto.current = true; void Promise.resolve(p).finally(() => { auto.current = false; }); };
  const toggle = (id: string) => { moved.current = true; setClosed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }); };
  const [focus, setFocus] = useState<string | null>(null);
  const toggleDetail = (id: string) => { moved.current = true; setDetail((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else { n.add(id); if (kids(id).length) setFocus(id); } return n; }); };
  // a stage just opened: bring it and its step cards into view at a readable zoom
  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => {
      const ids = [focus, ...kids(focus).map((k) => k.id)].map((id) => ({ id }));
      cam(rf.fitView({ nodes: ids, padding: 60, maxZoom: 0.9, duration: 450 })); setFocus(null);
    }, 520);
    return () => clearTimeout(t);
  }, [focus]);

  const { nodes, edges } = useMemo(() => {
    const nodes: Node<Card>[] = [], edges: Edge[] = [];
    const key = (id: string) => `${id}:${lang}:${detail.has(id) ? 1 : 0}`;
    const h = (id: string, guess: number) => heights[key(id)] ?? guess;
    const add = (n: MapNode, x: number, y: number, kind: Kind, extra: Partial<Card> = {}) =>
      nodes.push({ id: n.id, type: 'card', position: { x, y }, data: { node: n, lang, kind, detail: detail.has(n.id), onToggle: toggle, onDetail: toggleDetail, ...extra }, style: { width: width(kind), pointerEvents: 'all' } });
    const link = (a: string, b: string, sh: string, th: string, color: string, type: string, w = 2) =>
      edges.push({ id: `${a}-${b}`, source: a, target: b, sourceHandle: sh, targetHandle: th, type, focusable: false, selectable: false, style: { stroke: color, strokeWidth: w } });
    const side = (b: MapNode): Side => (LEFT.has(b.id) ? 'left' : 'right');
    const isStage = (k: MapNode) => kids(k.id).length > 0;
    // a cell: the item card, plus (for a stage opened for details) its step cards below it
    const cellH = (k: MapNode) => h(k.id, isStage(k) ? 150 : 90) + (isStage(k) && detail.has(k.id) ? kids(k.id).reduce((a, st) => a + STEP_GAP + h(st.id, 150), 0) : 0);
    const gridRows = (b: MapNode) => { const ks = kids(b.id), rows: MapNode[][] = []; for (let i = 0; i < ks.length; i += COLS) rows.push(ks.slice(i, i + COLS)); return rows; };
    const rowH = (b: MapNode) => Math.max(h(b.id, 120), closed.has(b.id) ? 0 : gridRows(b).reduce((a, r) => a + Math.max(...r.map(cellH)) + CELL_GAP, -CELL_GAP));
    const columns = (s: Side) => ORDER.filter((b) => side(b) === s);
    const total = (s: Side) => columns(s).reduce((a, b) => a + rowH(b) + ROW_GAP, -ROW_GAP);
    add(ROOT, -RW / 2, -h(ROOT.id, 190) / 2, 'root');
    for (const s of ['right', 'left'] as Side[]) {
      let y = -total(s) / 2;
      const [out, inn] = s === 'right' ? ['sr', 'tl'] : ['sl', 'tr'], dir = s === 'right' ? 1 : -1;
      for (const b of columns(s)) {
        const open = !closed.has(b.id);
        const bx = dir > 0 ? RW / 2 + BRANCH_GAP : -RW / 2 - BRANCH_GAP - BW;
        add(b, bx, y, 'branch', { open });
        link(ROOT.id, b.id, out, inn, ORANGE, 'default', 3.5);
        if (open) {
          let ry = y;
          gridRows(b).forEach((row) => {
            row.forEach((k, c) => {
              // items read left to right on both sides: on the left the grid is mirrored, so the branch joins the last one
              const x = dir > 0 ? bx + BW + GAP + c * (W + CGAP) : bx - GAP - W - (row.length - 1 - c) * (W + CGAP);
              add(k, x, ry, isStage(k) ? 'stage' : 'leaf');
              const color = isStage(k) ? ORANGE : LINE, w = isStage(k) ? 2.5 : 2;
              if (dir > 0) { if (c === 0) link(b.id, k.id, out, inn, color, 'default', w); else link(row[c - 1].id, k.id, out, inn, color, 'straight', w); }
              else { if (c === row.length - 1) link(b.id, k.id, out, inn, color, 'default', w); else link(row[c + 1].id, k.id, out, inn, color, 'straight', w); }
              if (isStage(k) && detail.has(k.id)) {
                let sy = ry + h(k.id, 150) + STEP_GAP, up = k.id;
                kids(k.id).forEach((st) => { add(st, x, sy, 'step'); link(up, st.id, 'sb', 'tt', LINE, 'straight'); up = st.id; sy += h(st.id, 150) + STEP_GAP; });
              }
            });
            ry += Math.max(...row.map(cellH)) + CELL_GAP;
          });
        }
        y += rowH(b) + ROW_GAP;
      }
    }
    return { nodes, edges };
  }, [lang, closed, detail, heights]);

  // cards are measured a moment after they render: look again shortly after every layout, then lay out from real heights
  useEffect(() => { const a = setTimeout(() => setTick((t) => t + 1), 120), b = setTimeout(() => setTick((t) => t + 1), 450); return () => { clearTimeout(a); clearTimeout(b); }; }, [nodes]);
  useEffect(() => {
    const next: Record<string, number> = { ...heights }; let changed = false;
    for (const n of nodes) {
      const v = rf.getInternalNode(n.id)?.measured?.height || (document.querySelector(`.react-flow__node[data-id="${n.id}"]`) as HTMLElement | null)?.offsetHeight;
      const k = `${n.id}:${lang}:${detail.has(n.id) ? 1 : 0}`;
      if (v && Math.abs((next[k] ?? 0) - v) > 1) { next[k] = v; changed = true; }
    }
    if (changed) setHeights(next);
  }, [ready, nodes, tick]);

  // the opening view (and after a language switch, unless the reader has moved): the whole map
  useEffect(() => {
    if (!ready || moved.current) return;
    const t = setTimeout(() => cam(rf.fitView({ padding: PAD, maxZoom: 1 })), 60);
    return () => clearTimeout(t);
  }, [ready, heights, lang]);

  const DETAILABLE = useMemo(() => NODES.filter((n) => n.parent && n.parent !== ROOT.id).map((n) => n.id), []);
  const allDetail = DETAILABLE.every((id) => detail.has(id));
  return (
    <>
      <div className="sm-bar">
        <button type="button" onClick={() => cam(rf.fitView({ padding: PAD, maxZoom: 1, duration: 400 }))}>{T.whole[lang]}</button>
        <button type="button" onClick={() => setDetail(allDetail ? new Set() : new Set(DETAILABLE))}>{(allDetail ? T.detailsOff : T.detailsOn)[lang]}</button>
      </div>
      <div className="sm-flow">
      <ReactFlow
        nodes={nodes} edges={edges} nodeTypes={nodeTypes}
        nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false}
        onMoveStart={() => { if (!auto.current) moved.current = true; }}
        panOnDrag zoomOnPinch zoomOnScroll={false} panOnScroll={false} preventScrolling={false} zoomOnDoubleClick={false} minZoom={0.15} maxZoom={1.4}
      >
        <Background gap={22} size={1.2} color="rgba(20,17,15,.10)" />
        <Controls showInteractive={false} position="top-left" />
      </ReactFlow>
      </div>
    </>
  );
}

function Item({ node, lang }: { node: MapNode; lang: Lang }) {
  const steps = kids(node.id);
  return (
    <div className={`sm-acc-leaf${steps.length ? ' sm-acc-stage' : ''}`}>
      <b><span className="sm-ico"><Icon name={node.icon} size={20} /></span>{node.label[lang]}</b>
      <Body node={node} lang={lang} />
      {steps.length > 0 && <div className="sm-acc-steps">{steps.map((s) => <Item key={s.id} node={s} lang={lang} />)}</div>}
    </div>
  );
}

function Accordion({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="sm-acc">
      <div className="sm-acc-root"><b><Icon name={ROOT.icon} /> {ROOT.label[lang]}</b><Body node={ROOT} lang={lang} /></div>
      {ORDER.map((b) => {
        const isOpen = open === b.id;
        return (
          <div key={b.id} className={`sm-acc-branch${isOpen ? ' on' : ''}`}>
            <button type="button" className="sm-acc-head" aria-expanded={isOpen} onClick={(e) => {
              const head = e.currentTarget; setOpen(isOpen ? null : b.id);
              if (!isOpen) requestAnimationFrame(() => head.scrollIntoView({ block: 'start', behavior: 'smooth' }));   // closing the one above must not hide this under the header
            }}>
              <span className="sm-ico"><Icon name={b.icon} /></span><span className="sm-num">{num(b.id)}</span><span className="sm-label">{b.label[lang]}</span><span className="sm-more" aria-hidden="true">{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && <div className="sm-acc-body"><Body node={b} lang={lang} />{kids(b.id).map((k) => <Item key={k.id} node={k} lang={lang} />)}</div>}
          </div>
        );
      })}
    </div>
  );
}

export default function SystemMap() {
  const lang = useLang(), narrow = useNarrow();
  if (narrow) return <Accordion lang={lang} />;
  return <div className="sm"><ReactFlowProvider><Flow lang={lang} /></ReactFlowProvider></div>;
}
