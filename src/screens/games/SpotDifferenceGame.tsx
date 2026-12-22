import React, { useEffect, useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
import { MedicalIcon } from "@/components/MedicalIcons";
import { PositiveReaffirmationModal } from "@/components/PositiveReaffirmationModal";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { pickRandomReaffirmation } from "@/data/reaffirmations";
import { useResponsive } from "@/hooks/useResponsive";
import { logActivitySession } from "@/services/api";
import { triggerGentleHaptic, triggerSuccessHaptic } from "@/services/audio";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

interface DiffPoint {
  id: string;
  x: number; // in 0..320 viewBox
  y: number; // in 0..200 viewBox
  r: number;
  label: string;
}

interface NatureLevel {
  level: number;
  title: string;
  subtitle: string;
  diffs: DiffPoint[];
}

const LEVELS: NatureLevel[] = [
  {
    level: 1,
    title: "Misty Pine Lake",
    subtitle: "Find 4 gentle differences in the mountain lake scene.",
    diffs: [
      { id: "sun", x: 256, y: 42, r: 22, label: "Warm morning sun" },
      { id: "bird", x: 112, y: 48, r: 20, label: "Soaring heron" },
      { id: "flower", x: 64, y: 168, r: 20, label: "Shoreline blossom" },
      { id: "boat", x: 214, y: 146, r: 22, label: "Wooden canoe" },
    ],
  },
  {
    level: 2,
    title: "Zen Bamboo & Koi Pond",
    subtitle: "Find 5 subtle differences beside the tranquil koi pond.",
    diffs: [
      { id: "lantern", x: 54, y: 74, r: 22, label: "Stone lantern light" },
      { id: "bambooLeaf", x: 268, y: 58, r: 22, label: "Bamboo sprig" },
      { id: "koi", x: 148, y: 142, r: 22, label: "Golden koi fish" },
      { id: "lily", x: 234, y: 162, r: 20, label: "Pink water lily" },
      { id: "ripple", x: 96, y: 170, r: 20, label: "Pond stepping stone" },
    ],
  },
  {
    level: 3,
    title: "Sunset Lavender Meadow",
    subtitle: "Find 6 calming details across the twilight meadow.",
    diffs: [
      { id: "moon", x: 64, y: 42, r: 22, label: "Crescent moon" },
      { id: "cloud", x: 196, y: 44, r: 24, label: "Evening cloud" },
      { id: "butterfly", x: 146, y: 94, r: 20, label: "Monarch butterfly" },
      { id: "tree", x: 274, y: 92, r: 24, label: "Meadow cypress" },
      { id: "bench", x: 98, y: 148, r: 22, label: "Wooden garden bench" },
      { id: "tulip", x: 228, y: 166, r: 20, label: "Wildflower cluster" },
    ],
  },
  {
    level: 4,
    title: "Coral Reef Sanctuary",
    subtitle: "Find 7 serene ocean details beneath calm waves.",
    diffs: [
      { id: "bubble", x: 70, y: 48, r: 20, label: "Rising bubbles" },
      { id: "turtle", x: 164, y: 66, r: 24, label: "Sea turtle" },
      { id: "starfish", x: 56, y: 172, r: 20, label: "Coral starfish" },
      { id: "clownfish", x: 254, y: 102, r: 22, label: "Reef fish" },
      { id: "anemone", x: 138, y: 158, r: 22, label: "Sea anemone" },
      { id: "shell", x: 218, y: 174, r: 20, label: "Pearl shell" },
      { id: "kelp", x: 288, y: 66, r: 22, label: "Kelp frond" },
    ],
  },
];

function NatureSceneSVG({
  level,
  modified,
  foundIds,
  hintId,
}: {
  level: number;
  modified: boolean;
  foundIds: string[];
  hintId: string | null;
}) {
  const activeLevel = LEVELS[(level - 1) % LEVELS.length];

  const renderMarkers = () => (
    <>
      {activeLevel.diffs.map((d) => {
        const isFound = foundIds.includes(d.id);
        const isHint = hintId === d.id && !isFound;
        if (!isFound && !isHint) return null;
        return (
          <Circle
            key={d.id}
            cx={d.x}
            cy={d.y}
            r={d.r}
            fill={isFound ? "rgba(42, 123, 118, 0.16)" : "rgba(224, 122, 95, 0.18)"}
            stroke={isFound ? "#2A7B76" : "#E07A5F"}
            strokeWidth={2.5}
            strokeDasharray={isHint ? "4 3" : undefined}
          />
        );
      })}
    </>
  );

  if (level === 1) {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 320 200">
        {/* Sky */}
        <Rect x={0} y={0} width={320} height={125} fill="#DCEFEB" />
        <Circle cx={256} cy={42} r={17} fill={modified ? "#F2A679" : "#F6D58E"} />
        {/* Clouds */}
        <Ellipse cx={72} cy={38} rx={26} ry={10} fill="#FFFFFF" opacity={0.85} />
        <Ellipse cx={196} cy={52} rx={22} ry={8} fill="#FFFFFF" opacity={0.75} />
        {!modified && (
          <Path d="M104 48q8-7 16 0q8-7 16 0" stroke="#4D726E" strokeWidth={2} fill="none" />
        )}
        {/* Mountains */}
        <Path d="M0 125 L68 58 L142 125 Z" fill="#8BB5AE" />
        <Path d="M98 125 L186 48 L272 125 Z" fill="#6F9F97" />
        <Path d="M210 125 L278 66 L320 112 L320 125 Z" fill="#5A8B83" />
        {/* Lake */}
        <Rect x={0} y={125} width={320} height={75} fill="#A6D4CE" />
        <Path d="M24 148h82M180 168h96" stroke="#D5EFEA" strokeWidth={2} strokeLinecap="round" />
        {/* Canoe (missing or shifted color in modified) */}
        {!modified ? (
          <>
            <Path d="M192 146 Q214 156 236 146 Z" fill="#8C5E3C" />
            <Path d="M212 132v14" stroke="#5D3D24" strokeWidth={2} />
          </>
        ) : (
          <Ellipse cx={214} cy={148} rx={16} ry={3} fill="#87BEB7" />
        )}
        {/* Foreground Shore & Pines */}
        <Path d="M0 156 Q95 148 150 200 L0 200 Z" fill="#3C736B" />
        <Path d="M28 152 L40 116 L52 152 Z" fill="#25544E" />
        <Path d="M14 166 L26 130 L38 166 Z" fill="#2E635C" />
        {/* Blossom */}
        <Circle cx={64} cy={168} r={6} fill={modified ? "#F5E98C" : "#E88B72"} />
        <Circle cx={74} cy={176} r={5} fill="#F3B3A0" />
        {renderMarkers()}
      </Svg>
    );
  }

  if (level === 2) {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 320 200">
        <Rect x={0} y={0} width={320} height={200} fill="#E6F2EC" />
        {/* Bamboo stalks */}
        <Rect x={242} y={10} width={9} height={140} rx={3} fill="#6CA37A" />
        <Rect x={264} y={0} width={10} height={150} rx={3} fill="#538B63" />
        <Rect x={288} y={20} width={8} height={130} rx={3} fill="#7CB58B" />
        {!modified && (
          <Path d="M268 58 Q284 44 294 56 Q278 66 268 58 Z" fill="#3E724D" />
        )}
        {/* Stone lantern */}
        <Rect x={46} y={90} width={16} height={34} fill="#95A4A1" />
        <Path d="M38 66 L54 54 L70 66 Z" fill="#7D8C89" />
        <Rect x={44} y={66} width={20} height={22} rx={3} fill="#B3C0BD" />
        <Circle cx={54} cy={77} r={5} fill={modified ? "#6E7B78" : "#F6CE72"} />
        {/* Pond */}
        <Ellipse cx={175} cy={152} rx={125} ry={42} fill="#8CC5C2" />
        <Ellipse cx={175} cy={152} rx={105} ry={32} fill="#A3D6D3" />
        {/* Koi */}
        {!modified ? (
          <>
            <Ellipse cx={148} cy={142} rx={15} ry={7} fill="#E87D55" />
            <Path d="M133 142 L123 136 L123 148 Z" fill="#E87D55" />
          </>
        ) : (
          <Ellipse cx={148} cy={142} rx={14} ry={6} fill="#7BB8B4" opacity={0.45} />
        )}
        {/* Lily pad & flower */}
        <Circle cx={234} cy={162} r={14} fill="#5A9A78" />
        {!modified && <Circle cx={234} cy={160} r={6} fill="#F29EB0" />}
        {/* Stepping stone */}
        <Ellipse
          cx={96}
          cy={170}
          rx={modified ? 8 : 16}
          ry={modified ? 4 : 8}
          fill="#8E9E9B"
        />
        {renderMarkers()}
      </Svg>
    );
  }

  if (level === 3) {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 320 200">
        <Rect x={0} y={0} width={320} height={135} fill="#F6DFC9" />
        <Rect x={0} y={0} width={320} height={70} fill="#E6D8EC" opacity={0.6} />
        {!modified && <Circle cx={64} cy={42} r={13} fill="#FFF4D1" />}
        {modified && <Circle cx={64} cy={42} r={13} fill="#E6D8EC" />}
        <Ellipse
          cx={196}
          cy={44}
          rx={modified ? 12 : 28}
          ry={10}
          fill="#FFFFFF"
          opacity={0.85}
        />
        {/* Hills */}
        <Path d="M0 125 Q90 92 185 122 T320 112 L320 200 L0 200 Z" fill="#9BB89F" />
        <Path d="M0 142 Q120 118 240 144 T320 135 L320 200 L0 200 Z" fill="#7D9F83" />
        {/* Cypress */}
        <Ellipse cx={274} cy={92} rx={modified ? 8 : 15} ry={34} fill="#466F55" />
        <Rect x={271} y={120} width={6} height={16} fill="#6F513B" />
        {/* Butterfly */}
        {!modified && (
          <>
            <Circle cx={142} cy={92} r={5} fill="#E8935B" />
            <Circle cx={150} cy={92} r={5} fill="#E8935B" />
          </>
        )}
        {/* Bench */}
        <Rect x={82} y={144} width={32} height={8} rx={2} fill={modified ? "#9BB89F" : "#8D6245"} />
        <Rect x={86} y={152} width={4} height={10} fill={modified ? "#7D9F83" : "#6F4C35"} />
        <Rect x={106} y={152} width={4} height={10} fill={modified ? "#7D9F83" : "#6F4C35"} />
        {/* Lavender & Wildflowers */}
        {[34, 48, 178, 192, 250].map((x) => (
          <Rect key={x} x={x} y={156} width={5} height={20} rx={2.5} fill="#886CB0" />
        ))}
        <Circle cx={228} cy={166} r={6} fill={modified ? "#7D9F83" : "#F2B863"} />
        {renderMarkers()}
      </Svg>
    );
  }

  // Level 4: Coral Reef Sanctuary
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 200">
      <Rect x={0} y={0} width={320} height={200} fill="#B8E3EA" />
      <Path d="M0 164 Q80 152 160 166 T320 160 L320 200 L0 200 Z" fill="#EFE0BE" />
      {/* Bubbles */}
      {!modified && (
        <>
          <Circle cx={68} cy={54} r={5} fill="#FFFFFF" opacity={0.85} />
          <Circle cx={74} cy={40} r={3.5} fill="#FFFFFF" opacity={0.85} />
        </>
      )}
      {/* Sea Turtle */}
      <Ellipse cx={164} cy={66} rx={18} ry={12} fill={modified ? "#7CBCC6" : "#4D927D"} />
      <Circle cx={185} cy={64} r={6} fill={modified ? "#7CBCC6" : "#5AA38D"} />
      {/* Kelp */}
      <Path
        d="M288 164 Q276 116 290 70 Q298 48 286 38"
        stroke={modified ? "#B8E3EA" : "#488E72"}
        strokeWidth={7}
        strokeLinecap="round"
        fill="none"
      />
      {/* Reef Fish */}
      <Ellipse cx={254} cy={102} rx={13} ry={8} fill={modified ? "#91C3CE" : "#E88B5D"} />
      <Path d="M267 102 L276 96 L276 108 Z" fill={modified ? "#91C3CE" : "#E88B5D"} />
      {/* Anemone */}
      <Path
        d="M126 164 Q130 140 138 158 Q144 136 150 164"
        stroke={modified ? "#7DB4BE" : "#C97DA8"}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      {/* Starfish */}
      <Circle cx={56} cy={172} r={8} fill={modified ? "#EFE0BE" : "#E07A5F"} />
      {/* Pearl shell */}
      <Ellipse cx={218} cy={174} rx={11} ry={7} fill={modified ? "#EFE0BE" : "#F8F1F4"} />
      {renderMarkers()}
    </Svg>
  );
}

