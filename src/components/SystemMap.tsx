// The reel system as one tree that explains itself: every card carries its rule and the tools it uses, so nothing has to be
// clicked to be understood. The only React on the site: one client-only island on /guides/reel-shikumi.
// Data: src/data/reel-shikumi-map.json, generated from tetsuya-creative-motions docs/system-map.json — do not edit by hand.
// Wide screens: React Flow, branches in tiers on one orange spine, laid out from the cards' measured heights; each branch
// opens and closes. Phones: a plain accordion (no canvas), so swiping always scrolls the page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, Background, Handle, Position, useNodesInitialized, useReactFlow, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/style.css';
import map from '../data/reel-shikumi-map.json';

type Lang = 'ja' | 'en';
type Text = { ja: string; en: string };
type MapNode = { id: string; parent?: string; label: Text; rule: Text; example?: Text; tools?: Text[]; kit: string };
type Card = { node: MapNode; lang: Lang; kind: 'root' | 'branch' | 'leaf'; open?: boolean; onToggle?: (id: string) => void };

const NODES = map.nodes as MapNode[];
const ROOT = NODES.find((n) => !n.parent)!;
const BRANCHES = NODES.filter((n) => n.parent === ROOT.id);
const kids = (id: string) => NODES.filter((n) => n.parent === id);
const num = (id: string) => String(BRANCHES.findIndex((b) => b.id === id) + 1).padStart(2, '0');
const T = {
  eg: { ja: '例：', en: 'e.g. ' }, file: { ja: 'キットのファイル', en: 'In the kit' },
  openAll: { ja: 'すべて開く', en: 'Open all' }, closeAll: { ja: 'すべて閉じる', en: 'Close all' },
  open: { ja: '開く', en: 'Open' }, close: { ja: '閉じる', en: 'Close' },
};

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

// what every card says, on the canvas and in the phone list alike
function Body({ node, lang }: { node: MapNode; lang: Lang }) {
  return (
    <>
      <p className="sm-rule">{node.rule[lang]}</p>
      {node.example && <p className="sm-example">{T.eg[lang]}{node.example[lang]}</p>}
      {node.tools && node.tools.length > 0 && <ul className="sm-tools">{node.tools.map((t, i) => <li key={i} className={/^(スキル：|Skill: )/.test(t[lang]) ? 'sm-skill' : /^(やる人：|Who: )/.test(t[lang]) ? 'sm-ai' : undefined}>{t[lang]}</li>)}</ul>}
      <p className="sm-file"><span>{T.file[lang]}</span><code>{node.kit}</code></p>
    </>
  );
}

function CardNode({ data }: NodeProps<Node<Card>>) {
  const { node, lang, kind, open, onToggle } = data;
  return (
    <div className={`sm-card sm-${kind}`}>
      <Handle type="target" position={Position.Top} className="sm-h" isConnectable={false} />
      <div className="sm-head">
        {kind === 'branch' && <span className="sm-num">{num(node.id)}</span>}
        <span className="sm-label">{node.label[lang]}</span>
        {kind === 'branch' && kids(node.id).length > 0 && (
          <button type="button" className="sm-toggle nodrag" onClick={() => onToggle?.(node.id)} aria-expanded={open}
            aria-label={`${node.label[lang]}：${(open ? T.close : T.open)[lang]}`}>{open ? '−' : '+'}</button>
        )}
      </div>
      <Body node={node} lang={lang} />
      <Handle type="source" position={Position.Bottom} className="sm-h" isConnectable={false} />
    </div>
  );
}
function Hub() {
  return (<div className="sm-hub"><Handle type="target" position={Position.Top} className="sm-h" isConnectable={false} /><Handle type="source" position={Position.Bottom} className="sm-h" isConnectable={false} /></div>);
}
const nodeTypes = { card: CardNode, hub: Hub };

const W = 300, GAP = 28, MID = 76, STEP = 26, TIER_GAP = 110, ORANGE = '#de4513', LEAF_LINE = '#c9c2b8';

