import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";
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
import { RADII } from "@/theme/tokens";

const ZEN_SCENES = [
  {
    id: "forest",
    title: "Misty Pine Stream",
    subtitle: "Let your shoulders soften and release with every gentle breath...",
    sky: "#173736",
    hill1: "#255753",
    hill2: "#1D4643",
    sun: "#EED6A1",
  },
  {
    id: "lake",
    title: "Twilight Mountain Lake",
    subtitle: "Notice the quiet stillness of the water. Rest here for a moment.",
    sky: "#1B2E4B",
    hill1: "#2D4769",
    hill2: "#1F3451",
    sun: "#E5C9E2",
  },
  {
    id: "horizon",
    title: "Dawn Ocean Horizon",
    subtitle: "Breathe in peaceful clarity, and let go of the rush of the shift.",
    sky: "#223E47",
    hill1: "#335B66",
    hill2: "#264751",
    sun: "#F5C69D",
  },
];

export function ZenModeScreen({
  studyId,
  onExit,
}: {
  studyId: string;
  onExit: () => void;
}) {
  const { formMaxWidth } = useResponsive();
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false); // Pure singing bowl soundscape by default; user can enable calm voice!
  const [currentTime, setCurrentTime] = useState(0);
  const totalTime = 180;

  const orbPulse = useRef(new Animated.Value(0.88)).current;
  const timeRef = useRef(0);
  const scene = ZEN_SCENES[sceneIdx];

  useEffect(() => {
    if (soundOn && playing) {
      void startAmbientAudio("zen");
      void playPhaseChime(1);
    }
    if (voiceOn && playing) {
      void speakGuidedCue(scene.subtitle);
    }
    return () => {
      stopAmbientAudio();
      stopVoiceGuidance();
    };
  }, [sceneIdx]);

  useEffect(() => {
    if (!playing) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbPulse, {
          toValue: 1.12,
          duration: 3800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(orbPulse, {
          toValue: 0.88,
          duration: 3800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 1;
        timeRef.current = next;
        if (next >= totalTime) {
          setPlaying(false);
          stopAmbientAudio();
          stopVoiceGuidance();
          void logActivitySession({
            study_id: studyId,
            activity_type: "zen",
            activity_name: `Zen Mode: ${scene.title}`,
            level: 1,
            duration_seconds: totalTime,
            completed: true,
            exited_early: false,
            score: 100,
          });
          return totalTime;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [playing, scene.title, studyId]);

  const togglePlay = () => {
    if (playing) {
      stopAmbientAudio();
      stopVoiceGuidance();
      setPlaying(false);
    } else {
      if (soundOn) void startAmbientAudio("zen");
      setPlaying(true);
    }
  };

  const toggleSound = () => {
    if (soundOn) {
      stopAmbientAudio();
      setSoundOn(false);
    } else {
      if (playing) void startAmbientAudio("zen");
      setSoundOn(true);
    }
  };

  const toggleVoice = () => {
    if (voiceOn) {
      stopVoiceGuidance();
      setVoiceOn(false);
    } else {
      setVoiceOn(true);
      if (playing) void speakGuidedCue(scene.subtitle);
    }
  };

  const completeSession = () => {
    stopAmbientAudio();
    stopVoiceGuidance();
    void logActivitySession({
      study_id: studyId,
      activity_type: "zen",
      activity_name: `Zen Mode: ${scene.title}`,
      level: 1,
      duration_seconds: Math.max(10, timeRef.current),
      completed: true,
      exited_early: false,
      score: 100,
    });
    onExit();
  };

  const exitEarly = () => {
    stopAmbientAudio();
    stopVoiceGuidance();
    if (timeRef.current >= 5 && timeRef.current < totalTime) {
      void logActivitySession({
        study_id: studyId,
        activity_type: "zen",
        activity_name: `Zen Mode: ${scene.title}`,
        level: 1,
        duration_seconds: timeRef.current,
        completed: false,
        exited_early: true,
        score: 0,
      });
    }
    onExit();
  };

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const progressPct = Math.round((currentTime / totalTime) * 100);

  return (
    <ResponsiveShell maxWidth={formMaxWidth} backgroundColor="#0E2223">
      <View style={styles.topbar}>
        <Pressable style={styles.iconBtn} onPress={exitEarly}>
          <MedicalIcon name="arrowLeft" size={18} color="#E6F4F1" />
        </Pressable>
        <View style={styles.badge}>
          <MedicalIcon name="leaf" size={14} color="#9DE0D6" />
          <Text style={styles.badgeText}>Zen Mode · Singing Bowl Audio</Text>
        </View>
        <Pressable style={styles.iconBtn} onPress={toggleSound}>
          <MedicalIcon
            name={soundOn ? "volume" : "volumeMute"}
            size={18}
            color={soundOn ? "#9DE0D6" : "#8FA9A5"}
          />
        </Pressable>
      </View>

      {/* Scene Switcher */}
      <View style={styles.scenePills}>
        {ZEN_SCENES.map((s, idx) => (
          <Pressable
            key={s.id}
            style={[styles.scenePill, sceneIdx === idx && styles.scenePillActive]}
            onPress={() => setSceneIdx(idx)}
          >
            <Text style={[styles.scenePillText, sceneIdx === idx && styles.scenePillTextActive]}>
              {s.title}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Visual Zen Canvas */}
      <View style={styles.visualCard}>
        <Svg width="100%" height="100%" viewBox="0 0 360 240">
          <Rect x={0} y={0} width={360} height={240} fill={scene.sky} />
          <Circle cx={280} cy={62} r={28} fill={scene.sun} opacity={0.85} />
          <Circle cx={280} cy={62} r={48} fill={scene.sun} opacity={0.14} />
          <Path d="M0 155 Q95 102 195 148 T360 132 L360 240 L0 240 Z" fill={scene.hill1} />
          <Path d="M0 180 Q130 142 250 175 T360 165 L360 240 L0 240 Z" fill={scene.hill2} />
          <Ellipse cx={180} cy={214} rx={155} ry={16} fill="#FFFFFF" opacity={0.07} />
        </Svg>

        <Animated.View
          style={[
            styles.zenOrb,
            { transform: [{ scale: orbPulse }] },
          ]}
        >
          <View style={styles.zenOrbCore} />
        </Animated.View>

        <View style={styles.subtitleBox}>
          <Text style={styles.subtitleText}>{scene.subtitle}</Text>
        </View>
      </View>

      {/* Audio Options */}
      <View style={styles.audioOptionsRow}>
        <Pressable
          style={[styles.audioPill, soundOn && styles.audioPillActive]}
          onPress={toggleSound}
        >
          <MedicalIcon
            name={soundOn ? "volume" : "volumeMute"}
            size={15}
            color={soundOn ? "#0E2223" : "#B4D6D1"}
          />
          <Text style={[styles.audioPillText, soundOn && styles.audioPillTextActive]}>
            Zen Soundscape: {soundOn ? "On" : "Off"}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.audioPill, voiceOn && styles.audioPillActive]}
          onPress={toggleVoice}
        >
          <MedicalIcon
            name="sparkles"
            size={15}
            color={voiceOn ? "#0E2223" : "#B4D6D1"}
          />
          <Text style={[styles.audioPillText, voiceOn && styles.audioPillTextActive]}>
            Calm Voice: {voiceOn ? "On" : "Off"}
          </Text>
        </Pressable>
      </View>

      {/* Player Controls */}
      <View style={styles.controlsCard}>
        <View style={styles.playerRow}>
          <Pressable style={styles.playBtn} onPress={togglePlay}>
            <MedicalIcon name={playing ? "pause" : "play"} size={20} color="#0E2223" />
          </Pressable>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${progressPct}%` }]} />
            </View>
            <View style={styles.timeRow}>
              <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
              <Text style={styles.timeText}>{formatTime(totalTime)}</Text>
            </View>
          </View>
        </View>

        <Pressable style={styles.completeBtn} onPress={completeSession}>
          <MedicalIcon name="check" size={17} color="#FFFFFF" />
          <Text style={styles.completeBtnText}>Complete Zen Session</Text>
        </Pressable>
      </View>
    </ResponsiveShell>
  );
}

const styles = StyleSheet.create({
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  badgeText: {
    color: "#E6F4F1",
    fontSize: 12.5,
    fontWeight: "600",
  },
  scenePills: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 14,
  },
  scenePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  scenePillActive: {
    backgroundColor: "#9DE0D6",
  },
  scenePillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#B4D6D1",
  },
  scenePillTextActive: {
    color: "#0E2223",
    fontWeight: "700",
  },
  visualCard: {
    width: "100%",
    aspectRatio: 1.45,
    borderRadius: RADII.xl,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(157,224,214,0.22)",
    marginBottom: 12,
  },
  zenOrb: {
    position: "absolute",
    top: "30%",
    alignSelf: "center",
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "rgba(157,224,214,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  zenOrbCore: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(230,244,241,0.5)",
  },
  subtitleBox: {
    position: "absolute",
    bottom: 12,
    left: 14,
    right: 14,
    backgroundColor: "rgba(14,34,35,0.72)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  subtitleText: {
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    fontWeight: "500",
  },
  audioOptionsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  audioPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  audioPillActive: {
    backgroundColor: "#9DE0D6",
    borderColor: "#9DE0D6",
  },
  audioPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#B4D6D1",
  },
  audioPillTextActive: {
    color: "#0E2223",
    fontWeight: "700",
  },
  controlsCard: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: RADII.xl,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  playBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#9DE0D6",
    alignItems: "center",
    justifyContent: "center",
  },
  track: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.18)",
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: "#9DE0D6",
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  timeText: {
    fontSize: 11.5,
    color: "#B4D6D1",
    fontWeight: "600",
  },
  completeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#2A7B76",
    paddingVertical: 13,
    borderRadius: RADII.md,
  },
  completeBtnText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "700",
  },
});
