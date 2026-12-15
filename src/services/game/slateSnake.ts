export type Direction = 'up' | 'down' | 'left' | 'right';

export interface GridPoint {
  x: number;
  y: number;
}

export type SnakeGameStatus = 'idle' | 'playing' | 'paused' | 'gameover';

export interface SnakeGameState {
  gridSize: number;
  snake: GridPoint[];
  direction: Direction;
  queuedDirections: Direction[];
  food: GridPoint | null;
  score: number;
  status: SnakeGameStatus;
}

export interface KonamiTrackerState {
  history: Direction[];
  lastAt: number;
}

export const SNAKE_GRID_SIZE = 15;

export const KONAMI_DIRECTIONS: readonly Direction[] = [
  'up',
  'up',
  'down',
  'down',
  'left',
  'right',
  'left',
  'right',
];

export const KONAMI_STEP_TIMEOUT_MS = 4000;

const MAX_QUEUED_DIRECTIONS = 2;

const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const DIRECTION_DELTA: Record<Direction, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return OPPOSITE_DIRECTION[a] === b;
}

export function spawnFood(
  snake: readonly GridPoint[],
  gridSize: number,
  rng: () => number = Math.random,
): GridPoint | null {
  const occupied = new Set<string>();
  for (const seg of snake) {
    occupied.add(`${seg.x},${seg.y}`);
  }

  const freeCells: GridPoint[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (!occupied.has(`${x},${y}`)) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) return null;
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  const idx = Math.floor(clamped * freeCells.length);
  return freeCells[idx];
}

export function createInitialSnakeState(
  gridSize = SNAKE_GRID_SIZE,
  rng: () => number = Math.random,
): SnakeGameState {
  const safeSize = Math.max(5, Math.floor(gridSize));
  const mid = Math.floor(safeSize / 2);
  const snake: GridPoint[] = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];

  return {
    gridSize: safeSize,
    snake,
    direction: 'right',
    queuedDirections: [],
    food: spawnFood(snake, safeSize, rng),
    score: 0,
    status: 'idle',
  };
}

export function queueSnakeDirection(
  state: SnakeGameState,
  nextDir: Direction,
): SnakeGameState {
  if (state.queuedDirections.length >= MAX_QUEUED_DIRECTIONS) {
    return state;
  }

  const referenceDir =
    state.queuedDirections.length > 0
      ? state.queuedDirections[state.queuedDirections.length - 1]
      : state.direction;

  if (nextDir === referenceDir || isOppositeDirection(referenceDir, nextDir)) {
    return state;
  }

  return {
    ...state,
    queuedDirections: [...state.queuedDirections, nextDir],
  };
}

export function getSnakeTickMs(score: number): number {
  const safeScore = Math.max(0, Math.floor(score));
  return Math.max(95, 165 - safeScore * 3);
}

export function stepSnakeGame(
  state: SnakeGameState,
  rng: () => number = Math.random,
): { state: SnakeGameState; ateFood: boolean; crashed: boolean; won: boolean } {
  if (state.status !== 'playing') {
    return { state, ateFood: false, crashed: false, won: false };
  }

  const [queuedNext, ...remainingQueue] = state.queuedDirections;
  const activeDirection = queuedNext ?? state.direction;
  const delta = DIRECTION_DELTA[activeDirection];
  const head = state.snake[0];
  const nextHead: GridPoint = { x: head.x + delta.x, y: head.y + delta.y };

  if (
    nextHead.x < 0 ||
    nextHead.y < 0 ||
    nextHead.x >= state.gridSize ||
    nextHead.y >= state.gridSize
  ) {
    return {
      state: {
        ...state,
        direction: activeDirection,
        queuedDirections: remainingQueue,
        status: 'gameover',
      },
      ateFood: false,
      crashed: true,
      won: false,
    };
  }

  const ateFood =
    state.food !== null &&
    nextHead.x === state.food.x &&
    nextHead.y === state.food.y;

  const collisionBody = ateFood ? state.snake : state.snake.slice(0, -1);
  const hitSelf = collisionBody.some(
    (seg) => seg.x === nextHead.x && seg.y === nextHead.y,
  );

  if (hitSelf) {
    return {
      state: {
        ...state,
        direction: activeDirection,
        queuedDirections: remainingQueue,
        status: 'gameover',
      },
      ateFood: false,
      crashed: true,
      won: false,
    };
  }

  const nextSnake = ateFood
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];

  if (ateFood) {
    const nextScore = state.score + 1;
    const nextFood = spawnFood(nextSnake, state.gridSize, rng);
    const won = nextFood === null;
    return {
      state: {
        ...state,
        snake: nextSnake,
        direction: activeDirection,
        queuedDirections: remainingQueue,
        food: nextFood,
        score: nextScore,
        status: won ? 'gameover' : 'playing',
      },
      ateFood: true,
      crashed: false,
      won,
    };
  }

  return {
    state: {
      ...state,
      snake: nextSnake,
      direction: activeDirection,
      queuedDirections: remainingQueue,
    },
    ateFood: false,
    crashed: false,
    won: false,
  };
}

export function createKonamiTracker(): KonamiTrackerState {
  return { history: [], lastAt: 0 };
}

export function recordKonamiDirection(
  tracker: KonamiTrackerState,
  dir: Direction,
  now: number,
  timeoutMs = KONAMI_STEP_TIMEOUT_MS,
): { next: KonamiTrackerState; triggered: boolean } {
  const timedOut =
    tracker.history.length > 0 && now - tracker.lastAt > timeoutMs;
  const base = timedOut ? [] : tracker.history;
  const nextHistory = [...base, dir].slice(-KONAMI_DIRECTIONS.length);

  const matched =
    nextHistory.length === KONAMI_DIRECTIONS.length &&
    nextHistory.every((step, idx) => step === KONAMI_DIRECTIONS[idx]);

  if (matched) {
    return { next: createKonamiTracker(), triggered: true };
  }

  return {
    next: { history: nextHistory, lastAt: now },
    triggered: false,
  };
}
