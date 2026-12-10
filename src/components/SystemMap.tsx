// The reel system as a mind map that explains itself: the root brief in the middle, eight branches out to the left and
// right on curved lines, and each branch's items in one row running outward ("01 How a film is made" reads ① → ⑩ as a
// timeline). Every card carries an icon, its rule, who does it, the AI's skill, the tools and the kit file.
// The only React on the site: one client-only island on /guides/reel-shikumi.
// Data: src/data/reel-shikumi-map.json (generated from tetsuya-creative-motions docs/system-map.json) and
// src/data/reel-shikumi-icons.json (Phosphor, MIT; scripts/reel-shikumi-icons.mjs). Do not edit either by hand.
// Phones: a plain accordion (no canvas), so swiping always scrolls the page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, Handle, Position, useNodesInitialized, useReactFlow, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/style.css';
import map from '../data/reel-shikumi-map.json';
import icons from '../data/reel-shikumi-icons.json';

type Lang = 'ja' | 'en';
type Text = { ja: string; en: string };
type MapNode = { id: string; parent?: string; icon?: string; label: Text; rule: Text; example?: Text; tools?: Text[]; kit: string };
type Side = 'left' | 'right';
type Card = { node: MapNode; lang: Lang; kind: 'root' | 'branch' | 'leaf'; side?: Side; open?: boolean; onToggle?: (id: string) => void };

const NODES = map.nodes as MapNode[];
const ROOT = NODES.find((n) => !n.parent)!;
const BRANCHES = NODES.filter((n) => n.parent === ROOT.id);
const kids = (id: string) => NODES.filter((n) => n.parent === id);
const num = (id: string) => String(BRANCHES.findIndex((b) => b.id === id) + 1).padStart(2, '0');
// right: the making flow first (its long timeline row), then sound, tempo, storage, materials; left: the account, series, form
const LEFT = new Set(['account', 'series', 'form']);
const T = {
  eg: { ja: '例：', en: 'e.g. ' }, file: { ja: 'キットのファイル', en: 'In the kit' },
  openAll: { ja: 'すべて開く', en: 'Open all' }, closeAll: { ja: 'すべて閉じる', en: 'Close all' }, whole: { ja: '全体を見る', en: 'Fit all' },
  open: { ja: '開く', en: 'Open' }, close: { ja: '閉じる', en: 'Close' },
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

const tagClass = (s: string) => (/^(スキル：|Skill: )/.test(s) ? 'sm-skill' : /^(やる人：|Who: )/.test(s) ? 'sm-ai' : undefined);

// what every card says, on the canvas and in the phone list alike
function Body({ node, lang }: { node: MapNode; lang: Lang }) {
  return (
    <>
      <p className="sm-rule">{node.rule[lang]}</p>
      {node.example && <p className="sm-example">{T.eg[lang]}{node.example[lang]}</p>}
      {node.tools && node.tools.length > 0 && <ul className="sm-tools">{node.tools.map((t, i) => <li key={i} className={tagClass(t[lang])}>{t[lang]}</li>)}</ul>}
      <p className="sm-file"><span>{T.file[lang]}</span><code>{node.kit}</code></p>
    </>
  );
}

// handles sit level with the card titles, so a row of top-aligned cards is joined by straight horizontal lines
const H = (type: 'source' | 'target', pos: Position, id: string) => <Handle type={type} position={pos} id={id} className="sm-h" isConnectable={false} style={{ top: 34 }} />;
function CardNode({ data }: NodeProps<Node<Card>>) {
  const { node, lang, kind, open, onToggle } = data;
  return (
    <div className={`sm-card sm-${kind}`}>
      {H('target', Position.Left, 'tl')}{H('target', Position.Right, 'tr')}{H('source', Position.Left, 'sl')}{H('source', Position.Right, 'sr')}
      <div className="sm-head">
        <span className="sm-ico"><Icon name={node.icon} size={kind === 'leaf' ? 22 : 26} /></span>
        <span className="sm-title">
          {kind === 'branch' && <span className="sm-num">{num(node.id)}</span>}
          <span className="sm-label">{node.label[lang]}</span>
        </span>
        {kind === 'branch' && kids(node.id).length > 0 && (
          <button type="button" className="sm-toggle nodrag" onClick={() => onToggle?.(node.id)} aria-expanded={open}
            aria-label={`${node.label[lang]}：${(open ? T.close : T.open)[lang]}`}>{open ? '−' : '+'}</button>
        )}
      </div>
      <Body node={node} lang={lang} />
    </div>
  );
}
const nodeTypes = { card: CardNode };

const W = 280, GAP = 34, BRANCH_GAP = 150, ROW_GAP = 36, ORANGE = '#de4513', LEAF_LINE = '#c9c2b8';

function Flow({ lang }: { lang: Lang }) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [heights, setHeights] = useState<Record<string, number>>({});
  const toggle = (id: string) => setClosed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const rf = useReactFlow<Node<Card>, Edge>();
  const ready = useNodesInitialized();
  const moved = useRef(false);   // once the reader pans or zooms, the view is theirs

  const { nodes, edges } = useMemo(() => {
    const nodes: Node<Card>[] = [], edges: Edge[] = [];
    const h = (id: string, guess: number) => heights[`${id}:${lang}`] ?? guess;
    const add = (n: MapNode, x: number, y: number, kind: Card['kind'], extra: Partial<Card> = {}) =>
      nodes.push({ id: n.id, type: 'card', position: { x, y }, data: { node: n, lang, kind, onToggle: toggle, ...extra }, style: { width: W, pointerEvents: 'all' } });
    const link = (a: string, b: string, side: Side, color: string, type: string) =>
      edges.push({ id: `${a}-${b}`, source: a, target: b, sourceHandle: side === 'right' ? 'sr' : 'sl', targetHandle: side === 'right' ? 'tl' : 'tr',
        type, focusable: false, selectable: false, style: { stroke: color, strokeWidth: color === ORANGE ? 3.5 : 2 } });
    const side = (b: MapNode): Side => (LEFT.has(b.id) ? 'left' : 'right');
    const rowH = (b: MapNode) => Math.max(h(b.id, 170), ...(closed.has(b.id) ? [] : kids(b.id).map((k) => h(k.id, 230))));
    const columns = (s: Side) => BRANCHES.filter((b) => side(b) === s);
    const total = (s: Side) => columns(s).reduce((a, b) => a + rowH(b) + ROW_GAP, -ROW_GAP);
    const rootH = h(ROOT.id, 200);
    add(ROOT, -W / 2, -rootH / 2, 'root');
    for (const s of ['right', 'left'] as Side[]) {
      let y = -total(s) / 2;
      for (const b of columns(s)) {
        const open = !closed.has(b.id), dir = s === 'right' ? 1 : -1;
        const bx = dir > 0 ? W / 2 + BRANCH_GAP : -W / 2 - BRANCH_GAP - W;
        add(b, bx, y, 'branch', { open, side: s });
        link(ROOT.id, b.id, s, ORANGE, 'default');
        if (open) {
          let prev = b.id;
          kids(b.id).forEach((k, j) => { add(k, bx + dir * (W + GAP) * (j + 1), y, 'leaf', { side: s }); link(prev, k.id, s, LEAF_LINE, 'straight'); prev = k.id; });
        }
        y += rowH(b) + ROW_GAP;
      }
    }
    return { nodes, edges };
  }, [lang, closed, heights]);

  // second pass: lay out again from the cards' real heights (they depend on the text and the language)
  useEffect(() => {
    if (!ready) return;
    const next: Record<string, number> = { ...heights }; let changed = false;
    for (const n of nodes) { const v = rf.getInternalNode(n.id)?.measured.height; const k = `${n.id}:${lang}`; if (v && Math.abs((next[k] ?? 0) - v) > 1) { next[k] = v; changed = true; } }
    if (changed) setHeights(next);
  }, [ready, nodes]);

  // first view: the root and the eight branches; later: keep the view, the reader moves it
  const core = useMemo(() => [{ id: ROOT.id }, ...BRANCHES.map((b) => ({ id: b.id }))], []);
  useEffect(() => {
    if (!ready || moved.current) return;
    const t = setTimeout(() => rf.fitView({ nodes: core, padding: 40 }), 60);
    return () => clearTimeout(t);
  }, [ready, heights, lang]);

  return (
    <div className="sm-flow">
      <div className="sm-bar">
        <button type="button" onClick={() => rf.fitView({ padding: 40, duration: 400 })}>{T.whole[lang]}</button>
        <button type="button" onClick={() => setClosed(new Set())}>{T.openAll[lang]}</button>
        <button type="button" onClick={() => { setClosed(new Set(BRANCHES.map((b) => b.id))); setTimeout(() => rf.fitView({ nodes: core, padding: 40, duration: 400 }), 120); }}>{T.closeAll[lang]}</button>
      </div>
      <ReactFlow
        nodes={nodes} edges={edges} nodeTypes={nodeTypes}
        nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false}
        fitView fitViewOptions={{ nodes: core, padding: 40 }}
        onMoveStart={(e) => { if (e) moved.current = true; }}
        panOnDrag zoomOnPinch zoomOnScroll={false} panOnScroll={false} preventScrolling={false} zoomOnDoubleClick={false} minZoom={0.15} maxZoom={1.4}
      >
        <Background gap={22} size={1.2} color="rgba(20,17,15,.10)" />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap position="bottom-right" pannable zoomable nodeColor={(n) => ((n.data as Card).kind === 'leaf' ? '#d9d3ca' : '#14110f')} maskColor="rgba(247,245,242,.72)" />
      </ReactFlow>
    </div>
  );
}

