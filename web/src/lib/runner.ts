import { CRUMB_MS, type Crumb, draw } from './canvas';
import { createGame, type Dir, type Game, SIZE, step, turn } from './engine';

export type Mode = 'ready' | 'play' | 'pause' | 'over';
export type View = {
  mode: Mode;
  score: number;
  best: number;
  level: number;
  ending: 'wall' | 'self' | 'won' | null;
  record: boolean;
};
export type Cue = 'eat' | 'lose' | 'win';

/** Milliseconds per step for slow, medium and fast: at the start, and at the quickest. */
const PACE = [
  [210, 130],
  [155, 88],
  [108, 66],
] as const;

function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(`bean-snake.${key}`) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`bean-snake.${key}`, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the game still plays, it only forgets the best score.
  }
}

/** Runs one game at a time: clock, state changes and drawing. React only shows its View. */
export class Runner {
  onChange: (view: View) => void = () => {};
  onCue: (cue: Cue) => void = () => {};

  private game: Game = createGame();
  private mode: Mode = 'ready';
  private level = Math.min(2, Math.max(0, load('level', 1)));
  private best: number[] = load('best', [0, 0, 0]);
  private record = false;
  private crumbs: Crumb[] = [];
  private elapsed = 0;
  private last = 0;
  private endedAt = 0;
  private frame = 0;
  private cx: CanvasRenderingContext2D | null = null;
  private cell = 1;
  private calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  view(): View {
    const { game, mode, level, record } = this;
    return {
      mode,
      level,
      record,
      score: game.score,
      best: this.best[level] ?? 0,
      ending: game.state === 'won' ? 'won' : game.cause,
    };
  }

  mount(canvas: HTMLCanvasElement) {
    this.cx = canvas.getContext('2d');
    this.last = performance.now();
    const loop = (now: number) => {
      this.tick(now);
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(this.frame);
  }

  resize(canvas: HTMLCanvasElement, side: number) {
    canvas.width = canvas.height = Math.round(side * Math.min(3, devicePixelRatio || 1));
    this.cell = canvas.width / SIZE;
    this.paint(performance.now());
  }

  /** Starts, continues or restarts, facing `dir` if one was given. */
  begin(dir?: Dir) {
    if (this.mode === 'play') return;
    if (this.mode === 'pause') {
      this.mode = 'play';
      if (dir) turn(this.game, dir);
    } else {
      if (this.mode === 'over' && performance.now() - this.endedAt < 250) return;
      this.game = createGame(dir);
      this.crumbs = [];
      this.record = false;
      this.elapsed = 0;
      this.mode = 'play';
    }
    this.onChange(this.view());
  }

  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'pause';
    this.onChange(this.view());
  }

  toggle() {
    if (this.mode === 'play') this.pause();
    else this.begin();
  }

  steer(dir: Dir) {
    if (this.mode === 'play') turn(this.game, dir);
    // After a loss only the button or a key press restarts, so a late swipe can't.
    else if (this.mode !== 'over') this.begin(dir);
  }

  setLevel(level: number) {
    if (this.mode === 'play' || this.mode === 'pause') return;
    this.level = level;
    save('level', level);
    this.onChange(this.view());
  }

  private pace() {
    const [start, quickest] = PACE[this.level] ?? PACE[1];
    return Math.max(quickest, start - this.game.score * 2.5);
  }

  private tick(now: number) {
    const dt = Math.min(250, now - this.last);
    this.last = now;
    if (this.mode === 'play') {
      this.elapsed += dt;
      while (this.mode === 'play' && this.elapsed >= this.pace()) {
        this.elapsed -= this.pace();
        this.advance(now);
      }
    }
    this.paint(now);
  }

  private advance(now: number) {
    const { game } = this;
    const bean = game.bean;
    const result = step(game);
    if (result === 'move') return;
    if (result !== 'dead' && bean && !this.calm) {
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * 7;
        this.crumbs.push({ x: bean.x + 0.5, y: bean.y + 0.5, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, born: now });
      }
    }
    if (result !== 'eat') {
      this.mode = 'over';
      this.endedAt = now;
      this.record = game.score > (this.best[this.level] ?? 0);
      if (this.record) {
        this.best[this.level] = game.score;
        save('best', this.best);
      }
    }
    this.onCue(result === 'eat' ? 'eat' : result === 'won' ? 'win' : 'lose');
    this.onChange(this.view());
  }

  private paint(now: number) {
    if (!this.cx) return;
    this.crumbs = this.crumbs.filter((b) => now - b.born < CRUMB_MS);
    const moving = this.mode === 'play' || this.mode === 'pause';
    draw(this.cx, this.cell, {
      game: this.game,
      t: moving ? Math.min(1, this.elapsed / this.pace()) : 1,
      now,
      endedAt: this.endedAt,
      crumbs: this.crumbs,
      calm: this.calm,
    });
  }
}
