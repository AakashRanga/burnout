import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { JPMRHybridStudio, MuscleGroupKey } from "@/components/JPMRArticulatedRig";
import { MedicalIcon } from "@/components/MedicalIcons";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { useResponsive } from "@/hooks/useResponsive";
import { logActivitySession } from "@/services/api";
import {
  playPhaseChime,
  speakGuidedCue,
  stopVoiceGuidance,
  triggerSuccessHaptic,
} from "@/services/audio";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

interface JPMRGroup {
  key: MuscleGroupKey;
  muscle: string;
  targetArea: string;
  tenseCue: string;
  releaseCue: string;
  tenseVoice: string;
  releaseVoice: string;
}

const TENSE_DURATION = 8;
const RELEASE_DURATION = 13;

const JPMR_GROUPS: JPMRGroup[] = [
  {
    key: "hands",
    muscle: "Hands & Forearms",
    targetArea: "Forearms, Wrists & Fingers",
    tenseCue: "Curl both hands into gentle fists and hold.",
    releaseCue: "Open palms wide, soften wrists, and breathe.",
    tenseVoice:
      "Focus on your hands and forearms. Curl both hands into gentle fists and hold the warmth.",
    releaseVoice:
      "Now release slowly. Open your palms wide, soften your wrists, and let the tension melt away.",
  },
  {
    key: "shoulders",
    muscle: "Shoulders & Neck",
    targetArea: "Upper Trapezius & Neck",
    tenseCue: "Shrug both shoulders up toward your ears.",
    releaseCue: "Drop shoulders low and lengthen your neck.",
    tenseVoice:
      "Now focus on your shoulders. Lift both shoulders gently toward your ears and hold smoothly.",
    releaseVoice:
      "Now let go completely. Drop your shoulders all the way down and let your neck lengthen.",
  },
  {
    key: "face",
    muscle: "Face & Jaw",
    targetArea: "Brow, Eyes & Jawline",
    tenseCue: "Squint eyes gently and press lips together.",
    releaseCue: "Smooth your brow and drop your jaw relaxed.",
    tenseVoice:
      "Bring attention to your face. Gently squint your eyes and press your lips together.",
    releaseVoice:
      "Now release deeply. Smooth your forehead, unclench your jaw, and soften your face.",
  },
  {
    key: "chest",
    muscle: "Chest & Upper Back",
    targetArea: "Pectorals & Shoulder Blades",
    tenseCue: "Breathe in deep and draw shoulder blades back.",
    releaseCue: "Exhale slowly and let your chest settle soft.",
    tenseVoice:
      "Now focus on your chest. Breathe in deep to expand your ribcage and draw shoulder blades back.",
    releaseVoice:
      "Now exhale slowly and let go. Allow your chest to soften and breathe effortlessly.",
  },
  {
    key: "legs",
    muscle: "Legs & Feet",
    targetArea: "Calves, Ankles & Toes",
    tenseCue: "Press heels down, tighten calves, and curl toes.",
    releaseCue: "Uncurl toes and feel warm heaviness flow down.",
    tenseVoice:
      "Finally, focus on your legs and feet. Press your heels down, tighten calves, and curl your toes.",
    releaseVoice:
      "Now release all tension. Uncurl your toes, flatten your feet, and rest completely grounded.",
  },
];

