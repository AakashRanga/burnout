import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { MedicalIcon } from "@/components/MedicalIcons";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { useResponsive } from "@/hooks/useResponsive";
import { logActivitySession } from "@/services/api";
import {
  playPhaseChime,
  speakGuidedCue,
  startAmbientAudio,
  stopAmbientAudio,
  stopVoiceGuidance,
} from "@/services/audio";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

const PHASES = [
  {
    key: "inhale",
    label: "Inhale",
    sub: "4s",
    instruction: "Breathe In Slowly...",
    audioCue: "Breathe in",
    color: "#3F9B93",
  },
  {
    key: "hold1",
    label: "Hold",
    sub: "4s before exhale",
    instruction: "Hold Gently...",
    audioCue: "Hold",
    color: "#5A8BB0",
  },
  {
    key: "exhale",
    label: "Exhale",
    sub: "4s",
    instruction: "Exhale Slowly...",
    audioCue: "Exhale",
    color: "#2A7B76",
  },
  {
    key: "hold2",
    label: "Hold",
    sub: "4s after exhale",
    instruction: "Hold Still...",
    audioCue: "Hold",
    color: "#7F73B5",
  },
];

export function BoxBreathingScreen({
  studyId,
  onExit,
}: {
  studyId: string;
  onExit: () => void;
}) {
  const { formMaxWidth } = useResponsive();

  const [durationMins, setDurationMins] = useState(2);
  const [remaining, setRemaining] = useState(120);
  const [phase, setPhase] = useState(0);
  const [phaseRemaining, setPhaseRemaining] = useState(4);
  const [paused, setPaused] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [rainOn, setRainOn] = useState(true);
  const [completedModal, setCompletedModal] = useState(false);

  const orbScale = useRef(new Animated.Value(0.68)).current;
  const elapsedRef = useRef(0);
  const voiceRef = useRef(voiceOn);
  voiceRef.current = voiceOn;

  // Trigger audio cue whenever phase changes or session resumes
  const announcePhase = (phaseIdx: number) => {
    void playPhaseChime(phaseIdx);
    if (voiceRef.current) {
      void speakGuidedCue(PHASES[phaseIdx].audioCue, { rate: 0.9 });
    }
  };

  // Start ambient rain & initial Inhale cue on mount
  useEffect(() => {
    if (rainOn) startAmbientAudio("rain");
    announcePhase(0);
    return () => {
      stopAmbientAudio();
      stopVoiceGuidance();
    };
  }, []);

  // Animate orb smoothly per 4-second phase:
  // 0 (Inhale): expand 0.68 -> 1.04 over 4000ms
  // 1 (Hold before exhale): stay steady at 1.04
  // 2 (Exhale): contract 1.04 -> 0.68 over 4000ms
  // 3 (Hold after exhale): stay steady at 0.68
  useEffect(() => {
    if (paused || completedModal) return;
    if (phase === 0) {
      orbScale.setValue(0.68);
      Animated.timing(orbScale, {
        toValue: 1.04,
        duration: 4000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start();
    } else if (phase === 1) {
      orbScale.setValue(1.04);
    } else if (phase === 2) {
      orbScale.setValue(1.04);
      Animated.timing(orbScale, {
        toValue: 0.68,
        duration: 4000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start();
    } else {
      orbScale.setValue(0.68);
    }
  }, [phase, paused, completedModal]);

  // 1-second precision loop for 4-4-4-4 box breathing
  useEffect(() => {
    if (paused || completedModal) return;

    const timer = setInterval(() => {
      elapsedRef.current += 1;
      setRemaining((prev) => {
        if (prev <= 1) {
          stopAmbientAudio();
          stopVoiceGuidance();
          setCompletedModal(true);
          void logActivitySession({
            study_id: studyId,
            activity_type: "breathing",
            activity_name: "Box Breathing 4-4-4-4",
            level: 1,
            duration_seconds: durationMins * 60,
            completed: true,
            exited_early: false,
            score: 100,
          });
          return 0;
        }
        return prev - 1;
      });

      setPhaseRemaining((prevPhaseSec) => {
        if (prevPhaseSec <= 1) {
          setPhase((curr) => {
            const nextPhase = (curr + 1) % PHASES.length;
            announcePhase(nextPhase);
            return nextPhase;
          });
          return 4;
        }
        return prevPhaseSec - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [paused, completedModal, durationMins]);

  const chooseDuration = (mins: number) => {
    setDurationMins(mins);
    setRemaining(mins * 60);
    setPhase(0);
    setPhaseRemaining(4);
    setPaused(false);
    setCompletedModal(false);
    elapsedRef.current = 0;
    if (rainOn) startAmbientAudio("rain");
    announcePhase(0);
  };

  const togglePause = () => {
    if (paused) {
      if (rainOn) startAmbientAudio("rain");
      announcePhase(phase);
      setPaused(false);
    } else {
      stopAmbientAudio();
      stopVoiceGuidance();
      setPaused(true);
    }
  };

  const toggleRain = () => {
    if (rainOn) {
      stopAmbientAudio();
      setRainOn(false);
    } else {
      if (!paused) startAmbientAudio("rain");
      setRainOn(true);
    }
  };

  const toggleVoice = () => {
    if (voiceOn) {
      stopVoiceGuidance();
      setVoiceOn(false);
    } else {
      setVoiceOn(true);
      if (!paused) speakGuidedCue(PHASES[phase].audioCue);
    }
  };

  const handleExit = () => {
    stopAmbientAudio();
    stopVoiceGuidance();
    if (!completedModal && elapsedRef.current >= 5) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "breathing",
        activity_name: "Box Breathing 4-4-4-4",
        level: 1,
        duration_seconds: elapsedRef.current,
        completed: false,
        exited_early: true,
        score: 0,
      });
    }
    onExit();
  };

  const formattedTime = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(
    remaining % 60,
  ).padStart(2, "0")}`;

  const currentPhase = PHASES[phase];

  return (
    <ResponsiveShell maxWidth={formMaxWidth} backgroundColor="#112A2A">
      {/* Top Bar */}
      <View style={styles.topbar}>
        <Pressable style={styles.topBtn} onPress={handleExit}>
          <MedicalIcon name="arrowLeft" size={17} color="#E6F4F1" />
          <Text style={styles.topBtnText}>Exit</Text>
        </Pressable>

        <View style={styles.durationRow}>
          {[2, 3, 5].map((mins) => (
            <Pressable
              key={mins}
              style={[styles.durPill, durationMins === mins && styles.durPillActive]}
              onPress={() => chooseDuration(mins)}
            >
              <Text
                style={[styles.durText, durationMins === mins && styles.durTextActive]}
              >
                {mins} Min
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.countdownPill}>
          <Text style={styles.countdownText}>{formattedTime}</Text>
        </View>
      </View>

      {/* Title */}
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>GUIDED 4-4-4-4 RELAXATION</Text>
        <Text style={styles.title}>Box Breathing</Text>
        <Text style={styles.sub}>
          4s Inhale · 4s Hold · 4s Exhale · 4s Hold (with synchronized voice & chimes)
        </Text>
      </View>

      {/* Breathing Pacer Orb */}
      <View style={styles.pacerCard}>
        <View style={styles.orbFrame}>
          <View style={styles.orbOuterRing} />
          <Animated.View
            style={[
              styles.orb,
              {
                backgroundColor: currentPhase.color,
                transform: [{ scale: orbScale }],
              },
            ]}
          />
          <View style={styles.orbCenterText}>
            <Text style={styles.phaseInstruction}>
              {paused ? "Session Paused" : currentPhase.instruction}
            </Text>
            <Text style={styles.phaseSeconds}>{paused ? "—" : `${phaseRemaining}s`}</Text>
          </View>
        </View>

        {/* 4-Phase Box Indicator */}
        <View style={styles.phaseSteps}>
          {PHASES.map((item, idx) => {
            const active = idx === phase && !paused;
            const done = idx < phase;
            return (
              <View
                key={`${item.key}-${idx}`}
                style={[
                  styles.phaseStep,
                  active && styles.phaseStepActive,
                  done && styles.phaseStepDone,
                ]}
              >
                <View style={[styles.stepDot, active && styles.stepDotActive]}>
                  <Text style={styles.stepDotText}>{idx + 1}</Text>
                </View>
                <Text style={[styles.stepLabel, active && styles.stepLabelActive]}>
                  {item.label}
                </Text>
                <Text style={styles.stepSub}>{item.sub}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Audio Controls */}
      <View style={styles.togglesGrid}>
        <Pressable
          style={[styles.toggleCard, voiceOn && styles.toggleCardActive]}
          onPress={toggleVoice}
        >
          <MedicalIcon
            name={voiceOn ? "volume" : "volumeMute"}
            size={20}
            color={voiceOn ? "#9DE0D6" : "#8FA9A5"}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleSmall}>4-4-4-4 Spoken Cues</Text>
            <Text style={styles.toggleTitle}>Guided Voice: {voiceOn ? "On" : "Off"}</Text>
          </View>
        </Pressable>

        <Pressable
          style={[styles.toggleCard, rainOn && styles.toggleCardActive]}
          onPress={toggleRain}
        >
          <MedicalIcon
            name="wind"
            size={20}
            color={rainOn ? "#9DE0D6" : "#8FA9A5"}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleSmall}>Ambient Nature</Text>
            <Text style={styles.toggleTitle}>Rain Audio: {rainOn ? "On" : "Off"}</Text>
          </View>
        </Pressable>
      </View>

      {/* Action Footer */}
      <View style={styles.actions}>
        <Pressable style={styles.pauseBtn} onPress={togglePause}>
          <MedicalIcon name={paused ? "play" : "pause"} size={18} color="#112A2A" />
          <Text style={styles.pauseBtnText}>
            {paused ? "Resume Session" : "Pause Session"}
          </Text>
        </Pressable>
        <Pressable style={styles.endBtn} onPress={handleExit}>
          <Text style={styles.endBtnText}>End Session</Text>
        </Pressable>
      </View>

      {completedModal && (
        <View style={styles.completeBanner}>
          <MedicalIcon name="check" size={20} color="#9DE0D6" />
          <View style={{ flex: 1 }}>
            <Text style={styles.completeTitle}>Box Breathing Complete!</Text>
            <Text style={styles.completeSub}>
              You completed {durationMins} minutes of 4-4-4-4 paced breathing.
            </Text>
          </View>
          <Pressable style={styles.doneBtn} onPress={onExit}>
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>
      )}
    </ResponsiveShell>
  );
}

const styles = StyleSheet.create({
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 18,
  },
  topBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADII.pill,
  },
  topBtnText: {
    color: "#E6F4F1",
    fontSize: 13,
    fontWeight: "600",
  },
  durationRow: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.08)",
    padding: 4,
    borderRadius: RADII.pill,
  },
  durPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  durPillActive: {
    backgroundColor: "#9DE0D6",
  },
  durText: {
    color: "#CBE7E2",
    fontSize: 12,
    fontWeight: "600",
  },
  durTextActive: {
    color: "#112A2A",
    fontWeight: "700",
  },
  countdownPill: {
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  countdownText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  intro: {
    alignItems: "center",
    marginBottom: 18,
    gap: 4,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: "#9DE0D6",
  },
  title: {
    fontSize: 27,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  sub: {
    fontSize: 12.5,
    color: "#B4D6D1",
    textAlign: "center",
  },
  pacerCard: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: RADII.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(157,224,214,0.18)",
    alignItems: "center",
    gap: 20,
    marginBottom: 16,
  },
  orbFrame: {
    width: 220,
    height: 220,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  orbOuterRing: {
    position: "absolute",
    width: 214,
    height: 214,
    borderRadius: 107,
    borderWidth: 1.5,
    borderColor: "rgba(157,224,214,0.28)",
    borderStyle: "dashed",
  },
  orb: {
    width: 170,
    height: 170,
    borderRadius: 85,
    opacity: 0.9,
  },
  orbCenterText: {
    position: "absolute",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  phaseInstruction: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  phaseSeconds: {
    fontSize: 34,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 2,
  },
  phaseSteps: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    width: "100%",
  },
  phaseStep: {
    flex: 1,
    minWidth: 72,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: RADII.md,
    padding: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  phaseStepActive: {
    backgroundColor: "rgba(157,224,214,0.2)",
    borderColor: "#9DE0D6",
  },
  phaseStepDone: {
    opacity: 0.75,
  },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  stepDotActive: {
    backgroundColor: "#9DE0D6",
  },
  stepDotText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  stepLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#DCEEEA",
  },
  stepLabelActive: {
    color: "#FFFFFF",
  },
  stepSub: {
    fontSize: 10,
    color: "#9EC2BD",
    textAlign: "center",
    marginTop: 1,
  },
  togglesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  toggleCard: {
    flex: 1,
    minWidth: 155,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: RADII.md,
    padding: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  toggleCardActive: {
    borderColor: "rgba(157,224,214,0.45)",
    backgroundColor: "rgba(157,224,214,0.12)",
  },
  toggleSmall: {
    fontSize: 11,
    color: "#9EC2BD",
  },
  toggleTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  pauseBtn: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#9DE0D6",
    paddingVertical: 14,
    borderRadius: RADII.md,
  },
  pauseBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#112A2A",
  },
  endBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingVertical: 14,
    borderRadius: RADII.md,
  },
  endBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  completeBanner: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(157,224,214,0.18)",
    borderWidth: 1,
    borderColor: "#9DE0D6",
    borderRadius: RADII.lg,
    padding: 14,
  },
  completeTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  completeSub: {
    fontSize: 12.5,
    color: "#CBE7E2",
  },
  doneBtn: {
    backgroundColor: "#9DE0D6",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  doneBtnText: {
    color: "#112A2A",
    fontWeight: "700",
  },
});
