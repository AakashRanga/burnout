import React, { useEffect, useRef, useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
import { MedicalIcon } from "@/components/MedicalIcons";
import { PositiveReaffirmationModal } from "@/components/PositiveReaffirmationModal";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { pickRandomReaffirmation } from "@/data/reaffirmations";
import { useResponsive } from "@/hooks/useResponsive";
import { logActivitySession, PetAvatarId, saveSushiProgress } from "@/services/api";
import { triggerGentleHaptic, triggerSuccessHaptic } from "@/services/audio";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

export const PET_AVATARS: Array<{
  id: PetAvatarId;
  name: string;
  tagline: string;
  coat: string;
  accent: string;
}> = [
  { id: "sushi_cat", name: "Sushi Cat", tagline: "Cozy calico", coat: "#FFF8EE", accent: "#E07A5F" },
  { id: "red_panda", name: "Red Panda", tagline: "Forest friend", coat: "#D97248", accent: "#473129" },
  { id: "shiba_pup", name: "Shiba Pup", tagline: "Sunny pup", coat: "#F0B96D", accent: "#FFF6E5" },
  { id: "sea_otter", name: "Sea Otter", tagline: "Calm swimmer", coat: "#9A7B64", accent: "#EBDCCB" },
  { id: "cloud_bunny", name: "Cloud Bunny", tagline: "Soft bunny", coat: "#F4F1FA", accent: "#C4B4E3" },
];

interface FallingTreat {
  id: number;
  x: number;
  y: number;
  kind: "nigiri" | "matcha" | "mochi" | "berry";
  points: number;
  speed: number;
}

const TREAT_COLORS: Record<FallingTreat["kind"], { main: string; sub: string }> = {
  nigiri: { main: "#E87D55", sub: "#FFFFFF" },
  matcha: { main: "#5EA88A", sub: "#264B3D" },
  mochi: { main: "#E6A6B8", sub: "#FDF2F5" },
  berry: { main: "#7F73B5", sub: "#DCD6F4" },
};

export function PetAvatarSVG({
  avatarId,
  happy = false,
  size = 64,
}: {
  avatarId: PetAvatarId;
  happy?: boolean;
  size?: number;
}) {
  if (avatarId === "red_panda") {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Circle cx={20} cy={22} r={11} fill="#D97248" />
        <Circle cx={60} cy={22} r={11} fill="#D97248" />
        <Circle cx={20} cy={22} r={6} fill="#FFF5E8" />
        <Circle cx={60} cy={22} r={6} fill="#FFF5E8" />
        <Ellipse cx={40} cy={46} rx={27} ry={24} fill="#D97248" />
        <Ellipse cx={40} cy={53} rx={16} ry={11} fill="#FFF5E8" />
        <Circle cx={28} cy={42} r={5} fill="#473129" />
        <Circle cx={52} cy={42} r={5} fill="#473129" />
        <Circle cx={28} cy={42} r={2.3} fill="#FFFFFF" />
        <Circle cx={52} cy={42} r={2.3} fill="#FFFFFF" />
        <Circle cx={40} cy={49} r={3.5} fill="#473129" />
        {happy && <Path d="M35 55q5 4 10 0" stroke="#473129" strokeWidth={2.2} fill="none" strokeLinecap="round" />}
      </Svg>
    );
  }
  if (avatarId === "shiba_pup") {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Path d="M16 32 L24 11 L35 25 Z" fill="#E8A954" />
        <Path d="M64 32 L56 11 L45 25 Z" fill="#E8A954" />
        <Ellipse cx={40} cy={46} rx={26} ry={24} fill="#F0B96D" />
        <Ellipse cx={40} cy={53} rx={18} ry={14} fill="#FFF7EB" />
        <Circle cx={29} cy={41} r={3.3} fill="#2B2118" />
        <Circle cx={51} cy={41} r={3.3} fill="#2B2118" />
        <Circle cx={23} cy={49} r={4} fill="#F29E8E" opacity={0.6} />
        <Circle cx={57} cy={49} r={4} fill="#F29E8E" opacity={0.6} />
        <Circle cx={40} cy={48} r={3.5} fill="#2B2118" />
        <Path d="M34 55q6 5 12 0" stroke="#2B2118" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      </Svg>
    );
  }
  if (avatarId === "sea_otter") {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Circle cx={17} cy={30} r={8} fill="#8D6E58" />
        <Circle cx={63} cy={30} r={8} fill="#8D6E58" />
        <Ellipse cx={40} cy={46} rx={26} ry={24} fill="#9A7B64" />
        <Ellipse cx={40} cy={49} rx={20} ry={16} fill="#EBDCCB" />
        <Circle cx={30} cy={42} r={3.2} fill="#2A201A" />
        <Circle cx={50} cy={42} r={3.2} fill="#2A201A" />
        <Ellipse cx={40} cy={48} rx={4.5} ry={3} fill="#4E3829" />
        <Path d="M34 55q6 4 12 0" stroke="#4E3829" strokeWidth={2} fill="none" strokeLinecap="round" />
        <Circle cx={40} cy={66} r={5} fill="#F5D39E" />
      </Svg>
    );
  }
  if (avatarId === "cloud_bunny") {
    return (
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Ellipse cx={26} cy={22} rx={7} ry={17} fill="#EAE4F7" stroke="#C4B4E3" strokeWidth={1.5} />
        <Ellipse cx={54} cy={22} rx={7} ry={17} fill="#EAE4F7" stroke="#C4B4E3" strokeWidth={1.5} />
        <Ellipse cx={26} cy={23} rx={3.5} ry={11} fill="#F5C6D0" />
        <Ellipse cx={54} cy={23} rx={3.5} ry={11} fill="#F5C6D0" />
        <Ellipse cx={40} cy={49} rx={25} ry={22} fill="#F7F5FC" stroke="#C4B4E3" strokeWidth={1.5} />
        <Circle cx={30} cy={46} r={3.2} fill="#4A4063" />
        <Circle cx={50} cy={46} r={3.2} fill="#4A4063" />
        <Circle cx={23} cy={52} r={4} fill="#F3B2BE" opacity={0.7} />
        <Circle cx={57} cy={52} r={4} fill="#F3B2BE" opacity={0.7} />
        <Path d="M36 53q4 4 8 0" stroke="#4A4063" strokeWidth={2} fill="none" strokeLinecap="round" />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Path d="M17 36 L22 14 L36 27 Z" fill="#E07A5F" />
      <Path d="M63 36 L58 14 L44 27 Z" fill="#3D4C5C" />
      <Ellipse cx={40} cy={47} rx={27} ry={23} fill="#FFF8EE" stroke="#D9CBB8" strokeWidth={1.5} />
      <Path d="M18 35 Q28 24 38 30" fill="#E07A5F" opacity={0.85} />
      <Circle cx={29} cy={45} r={3.4} fill="#253240" />
      <Circle cx={51} cy={45} r={3.4} fill="#253240" />
      <Circle cx={22} cy={51} r={4.2} fill="#F29E8E" opacity={0.65} />
      <Circle cx={58} cy={51} r={4.2} fill="#F29E8E" opacity={0.65} />
      <Path d="M36 52q4 4 8 0" stroke="#253240" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {happy && (
        <Path d="M12 47h7M61 47h7" stroke="#A79986" strokeWidth={1.8} strokeLinecap="round" />
      )}
    </Svg>
  );
}