export function JPMRScreen({
  studyId,
  onExit,
}: {
  studyId: string;
  onExit: () => void;
}) {
  const { formMaxWidth } = useResponsive();
  const [groupIdx, setGroupIdx] = useState(0);
  const [mode, setMode] = useState<"tense" | "release">("tense");
  const [secLeft, setSecLeft] = useState(TENSE_DURATION);
  const [paused, setPaused] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [completed, setCompleted] = useState(false);

  const tensionAnim = useRef(new Animated.Value(0)).current;
  const elapsedRef = useRef(0);
  const speechDoneRef = useRef(true);
  const voiceOnRef = useRef(voiceOn);
  voiceOnRef.current = voiceOn;

  const current = JPMR_GROUPS[groupIdx];

  // Continuous, unbroken voice cue per phase
  useEffect(() => {
    if (paused || completed) {
      speechDoneRef.current = true;
      void stopVoiceGuidance();
      return;
    }

    void playPhaseChime(mode === "tense" ? 0 : 2);

    if (!voiceOn) {
      speechDoneRef.current = true;
      void stopVoiceGuidance();
      return;
    }

    speechDoneRef.current = false;
    const spokenText = mode === "tense" ? current.tenseVoice : current.releaseVoice;
    void speakGuidedCue(spokenText, {
      rate: 0.9,
      onDone: () => {
        speechDoneRef.current = true;
      },
    });
  }, [groupIdx, mode, paused, completed, voiceOn]);

  useEffect(() => {
    return () => {
      void stopVoiceGuidance();
    };
  }, []);

  // Animate 3D avatar pose frames smoothly
  useEffect(() => {
    if (paused || completed) {
      tensionAnim.stopAnimation();
      return;
    }

    if (mode === "tense") {
      tensionAnim.setValue(0);
      Animated.sequence([
        Animated.timing(tensionAnim, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(tensionAnim, {
              toValue: 0.88,
              duration: 950,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: false,
            }),
            Animated.timing(tensionAnim, {
              toValue: 1.0,
              duration: 950,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: false,
            }),
          ]),
        ),
      ]).start();
    } else {
      tensionAnim.setValue(1);
      Animated.timing(tensionAnim, {
        toValue: 0,
        duration: 3800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    }
  }, [mode, groupIdx, paused, completed]);

  const advancePhaseOrGroup = () => {
    if (mode === "tense") {
      setMode("release");
      setSecLeft(RELEASE_DURATION);
      return;
    }
    if (groupIdx < JPMR_GROUPS.length - 1) {
      setGroupIdx((g) => g + 1);
      setMode("tense");
      setSecLeft(TENSE_DURATION);
      return;
    }
    triggerSuccessHaptic();
    setCompleted(true);
    void stopVoiceGuidance();
    void logActivitySession({
      study_id: studyId,
      activity_type: "jpmr",
      activity_name: "JPMR Muscle Relaxation",
      level: 1,
      duration_seconds: elapsedRef.current,
      completed: true,
      exited_early: false,
      score: 100,
    });
  };

  useEffect(() => {
    if (paused || completed) return;
    const t = setInterval(() => {
      elapsedRef.current += 1;
      setSecLeft((s) => {
        if (s > 1) return s - 1;
        if (voiceOnRef.current && !speechDoneRef.current) {
          return 1;
        }
        advancePhaseOrGroup();
        return s;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [paused, completed, mode, groupIdx, studyId]);

  const togglePause = () => {
    const nextPaused = !paused;
    if (nextPaused) {
      void stopVoiceGuidance();
    }
    setPaused(nextPaused);
  };

  const selectGroup = (idx: number) => {
    void stopVoiceGuidance();
    speechDoneRef.current = true;
    setGroupIdx(idx);
    setMode("tense");
    setSecLeft(TENSE_DURATION);
    setCompleted(false);
  };

  const handleExit = () => {
    void stopVoiceGuidance();
    if (!completed && elapsedRef.current >= 5) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "jpmr",
        activity_name: "JPMR Muscle Relaxation",
        level: 1,
        duration_seconds: elapsedRef.current,
        completed: false,
        exited_early: true,
        score: 0,
      });
    }
    onExit();
  };

  const barWidthPct = tensionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["8%", "100%"],
  });

  return (
    <ResponsiveShell maxWidth={Math.max(formMaxWidth, 760)}>
      <View style={styles.topbar}>
        <Pressable style={styles.exitBtn} onPress={handleExit}>
          <MedicalIcon name="arrowLeft" size={18} color={COLORS.ink} />
          <Text style={styles.exitText}>Exit</Text>
        </Pressable>
        <Pressable
          style={[styles.voicePill, voiceOn && styles.voicePillActive]}
          onPress={() => {
            if (voiceOn) {
              void stopVoiceGuidance();
              speechDoneRef.current = true;
            }
            setVoiceOn(!voiceOn);
          }}
        >
          <MedicalIcon
            name={voiceOn ? "volume" : "volumeMute"}
            size={16}
            color={voiceOn ? COLORS.sageDark : COLORS.muted}
          />
          <Text style={styles.voiceText}>Voice: {voiceOn ? "On" : "Off"}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>JPMR Muscle Relaxation</Text>

        {!completed && (
          <View style={styles.groupTabs}>
            {JPMR_GROUPS.map((g, idx) => (
              <Pressable
                key={g.key}
                style={[styles.groupChip, groupIdx === idx && styles.groupChipActive]}
                onPress={() => selectGroup(idx)}
              >
                <Text
                  style={[
                    styles.groupChipText,
                    groupIdx === idx && styles.groupChipTextActive,
                  ]}
                >
                  {idx + 1}. {g.muscle.split(" ")[0]}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {!completed ? (
          <>
            {/* Unobstructed Full-Visibility 3D Avatar Video */}
            <JPMRHybridStudio
              key={current.key}
              groupKey={current.key}
              mode={mode}
              paused={paused}
              tensionAnim={tensionAnim}
            />

            {/* Compact Phase + Timer + Cue below the video */}
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.timerCircle,
                  mode === "tense" ? styles.timerTense : styles.timerRelease,
                ]}
              >
                <Text style={styles.timerNum}>{paused ? "—" : `${secLeft}s`}</Text>
                <Text style={styles.timerLabel}>
                  {paused ? "Paused" : mode === "tense" ? "Tense" : "Release"}
                </Text>
              </View>

              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.phaseTag}>
                  {mode === "tense" ? "GENTLE TENSE" : "DEEP RELEASE"} · {current.targetArea}
                </Text>
                <Text style={styles.muscleName}>{current.muscle}</Text>
                <Text style={styles.cueSummary}>
                  {paused
                    ? "Session paused — press Resume when ready."
                    : mode === "tense"
                      ? current.tenseCue
                      : current.releaseCue}
                </Text>
              </View>
            </View>

            {/* Muscle Engagement Progress Bar */}
            <View style={styles.waveTrack}>
              <Animated.View
                style={[
                  styles.waveFill,
                  {
                    width: barWidthPct,
                    backgroundColor: mode === "tense" ? COLORS.coral : COLORS.sage,
                  },
                ]}
              />
            </View>

            {/* Controls immediately visible */}
            <View style={styles.actions}>
              <Pressable style={styles.pauseBtn} onPress={togglePause}>
                <MedicalIcon name={paused ? "play" : "pause"} size={17} color="#FFFFFF" />
                <Text style={styles.pauseText}>{paused ? "Resume" : "Pause"}</Text>
              </Pressable>
              <Pressable
                style={styles.skipBtn}
                onPress={() => {
                  void stopVoiceGuidance();
                  speechDoneRef.current = true;
                  if (groupIdx < JPMR_GROUPS.length - 1) {
                    setGroupIdx(groupIdx + 1);
                    setMode("tense");
                    setSecLeft(TENSE_DURATION);
                  } else {
                    setCompleted(true);
                  }
                }}
              >
                <Text style={styles.skipText}>Next Group</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.doneBox}>
            <View style={styles.doneCircle}>
              <MedicalIcon name="heart" size={28} color={COLORS.sage} />
            </View>
            <Text style={styles.muscleName}>Body Tension Released</Text>
            <Text style={styles.doneText}>
              You completed all 5 progressive muscle relaxation groups.
            </Text>
            <Pressable style={styles.pauseBtn} onPress={onExit}>
              <Text style={styles.pauseText}>Return to Wellness Home</Text>
            </Pressable>
          </View>
        )}
      </View>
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
    gap: 7,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  exitText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.ink,
  },
  voicePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  voicePillActive: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.mintBorder,
  },
  voiceText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: 12,
    ...SHADOWS.card,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.ink,
    textAlign: "center",
  },
  groupTabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
  },
  groupChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  groupChipActive: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.sage,
  },
  groupChipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  groupChipTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  statusRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingTop: 2,
  },
  timerCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
  },
  timerTense: {
    backgroundColor: COLORS.coralSoft,
    borderColor: COLORS.coral,
  },
  timerRelease: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.sage,
  },
  timerNum: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.ink,
  },
  timerLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
  phaseTag: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.4,
    color: COLORS.sage,
  },
  muscleName: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
  },
  cueSummary: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.muted,
    fontWeight: "500",
  },
  waveTrack: {
    width: "100%",
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.borderSoft,
    overflow: "hidden",
  },
  waveFill: {
    height: "100%",
    borderRadius: 4,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  pauseBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.sage,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
  },
  pauseText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "700",
  },
  skipBtn: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.canvas,
  },
  skipText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  doneBox: {
    width: "100%",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
  },
  doneCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  doneText: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.muted,
    textAlign: "center",
  },
});
