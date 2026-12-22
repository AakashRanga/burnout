import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MedicalIcon } from "@/components/MedicalIcons";
import { ResponsiveShell } from "@/components/ResponsiveShell";
import { useResponsive } from "@/hooks/useResponsive";
import {
  onboardParticipant,
  ParticipantProfile,
  ShiftType,
  StudyGroup,
} from "@/services/api";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

const SHIFTS: ShiftType[] = ["Morning", "Evening", "Night"];
const UNITS = ["Medical ICU", "Cardiac ICU", "Surgical ICU", "Neuro ICU", "Trauma ICU"];

export function OnboardingScreen({
  initialStudyId,
  initialPin,
  onBack,
  onComplete,
}: {
  initialStudyId: string;
  initialPin: string;
  onBack: () => void;
  onComplete: (profile: ParticipantProfile) => void;
}) {
  const { formMaxWidth, isCompact } = useResponsive();

  const [fullName, setFullName] = useState("");
  const [ageText, setAgeText] = useState("");
  const [gender, setGender] = useState("Female");
  const [shift, setShift] = useState<ShiftType>("Morning");
  const [icuUnit, setIcuUnit] = useState("Medical ICU");
  const [studyGroup, setStudyGroup] = useState<StudyGroup>("intervention");
  const [inclusionVerified, setInclusionVerified] = useState(false);
  const [consentSigned, setConsentSigned] = useState(false);
  const [safetyAgreed, setSafetyAgreed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const parsedAge = Number(ageText);
  const ageValid = Number.isInteger(parsedAge) && parsedAge >= 21 && parsedAge <= 60;
  const canSubmit =
    fullName.trim().length >= 2 &&
    ageValid &&
    inclusionVerified &&
    consentSigned &&
    safetyAgreed &&
    !submitting;

  const handleSubmit = async () => {
    if (!ageValid) {
      setErrorMsg("Per study inclusion criteria, age must be between 21 and 60 years.");
      return;
    }
    if (!canSubmit) {
      setErrorMsg("Please complete your details and confirm all study checkboxes.");
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const profile = await onboardParticipant({
        study_id: initialStudyId,
        full_name: fullName.trim(),
        age: parsedAge,
        gender,
        shift,
        icu_unit: icuUnit,
        pin_code: initialPin,
        study_group: studyGroup,
        inclusion_verified: inclusionVerified,
        exclusion_cleared: inclusionVerified,
        consent_signed: consentSigned,
        safety_agreed: safetyAgreed,
      });
      onComplete(profile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save onboarding.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveShell maxWidth={formMaxWidth}>
      <View style={styles.shell}>
        {/* Top bar */}
        <View style={styles.topbar}>
          <Pressable style={styles.brandBtn} onPress={onBack}>
            <MedicalIcon name="arrowLeft" size={18} color={COLORS.sage} />
            <View style={styles.brandMark}>
              <MedicalIcon name="leaf" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>
              Calm<Text style={styles.brandAccent}>ICU</Text>
            </Text>
          </Pressable>
          <View style={styles.dayPill}>
            <Text style={styles.dayPillText}>Day 1 Onboarding</Text>
          </View>
        </View>

        {/* 3-Step Stepper */}
        <View style={styles.stepper}>
          {[
            { num: 1, label: "Details", active: true },
            { num: 2, label: "Baseline CBI", active: false },
            { num: 3, label: "App Guide", active: false },
          ].map((s, idx) => (
            <View key={s.num} style={styles.stepItem}>
              <View style={[styles.stepCircle, s.active && styles.stepCircleActive]}>
                <Text style={[styles.stepNum, s.active && styles.stepNumActive]}>{s.num}</Text>
              </View>
              <Text style={[styles.stepLabel, s.active && styles.stepLabelActive]}>
                {s.label}
              </Text>
              {idx < 2 && <View style={styles.stepLine} />}
            </View>
          ))}
        </View>

        {/* Form Body */}
        <View style={styles.body}>
          <Text style={styles.eyebrow}>STEP 1 OF 3</Text>
          <Text style={styles.title}>Let’s start with your basic details</Text>
          <Text style={styles.sub}>
            Enrollment information for the 8-week ICU nurse burnout recovery study.
          </Text>

          {/* Study ID Badge */}
          <View style={styles.studyRow}>
            <View style={styles.studyIconBox}>
              <MedicalIcon name="id" size={20} color={COLORS.sage} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.studySmall}>Assigned Study ID</Text>
              <Text style={styles.studyIdVal}>{initialStudyId}</Text>
            </View>
            <View style={styles.verifiedBadge}>
              <MedicalIcon name="check" size={12} color={COLORS.success} />
              <Text style={styles.verifiedText}>Verified</Text>
            </View>
          </View>

          {/* Name & Age Row */}
          <View style={[styles.gridRow, isCompact && styles.gridCol]}>
            <View style={[styles.field, !isCompact && { flex: 1.5 }]}>
              <Text style={styles.label}>Full Name</Text>
              <View style={styles.inputWrap}>
                <MedicalIcon name="user" size={17} color={COLORS.muted} />
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter your full name"
                  placeholderTextColor={COLORS.mutedLight}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={[styles.field, !isCompact && { flex: 1 }]}>
              <Text style={styles.label}>Age (21–60 yrs)</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  value={ageText}
                  onChangeText={setAgeText}
                  placeholder="e.g. 29"
                  placeholderTextColor={COLORS.mutedLight}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.input}
                />
                <Text style={styles.suffix}>years</Text>
              </View>
            </View>
          </View>

          {/* Gender */}
          <View style={styles.field}>
            <Text style={styles.label}>Gender</Text>
            <View style={styles.pillRow}>
              {["Female", "Male", "Prefer not to say"].map((g) => (
                <Pressable
                  key={g}
                  style={[styles.choiceChip, gender === g && styles.choiceChipActive]}
                  onPress={() => setGender(g)}
                >
                  <Text style={[styles.choiceText, gender === g && styles.choiceTextActive]}>
                    {g}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Primary ICU Shift */}
          <View style={styles.field}>
            <Text style={styles.label}>Primary ICU Shift</Text>
            <View style={styles.pillRow}>
              {SHIFTS.map((s) => (
                <Pressable
                  key={s}
                  style={[styles.shiftChip, shift === s && styles.shiftChipActive]}
                  onPress={() => setShift(s)}
                >
                  <MedicalIcon
                    name={s === "Night" ? "moon" : "sun"}
                    size={15}
                    color={shift === s ? COLORS.sageDark : COLORS.muted}
                  />
                  <Text style={[styles.choiceText, shift === s && styles.choiceTextActive]}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* ICU Unit & Study Arm */}
          <View style={styles.field}>
            <Text style={styles.label}>ICU Unit</Text>
            <View style={styles.pillRow}>
              {UNITS.map((u) => (
                <Pressable
                  key={u}
                  style={[styles.choiceChip, icuUnit === u && styles.choiceChipActive]}
                  onPress={() => setIcuUnit(u)}
                >
                  <Text style={[styles.choiceText, icuUnit === u && styles.choiceTextActive]}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Randomization Group (1:1 Study Allocation)</Text>
            <View style={styles.pillRow}>
              <Pressable
                style={[
                  styles.choiceChip,
                  studyGroup === "intervention" && styles.choiceChipActive,
                ]}
                onPress={() => setStudyGroup("intervention")}
              >
                <Text
                  style={[
                    styles.choiceText,
                    studyGroup === "intervention" && styles.choiceTextActive,
                  ]}
                >
                  Intervention Group (App Activities)
                </Text>
              </Pressable>
              <Pressable
                style={[styles.choiceChip, studyGroup === "control" && styles.choiceChipActive]}
                onPress={() => setStudyGroup("control")}
              >
                <Text
                  style={[styles.choiceText, studyGroup === "control" && styles.choiceTextActive]}
                >
                  Control Group (Usual Practice)
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Confirmations */}
          <View style={styles.checksWrap}>
            <CheckRow
              checked={inclusionVerified}
              onToggle={() => setInclusionVerified(!inclusionVerified)}
              title="Study Inclusion & Exclusion Check"
              subtitle="I am a full-time registered ICU nurse (age 21–60), not currently in intensive psychiatric therapy or another burnout study."
            />
            <CheckRow
              checked={consentSigned}
              onToggle={() => setConsentSigned(!consentSigned)}
              title="Written Informed Consent"
              subtitle="I have read and understood the study protocol and consent to participate for 8 weeks."
            />
            <CheckRow
              checked={safetyAgreed}
              onToggle={() => setSafetyAgreed(!safetyAgreed)}
              title="Patient-Care Safety Commitment"
              subtitle="I will NOT use CalmICU while actively providing patient care or during ICU emergencies."
            />
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <View style={styles.footer}>
            <View style={styles.nextHint}>
              <MedicalIcon name="info" size={15} color={COLORS.muted} />
              <Text style={styles.nextHintText}>Next: 19-item Copenhagen Burnout Inventory</Text>
            </View>
            <Pressable
              style={[styles.primaryBtn, !canSubmit && styles.primaryDisabled]}
              onPress={handleSubmit}
              disabled={!canSubmit}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>Start Baseline CBI</Text>
                  <MedicalIcon name="arrow" size={18} color="#FFFFFF" />
                </>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </ResponsiveShell>
  );
}

function CheckRow({
  checked,
  onToggle,
  title,
  subtitle,
}: {
  checked: boolean;
  onToggle: () => void;
  title: string;
  subtitle: string;
}) {
  return (
    <Pressable style={[styles.checkRow, checked && styles.checkRowActive]} onPress={onToggle}>
      <View style={[styles.checkBox, checked && styles.checkBoxActive]}>
        {checked && <MedicalIcon name="check" size={13} color="#FFFFFF" />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.checkTitle}>{title}</Text>
        <Text style={styles.checkSub}>{subtitle}</Text>
      </View>
    </Pressable>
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
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSoft,
  },
  brandBtn: {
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
  brandAccent: {
    color: COLORS.sage,
  },
  dayPill: {
    backgroundColor: COLORS.mint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  dayPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.sageDark,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.surfaceTint,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSoft,
    gap: 8,
  },
  stepItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.borderSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleActive: {
    backgroundColor: COLORS.sage,
  },
  stepNum: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
  },
  stepNumActive: {
    color: "#FFFFFF",
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  stepLabelActive: {
    color: COLORS.ink,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: COLORS.border,
  },
  body: {
    padding: 22,
    gap: 16,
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
    marginTop: -8,
  },
  sub: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.muted,
    marginTop: -8,
  },
  studyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.mint,
    borderRadius: RADII.md,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  studyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  studySmall: {
    fontSize: 11,
    color: COLORS.sageDark,
    fontWeight: "600",
  },
  studyIdVal: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  verifiedText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: COLORS.success,
  },
  gridRow: {
    flexDirection: "row",
    gap: 12,
  },
  gridCol: {
    flexDirection: "column",
  },
  field: {
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.ink,
    paddingVertical: 8,
  },
  suffix: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: "500",
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choiceChip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceTint,
  },
  choiceChipActive: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.sage,
  },
  shiftChip: {
    flex: 1,
    minWidth: 96,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceTint,
  },
  shiftChipActive: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.sage,
  },
  choiceText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  choiceTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  checksWrap: {
    gap: 10,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceTint,
  },
  checkRowActive: {
    borderColor: COLORS.sage,
    backgroundColor: "#F5FBF9",
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.mutedLight,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  checkBoxActive: {
    backgroundColor: COLORS.sage,
    borderColor: COLORS.sage,
  },
  checkTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.ink,
    marginBottom: 2,
  },
  checkSub: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.muted,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.danger,
  },
  footer: {
    gap: 10,
    paddingTop: 6,
  },
  nextHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  nextHintText: {
    fontSize: 12.5,
    color: COLORS.muted,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.sage,
    borderRadius: RADII.md,
    paddingVertical: 15,
  },
  primaryDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
