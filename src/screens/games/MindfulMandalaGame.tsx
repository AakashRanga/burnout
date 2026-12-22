import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { MedicalIcon } from "@/components/MedicalIcons";
import { PositiveReaffirmationModal } from "@/components/PositiveReaffirmationModal";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { pickRandomReaffirmation } from "@/data/reaffirmations";
import { useResponsive } from "@/hooks/useResponsive";
import { logActivitySession } from "@/services/api";
import { triggerGentleHaptic, triggerSuccessHaptic } from "@/services/audio";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

const PALETTES = [
  {
    name: "CalmICU Sage",
    colors: ["#2A7B76", "#5FA8A1", "#E07A5F", "#E8C58F", "#8E7DBE", "#6CA6C1"],
  },
  {
    name: "Warm Twilight",
    colors: ["#E07A5F", "#F2B880", "#8E7DBE", "#D495A6", "#6A8CAF", "#3E7C77"],
  },
  {
    name: "Botanical Mist",
    colors: ["#3E8E7E", "#8AC6B0", "#B5C99A", "#E5D3B3", "#9BB1CC", "#C9A9BA"],
  },
];

const MANDALA_LEVELS = [
  { level: 1, title: "Lotus Blossom", outerCount: 8, midCount: 8, innerCount: 6 },
  { level: 2, title: "Forest Canopy", outerCount: 10, midCount: 10, innerCount: 8 },
  { level: 3, title: "Sacred Starlight", outerCount: 12, midCount: 12, innerCount: 8 },
  { level: 4, title: "Botanical Crown", outerCount: 16, midCount: 12, innerCount: 10 },
];