export function SpotDifferenceGame({
  studyId,
  onExit,
}: {
  studyId: string;
  onExit: () => void;
}) {
  const { width, contentMaxWidth } = useResponsive();
  const sideBySide = width >= 720;

  const [levelIndex, setLevelIndex] = useState(0);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [hintId, setHintId] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [reaffirmation, setReaffirmation] = useState(pickRandomReaffirmation());
  const [sceneBox, setSceneBox] = useState({ width: 320, height: 200 });

  const levelData = LEVELS[levelIndex];

  useEffect(() => {
    if (modalVisible) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [modalVisible, levelIndex]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (w > 0 && h > 0) setSceneBox({ width: w, height: h });
  };

  const handleTapScene = (nativeX: number, nativeY: number) => {
    if (modalVisible) return;
    const vx = (nativeX / sceneBox.width) * 320;
    const vy = (nativeY / sceneBox.height) * 200;

    const hit = levelData.diffs.find((d) => {
      if (foundIds.includes(d.id)) return false;
      const dx = vx - d.x;
      const dy = vy - d.y;
      return Math.sqrt(dx * dx + dy * dy) <= d.r + 14;
    });

    if (hit) {
      triggerGentleHaptic();
      const nextFound = [...foundIds, hit.id];
      setFoundIds(nextFound);
      setHintId(null);

      if (nextFound.length === levelData.diffs.length) {
        triggerSuccessHaptic();
        setReaffirmation(pickRandomReaffirmation());
        setModalVisible(true);
        void logActivitySession({
          study_id: studyId,
          activity_type: "game",
          activity_name: "Finding Differences",
          level: levelData.level,
          duration_seconds: elapsed,
          completed: true,
          exited_early: false,
          score: nextFound.length * 25,
        });
      }
    }
  };

  const triggerHint = () => {
    const unfound = levelData.diffs.find((d) => !foundIds.includes(d.id));
    if (unfound) setHintId(unfound.id);
  };

  const handleEarlyExit = () => {
    if (elapsed > 5 && !modalVisible) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "game",
        activity_name: "Finding Differences",
        level: levelData.level,
        duration_seconds: elapsed,
        completed: false,
        exited_early: true,
        score: foundIds.length * 25,
      });
    }
    onExit();
  };

  const handleNextLevel = () => {
    setModalVisible(false);
    setLevelIndex((prev) => (prev + 1) % LEVELS.length);
    setFoundIds([]);
    setHintId(null);
    setElapsed(0);
  };

  return (
    <ResponsiveShell maxWidth={contentMaxWidth}>
      {/* Top Bar */}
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

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>FINDING DIFFERENCES · LEVEL {levelData.level}</Text>
          <Text style={styles.title}>{levelData.title}</Text>
          <Text style={styles.subtitle}>{levelData.subtitle}</Text>
        </View>
        <View style={styles.progressPill}>
          <Text style={styles.progressText}>
            {foundIds.length} / {levelData.diffs.length} Found
          </Text>
        </View>
      </View>

      {/* Two Nature Scenes */}
      <View style={[styles.scenesContainer, sideBySide && styles.scenesSideBySide]}>
        {[false, true].map((isModified) => (
          <View key={String(isModified)} style={styles.sceneCard}>
            <Text style={styles.sceneLabel}>
              {isModified ? "Calm Variation" : "Original Scenery"}
            </Text>
            <Pressable
              style={styles.sceneFrame}
              onLayout={handleLayout}
              onPress={(e) =>
                handleTapScene(e.nativeEvent.locationX, e.nativeEvent.locationY)
              }
            >
              <NatureSceneSVG
                level={levelData.level}
                modified={isModified}
                foundIds={foundIds}
                hintId={hintId}
              />
            </Pressable>
          </View>
        ))}
      </View>

      {/* Found Chips + Hint */}
      <View style={styles.controlsCard}>
        <View style={styles.diffChips}>
          {levelData.diffs.map((d) => {
            const done = foundIds.includes(d.id);
            return (
              <View key={d.id} style={[styles.diffChip, done && styles.diffChipDone]}>
                <MedicalIcon
                  name={done ? "check" : "sparkles"}
                  size={13}
                  color={done ? COLORS.success : COLORS.muted}
                />
                <Text style={[styles.diffChipText, done && styles.diffChipTextDone]}>
                  {done ? d.label : "Hidden detail"}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.actionRow}>
          <Pressable style={styles.hintBtn} onPress={triggerHint}>
            <MedicalIcon name="eye" size={16} color={COLORS.sageDark} />
            <Text style={styles.hintBtnText}>Gentle Hint</Text>
          </Pressable>
        </View>
      </View>

      <PositiveReaffirmationModal
        visible={modalVisible}
        gameTitle="Finding Differences"
        level={levelData.level}
        scoreLabel={`${levelData.diffs.length}/${levelData.diffs.length} Found`}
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
    marginBottom: 14,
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
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  timerText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: 10,
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: COLORS.sage,
    marginBottom: 3,
  },
  title: {
    fontSize: 23,
    fontWeight: "700",
    color: COLORS.ink,
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.muted,
    marginTop: 2,
  },
  progressPill: {
    backgroundColor: COLORS.sage,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  progressText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  scenesContainer: {
    gap: 14,
    marginBottom: 16,
  },
  scenesSideBySide: {
    flexDirection: "row",
  },
  sceneCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.soft,
  },
  sceneLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
    marginBottom: 8,
  },
  sceneFrame: {
    width: "100%",
    aspectRatio: 1.6,
    borderRadius: RADII.md,
    overflow: "hidden",
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  controlsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  diffChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  diffChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  diffChipDone: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.mintBorder,
  },
  diffChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  diffChipTextDone: {
    color: COLORS.success,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  hintBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.mint,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  hintBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
});