function Accordion({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="sm-acc">
      <div className="sm-acc-root"><b><Icon name={ROOT.icon} /> {ROOT.label[lang]}</b><Body node={ROOT} lang={lang} /></div>
      {BRANCHES.map((b) => {
        const isOpen = open === b.id;
        return (
          <div key={b.id} className={`sm-acc-branch${isOpen ? ' on' : ''}`}>
            <button type="button" className="sm-acc-head" aria-expanded={isOpen} onClick={(e) => {
              const head = e.currentTarget; setOpen(isOpen ? null : b.id);
              if (!isOpen) requestAnimationFrame(() => head.scrollIntoView({ block: 'start', behavior: 'smooth' }));   // closing the one above must not hide this under the header
            }}>
              <span className="sm-ico"><Icon name={b.icon} /></span><span className="sm-num">{num(b.id)}</span><span className="sm-label">{b.label[lang]}</span><span className="sm-more" aria-hidden="true">{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && (
              <div className="sm-acc-body">
                <Body node={b} lang={lang} />
                {kids(b.id).map((k) => <div key={k.id} className="sm-acc-leaf"><b><span className="sm-ico"><Icon name={k.icon} size={20} /></span>{k.label[lang]}</b><Body node={k} lang={lang} /></div>)}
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
  if (narrow) return <Accordion lang={lang} />;
  return <div className="sm"><ReactFlowProvider><Flow lang={lang} /></ReactFlowProvider></div>;
}
