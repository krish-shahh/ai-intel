'use client';

import { convertToExcalidrawElements, Excalidraw, viewportCoordsToSceneCoords } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { GraphNode, GraphNodeType } from '../../lib/graph-data';

export interface Related { node: GraphNode; briefs: GraphNode[] }

// Fonts are served from /public so drawing a graph never calls out to a third-party CDN.
if (typeof window !== 'undefined') (window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = '/excalidraw/';

const MAP_LIMIT = 10;
const RX = 600;
const RY = 320;
const EXCALIFONT = 5;

const NODE_COLORS: Record<GraphNodeType, { fill: string; stroke: string }> = {
  brief: { fill: '#f1f3f5', stroke: '#1e1e1e' },
  person: { fill: '#dee2e6', stroke: '#1e1e1e' },
  company: { fill: '#ffc9c9', stroke: '#e03131' },
  topic: { fill: '#ffffff', stroke: '#1e1e1e' },
};
const ENTITY_TYPES: GraphNodeType[] = ['person', 'company', 'topic'];

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

// The focused entity in the middle with its strongest connections around it, drawn on an
// Excalidraw canvas (pan, zoom, hand-drawn style). Node size and line weight show how many
// briefs two things share; clicking a node re-centers the map on it.
export default function ExcalidrawMap({ focus, related, selectedId, onSelect }: { focus: GraphNode; related: Related[]; selectedId: string | null; onSelect: (node: GraphNode) => void }) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [isDark, setIsDark] = useState(false);
  const downRef = useRef<{ x: number; y: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const { elements, nodes } = useMemo(() => {
    const top = related.slice(0, MAP_LIMIT);
    const order = ENTITY_TYPES.flatMap((type) => top.filter((item) => item.node.type === type));
    const most = Math.max(...order.map((item) => item.briefs.length), 1);
    const nodes = new Map<string, GraphNode>([[focus.id, focus], ...order.map((item): [string, GraphNode] => [item.node.id, item.node])]);

    const centerW = 300;
    const centerH = 84;
    const skeletons: Parameters<typeof convertToExcalidrawElements>[0] = [];

    order.forEach((item, i) => {
      const angle = -Math.PI / 2 + ((i + 0.5) / order.length) * 2 * Math.PI;
      const weight = item.briefs.length / most;
      const w = 270 + weight * 50;
      const h = 104 + weight * 26;
      const cx = RX * Math.cos(angle);
      const cy = RY * Math.sin(angle);
      const colors = NODE_COLORS[item.node.type];
      skeletons.push(
        // A plain line from the center, drawn first so the nodes sit on top of its ends.
        {
          type: 'line',
          x: 0,
          y: 0,
          points: [[0, 0], [cx, cy]],
          strokeWidth: 1 + Math.round(weight * 5),
          strokeColor: '#adb5bd',
          roughness: 1,
        },
        {
          type: 'ellipse',
          id: item.node.id,
          x: cx - w / 2,
          y: cy - h / 2,
          width: w,
          height: h,
          backgroundColor: colors.fill,
          strokeColor: colors.stroke,
          fillStyle: 'solid',
          roughness: 1,
          strokeWidth: item.node.id === selectedId ? 5 : 2,
          customData: { nodeId: item.node.id },
          label: {
            text: `${clip(item.node.label, 17)}\n${item.briefs.length} ${item.briefs.length === 1 ? 'brief' : 'briefs'}`,
            fontSize: 20,
            fontFamily: EXCALIFONT,
            strokeColor: '#1e1e1e',
          },
        },
      );
    });

    skeletons.push({
      type: 'rectangle',
      id: 'center',
      x: -centerW / 2,
      y: -centerH / 2,
      width: centerW,
      height: centerH,
      roundness: { type: 3 },
      backgroundColor: '#1e1e1e',
      strokeColor: '#1e1e1e',
      fillStyle: 'solid',
      roughness: 1,
      strokeWidth: 2,
      customData: { nodeId: focus.id },
      label: { text: clip(focus.label, 24), fontSize: 30, fontFamily: EXCALIFONT, strokeColor: '#ffffff' },
    });

    return { elements: convertToExcalidrawElements(skeletons), nodes };
  }, [focus, related, selectedId]);

  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)');
    const update = () => setIsDark(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  // Re-fit the view only when the map's contents change, not when a node is just selected,
  // so a reader's pan and zoom survive clicking around.
  const fittedFor = useRef('');
  const contentKey = `${focus.id}:${related.map((item) => item.node.id).join(',')}`;
  useEffect(() => {
    if (!api) return;
    let isStale = false;
    api.updateScene({ elements });
    if (fittedFor.current === contentKey) return;
    fittedFor.current = contentKey;
    // Measure after the hand-drawn font has loaded, or the fit uses fallback text widths.
    document.fonts.ready.then(() => {
      if (!isStale) api.scrollToContent(elements, { fitToViewport: true, viewportZoomFactor: 0.92, animate: false });
    });
    return () => { isStale = true; };
  }, [api, elements, contentKey]);

  const nodeAt = (clientX: number, clientY: number): GraphNode | null => {
    if (!api) return null;
    const { x, y } = viewportCoordsToSceneCoords({ clientX, clientY }, api.getAppState());
    for (const element of api.getSceneElements()) {
      const id = (element.customData as { nodeId?: string } | undefined)?.nodeId;
      if (!id || (element.type !== 'ellipse' && element.type !== 'rectangle')) continue;
      const dx = (x - (element.x + element.width / 2)) / (element.width / 2);
      const dy = (y - (element.y + element.height / 2)) / (element.height / 2);
      const isInside = element.type === 'ellipse' ? dx * dx + dy * dy <= 1 : Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
      if (isInside) return nodes.get(id) ?? null;
    }
    return null;
  };

  return (
    <div
      ref={wrapRef}
      className="h-[26rem] overflow-hidden rounded-xl md:h-[34rem]"
      role="group"
      aria-label={`Strongest connections of ${focus.label}. The list below has the same information.`}
      onPointerDown={(event) => { downRef.current = { x: event.clientX, y: event.clientY }; }}
      onPointerMove={(event) => {
        if (wrapRef.current) wrapRef.current.style.cursor = nodeAt(event.clientX, event.clientY) ? 'pointer' : '';
      }}
      onPointerUp={(event) => {
        const start = downRef.current;
        downRef.current = null;
        // A drag pans the canvas; only a near-stationary press counts as a click.
        if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return;
        const hit = nodeAt(event.clientX, event.clientY);
        if (hit) onSelect(hit);
      }}
    >
      <Excalidraw
        excalidrawAPI={setApi}
        initialData={{ elements, appState: { viewBackgroundColor: 'transparent' }, scrollToContent: true }}
        viewModeEnabled
        zenModeEnabled
        theme={isDark ? 'dark' : 'light'}
        UIOptions={{ canvasActions: { toggleTheme: false, export: false, saveAsImage: false, loadScene: false, clearCanvas: false, changeViewBackgroundColor: false, saveToActiveFile: false } }}
      />
    </div>
  );
}
