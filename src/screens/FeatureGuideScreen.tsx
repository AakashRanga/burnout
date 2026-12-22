import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { MedicalIcon } from "@/components/MedicalIcons";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { CBIScoreSummary } from "@/data/cbiQuestions";
import { GUIDE_SLIDES } from "@/data/reaffirmations";
import { useResponsive } from "@/hooks/useResponsive";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

function SlideIllustration({ index }: { index: number }) {
  if (index === 0) {
    return (
      <Svg width={150} height={120} viewBox="0 0 150 120">
        <Circle cx={75} cy={60} r={52} fill={COLORS.mint} />
        <Circle cx={75} cy={60} r={40} fill="#FFFFFF" stroke={COLORS.sage} strokeWidth={2.5} strokeDasharray="6 4" />
        <Path d="M75 34v26l16 10" stroke={COLORS.sage} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Circle cx={75} cy={60} r={4.5} fill={COLORS.coral} />
      </Svg>
    );
  }
  if (index === 1) {
    return (
      <Svg width={150} height={120} viewBox="0 0 150 120">
        <Rect x={24} y={14} width={44} height={44} rx={12} fill={COLORS.mint} stroke={COLORS.sage} strokeWidth={1.5} />
        <Rect x={82} y={14} width={44} height={44} rx={12} fill={COLORS.coralSoft} stroke={COLORS.coral} strokeWidth={1.5} />
        <Rect x={24} y={66} width={44} height={44} rx={12} fill={COLORS.skySoft} stroke={COLORS.sky} strokeWidth={1.5} />
        <Rect x={82} y={66} width={44} height={44} rx={12} fill={COLORS.lavenderSoft} stroke={COLORS.lavender} strokeWidth={1.5} />
        <Circle cx={46} cy={36} r={10} fill={COLORS.sage} />
        <Path d="M104 26l4 8 8 1.2-6 5.8 1.4 8-7.4-4-7.4 4 1.4-8-6-5.8 8-1.2z" fill={COLORS.coral} />
        <Circle cx={46} cy={88} r={9} fill={COLORS.sky} />
        <Path d="M96 88h16M104 80v16" stroke={COLORS.lavender} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={150} height={120} viewBox="0 0 150 120">
      <Rect x={18} y={18} width={114} height={84} rx={18} fill="#1E4B49" />
      <Circle cx={104} cy={42} r={12} fill="#F4D39B" opacity={0.9} />
      <Path d="M18 82Q52 54 88 74T132 66L132 102L18 102Z" fill="#2F6E6A" />
      <Path d="M18 90Q64 68 102 86T132 82L132 102L18 102Z" fill={COLORS.sage} />
      <Circle cx={75} cy={58} r={14} fill="rgba(255,255,255,0.22)" />
      <Path d="M71 52v12l11-6-11-6Z" fill="#FFFFFF" />
    </Svg>
  );
}

export function FeatureGuideScreen({
  baselineSummary,
  onBack,
  onComplete,
}: {
  baselineSummary?: CBIScoreSummary | null;
  onBack: () => void;
  onComplete: () => void;
}) {
  const { formMaxWidth } = useResponsive();
  const [slide, setSlide] = useState(0);
  const current = GUIDE_SLIDES[slide];

  return (
    <ResponsiveShell maxWidth={formMaxWidth}>
      <View style={styles.shell}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <MedicalIcon name="leaf" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>
              Calm<Text style={{ color: COLORS.sage }}>ICU</Text>
            </Text>
          </View>
          <Text style={styles.stepTag}>Step 3 of 3 · App Guide</Text>
        </View>

        {baselineSummary && (
          <View style={styles.baselineBanner}>
            <MedicalIcon name="check" size={16} color={COLORS.sageDark} />
            <Text style={styles.baselineText}>
              Baseline CBI Saved: <Text style={{ fontWeight: "700" }}>{baselineSummary.overall_score}</Text>{" "}
              ({baselineSummary.severity} Burnout)
            </Text>
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.illustrationBox}>
            <SlideIllustration index={slide} />
          </View>

          <Text style={styles.eyebrow}>{current.eyebrow.toUpperCase()}</Text>
          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.desc}>{current.description}</Text>

          <View style={styles.points}>
            {current.points.map((pt) => (
              <View key={pt} style={styles.pointRow}>
                <View style={styles.pointCheck}>
                  <MedicalIcon name="check" size={12} color={COLORS.sageDark} />
                </View>
                <Text style={styles.pointText}>{pt}</Text>
              </View>
            ))}
          </View>

          {/* Dots */}
          <View style={styles.dots}>
            {GUIDE_SLIDES.map((s, idx) => (
              <Pressable
                key={s.title}
                onPress={() => setSlide(idx)}
                style={[styles.dot, idx === slide && styles.dotActive]}
              />
            ))}
          </View>
        </View>

        <View style={styles.footer}>
          <Pressable
            style={styles.backBtn}
            onPress={() => (slide === 0 ? onBack() : setSlide(slide - 1))}
          >
            <MedicalIcon name="arrowLeft" size={17} color={COLORS.inkSecondary} />
            <Text style={styles.backText}>{slide === 0 ? "Back" : "Previous"}</Text>
          </Pressable>

          {slide < GUIDE_SLIDES.length - 1 ? (
            <Pressable style={styles.nextBtn} onPress={() => setSlide(slide + 1)}>
              <Text style={styles.nextText}>Next Feature</Text>
              <MedicalIcon name="arrow" size={17} color="#FFFFFF" />
            </Pressable>
          ) : (
            <Pressable style={[styles.nextBtn, styles.enterBtn]} onPress={onComplete}>
              <Text style={styles.nextText}>Enter Wellness Dashboard</Text>
              <MedicalIcon name="arrow" size={17} color="#FFFFFF" />
            </Pressable>
          )}
        </View>
      </View>
    </ResponsiveShell>
  );
}

const styles = StyleSheet.create({
  shell: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    ...SHADOWS.card,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSoft,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.ink,
  },
  stepTag: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  baselineBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.mint,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.mintBorder,
  },
  baselineText: {
    fontSize: 12.5,
    color: COLORS.sageDark,
  },
  body: {
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  illustrationBox: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    marginBottom: 4,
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
    textAlign: "center",
  },
  desc: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.muted,
    textAlign: "center",
    maxWidth: 460,
  },
  points: {
    width: "100%",
    gap: 9,
    marginTop: 6,
  },
  pointRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surfaceTint,
    padding: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  pointCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  pointText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: COLORS.ink,
  },
  dots: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: COLORS.sage,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSoft,
    gap: 12,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  nextBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.sage,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
  },
  enterBtn: {
    backgroundColor: COLORS.sageDark,
  },
  nextText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
