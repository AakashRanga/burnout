import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
  loginDoctor,
  loginNurse,
  ParticipantProfile,
  registerNurse,
} from "@/services/api";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

export function LoginScreen({
  onNurseAuthenticated,
  onDoctorAuthenticated,
}: {
  onNurseAuthenticated: (
    profile: ParticipantProfile,
    pinCode: string,
    backendConnected: boolean,
  ) => void;
  onDoctorAuthenticated: (
    doctor: { email: string; full_name: string; title: string },
    backendConnected: boolean,
  ) => void;
}) {
  const { isSmallPhone } = useResponsive();

  const [role, setRole] = useState<"nurse" | "doctor">("nurse");
  const [nurseAuthMode, setNurseAuthMode] = useState<"login" | "register">("login");

  // Nurse fields
  const [studyId, setStudyId] = useState("");
  const [pinCode, setPinCode] = useState("");

  // Single Investigator fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      if (role === "nurse") {
        const cleanId = studyId.trim().toUpperCase();
        const cleanPin = pinCode.trim();
        if (cleanId.length < 3) {
          setErrorMsg("Enter a valid Study ID (at least 3 characters, e.g. ICU-101).");
          return;
        }
        if (!/^\d{4,6}$/.test(cleanPin)) {
          setErrorMsg("Enter a numeric 4 to 6 digit PIN.");
          return;
        }

        if (nurseAuthMode === "register") {
          const res = await registerNurse(cleanId, cleanPin);
          onNurseAuthenticated(res.participant, cleanPin, res.backendConnected);
        } else {
          const res = await loginNurse(cleanId, cleanPin);
          onNurseAuthenticated(res.participant, cleanPin, res.backendConnected);
        }
      } else {
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail.includes("@")) {
          setErrorMsg("Enter your investigator email address.");
          return;
        }
        if (password.length < 4) {
          setErrorMsg("Enter your password.");
          return;
        }
        const res = await loginDoctor(cleanEmail, password);
        onDoctorAuthenticated(
          { email: res.email, full_name: res.full_name, title: res.title },
          res.backendConnected,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveShell maxWidth={480}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <View style={styles.container}>
          {/* Compact Top Brand Header: Only App Logo and Name */}
          <View style={styles.logoHeader}>
            <View style={styles.brandMark}>
              <MedicalIcon name="leaf" size={24} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>
              Calm<Text style={styles.brandAccent}>ICU</Text>
            </Text>
          </View>

          {/* Auth Card */}
          <View style={[styles.card, isSmallPhone && styles.cardCompact]}>
            {/* Role Tabs */}
            <View style={styles.tabRow}>
              <Pressable
                style={[styles.tabBtn, role === "nurse" && styles.tabBtnActive]}
                onPress={() => {
                  setRole("nurse");
                  setErrorMsg(null);
                }}
              >
                <Text style={[styles.tabText, role === "nurse" && styles.tabTextActive]}>
                  ICU Nurse
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabBtn, role === "doctor" && styles.tabBtnActive]}
                onPress={() => {
                  setRole("doctor");
                  setErrorMsg(null);
                }}
              >
                <Text style={[styles.tabText, role === "doctor" && styles.tabTextActive]}>
                  Doctor (Investigator)
                </Text>
              </Pressable>
            </View>

            {role === "nurse" ? (
              <>
                <View style={styles.modeRow}>
                  <Pressable
                    style={[
                      styles.modePill,
                      nurseAuthMode === "login" && styles.modePillActive,
                    ]}
                    onPress={() => {
                      setNurseAuthMode("login");
                      setErrorMsg(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.modeText,
                        nurseAuthMode === "login" && styles.modeTextActive,
                      ]}
                    >
                      Sign In
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.modePill,
                      nurseAuthMode === "register" && styles.modePillActive,
                    ]}
                    onPress={() => {
                      setNurseAuthMode("register");
                      setErrorMsg(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.modeText,
                        nurseAuthMode === "register" && styles.modeTextActive,
                      ]}
                    >
                      Create Account
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.form}>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Study ID</Text>
                    <View style={styles.inputWrap}>
                      <MedicalIcon name="id" size={18} color={COLORS.muted} />
                      <TextInput
                        value={studyId}
                        onChangeText={setStudyId}
                        placeholder="Enter BIO-ID"
                        placeholderTextColor={COLORS.mutedLight}
                        autoCapitalize="characters"
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>
                      {nurseAuthMode === "register" ? "Create 4-Digit PIN" : "4-Digit PIN"}
                    </Text>
                    <View style={styles.inputWrap}>
                      <MedicalIcon name="lock" size={18} color={COLORS.muted} />
                      <TextInput
                        value={pinCode}
                        onChangeText={setPinCode}
                        placeholder="Enter 4-digit PIN"
                        placeholderTextColor={COLORS.mutedLight}
                        keyboardType="number-pad"
                        secureTextEntry
                        maxLength={6}
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <View style={styles.safetyBox}>
                    <MedicalIcon name="warning" size={17} color={COLORS.coral} />
                    <Text style={styles.safetyText}>
                      Do not use CalmICU while actively providing patient care or during ICU
                      emergencies.
                    </Text>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.form}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Principal Investigator Email</Text>
                  <View style={styles.inputWrap}>
                    <MedicalIcon name="mail" size={18} color={COLORS.muted} />
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      placeholder="Enter Your Email ID"
                      placeholderTextColor={COLORS.mutedLight}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Password</Text>
                  <View style={styles.inputWrap}>
                    <MedicalIcon name="lock" size={18} color={COLORS.muted} />
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Enter investigator password"
                      placeholderTextColor={COLORS.mutedLight}
                      secureTextEntry={!showPassword}
                      style={styles.input}
                    />
                    <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
                      <MedicalIcon
                        name={showPassword ? "eyeOff" : "eye"}
                        size={18}
                        color={COLORS.muted}
                      />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.infoBox}>
                  <MedicalIcon name="shield" size={17} color={COLORS.sage} />
                  <Text style={styles.infoText}>
                    Single Principal Investigator access only
                  </Text>
                </View>
              </View>
            )}

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <Pressable
              style={[styles.submitBtn, loading && styles.submitDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.submitText}>
                    {role === "nurse"
                      ? nurseAuthMode === "register"
                        ? "Register & Begin Onboarding"
                        : "Sign In"
                      : "Sign In to Investigator Portal"}
                  </Text>
                  <MedicalIcon name="arrow" size={18} color="#FFFFFF" />
                </>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ResponsiveShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    gap: 18,
    marginVertical: 14,
  },
  logoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 8,
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOWS.soft,
  },
  brandText: {
    fontSize: 26,
    fontWeight: "700",
    color: COLORS.ink,
    letterSpacing: -0.5,
  },
  brandAccent: {
    color: COLORS.sage,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  cardCompact: {
    padding: 18,
  },
  tabRow: {
    flexDirection: "row",
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: RADII.sm,
  },
  tabBtnActive: {
    backgroundColor: COLORS.surface,
    ...SHADOWS.soft,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  tabTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  modeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  modePill: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceTint,
  },
  modePillActive: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.sage,
  },
  modeText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  modeTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  form: {
    gap: 14,
    marginBottom: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.ink,
    paddingVertical: 10,
  },
  safetyBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    borderRadius: RADII.md,
    padding: 12,
  },
  safetyText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.inkSecondary,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.mint,
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  infoText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.sageDark,
    fontWeight: "500",
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADII.md,
    padding: 11,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#F2C6C6",
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: "600",
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.sage,
    borderRadius: RADII.md,
    paddingVertical: 15,
  },
  submitDisabled: {
    opacity: 0.65,
  },
  submitText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
