#!/usr/bin/env python3
"""Checks the free-form drawings in a brief's canvas spec (briefs/<date>-<session>.canvas.json).

The routine composes `scene: "freeform"` drawings itself, with explicit coordinates on a
1000 x 600 stage. This script is how it catches overlapping or off-stage shapes before
publishing, and how the publisher keeps a bad drawing off the site.

    check_canvas.py FILE          report problems, exit 1 if any
    check_canvas.py --fix FILE    turn each failing story into a text-only story, exit 0

The geometry mirrors web/lib/explainer/layout.ts (layoutFreeform): the hand-drawn font is
about half its size wide per character, and labels wrap inside their shape.
"""
import json
import math
import sys

STAGE_W, STAGE_H = 1000, 600
TOP = 120          # the question title owns everything above this line
MARGIN = 16
MAX_SHAPES = 14


def wrap(text, width):
    lines, line = [], ""
    for word in text.split():
        if line and len(line) + len(word) + 1 > width:
            lines.append(line)
            line = word
        else:
            line = f"{line} {word}" if line else word
    if line:
        lines.append(line)
    return lines


def text_rect(x, y, text, size, anchor="middle"):
    w = len(text) * size * 0.5
    left = x - w / 2 if anchor == "middle" else x - w if anchor == "end" else x
    return (left, y - size * 0.85, w, size * 1.1)


def arrow_label_at(start, end, label, size=18):
    """Beside the middle of the arrow, upper side, clear of the line (same as arrowLabelAt in layout.ts)."""
    dx, dy = end[0] - start[0], end[1] - start[1]
    length = math.hypot(dx, dy) or 1
    nx, ny = -dy / length, dx / length
    if ny > 0 or (ny == 0 and nx < 0):
        nx, ny = -nx, -ny
    distance = 10 + abs(nx) * len(label) * size * 0.5 / 2 + abs(ny) * size / 2
    return ((start[0] + end[0]) / 2 + nx * distance, (start[1] + end[1]) / 2 + ny * distance + size * 0.35)


def overlaps(a, b, tolerance=2):
    return (min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]) > tolerance
            and min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]) > tolerance)


def clip(rect, target, gap=8):
    cx, cy = rect[0] + rect[2] / 2, rect[1] + rect[3] / 2
    dx, dy = target[0] - cx, target[1] - cy
    if dx == 0 and dy == 0:
        return (cx, cy)
    t = min((rect[2] / 2 + gap) / abs(dx) if dx else math.inf, (rect[3] / 2 + gap) / abs(dy) if dy else math.inf)
    return (cx + dx * t, cy + dy * t)