export function SushiCatGame({
  studyId,
  initialPet = "sushi_cat",
  initialTotalPoints = 0,
  initialLevel = 1,
  onProgressChanged,
  onExit,
}: {
  studyId: string;
  initialPet?: PetAvatarId;
  initialTotalPoints?: number;
  initialLevel?: number;
  onProgressChanged?: (points: number, level: number, pet: PetAvatarId) => void;
  onExit: () => void;
}) {
  const { formMaxWidth } = useResponsive();
  const [petId, setPetId] = useState<PetAvatarId>(initialPet);
  const [level, setLevel] = useState(Math.max(1, initialLevel));
  const [petX, setPetX] = useState(50);
  const [treats, setTreats] = useState<FallingTreat[]>([]);
  const [levelScore, setLevelScore] = useState(0);
  const [totalPoints, setTotalPoints] = useState(initialTotalPoints);
  const [happyFlash, setHappyFlash] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [reaffirmation, setReaffirmation] = useState(pickRandomReaffirmation());
  const [stageWidth, setStageWidth] = useState(340);

  const targetScore = 100 + (level - 1) * 60;
  const petXRef = useRef(petX);
  petXRef.current = petX;
  const treatsRef = useRef<FallingTreat[]>([]);
  const elapsedRef = useRef(0);
  const totalPointsRef = useRef(totalPoints);
  totalPointsRef.current = totalPoints;
  const levelScoreRef = useRef(levelScore);
  levelScoreRef.current = levelScore;
  const nextTreatId = useRef(1);
  const modalRef = useRef(modalVisible);
  modalRef.current = modalVisible;

  useEffect(() => {
    if (modalVisible) return;
    const secTimer = setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
    }, 1000);
    return () => clearInterval(secTimer);
  }, [modalVisible, level]);

  useEffect(() => {
    if (modalVisible) return;

    const tickMs = 55;
    const baseSpeed = 1.45 + (level - 1) * 0.3;

    const spawnInterval = setInterval(() => {
      const kinds: FallingTreat["kind"][] = ["nigiri", "matcha", "mochi", "berry"];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const pts = kind === "mochi" ? 25 : kind === "matcha" ? 20 : 15;
      const newTreat: FallingTreat = {
        id: nextTreatId.current++,
        x: 14 + Math.random() * 72,
        y: -4,
        kind,
        points: pts,
        speed: baseSpeed + Math.random() * 0.55,
      };
      treatsRef.current = [...treatsRef.current, newTreat];
      setTreats(treatsRef.current);
    }, Math.max(680, 1150 - level * 85));

    const moveInterval = setInterval(() => {
      if (modalRef.current) return;
      let gained = 0;
      const remaining: FallingTreat[] = [];

      for (const t of treatsRef.current) {
        const ny = t.y + t.speed;
        const caught = ny >= 68 && ny <= 93 && Math.abs(t.x - petXRef.current) <= 17;
        if (caught) {
          gained += t.points;
        } else if (ny < 102) {
          remaining.push({ ...t, y: ny });
        }
      }

      treatsRef.current = remaining;
      setTreats(remaining);

      if (gained > 0) {
        triggerGentleHaptic();
        setHappyFlash(true);
        setTimeout(() => setHappyFlash(false), 260);

        const nextTotal = totalPointsRef.current + gained;
        totalPointsRef.current = nextTotal;
        setTotalPoints(nextTotal);

        const nextLvlScore = levelScoreRef.current + gained;
        levelScoreRef.current = nextLvlScore;
        setLevelScore(nextLvlScore);

        onProgressChanged?.(nextTotal, level, petId);
        void saveSushiProgress(studyId, petId, nextTotal, level);

        if (nextLvlScore >= targetScore && !modalRef.current) {
          triggerSuccessHaptic();
          setReaffirmation(pickRandomReaffirmation());
          setModalVisible(true);
          const nextLvl = level + 1;
          onProgressChanged?.(nextTotal, nextLvl, petId);
          void saveSushiProgress(studyId, petId, nextTotal, nextLvl);
          void logActivitySession({
            study_id: studyId,
            activity_type: "game",
            activity_name: "Sushi Cat & Friends",
            level,
            duration_seconds: Math.max(5, elapsedRef.current),
            completed: true,
            exited_early: false,
            score: nextLvlScore,
            metadata_json: { pet: petId, total_points: nextTotal },
          });
        }
      }
    }, tickMs);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(moveInterval);
    };
  }, [modalVisible, level, targetScore, petId, studyId]);

  const selectPet = (id: PetAvatarId) => {
    setPetId(id);
    onProgressChanged?.(totalPointsRef.current, level, id);
    void saveSushiProgress(studyId, id, totalPointsRef.current, level);
  };

  const handleStageLayout = (e: LayoutChangeEvent) => {
    if (e.nativeEvent.layout.width > 0) {
      setStageWidth(e.nativeEvent.layout.width);
    }
  };

  const movePetToTap = (locationX: number) => {
    const pct = Math.min(88, Math.max(12, (locationX / stageWidth) * 100));
    setPetX(pct);
  };

  const handlePauseAndSaveExit = () => {
    onProgressChanged?.(totalPointsRef.current, level, petId);
    void saveSushiProgress(studyId, petId, totalPointsRef.current, level);
    if (!modalVisible && (elapsedRef.current >= 5 || levelScoreRef.current > 0)) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "game",
        activity_name: "Sushi Cat & Friends",
        level,
        duration_seconds: Math.max(5, elapsedRef.current),
        completed: false,
        exited_early: true,
        score: levelScoreRef.current,
        metadata_json: { pet: petId, total_points: totalPointsRef.current },
      });
    }
    onExit();
  };

  const handleNextLevel = () => {
    const nextLvl = level + 1;
    setModalVisible(false);
    setLevel(nextLvl);
    setLevelScore(0);
    levelScoreRef.current = 0;
    treatsRef.current = [];
    setTreats([]);
    elapsedRef.current = 0;
    setElapsed(0);
    onProgressChanged?.(totalPointsRef.current, nextLvl, petId);
    void saveSushiProgress(studyId, petId, totalPointsRef.current, nextLvl);
  };

  const activePet = PET_AVATARS.find((p) => p.id === petId) || PET_AVATARS[0];
  const fullnessPct = Math.min(100, Math.round((levelScore / targetScore) * 100));

  return (
    <ResponsiveShell maxWidth={formMaxWidth}>
      <View style={styles.topbar}>
        <Pressable style={styles.exitBtn} onPress={handlePauseAndSaveExit}>
          <MedicalIcon name="arrowLeft" size={18} color={COLORS.ink} />
          <Text style={styles.exitText}>Save & Exit</Text>
        </Pressable>
        <View style={styles.rightPills}>
          <View style={styles.totalPtsPill}>
            <MedicalIcon name="award" size={14} color={COLORS.coral} />
            <Text style={styles.totalPtsText}>{totalPoints} Total Pts</Text>
          </View>
          <View style={styles.timerBadge}>
            <Text style={styles.timerText}>
              {String(Math.floor(elapsed / 60)).padStart(2, "0")}:
              {String(elapsed % 60).padStart(2, "0")}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={styles.eyebrow}>COZY COMPANION FEEDER · LEVEL {level}</Text>
        <Text style={styles.title}>{activePet.name}</Text>
        <Text style={styles.subtitle}>
          All caught points auto-save to your profile ({totalPoints} pts saved).
        </Text>
      </View>

      {/* Avatar Switcher */}
      <View style={styles.avatarBar}>
        <Text style={styles.avatarBarLabel}>Choose Companion Avatar:</Text>
        <View style={styles.avatarRow}>
          {PET_AVATARS.map((pet) => {
            const active = pet.id === petId;
            return (
              <Pressable
                key={pet.id}
                style={[styles.avatarChip, active && styles.avatarChipActive]}
                onPress={() => selectPet(pet.id)}
              >
                <PetAvatarSVG avatarId={pet.id} size={28} />
                <Text style={[styles.avatarChipText, active && styles.avatarChipTextActive]}>
                  {pet.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Fullness Meter */}
      <View style={styles.hudCard}>
        <View style={styles.hudRow}>
          <Text style={styles.hudLabel}>Level {level} Goal</Text>
          <Text style={styles.hudValue}>
            {levelScore} / {targetScore} pts
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${fullnessPct}%` }]} />
        </View>
      </View>

      {/* Interactive Stage */}
      <Pressable
        style={styles.stage}
        onLayout={handleStageLayout}
        onPress={(e) => movePetToTap(e.nativeEvent.locationX)}
      >
        <View style={styles.stageHorizon} />
        {treats.map((t) => {
          const tc = TREAT_COLORS[t.kind];
          return (
            <View
              key={t.id}
              pointerEvents="none"
              style={[
                styles.treatItem,
                {
                  left: `${t.x}%`,
                  top: `${t.y}%`,
                },
              ]}
            >
              <Svg width={30} height={30} viewBox="0 0 30 30">
                <Circle cx={15} cy={15} r={13} fill={tc.sub} stroke={tc.main} strokeWidth={2} />
                <Rect x={7} y={9} width={16} height={9} rx={4.5} fill={tc.main} />
              </Svg>
            </View>
          );
        })}

        <View
          pointerEvents="none"
          style={[
            styles.petContainer,
            {
              left: `${petX}%`,
              transform: [{ translateX: -34 }, { scale: happyFlash ? 1.12 : 1 }],
            },
          ]}
        >
          <PetAvatarSVG avatarId={petId} happy={happyFlash} size={68} />
        </View>
      </Pressable>

      {/* Directional Nudge Buttons */}
      <View style={styles.nudgeRow}>
        <Pressable
          style={styles.nudgeBtn}
          onPress={() => setPetX((x) => Math.max(12, x - 14))}
        >
          <MedicalIcon name="arrowLeft" size={18} color={COLORS.sageDark} />
          <Text style={styles.nudgeText}>Move Left</Text>
        </Pressable>
        <Pressable
          style={styles.nudgeBtn}
          onPress={() => setPetX((x) => Math.min(88, x + 14))}
        >
          <Text style={styles.nudgeText}>Move Right</Text>
          <MedicalIcon name="arrow" size={18} color={COLORS.sageDark} />
        </Pressable>
      </View>

      <PositiveReaffirmationModal
        visible={modalVisible}
        gameTitle={activePet.name}
        level={level}
        scoreLabel={`Saved: ${totalPoints} Total Pts`}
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
  rightPills: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  totalPtsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.coralSoft,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  totalPtsText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.coral,
  },
  timerBadge: {
    backgroundColor: COLORS.mint,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  timerText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  header: {
    alignItems: "center",
    marginBottom: 10,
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
    fontSize: 12.5,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 2,
  },
  avatarBar: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    gap: 8,
  },
  avatarBarLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
  avatarRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  avatarChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.canvas,
  },
  avatarChipActive: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.sage,
  },
  avatarChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  avatarChipTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  hudCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    gap: 8,
  },
  hudRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  hudLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
  hudValue: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.borderSoft,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.coral,
    borderRadius: 4,
  },
  stage: {
    height: 280,
    backgroundColor: "#EDF6F4",
    borderRadius: RADII.xl,
    borderWidth: 1.5,
    borderColor: COLORS.mintBorder,
    overflow: "hidden",
    position: "relative",
    ...SHADOWS.card,
  },
  stageHorizon: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 52,
    backgroundColor: "#D6ECE7",
    borderTopWidth: 1,
    borderTopColor: "#BEE0D9",
  },
  treatItem: {
    position: "absolute",
    marginLeft: -15,
    marginTop: -15,
  },
  petContainer: {
    position: "absolute",
    bottom: 12,
  },
  nudgeRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  nudgeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    paddingVertical: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  nudgeText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
});
