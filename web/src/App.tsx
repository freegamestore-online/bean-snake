import { GameAuth, GameShell, GameTopbar, useGameSounds } from '@freegamestore/games';
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { toward, useControls } from './hooks/useControls';
import { type Dir, SIZE } from './lib/engine';
import { Runner, type View } from './lib/runner';
import { text } from './lib/text';

const PAD: { dir: Dir; place: string; arrow: string }[] = [
  { dir: 'up', place: 'col-start-2 row-start-1', arrow: 'M5 15l7-7 7 7' },
  { dir: 'left', place: 'col-start-1 row-start-2', arrow: 'M15 5l-7 7 7 7' },
  { dir: 'right', place: 'col-start-3 row-start-2', arrow: 'M9 5l7 7-7 7' },
  { dir: 'down', place: 'col-start-2 row-start-3', arrow: 'M5 9l7 7 7-7' },
];

/** Sounds need GameShell's context, so this child hooks them up. */
function Sounds({ runner }: { runner: Runner }) {
  const sounds = useGameSounds();
  useEffect(() => {
    runner.onCue = (cue) => {
      if (cue === 'eat') sounds.playScore();
      else if (cue === 'win') sounds.playLevelUp();
      else sounds.playGameOver();
    };
  });
  return null;
}

function Card({ view, runner }: { view: View; runner: Runner }) {
  const { mode, ending, record, score, level } = view;
  if (mode === 'play') return null;
  const title = mode === 'ready' ? text.ready : mode === 'pause' ? text.paused : text[ending ?? 'wall'];
  const line =
    mode === 'ready' ? text.hint : mode === 'pause' ? text.resume : (record ? text.record : '') + text.ate(score);
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/50">
      <div className="w-[min(280px,90%)] rounded-2xl bg-panel p-4 text-center [@media(orientation:landscape)_and_(max-height:520px)]:p-3">
        <h2 className="font-display text-2xl leading-tight font-extrabold">{title}</h2>
        <p className="mt-1 mb-3 text-sm">{line}</p>
        {mode !== 'pause' && (
          <fieldset aria-label={text.speed} className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl bg-line p-1">
            {text.levels.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={i === level}
                onClick={() => runner.setLevel(i)}
                className="h-11 rounded-lg text-sm font-bold aria-pressed:bg-key aria-pressed:text-key-ink"
              >
                {name}
              </button>
            ))}
          </fieldset>
        )}
        <button
          type="button"
          onClick={() => runner.begin()}
          className="h-12 w-full rounded-xl bg-bean text-lg font-extrabold text-bean-ink"
        >
          {mode === 'ready' ? text.start : mode === 'pause' ? text.go : text.again}
        </button>
      </div>
    </div>
  );
}

function Pad({ runner }: { runner: Runner }) {
  const [held, setHeld] = useState<Dir | null>(null);
  const heldRef = useRef<Dir | null>(null);
  const hold = (dir: Dir | null) => {
    heldRef.current = dir;
    setHeld(dir);
  };
  // The whole pad is one control: slide a thumb across it to turn without lifting.
  const press = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - box.x - box.width / 2;
    const dy = e.clientY - box.y - box.height / 2;
    if (Math.hypot(dx, dy) < box.width * 0.1) return;
    const dir = toward(dx, dy);
    if (dir === heldRef.current) return;
    hold(dir);
    runner.steer(dir);
  };
  return (
    <fieldset
      aria-label={text.pad}
      onPointerDown={(e) => {
        e.stopPropagation();
        hold(null);
        e.currentTarget.setPointerCapture?.(e.pointerId);
        press(e);
      }}
      onPointerMove={(e) => heldRef.current && press(e)}
      onPointerUp={() => hold(null)}
      onPointerCancel={() => hold(null)}
      className="grid aspect-square w-[min(216px,30svh)] shrink-0 grid-cols-3 grid-rows-3 rounded-full bg-line p-1.5 [@media(hover:hover)_and_(pointer:fine)_and_(min-width:700px)]:hidden [@media(orientation:landscape)_and_(max-height:520px)]:w-[148px]"
    >
      {PAD.map(({ dir, place, arrow }) => (
        <button
          key={dir}
          type="button"
          aria-label={text[dir]}
          onClick={(e) => e.detail === 0 && runner.steer(dir)} // keyboard and screen readers; pointers use the pad
          className={`${place} rounded-xl p-[22%] ${held === dir ? 'bg-bean text-bean-ink' : 'bg-key text-key-ink'}`}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-full fill-none stroke-current stroke-[2.4] [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <path d={arrow} />
          </svg>
        </button>
      ))}
    </fieldset>
  );
}

/** Keeps the board square, whole pixels per cell, and as large as its space allows. */
function useBoard(runner: Runner, space: RefObject<HTMLDivElement | null>, canvas: RefObject<HTMLCanvasElement | null>) {
  const [side, setSide] = useState(0);
  useEffect(() => {
    const box = space.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() =>
      setSide(Math.floor(Math.min(box.clientWidth, box.clientHeight, 720) / SIZE) * SIZE),
    );
    watch.observe(box);
    return () => watch.disconnect();
  }, [space]);
  useEffect(() => (canvas.current ? runner.mount(canvas.current) : undefined), [runner, canvas]);
  useEffect(() => {
    if (canvas.current && side) runner.resize(canvas.current, side);
  }, [runner, canvas, side]);
  return side;
}

export default function App() {
  const [runner] = useState(() => new Runner());
  const [view, setView] = useState(() => runner.view());
  const area = useRef<HTMLDivElement>(null);
  const space = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const side = useBoard(runner, space, canvas);
  const swipe = useControls(runner, area);
  useEffect(() => {
    runner.onChange = setView;
  }, [runner]);

  return (
    <GameShell
      topbar={
        <GameTopbar
          title="Bean Snake"
          stats={[
            { label: text.score, value: view.score, accent: true },
            { label: text.best, value: view.best },
          ]}
          rules={
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {text.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          }
          onPlayPause={() => runner.toggle()}
          paused={view.mode !== 'play'}
          actions={<GameAuth />}
        />
      }
    >
      <Sounds runner={runner} />
      <div
        ref={area}
        {...swipe}
        className="flex h-full touch-none flex-col items-center gap-3 py-3 pr-[max(12px,env(safe-area-inset-right))] pl-[max(12px,env(safe-area-inset-left))] [@media(orientation:landscape)_and_(max-height:520px)]:flex-row [@media(orientation:landscape)_and_(max-height:520px)]:py-2"
      >
        <div ref={space} className="grid min-h-0 w-full min-w-0 flex-1 place-items-center self-stretch overflow-hidden">
          {/* dynamic: the board is as large as the screen allows */}
          <div className="relative overflow-hidden rounded-xl" style={{ width: side, height: side }}>
            <canvas ref={canvas} role="img" aria-label={text.board} className="block size-full" />
            <Card view={view} runner={runner} />
          </div>
        </div>
        <Pad runner={runner} />
        <p className="hidden text-sm [@media(hover:hover)_and_(pointer:fine)_and_(min-width:700px)]:block [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
          {text.keys}
        </p>
      </div>
    </GameShell>
  );
}