export function MindfulMandalaGame({
  studyId,
  onExit,
}: {
  studyId: string;
  onExit: () => void;
}) {
  const { width, formMaxWidth } = useResponsive();
  const [levelIndex, setLevelIndex] = useState(0);
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [activeColor, setActiveColor] = useState(PALETTES[0].colors[0]);
  const [symmetryMode, setSymmetryMode] = useState(false);
  const [fills, setFills] = useState<Record<string, string>>({ center: "#E8C58F" });
  const [history, setHistory] = useState<Array<Record<string, string>>>([]);
  const [elapsed, setElapsed] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [reaffirmation, setReaffirmation] = useState(pickRandomReaffirmation());

  const levelDef = MANDALA_LEVELS[levelIndex];
  const palette = PALETTES[paletteIndex];
  const canvasSize = useMemo(() => Math.min(Math.max(width - 52, 250), 380), [width]);

  const totalRegions = levelDef.outerCount + levelDef.midCount + levelDef.innerCount + 1;
  const coloredCount = Object.keys(fills).length;

  useEffect(() => {
    if (modalVisible) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [modalVisible, levelIndex]);

  const fillRegion = (ring: "outer" | "mid" | "inner" | "center", idx: number) => {
    triggerGentleHaptic();
    setHistory((prev) => [...prev.slice(-24), { ...fills }]);
    const next = { ...fills };

    if (ring === "center") {
      next.center = activeColor;
    } else if (symmetryMode) {
      const count =
        ring === "outer"
          ? levelDef.outerCount
          : ring === "mid"
            ? levelDef.midCount
            : levelDef.innerCount;
      for (let i = 0; i < count; i += 1) {
        next[`${ring}-${i}`] = activeColor;
      }
    } else {
      next[`${ring}-${idx}`] = activeColor;
    }
    setFills(next);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setFills(last);
    setHistory((prev) => prev.slice(0, -1));
  };

  const handleFinish = () => {
    triggerSuccessHaptic();
    setReaffirmation(pickRandomReaffirmation());
    setModalVisible(true);
    void logActivitySession({
      study_id: studyId,
      activity_type: "game",
      activity_name: "Mindful Mandala",
      level: levelDef.level,
      duration_seconds: elapsed,
      completed: true,
      exited_early: false,
      score: Math.round((coloredCount / totalRegions) * 100),
    });
  };

  const handleEarlyExit = () => {
    if (elapsed > 5 && !modalVisible) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "game",
        activity_name: "Mindful Mandala",
        level: levelDef.level,
        duration_seconds: elapsed,
        completed: false,
        exited_early: true,
        score: Math.round((coloredCount / totalRegions) * 100),
      });
    }
    onExit();
  };

  const handleNextLevel = () => {
    setModalVisible(false);
    setLevelIndex((prev) => (prev + 1) % MANDALA_LEVELS.length);
    setFills({ center: activeColor });
    setHistory([]);
    setElapsed(0);
  };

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
        <Text style={styles.eyebrow}>MINDFUL MANDALA COLOURING · LEVEL {levelDef.level}</Text>
        <Text style={styles.title}>{levelDef.title}</Text>
        <Text style={styles.subtitle}>
          Tap a petal to fill with color · {coloredCount} / {totalRegions} regions
        </Text>
      </View>

      {/* Mandala SVG Canvas */}
      <View style={styles.canvasCard}>
        <Svg width={canvasSize} height={canvasSize} viewBox="0 0 360 360">
          <Circle cx={180} cy={180} r={170} fill="#FCFEFD" stroke="#BFD4D0" strokeWidth={1.5} />
          <Circle cx={180} cy={180} r={156} fill="none" stroke="#D7E5E2" strokeWidth={1} />

          {/* Outer Ring */}
          {Array.from({ length: levelDef.outerCount }).map((_, idx) => {
            const angle = (idx * 360) / levelDef.outerCount;
            const key = `outer-${idx}`;
            return (
              <G key={key} rotation={angle} origin="180, 180">
                <Path
                  d="M180 26 C154 48 152 78 180 105 C208 78 206 48 180 26Z"
                  fill={fills[key] || "#F4F8F7"}
                  stroke="#3F605C"
                  strokeWidth={1.4}
                  onPress={() => fillRegion("outer", idx)}
                />
                <Path
                  d="M180 38v54"
                  stroke="#6D8B87"
                  strokeWidth={0.9}
                  fill="none"
                />
              </G>
            );
          })}

          {/* Middle Ring */}
          {Array.from({ length: levelDef.midCount }).map((_, idx) => {
            const angle = (idx * 360) / levelDef.midCount + 180 / levelDef.midCount;
            const key = `mid-${idx}`;
            return (
              <G key={key} rotation={angle} origin="180, 180">
                <Path
                  d="M180 86 C156 105 154 132 180 152 C206 132 204 105 180 86Z"
                  fill={fills[key] || "#F4F8F7"}
                  stroke="#3F605C"
                  strokeWidth={1.35}
                  onPress={() => fillRegion("mid", idx)}
                />
                <Circle
                  cx={180}
                  cy={116}
                  r={6.5}
                  fill="none"
                  stroke="#6D8B87"
                  strokeWidth={0.9}
                />
              </G>
            );
          })}

          {/* Inner Ring */}
          {Array.from({ length: levelDef.innerCount }).map((_, idx) => {
            const angle = (idx * 360) / levelDef.innerCount;
            const key = `inner-${idx}`;
            return (
              <G key={key} rotation={angle} origin="180, 180">
                <Path
                  d="M180 134 C162 149 160 168 180 180 C200 168 198 149 180 134Z"
                  fill={fills[key] || "#F4F8F7"}
                  stroke="#3F605C"
                  strokeWidth={1.3}
                  onPress={() => fillRegion("inner", idx)}
                />
              </G>
            );
          })}

          {/* Center Medallion */}
          <Circle
            cx={180}
            cy={180}
            r={30}
            fill={fills.center || "#E8C58F"}
            stroke="#3F605C"
            strokeWidth={1.6}
            onPress={() => fillRegion("center", 0)}
          />
          <Circle cx={180} cy={180} r={18} fill="none" stroke="#5D7B77" strokeWidth={1} />
          <Circle cx={180} cy={180} r={6} fill="#FFFFFF" stroke="#5D7B77" strokeWidth={1} />
        </Svg>
      </View>

      {/* Controls */}
      <View style={styles.controlsCard}>
        {/* Palette Switcher + Symmetry */}
        <View style={styles.paletteTop}>
          <View style={styles.paletteTabs}>
            {PALETTES.map((p, idx) => (
              <Pressable
                key={p.name}
                style={[styles.paletteTab, paletteIndex === idx && styles.paletteTabActive]}
                onPress={() => {
                  setPaletteIndex(idx);
                  setActiveColor(p.colors[0]);
                }}
              >
                <Text
                  style={[
                    styles.paletteTabText,
                    paletteIndex === idx && styles.paletteTabTextActive,
                  ]}
                >
                  {p.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            style={[styles.symBtn, symmetryMode && styles.symBtnActive]}
            onPress={() => setSymmetryMode(!symmetryMode)}
          >
            <MedicalIcon
              name="sparkles"
              size={14}
              color={symmetryMode ? "#FFFFFF" : COLORS.sageDark}
            />
            <Text style={[styles.symText, symmetryMode && { color: "#FFFFFF" }]}>
              Ring Symmetry {symmetryMode ? "On" : "Off"}
            </Text>
          </Pressable>
        </View>

        {/* Color Swatches */}
        <View style={styles.swatchRow}>
          {palette.colors.map((hex) => {
            const active = activeColor === hex;
            return (
              <Pressable
                key={hex}
                onPress={() => setActiveColor(hex)}
                style={[styles.swatchOuter, active && styles.swatchOuterActive]}
              >
                <View style={[styles.swatchInner, { backgroundColor: hex }]} />
              </Pressable>
            );
          })}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <Pressable
            style={[styles.secondaryBtn, history.length === 0 && { opacity: 0.45 }]}
            onPress={handleUndo}
            disabled={history.length === 0}
          >
            <MedicalIcon name="arrowLeft" size={16} color={COLORS.inkSecondary} />
            <Text style={styles.secondaryText}>Undo</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => {
              setHistory((prev) => [...prev, { ...fills }]);
              setFills({ center: "#E8C58F" });
            }}
          >
            <MedicalIcon name="refresh" size={16} color={COLORS.inkSecondary} />
            <Text style={styles.secondaryText}>Clear</Text>
          </Pressable>
          <Pressable style={styles.finishBtn} onPress={handleFinish}>
            <MedicalIcon name="check" size={17} color="#FFFFFF" />
            <Text style={styles.finishText}>Finish & Claim Break</Text>
          </Pressable>
        </View>
      </View>

      <PositiveReaffirmationModal
        visible={modalVisible}
        gameTitle="Mindful Mandala"
        level={levelDef.level}
        scoreLabel={`${coloredCount}/${totalRegions} Coloured`}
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
    marginBottom: 10,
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
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 2,
  },
  canvasCard: {
    alignSelf: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
    ...SHADOWS.card,
  },
  controlsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
    ...SHADOWS.soft,
  },
  paletteTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  paletteTabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  paletteTab: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  paletteTabActive: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.sage,
  },
  paletteTabText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  paletteTabTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  symBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.mint,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  symBtnActive: {
    backgroundColor: COLORS.sage,
    borderColor: COLORS.sage,
  },
  symText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  swatchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  swatchOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    padding: 4,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  swatchOuterActive: {
    borderColor: COLORS.ink,
    backgroundColor: COLORS.canvas,
  },
  swatchInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  finishBtn: {
    flex: 1,
    minWidth: 165,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    backgroundColor: COLORS.sage,
  },
  finishText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
