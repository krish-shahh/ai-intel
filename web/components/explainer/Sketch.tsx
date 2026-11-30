'use client';

import rough from 'roughjs';
import { memo } from 'react';

import type { Drawable, Options } from 'roughjs/bin/core';
import type { Prim } from '../../lib/explainer/layout';

const generator = rough.generator();

// Rough.js output as plain React paths. Strokes use currentColor so CSS tone classes
// theme every shape, and seeds come from the element key so a drawing never reshuffles.
export const Sketch = memo(function Sketch({ prims, seedKey }: { prims: Prim[]; seedKey: string }) {
  let seed = hash(seedKey);
  const opts = (o: Options = {}): Options => ({ stroke: 'currentColor', strokeWidth: 1.6, roughness: 1.1, bowing: 1, seed: (seed = (seed * 16807) % 2147483647) || 1, ...o });
  const shapes: Drawable[] = [];
  const texts: React.ReactElement[] = [];

  prims.forEach((p, i) => {
    if (p.type === 'rect') {
      shapes.push(generator.rectangle(p.x, p.y, p.w, p.h, opts({
        strokeWidth: p.weight ?? 1.6,
        strokeLineDash: p.dashed ? [9, 7] : undefined,
        ...(p.fill ? { fill: 'currentColor', fillStyle: p.fill, hachureGap: p.fill === 'cross-hatch' ? 6 : 7 } : {}),
      })));
    }
    if (p.type === 'ellipse') {
      shapes.push(generator.ellipse(p.cx, p.cy, p.w, p.h, opts({ strokeLineDash: p.dashed ? [5, 5] : undefined, ...(p.fill ? { fill: 'currentColor', fillStyle: 'solid' } : {}) })));
    }
    if (p.type === 'person') {
      const { x, y } = p;
      shapes.push(generator.circle(x, y, 30, opts()), generator.line(x, y + 15, x, y + 62, opts()),
        generator.line(x, y + 30, x - 20, y + 48, opts()), generator.line(x, y + 30, x + 20, y + 48, opts()),
        generator.line(x, y + 62, x - 16, y + 92, opts()), generator.line(x, y + 62, x + 16, y + 92, opts()));
    }
    if (p.type === 'line') {
      shapes.push(generator.line(p.x1, p.y1, p.x2, p.y2, opts({ strokeWidth: p.dashed ? 1.2 : 1.6, strokeLineDash: p.dashed ? [4, 6] : undefined })));
    }
    if (p.type === 'arrow') {
      const o = opts({ strokeWidth: p.weight ?? 1.8, strokeLineDash: p.dashed ? [8, 6] : undefined });
      shapes.push(generator.linearPath(p.points, o));
      const [[ax, ay], [bx, by]] = p.points.slice(-2);
      const a = Math.atan2(by - ay, bx - ax);
      for (const d of [2.6, -2.6]) shapes.push(generator.line(bx, by, bx + 14 * Math.cos(a + d), by + 14 * Math.sin(a + d), opts({ strokeWidth: p.weight ?? 1.8 })));
    }
    if (p.type === 'grid') {
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          const isFilled = r * 10 + c >= 100 - p.filled;
          shapes.push(generator.rectangle(p.x + c * p.cell, p.y + r * p.cell, p.cell - 3, p.cell - 3, opts({
            roughness: 0.6, strokeWidth: 1, ...(isFilled ? { fill: 'currentColor', fillStyle: 'solid' } : {}),
          })));
        }
      }
    }
    if (p.type === 'text') {
      texts.push(
        <text key={`t${i}`} x={p.x} y={p.y} fontSize={p.size} textAnchor={p.anchor || 'start'} fontWeight={p.bold ? 700 : 400}>
          {p.text}
        </text>,
      );
    }
  });

  return (
    <>
      {shapes.flatMap((shape, i) => generator.toPaths(shape).map((path, j) => (
        <path key={`${i}-${j}`} d={path.d} stroke={path.stroke} strokeWidth={path.strokeWidth} fill={path.fill || 'none'} />
      )))}
      {texts}
    </>
  );
});

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % 2147483646 + 1;
}