def check_story(story):
    """Returns a list of problems for one free-form story."""
    problems = []
    shapes = {}     # id -> rect, for arrow endpoints
    solids = []     # (name, rect): things nothing else may cover
    texts = []      # (name, rect)
    arrows = []     # (name, start, end, from_id, to_id)
    count = 0

    for b, beat in enumerate(story.get("beats", [])):
        for n, item in enumerate(beat.get("draw") or []):
            where = f"beat {b + 1} item {n + 1}"
            kind = next((k for k in ("box", "ellipse", "person", "arrow", "text", "bars") if k in item), None)
            if kind is None:
                problems.append(f"{where}: unknown draw item {list(item)}")
                continue
            body = item[kind]
            count += 1
            if kind in ("box", "ellipse"):
                try:
                    x, y, w, h = (float(body[k]) for k in ("x", "y", "w", "h"))
                except (KeyError, TypeError, ValueError):
                    problems.append(f"{where}: {kind} needs numeric x, y, w, h")
                    continue
                rect = (x, y, w, h)
                name = body.get("id") or f"{kind} at beat {b + 1}"
                if body.get("id"):
                    shapes[body["id"]] = rect
                solids.append((name, rect))
                label, size = body.get("label", ""), float(body.get("size", 20))
                if label:
                    lines = wrap(label, max(6, int((w - 16) // (size * 0.5))))
                    if len(lines) * size * 1.15 + 8 > h or max(len(line) for line in lines) * size * 0.5 > w - 8:
                        problems.append(f"{where}: label '{label}' does not fit its {kind} ({int(w)}x{int(h)}); make it bigger or shorten the label")
            elif kind == "person":
                try:
                    x, y = float(body["x"]), float(body["y"])
                except (KeyError, TypeError, ValueError):
                    problems.append(f"{where}: person needs numeric x, y")
                    continue
                rect = (x - 22, y - 15, 44, 109)
                name = body.get("id") or f"person at beat {b + 1}"
                if body.get("id"):
                    shapes[body["id"]] = rect
                solids.append((name, rect))
                if body.get("label"):
                    texts.append((f"{name} label", text_rect(x, y + 116, body["label"], 19)))
            elif kind == "text":
                try:
                    x, y = float(body["x"]), float(body["y"])
                except (KeyError, TypeError, ValueError):
                    problems.append(f"{where}: text needs numeric x, y")
                    continue
                texts.append((f"text '{body.get('text', '')[:20]}'", text_rect(x, y, body.get("text", ""), float(body.get("size", 18)), body.get("anchor", "middle"))))
            elif kind == "bars":
                try:
                    x, y, w, h = (float(body[k]) for k in ("x", "y", "w", "h"))
                except (KeyError, TypeError, ValueError):
                    problems.append(f"{where}: bars need numeric x, y, w, h")
                    continue
                solids.append((f"bars at beat {b + 1}", (x, y, w, h)))
            elif kind == "arrow":
                arrows.append((where, body.get("from"), body.get("to"), body.get("label"), body.get("dashed")))

    if count > MAX_SHAPES:
        problems.append(f"{count} draw items; keep a story under {MAX_SHAPES} so it stays readable")

    # Arrows: resolve endpoints, then check labels and what the line passes through.
    for where, src, dst, label, _ in arrows:
        def point(ref):
            if isinstance(ref, list) and len(ref) == 2:
                return tuple(ref)
            return None
        a = point(src) or (shapes[src][0] + shapes[src][2] / 2, shapes[src][1] + shapes[src][3] / 2) if (point(src) or src in shapes) else None
        c = point(dst) or (shapes[dst][0] + shapes[dst][2] / 2, shapes[dst][1] + shapes[dst][3] / 2) if (point(dst) or dst in shapes) else None
        if a is None or c is None:
            problems.append(f"{where}: arrow endpoint {src if a is None else dst!r} is not a shape id declared in this story")
            continue
        start = clip(shapes[src], c) if src in shapes else a
        end = clip(shapes[dst], a) if dst in shapes else c
        if label:
            lx, ly = arrow_label_at(start, end, label)
            texts.append((f"arrow label '{label}'", text_rect(lx, ly, label, 18)))
        length = math.dist(start, end)
        for name, rect in solids:
            if rect in (shapes.get(src), shapes.get(dst)):
                continue
            steps = max(2, int(length // 6))
            for i in range(1, steps):
                px = start[0] + (end[0] - start[0]) * i / steps
                py = start[1] + (end[1] - start[1]) * i / steps
                if rect[0] + 4 < px < rect[0] + rect[2] - 4 and rect[1] + 4 < py < rect[1] + rect[3] - 4:
                    problems.append(f"{where}: arrow passes through {name}; move a shape or reroute it")
                    break

    everything = [(n, r, "shape") for n, r in solids] + [(n, r, "text") for n, r in texts]
    for name, rect, _ in everything:
        if rect[0] < MARGIN or rect[1] < TOP or rect[0] + rect[2] > STAGE_W - MARGIN or rect[1] + rect[3] > STAGE_H - MARGIN:
            problems.append(f"{name} is outside the safe area (x {MARGIN}-{STAGE_W - MARGIN}, y {TOP}-{STAGE_H - MARGIN}); the title owns y < {TOP}")
    for i in range(len(everything)):
        for j in range(i + 1, len(everything)):
            if overlaps(everything[i][1], everything[j][1]):
                problems.append(f"{everything[i][0]} overlaps {everything[j][0]}")
    return problems


def main(argv):
    fix = "--fix" in argv
    paths = [a for a in argv if not a.startswith("--")]
    if len(paths) != 1:
        print(__doc__)
        return 2
    path = paths[0]
    with open(path) as handle:
        spec = json.load(handle)

    failed = 0
    for story in spec.get("stories", []):
        if story.get("scene") != "freeform":
            continue
        problems = check_story(story)
        if not problems:
            continue
        failed += 1
        print(f"story '{story.get('id')}': {len(problems)} problem(s)")
        for problem in problems[:12]:
            print(f"  - {problem}")
        if fix:
            story["scene"] = "text"
            for beat in story.get("beats", []):
                beat.pop("draw", None)
            story.pop("actors", None)
            print(f"  -> story '{story.get('id')}' will play as text only")

    if fix and failed:
        with open(path, "w") as handle:
            json.dump(spec, handle, indent=2, ensure_ascii=False)
            handle.write("\n")
    if not failed:
        print("ok: no overlaps or off-stage shapes")
    return 0 if (fix or not failed) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
