// The reel system as a tree (React Flow). The only React on the site: one island on /guides/reel-shikumi.
// Data: src/data/reel-shikumi-map.json, generated from tetsuya-creative-motions docs/system-map.json — do not edit by hand.
// Wide screens: the whole tree, branches side by side, each column one line flowing down (like the reels' flow map).
// Narrow screens: branches stacked, tap one to open it; no pan or zoom, so the page scrolls normally.
import { useEffect, useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, Handle, Position, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/style.css';
import map from '../data/reel-shikumi-map.json';

type Lang = 'ja' | 'en';
type Text = { ja: string; en: string };
type MapNode = { id: string; parent?: string; label: Text; rule: Text; example?: Text; kit: string };
type Card = { node: MapNode; lang: Lang; color: string; kind: 'root' | 'branch' | 'leaf'; open?: boolean; count?: number; picked: boolean };

const NODES = map.nodes as MapNode[];
const ROOT = NODES.find((n) => !n.parent)!;
const BRANCHES = NODES.filter((n) => n.parent === ROOT.id);
const kids = (id: string) => NODES.filter((n) => n.parent === id);
const COLORS: Record<string, string> = {
  account: '#5b5f6b', series: '#7a4fd6', form: '#de4513', sound: '#0f8f8a',
  tempo: '#d6336c', storage: '#2f6fd6', materials: '#3f8f3a', loop: '#c27c0e',
};
const ORANGE = '#de4513';

function useLang(): Lang {
  const read = () => (document.documentElement.dataset.lang === 'en' ? 'en' : 'ja');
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
  const { node, lang, color, kind, open, count, picked } = data;
  return (
    <div className={`sm-card sm-${kind}${picked ? ' sm-picked' : ''}`} style={{ ['--c' as string]: color }}>
      <Handle type="target" position={Position.Top} className="sm-h" isConnectable={false} />
      <div className="sm-label">{node.label[lang]}</div>
      {kind === 'branch' && !!count && <div className="sm-count">{open === false ? `＋ ${count}` : `${count}`}</div>}
      {kind !== 'branch' && <div className="sm-path">{node.kit}</div>}
      <Handle type="source" position={Position.Bottom} className="sm-h" isConnectable={false} />
    </div>
  );
}
function Dot() {
  return (<div className="sm-dot"><Handle type="target" position={Position.Top} className="sm-h" isConnectable={false} /><Handle type="source" position={Position.Bottom} className="sm-h" isConnectable={false} /></div>);
}
const nodeTypes = { card: CardNode, dot: Dot };

const W = 230, GAP = 22, ROW = 84, DROP = 84;

export default function SystemMap() {
  const lang = useLang(), narrow = useNarrow();
  const [picked, setPicked] = useState(ROOT.id);
  const [open, setOpen] = useState<string | null>(null);

  const { nodes, edges, height } = useMemo(() => {
    const nodes: Node<Card>[] = [], edges: Edge[] = [];
    const add = (n: MapNode, x: number, y: number, kind: Card['kind'], color: string, extra: Partial<Card> = {}) =>
      nodes.push({ id: n.id, type: 'card', position: { x, y }, data: { node: n, lang, color, kind, picked: picked === n.id, ...extra }, style: { width: W } });
    const link = (a: string, b: string, color: string, dashed = false) =>
      edges.push({ id: `${a}-${b}`, source: a, target: b, type: 'smoothstep', style: { stroke: color, strokeWidth: 3, strokeDasharray: dashed ? '6 6' : undefined } });
    let height = 0;
    if (!narrow) {
      // two tiers of four branches; one orange spine runs from the root down the middle gap to the second tier
      const MID = 60, colX = (i: number) => (i % 4) * (W + GAP) + (i % 4 >= 2 ? MID - GAP : 0);
      const span = colX(3) + W, cx = span / 2;
      const tierY = [130, 0], tall = Math.max(...BRANCHES.slice(0, 4).map((b) => kids(b.id).length));
      tierY[1] = tierY[0] + DROP + ROW * tall + 60;
      add(ROOT, cx - W / 2, 0, 'root', ORANGE);
      nodes.push({ id: 'hub', type: 'dot', position: { x: cx - 6, y: tierY[1] - 56 }, data: {} as Card, selectable: false });
      link(ROOT.id, 'hub', ORANGE);
      BRANCHES.forEach((b, i) => {
        const x = colX(i), y = tierY[i < 4 ? 0 : 1], color = COLORS[b.id] ?? ORANGE;
        add(b, x, y, 'branch', color, { count: kids(b.id).length });
        link(i < 4 ? ROOT.id : 'hub', b.id, ORANGE);
        let prev = b.id;
        kids(b.id).forEach((k, j) => { add(k, x, y + DROP + ROW * j, 'leaf', color); link(prev, k.id, color); prev = k.id; });
      });
    } else {
      let y = 0;
      add(ROOT, 0, y, 'root', ORANGE); y += 110;
      let prev = ROOT.id;
      BRANCHES.forEach((b) => {
        const color = COLORS[b.id] ?? ORANGE, list = kids(b.id), isOpen = open === b.id;
        add(b, 0, y, 'branch', color, { count: list.length, open: isOpen }); link(prev, b.id, ORANGE); prev = b.id; y += 86;
        if (isOpen) { let p = b.id; list.forEach((k) => { add(k, 28, y, 'leaf', color); link(p, k.id, color, true); p = k.id; y += 80; }); }
      });
      height = y + 10;
    }
    return { nodes, edges, height };
  }, [lang, narrow, picked, open]);

  const node = NODES.find((n) => n.id === picked)!;
  const branch = node.parent && node.parent !== ROOT.id ? NODES.find((n) => n.id === node.parent) : undefined;
  const color = COLORS[(branch ?? node).id] ?? ORANGE;

  return (
    <div className="sm">
      <div className="sm-flow" style={narrow ? { height, width: "100%", maxWidth: W + 50 } : undefined}>
        <ReactFlow
          key={narrow ? 'narrow' : 'wide'}
          nodes={nodes} edges={edges} nodeTypes={nodeTypes}
          fitView={!narrow} fitViewOptions={{ padding: 0.04 }}
          defaultViewport={narrow ? { x: 6, y: 6, zoom: 1 } : undefined}
          nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}
          panOnDrag={!narrow} zoomOnScroll={false} zoomOnPinch={!narrow} zoomOnDoubleClick={false}
          panOnScroll={false} preventScrolling={false} minZoom={0.3} maxZoom={1.6}
          onNodeClick={(_, n) => { if (n.type !== 'card') return; setPicked(n.id); if (narrow && n.data.kind === 'branch') setOpen((o) => (o === n.id ? null : n.id)); }}
        >
          {!narrow && <Background gap={22} size={1.2} color="rgba(20,17,15,.12)" />}
          {!narrow && <Controls showInteractive={false} />}
        </ReactFlow>
      </div>
      <aside className="sm-detail" style={{ ['--c' as string]: color }} aria-live="polite">
        <p className="sm-where">{branch ? branch.label[lang] : lang === 'ja' ? '仕組みの全体' : 'The whole system'}</p>
        <h3>{node.label[lang]}</h3>
        <p className="sm-rule">{node.rule[lang]}</p>
        {node.example && <p className="sm-example">{lang === 'ja' ? '例：' : 'e.g. '}{node.example[lang]}</p>}
        <p className="sm-file">{lang === 'ja' ? 'キットのファイル' : 'File in the kit'}<code>{node.kit}</code></p>
        {node.parent === undefined || node.parent === ROOT.id ? (
          <ul className="sm-kids">{kids(node.id).map((k) => <li key={k.id}><button type="button" onClick={() => setPicked(k.id)}>{k.label[lang]}</button></li>)}</ul>
        ) : null}
      </aside>
    </div>
  );
}
