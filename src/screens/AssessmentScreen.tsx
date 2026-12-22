import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { MedicalIcon } from "@/components/MedicalIcons";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import {
  CBI_QUESTIONS,
  CBIQuestion,
  CBIScoreSummary,
  DEGREE_OPTIONS,
  FREQUENCY_OPTIONS,
} from "@/data/cbiQuestions";
import { useResponsive } from "@/hooks/useResponsive";
import {
  cmsQuestionsToAssessment,
  fetchCMSData,
  submitCBIAssessment,
} from "@/services/api";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

export function AssessmentScreen({
  studyId,
  phase = "baseline",
  onBack,
  onComplete,
}: {
  studyId: string;
  phase?: "baseline" | "week8";
  onBack: () => void;
  onComplete: (summary: CBIScoreSummary) => void;
}) {
  const { formMaxWidth } = useResponsive();
  const [questions, setQuestions] = useState<CBIQuestion[]>(CBI_QUESTIONS);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void fetchCMSData().then(({ questions: cmsList }) => {
      const mapped = cmsQuestionsToAssessment(cmsList);
      if (mapped.length > 0) setQuestions(mapped);
    });
  }, []);

  const current = questions[index] || questions[0];
  const options = current.scale === "frequency" ? FREQUENCY_OPTIONS : DEGREE_OPTIONS;
  const selectedVal = answers[String(current.id)];
  const progressPct = Math.round(((index + 1) / questions.length) * 100);

  const handleSelect = (val: number) => {
    setAnswers((prev) => ({ ...prev, [String(current.id)]: val }));
  };

  const handleNext = async () => {
    if (selectedVal === undefined) return;
    if (index < questions.length - 1) {
      setIndex(index + 1);
      return;
    }
    setSubmitting(true);
    try {
      const summary = await submitCBIAssessment(studyId, phase, answers);
      onComplete(summary);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrev = () => {
    if (index === 0) {
      onBack();
    } else {
      setIndex(index - 1);
    }
  };

  const domainColor =
    current.domain === "Personal Burnout"
      ? COLORS.sage
      : current.domain === "Work-Related Burnout"
        ? COLORS.coral
        : COLORS.sky;

  return (
    <ResponsiveShell maxWidth={formMaxWidth}>
      <View style={styles.shell}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <MedicalIcon name="leaf" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>
              Calm<Text style={{ color: COLORS.sage }}>ICU</Text>
            </Text>
          </View>
          <View style={styles.phaseBadge}>
            <Text style={styles.phaseText}>
              {phase === "baseline" ? "Day 1 · Baseline CBI" : "Week 8 · Follow-up CBI"}
            </Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressSection}>
          <View style={styles.progressLabels}>
            <Text style={styles.progressCount}>
              Question {index + 1} of {questions.length}
            </Text>
            <Text style={styles.progressPct}>{progressPct}%</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progressPct}%` }]} />
          </View>
        </View>

        {/* Body */}
        <View style={styles.body}>
          <View style={styles.tagRow}>
            <View style={[styles.domainPill, { backgroundColor: `${domainColor}18` }]}>
              <Text style={[styles.domainText, { color: domainColor }]}>{current.domain}</Text>
            </View>
            {current.reverse && (
              <View style={styles.reversePill}>
                <Text style={styles.reverseText}>Positive Energy Item (Reverse Scored)</Text>
              </View>
            )}
          </View>

          <View style={styles.questionCard}>
            <Text style={styles.questionPrefix}>Copenhagen Burnout Inventory · Item {current.id}</Text>
            <Text style={styles.questionText}>{current.text}</Text>
            <Text style={styles.questionHelp}>
              Select the option that most accurately reflects your experience.
            </Text>
          </View>

          <View style={styles.optionsList}>
            {options.map((opt) => {
              const isSelected = selectedVal === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  onPress={() => handleSelect(opt.value)}
                >
                  <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                    {isSelected && <View style={styles.radioInner} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                      {opt.label}
                    </Text>
                  </View>
                  <View style={[styles.pctBadge, isSelected && styles.pctBadgeSelected]}>
                    <Text style={[styles.pctText, isSelected && styles.pctTextSelected]}>
                      {current.reverse ? `${100 - opt.value}%` : opt.sub}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Pressable style={styles.prevBtn} onPress={handlePrev}>
            <MedicalIcon name="arrowLeft" size={17} color={COLORS.inkSecondary} />
            <Text style={styles.prevText}>{index === 0 ? "Back" : "Previous"}</Text>
          </Pressable>

          <Pressable
            style={[
              styles.nextBtn,
              (selectedVal === undefined || submitting) && styles.nextDisabled,
            ]}
            onPress={handleNext}
            disabled={selectedVal === undefined || submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.nextText}>
                  {index === questions.length - 1 ? "Submit CBI Assessment" : "Next Question"}
                </Text>
                <MedicalIcon
                  name={index === questions.length - 1 ? "check" : "arrow"}
                  size={17}
                  color="#FFFFFF"
                />
              </>
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.privacyFooter}>
        <MedicalIcon name="shield" size={14} color={COLORS.muted} />
        <Text style={styles.privacyText}>
          Confidential · Standardized Kristensen CBI Scoring (0–100)
        </Text>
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
  phaseBadge: {
    backgroundColor: COLORS.mint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  phaseText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  progressSection: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: COLORS.surfaceTint,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSoft,
    gap: 8,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressCount: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.ink,
  },
  progressPct: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.sage,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.borderSoft,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: COLORS.sage,
    borderRadius: 4,
  },
  body: {
    padding: 20,
    gap: 14,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  domainPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  domainText: {
    fontSize: 12,
    fontWeight: "700",
  },
  reversePill: {
    backgroundColor: COLORS.amberSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
  },
  reverseText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9A6700",
  },
  questionCard: {
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  questionPrefix: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  questionText: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "700",
    color: COLORS.ink,
  },
  questionHelp: {
    fontSize: 13,
    color: COLORS.muted,
  },
  optionsList: {
    gap: 9,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  optionRowSelected: {
    borderColor: COLORS.sage,
    backgroundColor: "#F2FAF8",
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.mutedLight,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterSelected: {
    borderColor: COLORS.sage,
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.sage,
  },
  optionLabel: {
    fontSize: 14.5,
    fontWeight: "600",
    color: COLORS.ink,
  },
  optionLabelSelected: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  pctBadge: {
    backgroundColor: COLORS.canvas,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  pctBadgeSelected: {
    backgroundColor: COLORS.mint,
  },
  pctText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  pctTextSelected: {
    color: COLORS.sageDark,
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
  prevBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceTint,
  },
  prevText: {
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
  nextDisabled: {
    opacity: 0.45,
  },
  nextText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  privacyFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
  },
  privacyText: {
    fontSize: 12,
    color: COLORS.muted,
  },
});
