// The reel system as a tree. The only React on the site: one island on /guides/reel-shikumi.
// Data: src/data/reel-shikumi-map.json, generated from tetsuya-creative-motions docs/system-map.json — do not edit by hand.
// Wide screens: React Flow, two tiers of branches on one orange spine; every branch opens and closes, the view refits.
// Phones: a plain accordion (no canvas), so swiping always scrolls the page and the rule opens right under the tapped card.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, Background, Controls, Handle, Position, type Node, type Edge, type NodeProps, type ReactFlowInstance } from '@xyflow/react';
import '@xyflow/react/style.css';
import map from '../data/reel-shikumi-map.json';

type Lang = 'ja' | 'en';
type Text = { ja: string; en: string };
type MapNode = { id: string; parent?: string; label: Text; rule: Text; example?: Text; kit: string };
type Card = { node: MapNode; lang: Lang; kind: 'root' | 'branch' | 'leaf'; open?: boolean; picked: boolean; onPick: (id: string) => void; onToggle?: (id: string) => void };

const NODES = map.nodes as MapNode[];
const ROOT = NODES.find((n) => !n.parent)!;
const BRANCHES = NODES.filter((n) => n.parent === ROOT.id);
const byId = (id: string) => NODES.find((n) => n.id === id)!;
const kids = (id: string) => NODES.filter((n) => n.parent === id);
const num = (id: string) => String(BRANCHES.findIndex((b) => b.id === id) + 1).padStart(2, '0');
const T = {
  whole: { ja: '仕組みの全体', en: 'The whole system' }, file: { ja: 'キットのファイル', en: 'File in the kit' },
  eg: { ja: '例：', en: 'e.g. ' }, up: { ja: '↑ ひとつ上へ', en: '↑ Up one level' },
  openAll: { ja: 'すべて開く', en: 'Open all' }, closeAll: { ja: 'すべて閉じる', en: 'Close all' },
  open: { ja: '開く', en: 'Open' }, close: { ja: '閉じる', en: 'Close' },
};

