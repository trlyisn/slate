import {
  createInitialSnakeState,
  createKonamiTracker,
  type Direction,
  getSnakeTickMs,
  isOppositeDirection,
  KONAMI_DIRECTIONS,
  KONAMI_STEP_TIMEOUT_MS,
  queueSnakeDirection,
  recordKonamiDirection,
  type SnakeGameState,
  SNAKE_GRID_SIZE,
  spawnFood,
  stepSnakeGame,
} from '../slateSnake';

describe('slateSnake engine', () => {
  it('creates a valid centered initial state with food off the snake', () => {
    const state = createInitialSnakeState(SNAKE_GRID_SIZE, () => 0);
    expect(state.gridSize).toBe(15);
    expect(state.status).toBe('idle');
    expect(state.score).toBe(0);
    expect(state.direction).toBe('right');
    expect(state.snake).toEqual([
      { x: 7, y: 7 },
      { x: 6, y: 7 },
      { x: 5, y: 7 },
    ]);
    expect(state.food).not.toBeNull();
    expect(
      state.snake.some((s) => s.x === state.food?.x && s.y === state.food?.y),
    ).toBe(false);
  });

  it('rejects opposite and duplicate turns and buffers up to 2 turns', () => {
    const initial = createInitialSnakeState(15, () => 0);
    expect(isOppositeDirection('left', 'right')).toBe(true);
    expect(isOppositeDirection('up', 'left')).toBe(false);

    // Opposite of initial 'right' is rejected
    expect(queueSnakeDirection(initial, 'left').queuedDirections).toEqual([]);
    // Duplicate 'right' is rejected
    expect(queueSnakeDirection(initial, 'right').queuedDirections).toEqual([]);

    // Valid quick 2-turn combo: up then left (left is valid relative to queued 'up')
    const q1 = queueSnakeDirection(initial, 'up');
    expect(q1.queuedDirections).toEqual(['up']);
    const q2 = queueSnakeDirection(q1, 'left');
    expect(q2.queuedDirections).toEqual(['up', 'left']);
    // Third turn exceeds buffer cap
    const q3 = queueSnakeDirection(q2, 'down');
    expect(q3.queuedDirections).toEqual(['up', 'left']);

    // Playing executes buffered turns one per tick
    const playing: SnakeGameState = { ...q2, status: 'playing' };
    const t1 = stepSnakeGame(playing, () => 0);
    expect(t1.state.direction).toBe('up');
    expect(t1.state.snake[0]).toEqual({ x: 7, y: 6 });
    const t2 = stepSnakeGame(t1.state, () => 0);
    expect(t2.state.direction).toBe('left');
    expect(t2.state.snake[0]).toEqual({ x: 6, y: 6 });
  });

  it('eats food, grows, increments score, and ramps speed down to floor', () => {
    const state: SnakeGameState = {
      gridSize: 10,
      snake: [
        { x: 4, y: 4 },
        { x: 3, y: 4 },
        { x: 2, y: 4 },
      ],
      direction: 'right',
      queuedDirections: [],
      food: { x: 5, y: 4 },
      score: 0,
      status: 'playing',
    };

    const res = stepSnakeGame(state, () => 0);
    expect(res.ateFood).toBe(true);
    expect(res.crashed).toBe(false);
    expect(res.won).toBe(false);
    expect(res.state.score).toBe(1);
    expect(res.state.snake).toHaveLength(4);
    expect(res.state.snake[0]).toEqual({ x: 5, y: 4 });
    expect(res.state.food).not.toEqual({ x: 5, y: 4 });

    expect(getSnakeTickMs(0)).toBe(165);
    expect(getSnakeTickMs(10)).toBe(135);
    expect(getSnakeTickMs(100)).toBe(95);
  });

  it('allows moving onto the vacating tail cell when not growing', () => {
    const state: SnakeGameState = {
      gridSize: 6,
      snake: [
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 3, y: 3 },
        { x: 2, y: 3 },
      ],
      direction: 'left',
      queuedDirections: ['down'],
      food: { x: 0, y: 0 },
      score: 1,
      status: 'playing',
    };
    const res = stepSnakeGame(state, () => 0);
    expect(res.crashed).toBe(false);
    expect(res.state.status).toBe('playing');
    expect(res.state.snake[0]).toEqual({ x: 2, y: 3 });
  });

  it('detects wall collisions and self collisions', () => {
    const wallState: SnakeGameState = {
      gridSize: 5,
      snake: [
        { x: 4, y: 2 },
        { x: 3, y: 2 },
      ],
      direction: 'right',
      queuedDirections: [],
      food: { x: 0, y: 0 },
      score: 0,
      status: 'playing',
    };
    const wallRes = stepSnakeGame(wallState);
    expect(wallRes.crashed).toBe(true);
    expect(wallRes.state.status).toBe('gameover');

    const selfState: SnakeGameState = {
      gridSize: 6,
      snake: [
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 3, y: 3 },
        { x: 2, y: 3 },
        { x: 1, y: 3 },
      ],
      direction: 'left',
      queuedDirections: ['down'],
      food: { x: 0, y: 0 },
      score: 2,
      status: 'playing',
    };
    const selfRes = stepSnakeGame(selfState);
    expect(selfRes.crashed).toBe(true);
    expect(selfRes.state.status).toBe('gameover');
  });

  it('detects full-board victory when no free cell remains for food', () => {
    const almostFull: SnakeGameState = {
      gridSize: 2,
      snake: [
        { x: 0, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
      direction: 'right',
      queuedDirections: [],
      food: { x: 1, y: 0 },
      score: 2,
      status: 'playing',
    };
    expect(spawnFood([{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 1, y: 1 }], 2)).toBeNull();
    const res = stepSnakeGame(almostFull);
    expect(res.ateFood).toBe(true);
    expect(res.won).toBe(true);
    expect(res.crashed).toBe(false);
    expect(res.state.status).toBe('gameover');
    expect(res.state.food).toBeNull();
  });

  it('does not mutate state when idle or paused', () => {
    const idle = createInitialSnakeState(10, () => 0);
    expect(stepSnakeGame(idle).state).toBe(idle);
    const paused: SnakeGameState = { ...idle, status: 'paused' };
    expect(stepSnakeGame(paused).state).toBe(paused);
  });
});

