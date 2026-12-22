import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { MedicalIcon } from "@/components/MedicalIcons";
import { PositiveReaffirmationModal } from "@/components/PositiveReaffirmationModal";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { pickRandomReaffirmation } from "@/data/reaffirmations";
import { useResponsive } from "@/hooks/useResponsive";
import { logActivitySession } from "@/services/api";
import { triggerGentleHaptic, triggerSuccessHaptic } from "@/services/audio";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

const GRID_SIZE = 6;
const TILE_TYPES = [
  { id: 0, bg: "#E6F4F1", border: "#9AD2C7", accent: "#2A7B76", label: "Leaf" },
  { id: 1, bg: "#FDF1EE", border: "#F0B6A6", accent: "#E07A5F", label: "Lotus" },
  { id: 2, bg: "#EBF5FA", border: "#A3CFE3", accent: "#4B8FB0", label: "Droplet" },
  { id: 3, bg: "#FEF7E8", border: "#F2CF83", accent: "#D99B26", label: "Sun" },
  { id: 4, bg: "#F2EFFA", border: "#C4B9E6", accent: "#7F73B5", label: "Gem" },
];

function TileIcon({ type, size }: { type: number; size: number }) {
  const color = TILE_TYPES[type]?.accent || COLORS.sage;
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      {type === 0 && (
        <Path
          d="M22 6C13 6 7 10 7 17a6 6 0 0 0 6 6c6 0 9.5-6.5 9-17Z"
          fill={color}
          opacity={0.9}
        />
      )}
      {type === 1 && (
        <>
          <Path d="M14 5C10 10 10 17 14 22C18 17 18 10 14 5Z" fill={color} />
          <Path d="M7 10C7 16 10 20 14 22C12 16 10 12 7 10Z" fill={color} opacity={0.75} />
          <Path d="M21 10C21 16 18 20 14 22C16 16 18 12 21 10Z" fill={color} opacity={0.75} />
        </>
      )}
      {type === 2 && (
        <Path
          d="M14 4C14 4 7 12 7 17a7 7 0 0 0 14 0C21 12 14 4 14 4Z"
          fill={color}
        />
      )}
      {type === 3 && (
        <>
          <Circle cx={14} cy={14} r={6} fill={color} />
          <Path
            d="M14 3v3M14 22v3M3 14h3M22 14h3M6.2 6.2l2.1 2.1M19.7 19.7l2.1 2.1M6.2 21.8l2.1-2.1M19.7 8.3l2.1-2.1"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </>
      )}
      {type === 4 && (
        <Path d="M14 4L23 11L14 24L5 11Z" fill={color} />
      )}
    </Svg>
  );
}

function findMatches(board: number[][]): Set<string> {
  const matched = new Set<string>();
  // Horizontal
  for (let r = 0; r < GRID_SIZE; r += 1) {
    let run = 1;
    for (let c = 1; c < GRID_SIZE; c += 1) {
      if (board[r][c] === board[r][c - 1]) {
        run += 1;
      } else {
        if (run >= 3) {
          for (let k = c - run; k < c; k += 1) matched.add(`${r},${k}`);
        }
        run = 1;
      }
    }
    if (run >= 3) {
      for (let k = GRID_SIZE - run; k < GRID_SIZE; k += 1) matched.add(`${r},${k}`);
    }
  }
  // Vertical
  for (let c = 0; c < GRID_SIZE; c += 1) {
    let run = 1;
    for (let r = 1; r < GRID_SIZE; r += 1) {
      if (board[r][c] === board[r - 1][c]) {
        run += 1;
      } else {
        if (run >= 3) {
          for (let k = r - run; k < r; k += 1) matched.add(`${k},${c}`);
        }
        run = 1;
      }
    }
    if (run >= 3) {
      for (let k = GRID_SIZE - run; k < GRID_SIZE; k += 1) matched.add(`${k},${c}`);
    }
  }
  return matched;
}

function createCleanBoard(numTypes: number): number[][] {
  const board: number[][] = [];
  for (let r = 0; r < GRID_SIZE; r += 1) {
    const row: number[] = [];
    for (let c = 0; c < GRID_SIZE; c += 1) {
      let tile = Math.floor(Math.random() * numTypes);
      while (
        (c >= 2 && row[c - 1] === tile && row[c - 2] === tile) ||
        (r >= 2 && board[r - 1][c] === tile && board[r - 2][c] === tile)
      ) {
        tile = (tile + 1) % numTypes;
      }
      row.push(tile);
    }
    board.push(row);
  }
  return board;
}

