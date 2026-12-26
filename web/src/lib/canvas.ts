import { type Cell, DIRS, type Game, SIZE } from './engine';

export type Crumb = { x: number; y: number; vx: number; vy: number; born: number };
export type Scene = {
  game: Game;
  /** Progress from the last cell to the current one, 0 to 1. */
  t: number;
  now: number;
  endedAt: number;
  crumbs: Crumb[];
  calm: boolean;
};
type Dot = { x: number; y: number; d: number };
type Ctx = CanvasRenderingContext2D;

const C = {
  board: '#14452f',
  tile: '#195238',
  line: '#0d2f20',
  body: '#5ddb3c',
  head: '#8cf25a',
  spot: '#c9fba0',
  nose: '#23751f',
  bean: '#ff4d3d',
  shine: '#ffd9cf',
  mouth: '#7a1d18',
  eye: '#17301f',
  crumb: '#ffc531',
};
const TAU = Math.PI * 2;

/** The snake as a line from the moving head to the moving tail. */
function track({ game, t, now, endedAt }: Scene): Cell[] {
  const mix = (p: Cell, q: Cell, k: number) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
  const [head, ...rest] = game.snake as [Cell, ...Cell[]];
  const neck = rest[0] ?? head;
  const line = [game.steps ? mix(neck, head, t) : head, ...rest];
  const last = rest[rest.length - 1];
  if (game.tail && last && t < 1) line.push(mix(game.tail, last, t));
  if (game.state === 'dead') {
    const [dx, dy] = DIRS[game.dir];
    const k = Math.min(1, Math.max(0, now - endedAt) / 110) * 0.28;
    line.unshift({ x: head.x + dx * k, y: head.y + dy * k });
  }
  return line;
}

function sample(line: Cell[], gap: number): { dots: Dot[]; length: number } {
  const dots: Dot[] = [];
  let d = 0;
  let next = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1] as Cell;
    const b = line[i] as Cell;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    while (len > 0 && next <= d + len) {
      const k = (next - d) / len;
      dots.push({ x: a.x + (b.x - a.x) * k + 0.5, y: a.y + (b.y - a.y) * k + 0.5, d: next });
      next += gap;
    }
    d += len;
  }
  return { dots, length: d };
}

function fillDots(cx: Ctx, dots: Dot[], radius: (p: Dot) => number, color: string) {
  cx.fillStyle = color;
  cx.beginPath();
  for (const p of dots) {
    const r = radius(p);
    cx.moveTo(p.x + r, p.y);
    cx.arc(p.x, p.y, r, 0, TAU);
  }
  cx.fill();
}

function fillEllipse(cx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  cx.fillStyle = color;
  cx.beginPath();
  cx.ellipse(x, y, rx, ry, 0, 0, TAU);
  cx.fill();
}

function strokeLines(cx: Ctx, color: string, lines: [number, number, number, number][]) {
  cx.strokeStyle = color;
  cx.lineWidth = 0.07;
  cx.lineCap = 'round';
  cx.beginPath();
  for (const [x1, y1, x2, y2] of lines) {
    cx.moveTo(x1, y1);
    cx.lineTo(x2, y2);
  }
  cx.stroke();
}

function drawBean(cx: Ctx, p: Cell, now: number, calm: boolean) {
  cx.save();
  cx.translate(p.x + 0.5, p.y + 0.5);
  fillEllipse(cx, 0.03, 0.36, 0.3, 0.08, '#0003');
  const k = calm ? 1 : 1 + Math.sin(now / 260) * 0.05;
  cx.scale(k, k);
  cx.rotate(-0.5);
  cx.fillStyle = C.bean;
  cx.beginPath();
  cx.moveTo(-0.4, 0.02);
  cx.bezierCurveTo(-0.42, -0.34, -0.08, -0.36, 0, -0.27);
  cx.bezierCurveTo(0.1, -0.38, 0.44, -0.32, 0.4, 0.04);
  cx.bezierCurveTo(0.38, 0.32, 0.12, 0.3, 0.08, 0.16);
  cx.bezierCurveTo(0.04, 0.06, -0.04, 0.06, -0.08, 0.16);
  cx.bezierCurveTo(-0.14, 0.32, -0.38, 0.28, -0.4, 0.02);
  cx.fill();
  cx.strokeStyle = C.shine;
  cx.lineWidth = 0.07;
  cx.lineCap = 'round';
  cx.beginPath();
  cx.arc(-0.17, -0.04, 0.14, 3.3, 4.7);
  cx.stroke();
  cx.restore();
}

