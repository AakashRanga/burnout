import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";
import { MedicalIcon } from "./MedicalIcons";

export function PositiveReaffirmationModal({
  visible,
  gameTitle,
  level,
  scoreLabel,
  durationSeconds,
  reaffirmation,
  onNextLevel,
  onReturnHome,
  hasNextLevel = true,
}: {
  visible: boolean;
  gameTitle: string;
  level: number;
  scoreLabel?: string;
  durationSeconds: number;
  reaffirmation: string;
  onNextLevel: () => void;
  onReturnHome: () => void;
  hasNextLevel?: boolean;
}) {
  const mins = Math.floor(durationSeconds / 60);
  const secs = durationSeconds % 60;
  const formatted = `${mins}m ${String(secs).padStart(2, "0")}s`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onReturnHome}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.lotusWrap}>
            <Svg width={68} height={68} viewBox="0 0 68 68">
              <Circle cx={34} cy={34} r={32} fill={COLORS.mint} />
              <Path
                d="M34 14C27 23 27 35 34 45C41 35 41 23 34 14Z"
                fill={COLORS.sage}
                opacity={0.9}
              />
              <Path
                d="M21 22C21 31 27 39 34 44C30 34 26 26 21 22Z"
                fill={COLORS.sageLight}
                opacity={0.85}
              />
              <Path
                d="M47 22C47 31 41 39 34 44C38 34 42 26 47 22Z"
                fill={COLORS.sageLight}
                opacity={0.85}
              />
              <Circle cx={34} cy={47} r={3.5} fill={COLORS.coral} />
            </Svg>
          </View>

          <Text style={styles.eyebrow}>{gameTitle.toUpperCase()}</Text>
          <Text style={styles.title}>Level {level} Complete!</Text>

          <View style={styles.quoteBox}>
            <Text style={styles.quoteMark}>“</Text>
            <Text style={styles.quoteText}>{reaffirmation}</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statPill}>
              <MedicalIcon name="sparkles" size={16} color={COLORS.sage} />
              <Text style={styles.statText}>Time: {formatted}</Text>
            </View>
            {scoreLabel ? (
              <View style={styles.statPill}>
                <MedicalIcon name="award" size={16} color={COLORS.coral} />
                <Text style={styles.statText}>{scoreLabel}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.actions}>
            {hasNextLevel && (
              <Pressable style={styles.primaryBtn} onPress={onNextLevel}>
                <Text style={styles.primaryText}>Continue to Level {level + 1}</Text>
                <MedicalIcon name="arrow" size={18} color="#FFFFFF" />
              </Pressable>
            )}
            <Pressable style={styles.secondaryBtn} onPress={onReturnHome}>
              <Text style={styles.secondaryText}>Back to Wellness Home</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(22, 36, 54, 0.56)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 26,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
    ...SHADOWS.card,
  },
  lotusWrap: {
    marginBottom: 12,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: COLORS.sage,
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.ink,
    marginBottom: 14,
  },
  quoteBox: {
    width: "100%",
    backgroundColor: COLORS.mint,
    borderRadius: RADII.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  quoteMark: {
    fontSize: 28,
    lineHeight: 28,
    fontWeight: "700",
    color: COLORS.sage,
    marginBottom: 2,
  },
  quoteText: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.ink,
    fontWeight: "500",
  },
  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "center",
    marginBottom: 20,
  },
  statPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.canvas,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  actions: {
    width: "100%",
    gap: 10,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.sage,
    paddingVertical: 14,
    borderRadius: RADII.md,
  },
  primaryText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryText: {
    color: COLORS.inkSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
});