function resolveCascade(initial: number[][], numTypes: number): { board: number[][]; points: number } {
  let current = initial.map((row) => [...row]);
  let totalPoints = 0;
  let multiplier = 1;

  while (true) {
    const matches = findMatches(current);
    if (matches.size === 0) break;
    totalPoints += matches.size * 10 * multiplier;
    multiplier += 1;

    for (const key of matches) {
      const [r, c] = key.split(",").map(Number);
      current[r][c] = -1;
    }

    // Drop down
    for (let c = 0; c < GRID_SIZE; c += 1) {
      const colVals: number[] = [];
      for (let r = GRID_SIZE - 1; r >= 0; r -= 1) {
        if (current[r][c] !== -1) colVals.push(current[r][c]);
      }
      while (colVals.length < GRID_SIZE) {
        colVals.push(Math.floor(Math.random() * numTypes));
      }
      for (let r = GRID_SIZE - 1; r >= 0; r -= 1) {
        current[r][c] = colVals[GRID_SIZE - 1 - r];
      }
    }
  }

  return { board: current, points: totalPoints };
}

export function SortingPuzzleGame({
  studyId,
  onExit,
}: {
  studyId: string;
  onExit: () => void;
}) {
  const { width, formMaxWidth } = useResponsive();
  const [level, setLevel] = useState(1);
  const numTypes = level >= 3 ? 5 : 4;
  const targetScore = 100 + (level - 1) * 70;

  const [board, setBoard] = useState<number[][]>(() => createCleanBoard(4));
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(16);
  const [elapsed, setElapsed] = useState(0);
  const [comboText, setComboText] = useState("Tap two adjacent tiles to match 3 or more!");
  const [modalVisible, setModalVisible] = useState(false);
  const [reaffirmation, setReaffirmation] = useState(pickRandomReaffirmation());

  const boardPixelSize = useMemo(() => {
    const maxBoard = Math.min(width - 56, 420);
    return Math.max(248, maxBoard);
  }, [width]);
  const cellSize = Math.floor((boardPixelSize - 24) / GRID_SIZE);

  useEffect(() => {
    if (modalVisible) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [modalVisible, level]);

  const handleTilePress = (r: number, c: number) => {
    if (modalVisible || movesLeft <= 0) return;

    if (!selected) {
      triggerGentleHaptic();
      setSelected({ r, c });
      return;
    }

    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }

    const isAdjacent = Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1;
    if (!isAdjacent) {
      setSelected({ r, c });
      return;
    }

    const swapped = board.map((row) => [...row]);
    const temp = swapped[r][c];
    swapped[r][c] = swapped[selected.r][selected.c];
    swapped[selected.r][selected.c] = temp;

    const matches = findMatches(swapped);
    if (matches.size === 0) {
      setComboText("Try another swap that lines up 3 matching icons.");
      setSelected(null);
      return;
    }

    const { board: nextBoard, points } = resolveCascade(swapped, numTypes);
    const nextScore = score + points;
    const nextMoves = movesLeft - 1;

    triggerGentleHaptic();
    setBoard(nextBoard);
    setScore(nextScore);
    setMovesLeft(nextMoves);
    setSelected(null);
    setComboText(points >= 50 ? `Lovely cascade! +${points} pts` : `Nice match! +${points} pts`);

    if (nextScore >= targetScore) {
      triggerSuccessHaptic();
      setReaffirmation(pickRandomReaffirmation());
      setModalVisible(true);
      void logActivitySession({
        study_id: studyId,
        activity_type: "game",
        activity_name: "Calm Sorting Puzzle",
        level,
        duration_seconds: elapsed,
        completed: true,
        exited_early: false,
        score: nextScore,
      });
    }
  };

  const handleShuffle = () => {
    setBoard(createCleanBoard(numTypes));
    setSelected(null);
    setComboText("Board refreshed gently.");
  };

  const handleNextLevel = () => {
    const nextLvl = level + 1;
    setModalVisible(false);
    setLevel(nextLvl);
    setBoard(createCleanBoard(nextLvl >= 3 ? 5 : 4));
    setScore(0);
    setMovesLeft(16 + Math.min(4, nextLvl));
    setElapsed(0);
    setSelected(null);
    setComboText(`Level ${nextLvl} ready — goal ${100 + (nextLvl - 1) * 70} pts!`);
  };

  const handleEarlyExit = () => {
    if (elapsed > 5 && !modalVisible) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "game",
        activity_name: "Calm Sorting Puzzle",
        level,
        duration_seconds: elapsed,
        completed: false,
        exited_early: true,
        score,
      });
    }
    onExit();
  };

  const pct = Math.min(100, Math.round((score / targetScore) * 100));

  return (
    <ResponsiveShell maxWidth={formMaxWidth}>
      <View style={styles.topbar}>
        <Pressable style={styles.exitBtn} onPress={handleEarlyExit}>
          <MedicalIcon name="arrowLeft" size={18} color={COLORS.ink} />
          <Text style={styles.exitText}>Pause & Exit</Text>
        </Pressable>
        <View style={styles.timerBadge}>
          <Text style={styles.timerText}>
            {String(Math.floor(elapsed / 60)).padStart(2, "0")}:
            {String(elapsed % 60).padStart(2, "0")}
          </Text>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={styles.eyebrow}>SORTING PUZZLE · LEVEL {level}</Text>
        <Text style={styles.title}>Calm Match-3 Sort</Text>
        <Text style={styles.comboText}>{comboText}</Text>
      </View>

      {/* Score & Moves Card */}
      <View style={styles.hudCard}>
        <View style={styles.hudTop}>
          <View>
            <Text style={styles.hudLabel}>Score Goal</Text>
            <Text style={styles.hudValue}>
              {score} <Text style={styles.hudGoal}>/ {targetScore}</Text>
            </Text>
          </View>
          <View style={styles.movesBox}>
            <Text style={styles.hudLabel}>Moves Left</Text>
            <Text style={[styles.movesVal, movesLeft <= 3 && { color: COLORS.coral }]}>
              {movesLeft}
            </Text>
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>
      </View>

      {/* Puzzle Board */}
      <View style={[styles.boardWrap, { width: boardPixelSize }]}>
        {board.map((row, r) => (
          <View key={r} style={styles.boardRow}>
            {row.map((tileType, c) => {
              const isSelected = selected?.r === r && selected?.c === c;
              const styleDef = TILE_TYPES[tileType] || TILE_TYPES[0];
              return (
                <Pressable
                  key={`${r}-${c}`}
                  onPress={() => handleTilePress(r, c)}
                  style={[
                    styles.tileCell,
                    {
                      width: cellSize - 4,
                      height: cellSize - 4,
                      backgroundColor: styleDef.bg,
                      borderColor: isSelected ? COLORS.sageDark : styleDef.border,
                      borderWidth: isSelected ? 2.5 : 1.2,
                      transform: [{ scale: isSelected ? 1.06 : 1 }],
                    },
                  ]}
                >
                  <TileIcon type={tileType} size={Math.round(cellSize * 0.56)} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Gentle Controls */}
      <View style={styles.footerControls}>
        <Pressable style={styles.shuffleBtn} onPress={handleShuffle}>
          <MedicalIcon name="refresh" size={16} color={COLORS.sageDark} />
          <Text style={styles.shuffleText}>Gentle Reshuffle</Text>
        </Pressable>

        {movesLeft === 0 && score < targetScore && (
          <Pressable
            style={styles.extraMovesBtn}
            onPress={() => {
              setMovesLeft(6);
              setComboText("Added 6 mindful moves — take your time.");
            }}
          >
            <Text style={styles.extraMovesText}>+6 Free Moves</Text>
          </Pressable>
        )}
      </View>

      <PositiveReaffirmationModal
        visible={modalVisible}
        gameTitle="Calm Sorting Puzzle"
        level={level}
        scoreLabel={`Score: ${score}`}
        durationSeconds={elapsed}
        reaffirmation={reaffirmation}
        onNextLevel={handleNextLevel}
        onReturnHome={onExit}
      />
    </ResponsiveShell>
  );
}

const styles = StyleSheet.create({
  topbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  exitBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  exitText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.ink,
  },
  timerBadge: {
    backgroundColor: COLORS.mint,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  timerText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  header: {
    alignItems: "center",
    marginBottom: 12,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: COLORS.sage,
  },
  title: {
    fontSize: 23,
    fontWeight: "700",
    color: COLORS.ink,
  },
  comboText: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 2,
    textAlign: "center",
  },
  hudCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
    gap: 10,
    ...SHADOWS.soft,
  },
  hudTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  hudLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  hudValue: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.ink,
  },
  hudGoal: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.muted,
  },
  movesBox: {
    alignItems: "flex-end",
  },
  movesVal: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.sage,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.borderSoft,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.sage,
    borderRadius: 4,
  },
  boardWrap: {
    alignSelf: "center",
    backgroundColor: COLORS.surface,
    padding: 10,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    ...SHADOWS.card,
  },
  boardRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 4,
  },
  tileCell: {
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
  },
  footerControls: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    marginTop: 14,
  },
  shuffleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.mint,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  shuffleText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  extraMovesBtn: {
    backgroundColor: COLORS.coral,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.md,
  },
  extraMovesText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
