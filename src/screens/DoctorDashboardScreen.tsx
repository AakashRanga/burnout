import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MedicalIcon } from "@/components/MedicalIcons";
import { useResponsive } from "@/hooks/useResponsive";
import {
  CMSQuestionRecord,
  CMSReaffirmationRecord,
  CohortParticipantRecord,
  CohortResponse,
  createCMSQuestion,
  createCMSReaffirmation,
  deleteCMSQuestion,
  deleteCMSReaffirmation,
  fetchCMSData,
  fetchCohort,
  publishClinicalReport,
  updateCMSQuestion,
  updateCMSReaffirmation,
} from "@/services/api";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";

export function DoctorDashboardScreen({
  doctorName,
  backendConnected,
  onPublishPriyaReport,
  onLogout,
}: {
  doctorName: string;
  backendConnected: boolean;
  onPublishPriyaReport: (note: string) => void;
  onLogout: () => void;
}) {
  const { isCompact, isTablet, isDesktop, contentMaxWidth, horizontalPadding } = useResponsive();
  const [view, setView] = useState<"cohort" | "cms">("cohort");
  const [filter, setFilter] = useState<"all" | "week8" | "alert">("all");
  const [cohort, setCohort] = useState<CohortResponse | null>(null);
  const [selectedNurse, setSelectedNurse] = useState<CohortParticipantRecord | null>(null);
  const [clinicalNote, setClinicalNote] = useState("");
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Protocol CMS State (only CBI Questions + Reaffirmation Bank)
  const [cmsTab, setCmsTab] = useState<"questions" | "quotes">("questions");
  const [questions, setQuestions] = useState<CMSQuestionRecord[]>([]);
  const [quotes, setQuotes] = useState<CMSReaffirmationRecord[]>([]);
  const [newQuote, setNewQuote] = useState("");
  const [editingQuote, setEditingQuote] = useState<CMSReaffirmationRecord | null>(null);

  // Question Editor Modal State
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [qText, setQText] = useState("");
  const [qDomain, setQDomain] = useState<CMSQuestionRecord["domain"]>("Personal Burnout");
  const [qScale, setQScale] = useState<CMSQuestionRecord["scale_type"]>("frequency");
  const [qReverse, setQReverse] = useState(false);

  const loadData = async () => {
    const mode = filter === "all" ? undefined : filter;
    const data = await fetchCohort(mode);
    setCohort(data);
  };

  const loadCMS = async () => {
    const cms = await fetchCMSData();
    setQuestions(cms.questions);
    setQuotes(cms.reaffirmations);
  };

  useEffect(() => {
    void loadData();
  }, [filter]);

  useEffect(() => {
    void loadCMS();
  }, []);

  const openEvaluation = (nurse: CohortParticipantRecord) => {
    setSelectedNurse(nurse);
    setExportNotice(null);
    setClinicalNote(
      nurse.doctor_note ||
        (nurse.week8 >= 75 || nurse.day1 >= 75
          ? "Recommend a 1-on-1 clinical follow-up to review your CBI score and workplace support options."
          : `${nurse.name}, your results show steady progress across burnout domains. Continue using short breathing breaks and mindfulness activities during safe intervals.`),
    );
  };

  const handlePublish = async () => {
    if (!selectedNurse) return;
    await publishClinicalReport(
      selectedNurse.study_id,
      clinicalNote,
      selectedNurse.week8 >= 75 || selectedNurse.day1 >= 75,
    );
    if (selectedNurse.study_id === "ICU-014") {
      onPublishPriyaReport(clinicalNote);
    }
    setSelectedNurse(null);
    await loadData();
  };

  const handleExportCsv = () => {
    if (!selectedNurse) return;
    const csv = [
      "Study ID,Name,Age,Shift,Group,Day 1 CBI,Week 8 CBI,Change,Total Minutes",
      `${selectedNurse.study_id},${selectedNurse.name},${selectedNurse.age},${selectedNurse.shift},${selectedNurse.study_group},${selectedNurse.day1},${selectedNurse.week8},${selectedNurse.change},${selectedNurse.minutes}`,
    ].join("\n");

    if (Platform.OS === "web" && typeof document !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${selectedNurse.study_id}-study-result.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setExportNotice(`Downloaded ${selectedNurse.study_id}-study-result.csv`);
    } else {
      setExportNotice(`CSV prepared for ${selectedNurse.study_id} (${selectedNurse.minutes} mins).`);
    }
  };

  const openAddQuestion = () => {
    setEditingQuestionId(null);
    setQText("");
    setQDomain("Personal Burnout");
    setQScale("frequency");
    setQReverse(false);
    setQuestionModalOpen(true);
  };

  const openEditQuestion = (q: CMSQuestionRecord) => {
    setEditingQuestionId(q.id);
    setQText(q.question_text);
    setQDomain(q.domain);
    setQScale(q.scale_type);
    setQReverse(q.is_reverse_scored);
    setQuestionModalOpen(true);
  };

  const handleSaveQuestion = async () => {
    if (qText.trim().length < 4) return;
    if (editingQuestionId === null) {
      await createCMSQuestion({
        question_text: qText.trim(),
        domain: qDomain,
        scale_type: qScale,
        is_reverse_scored: qReverse,
      });
    } else {
      await updateCMSQuestion(editingQuestionId, {
        question_text: qText.trim(),
        domain: qDomain,
        scale_type: qScale,
        is_reverse_scored: qReverse,
      });
    }
    setQuestionModalOpen(false);
    await loadCMS();
  };

  const handleDeleteQuestion = async (id: number) => {
    await deleteCMSQuestion(id);
    await loadCMS();
  };

  const handleSaveQuote = async () => {
    const txt = newQuote.trim();
    if (txt.length < 4) return;
    if (editingQuote) {
      await updateCMSReaffirmation(editingQuote.id, txt);
      setEditingQuote(null);
    } else {
      await createCMSReaffirmation(txt);
    }
    setNewQuote("");
    await loadCMS();
  };

  const handleDeleteQuote = async (id: number) => {
    await deleteCMSReaffirmation(id);
    if (editingQuote?.id === id) {
      setEditingQuote(null);
      setNewQuote("");
    }
    await loadCMS();
  };

  const cardWidth = isDesktop ? "32%" : isTablet ? "48.8%" : "100%";

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.header}>
        <View style={[styles.headerInner, { maxWidth: contentMaxWidth }]}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <MedicalIcon name="leaf" size={18} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.brandText}>
                Calm<Text style={{ color: COLORS.sage }}>ICU</Text>{" "}
                <Text style={styles.portalTag}>Investigator</Text>
              </Text>
              <Text style={styles.subDoctor}>
                {doctorName} · {backendConnected ? "MySQL Connected" : "Local Mode"}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={[styles.navPill, view === "cohort" && styles.navPillActive]}
              onPress={() => setView("cohort")}
            >
              <Text style={[styles.navPillText, view === "cohort" && styles.navPillTextActive]}>
                Cohort
              </Text>
            </Pressable>
            <Pressable
              style={[styles.navPill, view === "cms" && styles.navPillActive]}
              onPress={() => setView("cms")}
            >
              <Text style={[styles.navPillText, view === "cms" && styles.navPillTextActive]}>
                Protocol CMS
              </Text>
            </Pressable>
            <Pressable style={styles.logoutBtn} onPress={onLogout}>
              <MedicalIcon name="logout" size={18} color={COLORS.muted} />
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: horizontalPadding }]}
      >
        <View style={[styles.inner, { maxWidth: contentMaxWidth }]}>
          {view === "cohort" ? (
            <>
              <View>
                <Text style={styles.eyebrow}>ICU NURSE BURNOUT STUDY</Text>
                <Text style={styles.title}>Cohort Outcomes & Feasibility</Text>
                <Text style={styles.subtitle}>
                  Compare baseline vs Week 8 CBI scores, session adherence, and publish clinical
                  reports to nurses.
                </Text>
              </View>

              {/* KPI Strip */}
              <View style={[styles.kpiGrid, isCompact && styles.kpiGridCompact]}>
                {[
                  {
                    label: "Nurses Enrolled",
                    val: String(cohort?.kpis.enrolled_count ?? 0),
                    sub: "1:1 Intervention / Control",
                    color: COLORS.sage,
                  },
                  {
                    label: "Avg Day-1 CBI",
                    val: String(cohort?.kpis.avg_day1_cbi ?? 0),
                    sub: "Baseline Score",
                    color: COLORS.coral,
                  },
                  {
                    label: "Avg Week-8 CBI",
                    val: String(cohort?.kpis.avg_week8_cbi ?? 0),
                    sub: "Post-Intervention",
                    color: COLORS.success,
                  },
                  {
                    label: "Top Activity",
                    val: cohort?.kpis.top_activity ?? "—",
                    sub: "Most frequently used",
                    color: COLORS.sky,
                  },
                ].map((k) => (
                  <View
                    key={k.label}
                    style={[styles.kpiCard, isCompact ? { width: "48%" } : { flex: 1 }]}
                  >
                    <Text style={styles.kpiLabel}>{k.label}</Text>
                    <Text style={[styles.kpiVal, { color: k.color }]} numberOfLines={1}>
                      {k.val}
                    </Text>
                    <Text style={styles.kpiSub}>{k.sub}</Text>
                  </View>
                ))}
              </View>

              {/* Filter Tabs */}
              <View style={styles.filterRow}>
                {[
                  { key: "all" as const, label: "All Participants" },
                  { key: "week8" as const, label: "Week 8 Ready" },
                  { key: "alert" as const, label: "High Burnout Alert" },
                ].map((f) => (
                  <Pressable
                    key={f.key}
                    style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
                    onPress={() => setFilter(f.key)}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        filter === f.key && styles.filterTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Nurse Cards */}
              <View style={styles.cardsGrid}>
                {(cohort?.participants ?? []).map((n) => {
                  const canReview = n.ready || n.day1 > 0;
                  return (
                    <View key={n.study_id} style={[styles.nurseCard, { width: cardWidth }]}>
                      <View style={styles.nurseTop}>
                        <View style={styles.nurseAvatar}>
                          <Text style={styles.nurseAvatarText}>{n.name.charAt(0)}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.nurseId}>
                            {n.study_id} · {n.study_group.toUpperCase()}
                          </Text>
                          <Text style={styles.nurseName}>
                            {n.name} <Text style={styles.nurseAge}>({n.age}y)</Text>
                          </Text>
                        </View>
                        <View style={styles.shiftPill}>
                          <Text style={styles.shiftText}>{n.shift}</Text>
                        </View>
                      </View>

                      {n.alert && (
                        <View style={styles.alertBanner}>
                          <MedicalIcon name="warning" size={14} color={COLORS.coral} />
                          <Text style={styles.alertText}>High burnout follow-up recommended</Text>
                        </View>
                      )}

                      <View style={styles.compareRow}>
                        <View style={styles.compareCol}>
                          <Text style={styles.compareLabel}>Day 1</Text>
                          <Text style={styles.compareScore}>{n.day1 || "—"}</Text>
                          <Text style={styles.compareSev}>{n.day1_level}</Text>
                        </View>
                        <MedicalIcon name="arrow" size={16} color={COLORS.muted} />
                        <View style={styles.compareCol}>
                          <Text style={styles.compareLabel}>Week 8</Text>
                          <Text style={styles.compareScore}>{n.week8 || "—"}</Text>
                          <Text style={styles.compareSev}>{n.week8_level}</Text>
                        </View>
                        {n.ready && (
                          <View style={styles.deltaPill}>
                            <Text style={styles.deltaText}>{n.change} pts</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.usageRow}>
                        <Text style={styles.usageText}>
                          {n.minutes} min · {n.completed_sessions}/{n.total_sessions} completed
                        </Text>
                        <Text style={styles.usageText}>
                          {n.ready ? "Week 8 Done" : n.day1 > 0 ? "Baseline Done" : "Pending"}
                        </Text>
                      </View>

                      <Pressable
                        style={[
                          styles.evalBtn,
                          !canReview && styles.evalBtnDisabled,
                          n.published && styles.evalBtnPublished,
                        ]}
                        disabled={!canReview}
                        onPress={() => openEvaluation(n)}
                      >
                        <Text
                          style={[
                            styles.evalBtnText,
                            !canReview && { color: COLORS.muted },
                            n.published && { color: COLORS.success },
                          ]}
                        >
                          {n.published
                            ? "Report Published (Edit)"
                            : canReview
                              ? "Review & Publish Report"
                              : "Waiting for Baseline CBI"}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <View style={styles.cmsContainer}>
              <View style={styles.cmsHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eyebrow}>STUDY CONTENT & PROTOCOL CMS</Text>
                  <Text style={styles.title}>CBI Questions & Reaffirmations</Text>
                </View>
                {cmsTab === "questions" && (
                  <Pressable style={styles.addHeaderBtn} onPress={openAddQuestion}>
                    <MedicalIcon name="plus" size={16} color="#FFFFFF" />
                    <Text style={styles.addHeaderBtnText}>Add Question</Text>
                  </Pressable>
                )}
              </View>

              {/* Only 2 Protocol CMS Tabs */}
              <View style={styles.filterRow}>
                {[
                  { key: "questions" as const, label: `CBI Questions (${questions.length})` },
                  { key: "quotes" as const, label: `Reaffirmation Bank (${quotes.length})` },
                ].map((t) => (
                  <Pressable
                    key={t.key}
                    style={[styles.filterChip, cmsTab === t.key && styles.filterChipActive]}
                    onPress={() => setCmsTab(t.key)}
                  >
                    <Text
                      style={[styles.filterText, cmsTab === t.key && styles.filterTextActive]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {cmsTab === "questions" && (
                <View style={styles.cmsList}>
                  {questions.map((q, idx) => (
                    <View key={q.id} style={styles.cmsItem}>
                      <View style={styles.cmsItemTop}>
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text style={styles.cmsItemMeta}>
                            Q{idx + 1} · {q.domain} ·{" "}
                            {q.scale_type === "degree" ? "Degree (100→0)" : "Frequency (Always→Never)"}{" "}
                            {q.is_reverse_scored ? "· REVERSE SCORED" : ""}
                          </Text>
                          <Text style={styles.cmsItemTitle}>{q.question_text}</Text>
                        </View>
                        <View style={styles.cmsItemActions}>
                          <Pressable
                            style={styles.iconActionBtn}
                            onPress={() => openEditQuestion(q)}
                          >
                            <MedicalIcon name="edit" size={16} color={COLORS.sageDark} />
                          </Pressable>
                          <Pressable
                            style={[styles.iconActionBtn, styles.deleteBtn]}
                            onPress={() => void handleDeleteQuestion(q.id)}
                          >
                            <MedicalIcon name="trash" size={16} color={COLORS.danger} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {cmsTab === "quotes" && (
                <View style={styles.cmsList}>
                  <View style={styles.addQuoteRow}>
                    <TextInput
                      value={newQuote}
                      onChangeText={setNewQuote}
                      placeholder={
                        editingQuote
                          ? "Edit reaffirmation message..."
                          : "Add positive reaffirmation message..."
                      }
                      placeholderTextColor={COLORS.mutedLight}
                      style={styles.quoteInput}
                    />
                    <Pressable style={styles.addQuoteBtn} onPress={() => void handleSaveQuote()}>
                      <Text style={styles.addQuoteText}>
                        {editingQuote ? "Update" : "Add"}
                      </Text>
                    </Pressable>
                    {editingQuote && (
                      <Pressable
                        style={styles.cancelEditBtn}
                        onPress={() => {
                          setEditingQuote(null);
                          setNewQuote("");
                        }}
                      >
                        <Text style={styles.cancelEditText}>Cancel</Text>
                      </Pressable>
                    )}
                  </View>

                  {quotes.map((q, idx) => (
                    <View key={q.id} style={styles.cmsItem}>
                      <View style={styles.cmsItemTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cmsItemMeta}>QUOTE #{idx + 1}</Text>
                          <Text style={styles.cmsItemTitle}>“{q.quote_text}”</Text>
                        </View>
                        <View style={styles.cmsItemActions}>
                          <Pressable
                            style={styles.iconActionBtn}
                            onPress={() => {
                              setEditingQuote(q);
                              setNewQuote(q.quote_text);
                            }}
                          >
                            <MedicalIcon name="edit" size={16} color={COLORS.sageDark} />
                          </Pressable>
                          <Pressable
                            style={[styles.iconActionBtn, styles.deleteBtn]}
                            onPress={() => void handleDeleteQuote(q.id)}
                          >
                            <MedicalIcon name="trash" size={16} color={COLORS.danger} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* CBI Question Add / Edit Modal */}
      <Modal
        visible={questionModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setQuestionModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalEyebrow}>PROTOCOL CMS · CBI ASSESSMENT</Text>
                <Text style={styles.modalTitle}>
                  {editingQuestionId === null ? "Add CBI Question" : "Edit CBI Question"}
                </Text>
              </View>
              <Pressable onPress={() => setQuestionModalOpen(false)}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Question Text</Text>
              <TextInput
                value={qText}
                onChangeText={setQText}
                multiline
                placeholder="Enter assessment question..."
                placeholderTextColor={COLORS.mutedLight}
                style={styles.noteInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Burnout Domain</Text>
              <View style={styles.filterRow}>
                {(
                  [
                    "Personal Burnout",
                    "Work-Related Burnout",
                    "Client-Related Burnout",
                  ] as const
                ).map((d) => (
                  <Pressable
                    key={d}
                    style={[styles.filterChip, qDomain === d && styles.filterChipActive]}
                    onPress={() => setQDomain(d)}
                  >
                    <Text
                      style={[styles.filterText, qDomain === d && styles.filterTextActive]}
                    >
                      {d.replace(" Burnout", "")}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Response Scale</Text>
              <View style={styles.filterRow}>
                {[
                  { key: "frequency" as const, label: "Always → Never" },
                  { key: "degree" as const, label: "Very High → Very Low Degree" },
                ].map((s) => (
                  <Pressable
                    key={s.key}
                    style={[styles.filterChip, qScale === s.key && styles.filterChipActive]}
                    onPress={() => setQScale(s.key)}
                  >
                    <Text
                      style={[styles.filterText, qScale === s.key && styles.filterTextActive]}
                    >
                      {s.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Reverse Scored (0 → 100)</Text>
                <Text style={styles.subDoctor}>
                  Enable for positive energy items (e.g. CBI Q10)
                </Text>
              </View>
              <Switch
                value={qReverse}
                onValueChange={setQReverse}
                trackColor={{ false: COLORS.border, true: COLORS.sage }}
              />
            </View>

            <View style={styles.modalFooter}>
              <Pressable
                style={styles.csvBtn}
                onPress={() => setQuestionModalOpen(false)}
              >
                <Text style={styles.csvText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.pubBtn} onPress={() => void handleSaveQuestion()}>
                <Text style={styles.pubText}>Save Question</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Evaluation & Report Publishing Modal */}
      <Modal
        visible={selectedNurse !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedNurse(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalEyebrow}>INDIVIDUAL NURSE EVALUATION</Text>
                <Text style={styles.modalTitle}>
                  {selectedNurse?.study_id} · {selectedNurse?.name}
                </Text>
              </View>
              <Pressable onPress={() => setSelectedNurse(null)}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              {selectedNurse && (
                <View style={{ gap: 14 }}>
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>CBI Domain Breakdown</Text>
                    {[
                      ["Personal Burnout", selectedNurse.domains.personal],
                      ["Work Burnout", selectedNurse.domains.work],
                      ["Client Burnout", selectedNurse.domains.client],
                    ].map(([label, vals]) => {
                      const d = vals as { baseline: number; week8: number };
                      return (
                        <View key={String(label)} style={styles.domainRow}>
                          <Text style={styles.domainName}>{String(label)}</Text>
                          <Text style={styles.domainScores}>
                            {d.baseline} → {d.week8 || "Pending"}
                            {d.week8 ? ` (${d.week8 - d.baseline} pts)` : ""}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>
                      Feasibility & Adherence ({selectedNurse.completed_sessions}/
                      {selectedNurse.total_sessions} completed · {selectedNurse.early_exits} early
                      exits)
                    </Text>
                    {selectedNurse.adherence_breakdown.length === 0 ? (
                      <Text style={styles.subDoctor}>No recorded sessions yet.</Text>
                    ) : (
                      selectedNurse.adherence_breakdown.map((a) => (
                        <View key={a.name} style={styles.domainRow}>
                          <Text style={styles.domainName}>{a.name}</Text>
                          <Text style={styles.domainScores}>
                            {a.completed}/{a.total} done
                          </Text>
                        </View>
                      ))
                    )}
                  </View>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Doctor’s Clinical Note</Text>
                    <TextInput
                      value={clinicalNote}
                      onChangeText={setClinicalNote}
                      multiline
                      numberOfLines={4}
                      style={styles.noteInput}
                    />
                  </View>

                  {exportNotice ? (
                    <Text style={styles.exportNotice}>{exportNotice}</Text>
                  ) : null}
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable style={styles.csvBtn} onPress={handleExportCsv}>
                <Text style={styles.csvText}>Export CSV</Text>
              </Pressable>
              <Pressable style={styles.pubBtn} onPress={() => void handlePublish()}>
                <Text style={styles.pubText}>Publish Report to Nurse</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  header: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  headerInner: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
  },
  portalTag: {
    fontSize: 13,
    color: COLORS.sageDark,
  },
  subDoctor: {
    fontSize: 11.5,
    color: COLORS.muted,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  navPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.canvas,
  },
  navPillActive: {
    backgroundColor: COLORS.mint,
  },
  navPillText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  navPillTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  logoutBtn: {
    padding: 8,
  },
  scrollContent: {
    paddingVertical: 20,
    alignItems: "center",
  },
  inner: {
    width: "100%",
    gap: 16,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: COLORS.sage,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.ink,
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.muted,
    marginTop: 2,
  },
  kpiGrid: {
    flexDirection: "row",
    gap: 12,
  },
  kpiGridCompact: {
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  kpiCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
    ...SHADOWS.soft,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  kpiVal: {
    fontSize: 24,
    fontWeight: "700",
  },
  kpiSub: {
    fontSize: 11.5,
    color: COLORS.muted,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.sage,
    borderColor: COLORS.sage,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  filterTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  cardsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  nurseCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    ...SHADOWS.soft,
  },
  nurseTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  nurseAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  nurseAvatarText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  nurseId: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.sage,
  },
  nurseName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
  },
  nurseAge: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.muted,
  },
  shiftPill: {
    backgroundColor: COLORS.canvas,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  shiftText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.coralSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.md,
  },
  alertText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: COLORS.coral,
  },
  compareRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.md,
    padding: 12,
  },
  compareCol: {
    alignItems: "center",
  },
  compareLabel: {
    fontSize: 11,
    color: COLORS.muted,
  },
  compareScore: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.ink,
  },
  compareSev: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  deltaPill: {
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  deltaText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.success,
  },
  usageRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  usageText: {
    fontSize: 12,
    color: COLORS.muted,
  },
  evalBtn: {
    backgroundColor: COLORS.sage,
    paddingVertical: 11,
    borderRadius: RADII.md,
    alignItems: "center",
  },
  evalBtnDisabled: {
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  evalBtnPublished: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  evalBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  cmsContainer: {
    gap: 14,
  },
  cmsHeaderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  addHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.sage,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  addHeaderBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  cmsList: {
    gap: 10,
  },
  cmsItem: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cmsItemTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cmsItemMeta: {
    fontSize: 10.5,
    fontWeight: "700",
    color: COLORS.sage,
  },
  cmsItemTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.ink,
  },
  cmsItemActions: {
    flexDirection: "row",
    gap: 6,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    backgroundColor: COLORS.dangerSoft,
  },
  addQuoteRow: {
    flexDirection: "row",
    gap: 8,
  },
  quoteInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.ink,
  },
  addQuoteBtn: {
    backgroundColor: COLORS.sage,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: RADII.md,
  },
  addQuoteText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  cancelEditBtn: {
    paddingHorizontal: 12,
    justifyContent: "center",
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  cancelEditText: {
    color: COLORS.muted,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(22,36,54,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  modalCard: {
    width: "100%",
    maxWidth: 560,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 20,
    gap: 14,
    ...SHADOWS.card,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSoft,
    paddingBottom: 10,
  },
  modalEyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    color: COLORS.sage,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.ink,
  },
  closeText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.muted,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.ink,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  modalSection: {
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.md,
    padding: 14,
    gap: 8,
  },
  modalSectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.ink,
  },
  domainRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  domainName: {
    fontSize: 13,
    color: COLORS.inkSecondary,
  },
  domainScores: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  noteInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 12,
    fontSize: 13.5,
    color: COLORS.ink,
    minHeight: 88,
    textAlignVertical: "top",
  },
  exportNotice: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.success,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 6,
  },
  csvBtn: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  csvText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
  pubBtn: {
    flex: 1,
    backgroundColor: COLORS.sage,
    paddingVertical: 13,
    borderRadius: RADII.md,
    alignItems: "center",
  },
  pubText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