function Flow({ lang, width }: { lang: Lang; width: number }) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [heights, setHeights] = useState<Record<string, number>>({});
  const toggle = (id: string) => setClosed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const rf = useReactFlow<Node<Card>, Edge>();
  const ready = useNodesInitialized();
  const cols = width >= 1360 ? 4 : 3;

  const { nodes, edges, aspect, span } = useMemo(() => {
    const nodes: Node<Card>[] = [], edges: Edge[] = [];
    const h = (id: string, guess: number) => heights[`${id}:${lang}`] ?? guess;
    const add = (n: MapNode, x: number, y: number, kind: Card['kind'], extra: Partial<Card> = {}) =>
      nodes.push({ id: n.id, type: 'card', position: { x, y }, data: { node: n, lang, kind, onToggle: toggle, ...extra }, style: { width: W, pointerEvents: 'all' } });
    const link = (a: string, b: string, color: string) =>
      edges.push({ id: `${a}-${b}`, source: a, target: b, type: 'smoothstep', focusable: false, selectable: false, style: { stroke: color, strokeWidth: color === ORANGE ? 3 : 2 } });
    const half = Math.floor(cols / 2);
    const colX = (c: number) => c * (W + GAP) + (c >= half ? MID - GAP : 0);
    const span = colX(cols - 1) + W, spine = colX(half) - MID / 2;
    add(ROOT, spine - W / 2, 0, 'root');
    let top = h(ROOT.id, 150) + 70, prevHub = ROOT.id;
    for (let t = 0; t * cols < BRANCHES.length; t++) {
      const tier = BRANCHES.slice(t * cols, t * cols + cols);
      let from = ROOT.id;
      if (t > 0) { const hub = `hub${t}`; nodes.push({ id: hub, type: 'hub', position: { x: spine - 6, y: top - 64 }, data: {} as Card, selectable: false, focusable: false }); link(prevHub, hub, ORANGE); prevHub = from = hub; }
      let bottom = top;
      tier.forEach((b, c) => {
        const x = colX(c), open = !closed.has(b.id);
        add(b, x, top, 'branch', { open }); link(from, b.id, ORANGE);
        let y = top + h(b.id, 140) + STEP, prev = b.id;
        if (open) kids(b.id).forEach((k) => { add(k, x, y, 'leaf'); link(prev, k.id, LEAF_LINE); prev = k.id; y += h(k.id, 170) + STEP; });
        bottom = Math.max(bottom, y);
      });
      top = bottom + TIER_GAP;
    }
    return { nodes, edges, aspect: (top - TIER_GAP + 10) / span, span };
  }, [lang, closed, heights, cols]);

  // second pass: lay out again from the cards' real heights (they depend on the text and the language)
  useEffect(() => {
    if (!ready) return;
    const next: Record<string, number> = { ...heights }; let changed = false;
    for (const n of nodes) { if (n.type !== 'card') continue; const v = rf.getInternalNode(n.id)?.measured.height; const k = `${n.id}:${lang}`; if (v && Math.abs((next[k] ?? 0) - v) > 1) { next[k] = v; changed = true; } }
    if (changed) setHeights(next);
  }, [ready, nodes]);

  useEffect(() => { const t = setTimeout(() => rf.fitView({ padding: 36, duration: 250 }), 120); return () => clearTimeout(t); }, [closed, heights, lang, width]);

  // the tree is shown at full size, so it is a static picture: no pan or zoom, the page scrolls over it
  const bar = (<>
    <button type="button" onClick={() => setClosed(new Set())}>{T.openAll[lang]}</button>
    <button type="button" onClick={(e) => { const frame = e.currentTarget.closest('.sm-flow'); setClosed(new Set(BRANCHES.map((b) => b.id))); requestAnimationFrame(() => frame?.scrollIntoView({ block: 'start', behavior: 'smooth' })); }}>{T.closeAll[lang]}</button>
  </>);
  return (
    <div className="sm-flow" style={{ height: Math.round(Math.min(9000, Math.max(560, (Math.min(width - 72, span) * aspect) + 72))) }}>
      <div className="sm-bar">{bar}</div>
      <ReactFlow
        nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 36 }}
        nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false}
        panOnDrag={false} zoomOnPinch={false} zoomOnScroll={false} panOnScroll={false} preventScrolling={false} zoomOnDoubleClick={false} minZoom={0.3} maxZoom={1}
      >
        <Background gap={22} size={1.2} color="rgba(20,17,15,.10)" />
      </ReactFlow>
      {closed.size < BRANCHES.length && <div className="sm-bar sm-bar-bottom">{bar}</div>}
    </div>
  );
}

function Accordion({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="sm-acc">
      <div className="sm-acc-root"><b>{ROOT.label[lang]}</b><Body node={ROOT} lang={lang} /></div>
      {BRANCHES.map((b) => {
        const isOpen = open === b.id;
        return (
          <div key={b.id} className={`sm-acc-branch${isOpen ? ' on' : ''}`}>
            <button type="button" className="sm-acc-head" aria-expanded={isOpen} onClick={(e) => {
              const head = e.currentTarget; setOpen(isOpen ? null : b.id);
              if (!isOpen) requestAnimationFrame(() => head.scrollIntoView({ block: 'start', behavior: 'smooth' }));   // closing the one above must not hide this under the header
            }}>
              <span className="sm-num">{num(b.id)}</span><span className="sm-label">{b.label[lang]}</span><span className="sm-more" aria-hidden="true">{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && (
              <div className="sm-acc-body">
                <Body node={b} lang={lang} />
                {kids(b.id).map((k) => <div key={k.id} className="sm-acc-leaf"><b>{k.label[lang]}</b><Body node={k} lang={lang} /></div>)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function SystemMap() {
  const lang = useLang(), narrow = useNarrow();
  const box = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => { if (!box.current) return; const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); ro.observe(box.current); return () => ro.disconnect(); }, [narrow]);
  if (narrow) return <Accordion lang={lang} />;
  return <div ref={box} className="sm">{width > 0 && <ReactFlowProvider><Flow lang={lang} width={width} /></ReactFlowProvider>}</div>;
}