describe('Konami direction tracker', () => {
  function feedAll(dirs: readonly Direction[], start = 1000, gap = 250) {
    let tracker = createKonamiTracker();
    let triggeredAt = -1;
    dirs.forEach((dir, idx) => {
      const res = recordKonamiDirection(tracker, dir, start + idx * gap);
      tracker = res.next;
      if (res.triggered && triggeredAt === -1) triggeredAt = idx;
    });
    return { tracker, triggeredAt };
  }

  it('triggers on exact Konami direction sequence and resets afterwards', () => {
    const { tracker, triggeredAt } = feedAll(KONAMI_DIRECTIONS);
    expect(triggeredAt).toBe(KONAMI_DIRECTIONS.length - 1);
    expect(tracker.history).toEqual([]);
  });

  it('matches even with extra leading directions', () => {
    const { triggeredAt } = feedAll([
      'up',
      'left',
      ...KONAMI_DIRECTIONS,
    ]);
    expect(triggeredAt).toBe(KONAMI_DIRECTIONS.length + 1);
  });

  it('does not trigger on wrong sequence', () => {
    const { triggeredAt } = feedAll([
      'up',
      'up',
      'down',
      'down',
      'left',
      'right',
      'right',
      'left',
    ]);
    expect(triggeredAt).toBe(-1);
  });

  it('resets partial progress after step timeout', () => {
    let tracker = createKonamiTracker();
    tracker = recordKonamiDirection(tracker, 'up', 1000).next;
    tracker = recordKonamiDirection(tracker, 'up', 1200).next;
    // Wait longer than KONAMI_STEP_TIMEOUT_MS
    const afterTimeout = recordKonamiDirection(
      tracker,
      'down',
      1200 + KONAMI_STEP_TIMEOUT_MS + 1,
    );
    expect(afterTimeout.triggered).toBe(false);
    expect(afterTimeout.next.history).toEqual(['down']);
  });
});