function useLang(): Lang {
  const read = (): Lang => (document.documentElement.dataset.lang === 'en' ? 'en' : 'ja');
  const [lang, setLang] = useState<Lang>('ja');
  useEffect(() => {
    setLang(read());
    const mo = new MutationObserver(() => setLang(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang', 'lang'] });
    return () => mo.disconnect();
  }, []);
  return lang;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const on = () => setNarrow(mq.matches); on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

function CardNode({ data }: NodeProps<Node<Card>>) {
  const { node, lang, kind, open, picked, onPick, onToggle } = data;
  return (
    <div className={`sm-card sm-${kind}${picked ? ' sm-picked' : ''}`}>
      <Handle type="target" position={Position.Top} className="sm-h" isConnectable={false} />
      <button type="button" className="sm-hit nodrag" onClick={() => onPick(node.id)} aria-pressed={picked}>
        {kind === 'branch' && <span className="sm-num">{num(node.id)}</span>}
        <span className="sm-text">
          <span className="sm-label">{node.label[lang]}</span>
          {kind !== 'branch' && <span className="sm-path">{node.kit}</span>}
        </span>
      </button>
      {kind === 'branch' && kids(node.id).length > 0 && (
        <button type="button" className="sm-toggle nodrag" onClick={() => onToggle?.(node.id)} aria-expanded={open}
          aria-label={`${node.label[lang]}：${(open ? T.close : T.open)[lang]}`}>{open ? '−' : '+'}</button>
      )}
      <Handle type="source" position={Position.Bottom} className="sm-h" isConnectable={false} />
    </div>
  );
}
function Hub() {
  return (<div className="sm-hub"><Handle type="target" position={Position.Top} className="sm-h" isConnectable={false} /><Handle type="source" position={Position.Bottom} className="sm-h" isConnectable={false} /></div>);
}
const nodeTypes = { card: CardNode, hub: Hub };

const W = 250, GAP = 26, MID = 70, ROW = 96, DROP = 92, ORANGE = '#de4513', LEAF_LINE = '#c9c2b8';

function Detail({ id, lang, onPick }: { id: string; lang: Lang; onPick: (id: string) => void }) {
  const node = byId(id), parent = node.parent ? byId(node.parent) : undefined, list = kids(id);
  return (
    <>
      <p className="sm-where">{parent && parent.id !== ROOT.id ? `${num(parent.id)} ${parent.label[lang]}` : T.whole[lang]}</p>
      <h3>{node.label[lang]}</h3>
      <p className="sm-rule">{node.rule[lang]}</p>
      {node.example && <p className="sm-example">{T.eg[lang]}{node.example[lang]}</p>}
      <p className="sm-file">{T.file[lang]}<code>{node.kit}</code></p>
      {list.length > 0 && <ul className="sm-kids">{list.map((k) => <li key={k.id}><button type="button" onClick={() => onPick(k.id)}>{k.label[lang]}</button></li>)}</ul>}
      {parent && <button type="button" className="sm-up" onClick={() => onPick(parent.id)}>{T.up[lang]}</button>}
    </>
  );
}

// phones: an accordion of plain buttons
function Accordion({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState<string | null>(null);
  const [leaf, setLeaf] = useState<string | null>(null);
  return (
    <div className="sm-acc">
      <div className="sm-acc-root"><b>{ROOT.label[lang]}</b><span>{ROOT.rule[lang]}</span><code>{ROOT.kit}</code></div>
      {BRANCHES.map((b) => {
        const isOpen = open === b.id;
        return (
          <div key={b.id} className={`sm-acc-branch${isOpen ? ' on' : ''}`}>
            <button type="button" className="sm-acc-head" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : b.id); setLeaf(null); }}>
              <span className="sm-num">{num(b.id)}</span><span className="sm-label">{b.label[lang]}</span><span className="sm-more" aria-hidden="true">{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && (
              <div className="sm-acc-body">
                <p className="sm-rule">{b.rule[lang]}</p>
                {kids(b.id).map((k) => (
                  <div key={k.id} className={`sm-acc-leaf${leaf === k.id ? ' on' : ''}`}>
                    <button type="button" aria-expanded={leaf === k.id} onClick={() => setLeaf(leaf === k.id ? null : k.id)}>{k.label[lang]}<span aria-hidden="true">{leaf === k.id ? '−' : '+'}</span></button>
                    {leaf === k.id && <div className="sm-acc-rule"><p>{k.rule[lang]}</p>{k.example && <p className="sm-example">{T.eg[lang]}{k.example[lang]}</p>}<code>{k.kit}</code></div>}
                  </div>
                ))}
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
  const [picked, setPicked] = useState(ROOT.id);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const rf = useRef<ReactFlowInstance<Node<Card>, Edge> | null>(null);
  // the frame takes the tree's own shape, so the tree is shown at full width instead of shrunk into a fixed box
  const box = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => { if (!box.current) return; const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); ro.observe(box.current); return () => ro.disconnect(); }, [narrow]);
  const toggle = (id: string) => setClosed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const pick = (id: string) => {
    setPicked(id);
    const p = byId(id).parent;
    if (p && p !== ROOT.id) setClosed((s) => { const c = new Set(s); c.delete(p); return c; });
  };

  const { nodes, edges, aspect } = useMemo(() => {
    const nodes: Node<Card>[] = [], edges: Edge[] = [];
    const add = (n: MapNode, x: number, y: number, kind: Card['kind'], extra: Partial<Card> = {}) =>
      nodes.push({ id: n.id, type: 'card', position: { x, y }, data: { node: n, lang, kind, picked: picked === n.id, onPick: pick, onToggle: toggle, ...extra }, style: { width: W, pointerEvents: 'all' } });
    const link = (a: string, b: string, color: string) =>
      edges.push({ id: `${a}-${b}`, source: a, target: b, type: 'smoothstep', focusable: false, selectable: false, style: { stroke: color, strokeWidth: color === ORANGE ? 3 : 2 } });
    const colX = (i: number) => (i % 4) * (W + GAP) + (i % 4 >= 2 ? MID - GAP : 0);
    const span = colX(3) + W, cx = span / 2;
    const shown = (b: MapNode) => (closed.has(b.id) ? 0 : kids(b.id).length);
    const tierY = [140, 0];
    tierY[1] = tierY[0] + DROP + ROW * Math.max(0, ...BRANCHES.slice(0, 4).map(shown)) + 40;
    add(ROOT, cx - W / 2, 0, 'root');
    nodes.push({ id: 'hub', type: 'hub', position: { x: cx - 6, y: tierY[1] - 66 }, data: {} as Card, selectable: false, focusable: false });
    link(ROOT.id, 'hub', ORANGE);
    BRANCHES.forEach((b, i) => {
      const x = colX(i), y = tierY[i < 4 ? 0 : 1], open = !closed.has(b.id);
      add(b, x, y, 'branch', { open });
      link(i < 4 ? ROOT.id : 'hub', b.id, ORANGE);
      if (!open) return;
      let prev = b.id;
      kids(b.id).forEach((k, j) => { add(k, x, y + DROP + ROW * j, 'leaf'); link(prev, k.id, LEAF_LINE); prev = k.id; });
    });
    const bottom = Math.max(...nodes.map((n) => n.position.y)) + 70;
    return { nodes, edges, aspect: bottom / span };
  }, [lang, picked, closed]);

  // refit after a branch opens or closes
  useEffect(() => { const t = setTimeout(() => rf.current?.fitView({ padding: 36, duration: 300 }), 120); return () => clearTimeout(t); }, [closed, lang, width]);

  if (narrow) return <Accordion lang={lang} />;
  return (
    <div className="sm">
      <div className="sm-flow" ref={box} style={width ? { height: Math.round(Math.min(1700, Math.max(520, (width - 72) * aspect + 72))) } : undefined}>
        <div className="sm-bar">
          <button type="button" onClick={() => setClosed(new Set())}>{T.openAll[lang]}</button>
          <button type="button" onClick={() => setClosed(new Set(BRANCHES.map((b) => b.id)))}>{T.closeAll[lang]}</button>
        </div>
        <ReactFlow
          nodes={nodes} edges={edges} nodeTypes={nodeTypes}
          onInit={(i) => { rf.current = i; setTimeout(() => i.fitView({ padding: 36 }), 150); }}
          fitView fitViewOptions={{ padding: 36 }}
          nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false}
          zoomOnScroll={false} panOnScroll={false} preventScrolling={false} zoomOnDoubleClick={false} minZoom={0.3} maxZoom={1.6}
        >
          <Background gap={22} size={1.2} color="rgba(20,17,15,.10)" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <aside className="sm-detail" aria-live="polite"><Detail id={picked} lang={lang} onPick={pick} /></aside>
    </div>
  );
}
