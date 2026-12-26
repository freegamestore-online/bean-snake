// Rules only: no drawing, no timers. snake[0] is the head.
export type Dir = 'up' | 'down' | 'left' | 'right';
export type Cell = { x: number; y: number };
export type Game = {
  snake: Cell[];
  dir: Dir;
  queue: Dir[];
  score: number;
  steps: number;
  /** Step numbers at which a bean was eaten; the drawing uses them. */
  meals: number[];
  /** Cell the tail left in the last step, or null when the snake just grew. */
  tail: Cell | null;
  bean: Cell | null;
  state: 'play' | 'dead' | 'won';
  cause: 'wall' | 'self' | null;
};

export const SIZE = 15;
export const DIRS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

type Random = () => number;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

export function dropBean(snake: Cell[], random: Random = Math.random): Cell | null {
  const free: Cell[] = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) if (!snake.some((p) => p.x === x && p.y === y)) free.push({ x, y });
  return free[Math.floor(random() * free.length)] ?? null;
}

export function createGame(dir: Dir = 'right', random: Random = Math.random): Game {
  const [dx, dy] = DIRS[dir];
  const c = (SIZE - 1) / 2;
  const snake = [0, 1, 2].map((i) => ({ x: c - dx * i, y: c - dy * i }));
  return {
    snake,
    dir,
    queue: [],
    score: 0,
    steps: 0,
    meals: [],
    tail: null,
    bean: dropBean(snake, random),
    state: 'play',
    cause: null,
  };
}

/** Checked against the last queued turn, so two quick turns never reverse the snake. */
export function turn(g: Game, dir: Dir): boolean {
  const [ax, ay] = DIRS[g.queue[g.queue.length - 1] ?? g.dir];
  const [bx, by] = DIRS[dir];
  if (g.state !== 'play' || g.queue.length >= 2 || ax * bx + ay * by !== 0) return false;
  g.queue.push(dir);
  return true;
}

export type StepResult = 'move' | 'eat' | 'dead' | 'won';

export function step(g: Game, random: Random = Math.random): StepResult {
  if (g.state !== 'play') return g.state;
  g.dir = g.queue.shift() ?? g.dir;
  const [dx, dy] = DIRS[g.dir];
  const head = g.snake[0] as Cell;
  const next = { x: head.x + dx, y: head.y + dy };
  const eats = g.bean !== null && same(next, g.bean);

  if (next.x < 0 || next.y < 0 || next.x >= SIZE || next.y >= SIZE) {
    g.state = 'dead';
    g.cause = 'wall';
    return 'dead';
  }
  // The tail tip moves away in the same step, so its cell is free unless the snake grows.
  const body = eats ? g.snake : g.snake.slice(0, -1);
  if (body.some((p) => same(p, next))) {
    g.state = 'dead';
    g.cause = 'self';
    return 'dead';
  }

  g.snake.unshift(next);
  g.steps++;
  if (!eats) {
    g.tail = g.snake.pop() ?? null;
    return 'move';
  }
  g.tail = null;
  g.score++;
  g.meals.push(g.steps);
  g.bean = dropBean(g.snake, random);
  if (g.bean) return 'eat';
  g.state = 'won';
  return 'won';
}
