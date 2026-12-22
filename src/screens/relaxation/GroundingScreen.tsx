import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MedicalIcon } from "@/components/MedicalIcons";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { useResponsive } from "@/hooks/useResponsive";
import { logActivitySession } from "@/services/api";
import {
  speakGuidedCue,
  stopVoiceGuidance,
  triggerGentleHaptic,
  triggerSuccessHaptic,
} from "@/services/audio";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

const GROUNDING_STEPS = [
  {
    count: 5,
    sense: "SEE",
    prompt: "Notice 5 calm details around you",
    examples: ["A soft lamp glow", "A plant or window light", "A smooth surface", "A gentle color", "Your steady hands"],
    cue: "Look around slowly and notice 5 things you can see right now.",
  },
  {
    count: 4,
    sense: "FEEL",
    prompt: "Notice 4 physical sensations",
    examples: ["Feet resting on the floor", "Cool air on your skin", "Fabric of your sleeve", "Back supported by the chair"],
    cue: "Now bring attention to 4 things you can physically feel.",
  },
  {
    count: 3,
    sense: "HEAR",
    prompt: "Listen for 3 quiet sounds",
    examples: ["Your own calm breath", "Distant ambient hum", "Subtle room stillness"],
    cue: "Listen gently and notice 3 sounds around you.",
  },
  {
    count: 2,
    sense: "SMELL",
    prompt: "Notice 2 subtle scents",
    examples: ["Fresh clean air", "A faint soothing aroma"],
    cue: "Take a slow breath in and notice 2 subtle scents.",
  },
  {
    count: 1,
    sense: "TASTE & BREATHE",
    prompt: "Take 1 slow grounding breath",
    examples: ["Notice one calm sensation and let your shoulders drop"],
    cue: "Finally, notice one comforting sensation and take one deep, grounding breath.",
  },
];

export function GroundingScreen({
  studyId,
  onExit,
}: {
  studyId: string;
  onExit: () => void;
}) {
  const { formMaxWidth } = useResponsive();
  const [stepIdx, setStepIdx] = useState(0);
  const [tappedCount, setTappedCount] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [completed, setCompleted] = useState(false);

  const step = GROUNDING_STEPS[stepIdx];

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => {
      clearInterval(t);
      stopVoiceGuidance();
    };
  }, []);

  useEffect(() => {
    if (voiceOn && !completed) {
      speakGuidedCue(step.cue);
    }
  }, [stepIdx, voiceOn, completed]);

  const handleTapItem = () => {
    triggerGentleHaptic();
    const next = tappedCount + 1;
    if (next >= step.count) {
      if (stepIdx < GROUNDING_STEPS.length - 1) {
        setStepIdx((i) => i + 1);
        setTappedCount(0);
      } else {
        triggerSuccessHaptic();
        setCompleted(true);
        stopVoiceGuidance();
        void logActivitySession({
          study_id: studyId,
          activity_type: "grounding",
          activity_name: "5-4-3-2-1 Grounding",
          level: 1,
          duration_seconds: elapsed,
          completed: true,
          exited_early: false,
          score: 100,
        });
      }
    } else {
      setTappedCount(next);
    }
  };

  const handleExit = () => {
    stopVoiceGuidance();
    if (!completed && elapsed >= 5) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "grounding",
        activity_name: "5-4-3-2-1 Grounding",
        level: 1,
        duration_seconds: elapsed,
        completed: false,
        exited_early: true,
        score: 0,
      });
    }
    onExit();
  };

  return (
    <ResponsiveShell maxWidth={formMaxWidth}>
      <View style={styles.topbar}>
        <Pressable style={styles.exitBtn} onPress={handleExit}>
          <MedicalIcon name="arrowLeft" size={18} color={COLORS.ink} />
          <Text style={styles.exitText}>Exit</Text>
        </Pressable>
        <Pressable
          style={[styles.voicePill, voiceOn && styles.voicePillActive]}
          onPress={() => {
            if (voiceOn) stopVoiceGuidance();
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
        <Text style={styles.eyebrow}>5-4-3-2-1 SENSORY GROUNDING</Text>
        <Text style={styles.title}>Anchor Yourself in the Present</Text>

        {!completed ? (
          <>
            <View style={styles.senseCircle}>
              <Text style={styles.senseNum}>{step.count}</Text>
              <Text style={styles.senseWord}>{step.sense}</Text>
            </View>

            <Text style={styles.prompt}>{step.prompt}</Text>

            <View style={styles.dotsRow}>
              {Array.from({ length: step.count }).map((_, i) => (
                <View
                  key={i}
                  style={[styles.dot, i < tappedCount && styles.dotDone]}
                >
                  {i < tappedCount && <MedicalIcon name="check" size={14} color="#FFFFFF" />}
                </View>
              ))}
            </View>

            <View style={styles.examplesBox}>
              {step.examples.map((ex) => (
                <Text key={ex} style={styles.exampleText}>
                  • {ex}
                </Text>
              ))}
            </View>

            <Pressable style={styles.ackBtn} onPress={handleTapItem}>
              <Text style={styles.ackText}>
                I Notice One ({tappedCount + 1} / {step.count})
              </Text>
              <MedicalIcon name="check" size={18} color="#FFFFFF" />
            </Pressable>
          </>
        ) : (
          <View style={styles.doneBox}>
            <View style={styles.doneIcon}>
              <MedicalIcon name="check" size={30} color={COLORS.sage} />
            </View>
            <Text style={styles.doneTitle}>Grounding Complete</Text>
            <Text style={styles.doneSub}>
              You reconnected with your surroundings in {elapsed} seconds. Carry this calm into
              the rest of your shift.
            </Text>
            <Pressable style={styles.ackBtn} onPress={onExit}>
              <Text style={styles.ackText}>Return to Wellness Home</Text>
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
    marginBottom: 14,
  },
  exitBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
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
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: 14,
    ...SHADOWS.card,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: COLORS.sage,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.ink,
    textAlign: "center",
  },
  senseCircle: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: COLORS.mint,
    borderWidth: 2,
    borderColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 6,
  },
  senseNum: {
    fontSize: 38,
    fontWeight: "700",
    color: COLORS.sageDark,
    lineHeight: 40,
  },
  senseWord: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: COLORS.sage,
  },
  prompt: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.ink,
    textAlign: "center",
  },
  dotsRow: {
    flexDirection: "row",
    gap: 10,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.canvas,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dotDone: {
    backgroundColor: COLORS.sage,
    borderColor: COLORS.sage,
  },
  examplesBox: {
    width: "100%",
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  exampleText: {
    fontSize: 13.5,
    color: COLORS.inkSecondary,
  },
  ackBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.sage,
    paddingVertical: 15,
    borderRadius: RADII.md,
    marginTop: 4,
  },
  ackText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  doneBox: {
    width: "100%",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
  },
  doneIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  doneTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.ink,
  },
  doneSub: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.muted,
    textAlign: "center",
  },
});