function drawHead(cx: Ctx, p: Cell, { game, now }: Scene) {
  const [dx, dy] = DIRS[game.dir];
  const dead = game.state === 'dead';
  const near = !dead && game.bean !== null && Math.hypot(game.bean.x - p.x, game.bean.y - p.y) < 2.2;
  cx.save();
  cx.translate(p.x + 0.5, p.y + 0.5);
  cx.rotate(Math.atan2(dy, dx));
  if (!near && !dead && now % 2400 < 420) {
    strokeLines(cx, C.bean, [
      [0.4, 0, 0.68, 0],
      [0.68, 0, 0.8, -0.1],
      [0.68, 0, 0.8, 0.1],
    ]);
  }
  fillEllipse(cx, 0.04, 0, 0.54, 0.48, C.line);
  fillEllipse(cx, 0.04, 0, 0.48, 0.42, C.head);
  if (near) {
    cx.fillStyle = C.mouth;
    cx.beginPath();
    cx.moveTo(0.14, 0);
    cx.arc(0.1, 0, 0.45, -0.5, 0.5);
    cx.fill();
  } else {
    fillEllipse(cx, 0.38, -0.09, 0.035, 0.035, C.nose);
    fillEllipse(cx, 0.38, 0.09, 0.035, 0.035, C.nose);
  }
  for (const side of [-0.27, 0.27]) {
    fillEllipse(cx, -0.02, side, 0.18, 0.18, '#fff');
    if (dead) {
      strokeLines(cx, C.eye, [
        [-0.1, side - 0.08, 0.06, side + 0.08],
        [0.06, side - 0.08, -0.1, side + 0.08],
      ]);
    } else {
      fillEllipse(cx, 0.04, side, 0.1, 0.1, C.eye);
    }
  }
  cx.restore();
}

/** Draws in cells; `cell` is the size of one in canvas pixels. */
export function draw(cx: Ctx, cell: number, scene: Scene) {
  const { game, t, now, crumbs, calm } = scene;
  cx.setTransform(cell, 0, 0, cell, 0, 0);
  cx.fillStyle = C.board;
  cx.fillRect(0, 0, SIZE, SIZE);
  cx.fillStyle = C.tile;
  for (let y = 0; y < SIZE; y++) for (let x = y % 2; x < SIZE; x += 2) cx.fillRect(x, y, 1, 1);
  if (game.bean) drawBean(cx, game.bean, now, calm);

  const line = track(scene);
  const { dots, length } = sample(line, 0.14);
  // Each bean travels down the body as a small lump.
  const lumps = game.meals.map((m) => game.steps - m + t - 1).filter((d) => d < length);
  const radius = (p: Dot) => {
    let r = 0.36 * Math.min(1, 0.42 + (length - p.d) * 0.29);
    for (const lump of lumps) {
      const q = p.d - lump;
      if (q < 1 && q > -1) r += 0.1 * (1 - q * q);
    }
    return r;
  };
  fillDots(cx, dots, (p) => radius(p) + 0.06, C.line);
  fillDots(cx, dots, radius, C.body);
  fillDots(cx, sample(line, 1).dots.slice(1), (p) => radius(p) * 0.42, C.spot);
  drawHead(cx, line[0] as Cell, scene);

  for (const b of crumbs) {
    const k = (now - b.born) / CRUMB_MS;
    cx.globalAlpha = Math.max(0, 1 - k);
    fillEllipse(cx, b.x + b.vx * k * 0.5, b.y + b.vy * k * 0.5, 0.1 * (1 - k * 0.5), 0.1 * (1 - k * 0.5), C.crumb);
  }
  cx.globalAlpha = 1;
}

export const CRUMB_MS = 380;
