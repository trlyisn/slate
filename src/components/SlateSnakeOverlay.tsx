import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { AuroraBackground } from '@/components/AuroraBackground';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import {
  createInitialSnakeState,
  createKonamiTracker,
  type Direction,
  getSnakeTickMs,
  queueSnakeDirection,
  recordKonamiDirection,
  SNAKE_GRID_SIZE,
  type SnakeGameState,
  stepSnakeGame,
} from '@/services/game/slateSnake';
import { useSnakeStore } from '@/store/useSnakeStore';
import {
  colors,
  radii,
  spacing,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface SlateSnakeOverlayProps {
  visible: boolean;
  onSecretUnlock: () => void;
}

const EYE_OFFSETS: Record<Direction, readonly [{ x: number; y: number }, { x: number; y: number }]> = {
  right: [
    { x: 0.66, y: 0.28 },
    { x: 0.66, y: 0.72 },
  ],
  left: [
    { x: 0.34, y: 0.28 },
    { x: 0.34, y: 0.72 },
  ],
  up: [
    { x: 0.28, y: 0.34 },
    { x: 0.72, y: 0.34 },
  ],
  down: [
    { x: 0.28, y: 0.66 },
    { x: 0.72, y: 0.66 },
  ],
};

// Single root overlay instance; kept outside component state so rapid swipes never drop a step.
let activeKonamiTracker = createKonamiTracker();

export function SlateSnakeOverlay({
  visible,
  onSecretUnlock,
}: SlateSnakeOverlayProps) {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const reduceMotion = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const bestScore = useSnakeStore((s) => s.bestScore);
  const recordRun = useSnakeStore((s) => s.recordRun);

  const [game, setGame] = useState<SnakeGameState>(() =>
    createInitialSnakeState(SNAKE_GRID_SIZE),
  );
  const [newBestRun, setNewBestRun] = useState(false);
  const [wonRun, setWonRun] = useState(false);

  const gameRef = useRef<SnakeGameState>(game);
  const foodScale = useSharedValue(1);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    activeKonamiTracker = createKonamiTracker();
  }, [visible]);

  useEffect(() => {
    if (visible && !reduceMotion) {
      foodScale.set(
        withRepeat(
          withSequence(
            withTiming(1.16, { duration: 750 }),
            withTiming(0.92, { duration: 750 }),
          ),
          -1,
          true,
        ),
      );
    } else {
      cancelAnimation(foodScale);
      foodScale.set(1);
    }
    return () => {
      cancelAnimation(foodScale);
    };
  }, [visible, reduceMotion, foodScale]);

  // Auto-pause if app leaves foreground while playing
  useEffect(() => {
    if (!visible) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        setGame((prev) =>
          prev.status === 'playing' ? { ...prev, status: 'paused' } : prev,
        );
      }
    });
    return () => sub.remove();
  }, [visible]);

  const tickMs = getSnakeTickMs(game.score);

  useEffect(() => {
    if (!visible || game.status !== 'playing') return;

    const timer = setInterval(() => {
      const current = gameRef.current;
      if (current.status !== 'playing') return;

      const result = stepSnakeGame(current);
      gameRef.current = result.state;
      setGame(result.state);

      if (result.ateFood) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }

      if (result.won) {
        const isBest = recordRun(result.state.score);
        setNewBestRun(isBest);
        setWonRun(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {},
        );
      } else if (result.crashed) {
        const isBest = recordRun(result.state.score);
        setNewBestRun(isBest);
        setWonRun(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {},
        );
      }
    }, tickMs);

    return () => clearInterval(timer);
  }, [visible, game.status, tickMs, recordRun]);

  const handleDirectionInput = useCallback(
    (dir: Direction) => {
      const result = recordKonamiDirection(activeKonamiTracker, dir, Date.now());
      activeKonamiTracker = result.next;

      if (result.triggered) {
        setGame((prev) =>
          prev.status === 'playing' ? { ...prev, status: 'paused' } : prev,
        );
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {},
        );
        onSecretUnlock();
        return;
      }

      setGame((prev) =>
        prev.status === 'playing' ? queueSnakeDirection(prev, dir) : prev,
      );
    },
    [onSecretUnlock],
  );

  const handleStartOrResume = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setGame((prev) => {
      if (prev.status === 'paused') {
        return { ...prev, status: 'playing' };
      }
      if (prev.status === 'idle') {
        return { ...prev, status: 'playing' };
      }
      if (prev.status === 'gameover') {
        setNewBestRun(false);
        setWonRun(false);
        return { ...createInitialSnakeState(SNAKE_GRID_SIZE), status: 'playing' };
      }
      return prev;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setGame((prev) => {
      if (prev.status === 'playing') return { ...prev, status: 'paused' };
      if (prev.status === 'paused' || prev.status === 'idle') {
        return { ...prev, status: 'playing' };
      }
      return prev;
    });
  }, []);

  const handleRestart = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setNewBestRun(false);
    setWonRun(false);
    const next: SnakeGameState = {
      ...createInitialSnakeState(SNAKE_GRID_SIZE),
      status: 'playing',
    };
    gameRef.current = next;
    setGame(next);
  }, []);

  const handleDpadPress = useCallback(
    (dir: Direction) => {
      Haptics.selectionAsync().catch(() => {});
      handleDirectionInput(dir);
    },
    [handleDirectionInput],
  );

  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(14)
        .onEnd((e) => {
          const absX = Math.abs(e.translationX);
          const absY = Math.abs(e.translationY);
          if (Math.max(absX, absY) < 14) return;
          const dir: Direction =
            absX >= absY
              ? e.translationX > 0
                ? 'right'
                : 'left'
              : e.translationY > 0
                ? 'down'
                : 'up';
          scheduleOnRN(handleDirectionInput, dir);
        }),
    [handleDirectionInput],
  );

  const foodAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: foodScale.get() }],
  }));

  const gridDots = useMemo(() => {
    const pts: { key: string; cx: number; cy: number }[] = [];
    for (let y = 0; y < SNAKE_GRID_SIZE; y++) {
      for (let x = 0; x < SNAKE_GRID_SIZE; x++) {
        pts.push({ key: `${x}_${y}`, cx: x + 0.5, cy: y + 0.5 });
      }
    }
    return pts;
  }, []);

  if (!visible) return null;

  const padTop = Math.max(insets.top, isLandscape ? 10 : 14);
  const padBottom = Math.max(insets.bottom, isLandscape ? 10 : 16);
  const padLeft = Math.max(insets.left, 16);
  const padRight = Math.max(insets.right, 16);

  const innerW = Math.max(240, width - padLeft - padRight);
  const innerH = Math.max(260, height - padTop - padBottom);

  const boardSize = isLandscape
    ? Math.max(210, Math.min(innerH - 12, Math.floor(innerW * 0.56), 420))
    : Math.max(240, Math.min(innerW - 4, innerH - 300, 390));

  const cellSize = boardSize / game.gridSize;
  const dpadBtnSize = isLandscape
    ? Math.max(46, Math.min(54, Math.floor((innerH - 150) / 3)))
    : 56;
  const eyeOffsets = EYE_OFFSETS[game.direction];
  const foodColor = accent.focusGradient[1];

  const headerNode = (
    <View style={[styles.header, isLandscape && styles.headerLandscape]}>
      <View style={styles.brandRow}>
        <Text style={styles.brand}>Slate</Text>
        <View style={[styles.brandDot, { backgroundColor: accent.color }]} />
      </View>
      <View style={styles.statsRow}>
        <LiquidGlassSurface
          variant="regular"
          borderRadius={radii.pill}
          borderColor={accent.borderSubtle}
          style={styles.statPill}
        >
          <Text style={styles.statLabel}>SCORE</Text>
          <Text style={styles.statValue}>{game.score}</Text>
        </LiquidGlassSurface>
        <LiquidGlassSurface
          variant="regular"
          borderRadius={radii.pill}
          borderColor={accent.borderSubtle}
          style={styles.statPill}
        >
          <Text style={styles.statLabel}>BEST</Text>
          <Text style={[styles.statValue, { color: accent.color }]}>
            {bestScore}
          </Text>
        </LiquidGlassSurface>
      </View>
    </View>
  );

  const dpadNode = (
    <View style={styles.controlsWrap}>
      <View style={styles.dpadRow}>
        <Pressable
          onPress={handleTogglePause}
          style={({ pressed }) => [styles.auxBtnWrap, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={game.status === 'playing' ? 'Pause' : 'Play'}
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={22}
            borderColor={accent.borderSubtle}
            style={styles.auxBtn}
          >
            <Ionicons
              name={game.status === 'playing' ? 'pause' : 'play'}
              size={18}
              color={colors.textSecondary}
            />
          </LiquidGlassSurface>
        </Pressable>

        <Pressable
          onPress={() => handleDpadPress('up')}
          style={({ pressed }) => [
            { width: dpadBtnSize, height: dpadBtnSize },
            pressed && styles.keyPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Up"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={radii.lg}
            borderColor={colors.glassSpecularBorder}
            style={styles.dpadBtn}
          >
            <Ionicons name="chevron-up" size={26} color={colors.textPrimary} />
          </LiquidGlassSurface>
        </Pressable>

        <Pressable
          onPress={handleRestart}
          style={({ pressed }) => [styles.auxBtnWrap, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Restart"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={22}
            borderColor={accent.borderSubtle}
            style={styles.auxBtn}
          >
            <Ionicons name="refresh" size={18} color={colors.textSecondary} />
          </LiquidGlassSurface>
        </Pressable>
      </View>

      <View style={styles.dpadMiddleRow}>
        <Pressable
          onPress={() => handleDpadPress('left')}
          style={({ pressed }) => [
            { width: dpadBtnSize, height: dpadBtnSize },
            pressed && styles.keyPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Left"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={radii.lg}
            borderColor={colors.glassSpecularBorder}
            style={styles.dpadBtn}
          >
            <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
          </LiquidGlassSurface>
        </Pressable>

        <View
          style={[
            styles.dpadCenterSpacer,
            { width: dpadBtnSize * 0.72, height: dpadBtnSize },
          ]}
        >
          <View style={[styles.centerDot, { backgroundColor: accent.borderStrong }]} />
        </View>

        <Pressable
          onPress={() => handleDpadPress('right')}
          style={({ pressed }) => [
            { width: dpadBtnSize, height: dpadBtnSize },
            pressed && styles.keyPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Right"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={radii.lg}
            borderColor={colors.glassSpecularBorder}
            style={styles.dpadBtn}
          >
            <Ionicons name="chevron-forward" size={26} color={colors.textPrimary} />
          </LiquidGlassSurface>
        </Pressable>
      </View>

      <View style={styles.dpadBottomRow}>
        <Pressable
          onPress={() => handleDpadPress('down')}
          style={({ pressed }) => [
            { width: dpadBtnSize, height: dpadBtnSize },
            pressed && styles.keyPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Down"
        >
          <LiquidGlassSurface
            variant="regular"
            borderRadius={radii.lg}
            borderColor={colors.glassSpecularBorder}
            style={styles.dpadBtn}
          >
            <Ionicons name="chevron-down" size={26} color={colors.textPrimary} />
          </LiquidGlassSurface>
        </Pressable>
      </View>
    </View>
  );

  const boardNode = (
    <GestureDetector gesture={swipeGesture}>
      <View
        style={[
          styles.boardFrame,
          {
            width: boardSize,
            height: boardSize,
            borderColor: 'rgba(255, 255, 255, 0.12)',
          },
        ]}
      >
        <Svg
          width={boardSize}
          height={boardSize}
          viewBox={`0 0 ${game.gridSize} ${game.gridSize}`}
          style={StyleSheet.absoluteFill}
        >
          {gridDots.map((dot) => (
            <Circle
              key={dot.key}
              cx={dot.cx}
              cy={dot.cy}
              r={0.055}
              fill="rgba(255, 255, 255, 0.11)"
            />
          ))}
        </Svg>

        {game.food ? (
          <Animated.View
            style={[
              styles.foodWrap,
              {
                left: game.food.x * cellSize,
                top: game.food.y * cellSize,
                width: cellSize,
                height: cellSize,
              },
              foodAnimatedStyle,
            ]}
          >
            <View
              style={[
                styles.foodHalo,
                {
                  width: cellSize * 0.92,
                  height: cellSize * 0.92,
                  borderRadius: cellSize * 0.46,
                  backgroundColor: foodColor,
                },
              ]}
            />
            <View
              style={[
                styles.foodCore,
                {
                  width: cellSize * 0.56,
                  height: cellSize * 0.56,
                  borderRadius: cellSize * 0.28,
                  backgroundColor: foodColor,
                },
              ]}
            />
          </Animated.View>
        ) : null}

        {game.snake.map((seg, idx) => {
          const isHead = idx === 0;
          const progress =
            game.snake.length <= 1 ? 0 : idx / (game.snake.length - 1);
          const opacity = isHead ? 1 : Math.max(0.38, 1 - progress * 0.62);
          const inset = isHead ? cellSize * 0.06 : cellSize * 0.1;
          const segSize = cellSize - inset * 2;
          const radius = isHead ? segSize * 0.34 : segSize * 0.28;

          return (
            <View
              key={`${idx}_${seg.x}_${seg.y}`}
              style={[
                styles.snakeSeg,
                {
                  left: seg.x * cellSize + inset,
                  top: seg.y * cellSize + inset,
                  width: segSize,
                  height: segSize,
                  borderRadius: radius,
                  backgroundColor: accent.color,
                  opacity,
                },
                isHead && {
                  shadowColor: accent.color,
                  shadowOpacity: 0.75,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 0 },
                },
              ]}
            >
              {isHead
                ? eyeOffsets.map((eye, eyeIdx) => (
                    <View
                      key={eyeIdx}
                      style={[
                        styles.eye,
                        {
                          width: Math.max(3, segSize * 0.18),
                          height: Math.max(3, segSize * 0.18),
                          borderRadius: Math.max(2, segSize * 0.09),
                          left: eye.x * segSize - Math.max(1.5, segSize * 0.09),
                          top: eye.y * segSize - Math.max(1.5, segSize * 0.09),
                        },
                      ]}
                    />
                  ))
                : null}
            </View>
          );
        })}

        {game.status !== 'playing' ? (
          <View style={styles.boardOverlay}>
            <LiquidGlassSurface
              variant="regular"
              borderRadius={radii.xl}
              borderColor={accent.borderSubtle}
              style={styles.overlayCard}
            >
              {game.status === 'idle' ? (
                <>
                  <Text style={styles.overlayTitle}>Slate</Text>
                  <Text style={styles.overlaySub}>
                    Swipe or use arrows to glide
                  </Text>
                  <Pressable
                    onPress={handleStartOrResume}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: accent.color },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Play"
                  >
                    <Text style={[styles.primaryBtnText, { color: accent.onAccent }]}>
                      Play
                    </Text>
                  </Pressable>
                </>
              ) : game.status === 'paused' ? (
                <>
                  <Text style={styles.overlayTitle}>Paused</Text>
                  <Text style={styles.overlaySub}>Score {game.score}</Text>
                  <View style={styles.overlayBtns}>
                    <Pressable
                      onPress={handleStartOrResume}
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        { backgroundColor: accent.color },
                        pressed && styles.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Resume"
                    >
                      <Text
                        style={[styles.primaryBtnText, { color: accent.onAccent }]}
                      >
                        Resume
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleRestart}
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        { borderColor: accent.borderStrong },
                        pressed && styles.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Restart"
                    >
                      <Text style={styles.secondaryBtnText}>Restart</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.overlayTitle}>
                    {wonRun ? 'Perfect Board!' : 'Game Over'}
                  </Text>
                  <Text style={styles.overlayScore}>{game.score}</Text>
                  {newBestRun ? (
                    <View
                      style={[
                        styles.bestBadge,
                        {
                          backgroundColor: accent.tintStrong,
                          borderColor: accent.borderStrong,
                        },
                      ]}
                    >
                      <Text style={[styles.bestBadgeText, { color: accent.color }]}>
                        New Best!
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.overlaySub}>Best {bestScore}</Text>
                  )}
                  <Pressable
                    onPress={handleStartOrResume}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: accent.color },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Play Again"
                  >
                    <Text style={[styles.primaryBtnText, { color: accent.onAccent }]}>
                      Play Again
                    </Text>
                  </Pressable>
                </>
              )}
            </LiquidGlassSurface>
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );

  return (
    <View
      pointerEvents="auto"
      style={[
        styles.container,
        {
          paddingTop: padTop,
          paddingBottom: padBottom,
          paddingLeft: padLeft,
          paddingRight: padRight,
        },
      ]}
    >
      <AuroraBackground />
      {isLandscape ? (
        <View style={styles.landscapeBody}>
          <View style={styles.landscapeBoardCol}>{boardNode}</View>
          <View style={styles.landscapeSideCol}>
            {headerNode}
            {dpadNode}
          </View>
        </View>
      ) : (
        <View style={styles.portraitBody}>
          {headerNode}
          <View style={styles.boardCenter}>{boardNode}</View>
          {dpadNode}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    zIndex: 9998,
  },
  portraitBody: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  landscapeBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    gap: spacing.lg,
  },
  landscapeBoardCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  landscapeSideCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
  },
  headerLandscape: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brand: {
    color: colors.textPrimary,
    ...typography.title1,
    fontWeight: '800',
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: spacing.md,
  },
  statLabel: {
    color: colors.textTertiary,
    ...typography.caption2,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  statValue: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '700',
    ...tabularNums,
  },
  boardCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardFrame: {
    borderRadius: radii.xl,
    borderWidth: 1,
    backgroundColor: '#06080F',
    overflow: 'hidden',
  },
  foodWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodHalo: {
    position: 'absolute',
    opacity: 0.28,
  },
  foodCore: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  snakeSeg: {
    position: 'absolute',
  },
  eye: {
    position: 'absolute',
    backgroundColor: '#05050A',
  },
  boardOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  overlayCard: {
    width: '100%',
    maxWidth: 250,
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  overlayTitle: {
    color: colors.textPrimary,
    ...typography.title2,
    fontWeight: '700',
  },
  overlayScore: {
    color: colors.textPrimary,
    fontSize: 36,
    fontWeight: '800',
    ...tabularNums,
  },
  overlaySub: {
    color: colors.textSecondary,
    ...typography.footnote,
    textAlign: 'center',
  },
  bestBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bestBadgeText: {
    ...typography.caption1,
    fontWeight: '700',
  },
  overlayBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryBtn: {
    marginTop: spacing.xs,
    height: 42,
    minWidth: 108,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    ...typography.subhead,
    fontWeight: '700',
  },
  secondaryBtn: {
    marginTop: spacing.xs,
    height: 42,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '600',
  },
  controlsWrap: {
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingBottom: spacing.xs,
  },
  dpadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  dpadMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dpadBottomRow: {
    alignItems: 'center',
  },
  dpadBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadCenterSpacer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  auxBtnWrap: {
    width: 44,
    height: 44,
  },
  auxBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
  keyPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.94 }],
  },
});
