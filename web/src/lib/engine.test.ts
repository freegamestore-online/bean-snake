import { describe, expect, it } from 'vitest';
import { createGame, DIRS, type Dir, SIZE, step, turn } from './engine';

const corner = { x: 0, y: 0 };
const far = { x: SIZE - 1, y: SIZE - 1 };

describe('snake rules', () => {
  it.each(Object.keys(DIRS) as Dir[])('moves %s one cell at a time and dies only past that edge', (dir) => {
    const g = createGame(dir);
    g.bean = dir === 'up' || dir === 'left' ? far : corner;
    const start = { ...g.snake[0] };
    expect(step(g)).toBe('move');
    expect(g.snake[0]).toEqual({ x: (start.x ?? 0) + DIRS[dir][0], y: (start.y ?? 0) + DIRS[dir][1] });
    let moves = 1;
    while (step(g) === 'move') moves++;
    expect(moves).toBe((SIZE - 1) / 2);
    expect(g.cause).toBe('wall');
  });

  it('grows by exactly one for each bean', () => {
    const g = createGame('right');
    for (let n = 1; n <= 4; n++) {
      const head = g.snake[0];
      g.bean = { x: (head?.x ?? 0) + 1, y: head?.y ?? 0 };
      expect(step(g)).toBe('eat');
      expect(g.snake).toHaveLength(3 + n);
      expect(g.score).toBe(n);
    }
    g.bean = corner;
    step(g);
    expect(g.snake).toHaveLength(7);
  });

  it('dies on its own body', () => {
    const g = createGame('right');
    g.snake = [7, 6, 5, 4, 3].map((x) => ({ x, y: 7 }));
    g.bean = corner;
    for (const dir of ['down', 'left', 'up'] as const) {
      turn(g, dir);
      step(g);
    }
    expect(g.cause).toBe('self');
  });

  it('never reverses, even with two quick turns', () => {
    const g = createGame('right');
    expect(turn(g, 'left')).toBe(false);
    expect(turn(g, 'down')).toBe(true);
    expect(turn(g, 'up')).toBe(false);
    expect(turn(g, 'left')).toBe(true);
    expect(g.queue).toEqual(['down', 'left']);
  });

  it('never drops a bean on the snake', () => {
    for (let i = 0; i < 300; i++) {
      const g = createGame();
      expect(g.snake).not.toContainEqual(g.bean);
    }
  });
});
