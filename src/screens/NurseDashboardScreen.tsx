import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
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
import { MedicalIcon, MedicalIconName } from "@/components/MedicalIcons";
import { CBIScoreSummary } from "@/data/cbiQuestions";
import { POSITIVE_REAFFIRMATIONS } from "@/data/reaffirmations";
import { useResponsive } from "@/hooks/useResponsive";
import {
  ActivitySummaryResponse,
  fetchCMSData,
  fetchParticipantActivity,
  fetchParticipantCBISummary,
  loadReminderSettings,
  loadSushiProgress,
  ParticipantCBISummaryResponse,
  ParticipantProfile,
  PetAvatarId,
  ReminderSettings,
  saveReminderSettings,
} from "@/services/api";
import {
  cancelScheduledNotification,
  fireInAppReminderAlert,
  scheduleCountdownNotification,
  scheduleDailyBreakWindows,
} from "@/services/notifications";
import { COLORS, RADII, SHADOWS } from "@/theme/tokens";
import { AssessmentScreen } from "./AssessmentScreen";
import { MindfulMandalaGame } from "./games/MindfulMandalaGame";
import { SortingPuzzleGame } from "./games/SortingPuzzleGame";
import { SpotDifferenceGame } from "./games/SpotDifferenceGame";
import { PetAvatarSVG, SushiCatGame } from "./games/SushiCatGame";
import { BoxBreathingScreen } from "./relaxation/BoxBreathingScreen";
import { GroundingScreen } from "./relaxation/GroundingScreen";
import { JPMRScreen } from "./relaxation/JPMRScreen";
import { ZenModeScreen } from "./relaxation/ZenModeScreen";

type DashTab = "Home" | "My Activity" | "Reminders" | "Week 8 Check";
type ActiveActivity =
  | null
  | "spot"
  | "sort"
  | "mandala"
  | "pet"
  | "breathing"
  | "grounding"
  | "jpmr"
  | "zen"
  | "week8_cbi";

export function NurseDashboardScreen({
  participant,
  baselineSummary,
  publishedReportNote,
  reportPublished,
  backendConnected,
  pendingSyncCount = 0,
  onManualSync,
  onLogout,
}: {
  participant: ParticipantProfile;
  baselineSummary?: CBIScoreSummary | null;
  publishedReportNote: string;
  reportPublished: boolean;
  backendConnected: boolean;
  pendingSyncCount?: number;
  onManualSync?: () => Promise<void> | void;
  onLogout: () => void;
}) {
  const { isCompact, isDesktop, isTablet, contentMaxWidth, horizontalPadding } = useResponsive();
  const wideNav = isDesktop || isTablet;

  const [tab, setTab] = useState<DashTab>("Home");
  const [activeTool, setActiveTool] = useState<ActiveActivity>(null);

  // Persisted Sushi Cat state
  const [preferredPet, setPreferredPet] = useState<PetAvatarId>(
    participant.preferred_pet || "sushi_cat",
  );
  const [sushiPoints, setSushiPoints] = useState<number>(participant.sushi_cat_points || 0);
  const [sushiLevel, setSushiLevel] = useState<number>(participant.sushi_cat_level || 1);

  const [activity, setActivity] = useState<ActivitySummaryResponse | null>(null);
  const [cbiSummary, setCbiSummary] = useState<ParticipantCBISummaryResponse | null>(null);
  const [dailyReaffirmation, setDailyReaffirmation] = useState(POSITIVE_REAFFIRMATIONS[0]);
  const [week8Summary, setWeek8Summary] = useState<CBIScoreSummary | null>(null);
  const [demoInterventionPreview, setDemoInterventionPreview] = useState(
    participant.study_group === "intervention",
  );

  // Break reminder settings + Live Countdown Timer
  const [reminders, setReminders] = useState<ReminderSettings>({
    enabled: true,
    window_1: "11:30",
    window_2: "15:30",
    window_3: "20:30",
    quiet_during_duty: true,
  });
  const [reminderStatusMsg, setReminderStatusMsg] = useState<string | null>(null);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerBanner, setTimerBanner] = useState<string | null>(null);
  const scheduledNotifId = useRef<string | null>(null);

  const loadActivity = async () => {
    const res = await fetchParticipantActivity(participant.study_id);
    setActivity(res);
  };

  const loadReportSummary = async () => {
    const summary = await fetchParticipantCBISummary(participant.study_id);
    setCbiSummary(summary);
  };

  useEffect(() => {
    void loadReminderSettings(participant.study_id).then(setReminders);
    void loadReportSummary();
    void fetchCMSData().then(({ reaffirmations }) => {
      if (reaffirmations.length > 0) {
        setDailyReaffirmation(reaffirmations[0].quote_text);
      }
    });
    void loadSushiProgress(participant.study_id).then((saved) => {
      if (saved) {
        setSushiPoints(Math.max(saved.points, participant.sushi_cat_points || 0));
        setSushiLevel(Math.max(saved.level, participant.sushi_cat_level || 1));
        setPreferredPet(saved.preferred_pet || participant.preferred_pet || "sushi_cat");
      }
    });
  }, [participant.study_id]);

  useEffect(() => {
    if (tab === "Week 8 Check") {
      void loadReportSummary();
    }
  }, [tab]);

  useEffect(() => {
    if (!activeTool) {
      void loadActivity();
      void onManualSync?.();
    }
  }, [activeTool, participant.study_id]);

  // Live Break Countdown Timer
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          scheduledNotifId.current = null;
          const title = "CalmICU Break Timer";
          const body =
            "Time for your 2–5 minute mindful pause! Step away only if safely off active patient care.";
          fireInAppReminderAlert(title, body);
          setTimerBanner(body);
          if (Platform.OS !== "web") {
            Alert.alert(title, body);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const startBreakCountdown = async (seconds: number, label: string) => {
    setTimerBanner(null);
    await cancelScheduledNotification(scheduledNotifId.current);
    const id = await scheduleCountdownNotification(seconds, label);
    scheduledNotifId.current = id;
    setTimerSecondsLeft(seconds);
    setTimerRunning(true);
    setReminderStatusMsg(`Break timer started for ${label}.`);
  };

  const cancelBreakCountdown = async () => {
    setTimerRunning(false);
    setTimerSecondsLeft(0);
    await cancelScheduledNotification(scheduledNotifId.current);
    scheduledNotifId.current = null;
    setReminderStatusMsg("Break timer cancelled.");
  };

  // Sub-screens for games & relaxation
  if (activeTool === "spot") {
    return <SpotDifferenceGame studyId={participant.study_id} onExit={() => setActiveTool(null)} />;
  }
  if (activeTool === "sort") {
    return <SortingPuzzleGame studyId={participant.study_id} onExit={() => setActiveTool(null)} />;
  }
  if (activeTool === "mandala") {
    return <MindfulMandalaGame studyId={participant.study_id} onExit={() => setActiveTool(null)} />;
  }
  if (activeTool === "pet") {
    return (
      <SushiCatGame
        studyId={participant.study_id}
        initialPet={preferredPet}
        initialTotalPoints={sushiPoints}
        initialLevel={sushiLevel}
        onProgressChanged={(pts, lvl, pet) => {
          setSushiPoints(pts);
          setSushiLevel(lvl);
          setPreferredPet(pet);
        }}
        onExit={() => setActiveTool(null)}
      />
    );
  }
  if (activeTool === "breathing") {
    return <BoxBreathingScreen studyId={participant.study_id} onExit={() => setActiveTool(null)} />;
  }
  if (activeTool === "grounding") {
    return <GroundingScreen studyId={participant.study_id} onExit={() => setActiveTool(null)} />;
  }
  if (activeTool === "jpmr") {
    return <JPMRScreen studyId={participant.study_id} onExit={() => setActiveTool(null)} />;
  }
  if (activeTool === "zen") {
    return <ZenModeScreen studyId={participant.study_id} onExit={() => setActiveTool(null)} />;
  }
  if (activeTool === "week8_cbi") {
    return (
      <AssessmentScreen
        studyId={participant.study_id}
        phase="week8"
        onBack={() => setActiveTool(null)}
        onComplete={(summary) => {
          setWeek8Summary(summary);
          setActiveTool(null);
          setTab("Week 8 Check");
        }}
      />
    );
  }

  const tabs: Array<{ key: DashTab; label: string; icon: MedicalIconName }> = [
    { key: "Home", label: "Home", icon: "home" },
    { key: "My Activity", label: "Activity", icon: "trend" },
    { key: "Reminders", label: "Timer", icon: "bell" },
    { key: "Week 8 Check", label: "Week 8", icon: "check" },
  ];

  const gameCards: Array<{
    id: ActiveActivity;
    title: string;
    subtitle: string;
    tag: string;
    bg: string;
    accent: string;
  }> = [
      {
        id: "spot",
        title: "Finding Differences",
        subtitle: "Nature sceneries · Visual calm",
        tag: "4 Nature Levels",
        bg: "#E6F4F1",
        accent: COLORS.sage,
      },
      {
        id: "sort",
        title: "Sorting Puzzle",
        subtitle: "Candy-style calm match-3",
        tag: "Progressive Goals",
        bg: "#FDF1EE",
        accent: COLORS.coral,
      },
      {
        id: "mandala",
        title: "Mindful Mandala",
        subtitle: "Symmetrical colouring",
        tag: "4 Mandalas",
        bg: "#F2EFFA",
        accent: COLORS.lavender,
      },
      {
        id: "pet",
        title: "Sushi Cat & Friends",
        subtitle: `Level ${sushiLevel} · ${sushiPoints} pts saved`,
        tag: "5 Cute Pets",
        bg: "#FEF7E8",
        accent: COLORS.amber,
      },
    ];

  const effectiveBaseline =
    cbiSummary?.baseline?.overall_score ?? baselineSummary?.overall_score ?? null;
  const effectiveWeek8 =
    week8Summary?.overall_score ??
    cbiSummary?.week8?.overall_score ??
    (reportPublished ? 42.0 : null);
  const effectiveReportPublished =
    Boolean(cbiSummary?.report?.published) || reportPublished;
  const effectiveDoctorNote =
    cbiSummary?.report?.doctor_note || publishedReportNote || "";
  const effectiveDoctorName =
    cbiSummary?.report?.doctor_name || "Dr. Morgan";
  const maxWeeklyVal = Math.max(1, ...(activity?.weekly_minutes ?? [0]));

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View style={[styles.topHeaderInner, { maxWidth: contentMaxWidth }]}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <MedicalIcon name="leaf" size={18} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>
              Calm<Text style={{ color: COLORS.sage }}>ICU</Text>
            </Text>
            <Pressable
              style={styles.syncBadge}
              onPress={() => {
                void onManualSync?.();
              }}
            >
              <View
                style={[
                  styles.syncDot,
                  { backgroundColor: backendConnected ? COLORS.success : COLORS.amber },
                ]}
              />
              <Text style={styles.syncText}>
                {backendConnected
                  ? pendingSyncCount > 0
                    ? `Syncing (${pendingSyncCount})`
                    : "Live"
                  : pendingSyncCount > 0
                    ? `Offline · ${pendingSyncCount} queued`
                    : "Offline Mode"}
              </Text>
            </Pressable>
          </View>

          {wideNav && (
            <View style={styles.topTabs}>
              {tabs.map((t) => {
                const active = tab === t.key;
                return (
                  <Pressable
                    key={t.key}
                    style={[styles.topTabBtn, active && styles.topTabBtnActive]}
                    onPress={() => setTab(t.key)}
                  >
                    <MedicalIcon
                      name={t.icon}
                      size={16}
                      color={active ? COLORS.sageDark : COLORS.muted}
                    />
                    <Text style={[styles.topTabText, active && styles.topTabTextActive]}>
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <Pressable style={styles.logoutBtn} onPress={onLogout}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarLetter}>
                {participant.full_name.charAt(0).toUpperCase()}
              </Text>
            </View>
            <MedicalIcon name="logout" size={17} color={COLORS.muted} />
          </Pressable>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.inner, { maxWidth: contentMaxWidth }]}>
          {timerBanner && (
            <View style={styles.timerAlertBanner}>
              <MedicalIcon name="bell" size={18} color={COLORS.sageDark} />
              <Text style={styles.timerAlertText}>{timerBanner}</Text>
              <Pressable onPress={() => setTimerBanner(null)}>
                <Text style={styles.dismissText}>Dismiss</Text>
              </Pressable>
            </View>
          )}

          {tab === "Home" && (
            <>
              {/* Greeting Banner */}
              <View style={styles.greetingRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.greetingMeta}>
                    {participant.study_id} · {participant.shift} Shift · {participant.icu_unit}
                  </Text>
                  <Text style={styles.greetingTitle}>
                    Hi, {participant.full_name}{" "}
                    <Text style={styles.weekSpan}>• Week {participant.study_week} of 8</Text>
                  </Text>
                  <Text style={styles.greetingSub}>
                    What 2–5 minute reset would feel supportive right now?
                  </Text>
                </View>

                <View style={styles.streakPill}>
                  <MedicalIcon name="heart" size={15} color={COLORS.coral} />
                  <Text style={styles.streakText}>
                    {activity?.streak_days ?? participant.streak_days} Day Streak
                  </Text>
                </View>
              </View>

              {/* Control Group Notice */}
              {participant.study_group === "control" && !demoInterventionPreview ? (
                <View style={styles.controlCard}>
                  <MedicalIcon name="shield" size={24} color={COLORS.sage} />
                  <Text style={styles.controlTitle}>Control Group · Routine Practice Arm</Text>
                  <Text style={styles.controlDesc}>
                    Per the study protocol, you are assigned to the Control Group and continue
                    usual workplace practices until your Week 8 CBI follow-up.
                  </Text>
                  <Pressable
                    style={styles.previewBtn}
                    onPress={() => setDemoInterventionPreview(true)}
                  >
                    <Text style={styles.previewBtnText}>Preview Intervention Tools</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  {/* Published Doctor Report Notification Banner on Home */}
                  {effectiveReportPublished && (
                    <Pressable
                      style={styles.publishedHomeBanner}
                      onPress={() => setTab("Week 8 Check")}
                    >
                      <MedicalIcon name="award" size={20} color={COLORS.sageDark} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.publishedHomeTitle}>
                          Your Clinical Burnout Report is Published!
                        </Text>
                        <Text style={styles.publishedHomeSub}>
                          Reviewed by {effectiveDoctorName} · Tap to view in Week 8 tab
                        </Text>
                      </View>
                      <MedicalIcon name="arrow" size={18} color={COLORS.sageDark} />
                    </Pressable>
                  )}

                  {/* Daily Positive Reaffirmation */}
                  <View style={styles.reaffirmCard}>
                    <View style={styles.reaffirmCopy}>
                      <Text style={styles.reaffirmEyebrow}>DAILY POSITIVE REAFFIRMATION</Text>
                      <Text style={styles.reaffirmQuote}>
                        “{dailyReaffirmation}”
                      </Text>
                    </View>
                    <View style={styles.reaffirmIcon}>
                      <MedicalIcon name="leaf" size={26} color={COLORS.sage} />
                    </View>
                  </View>

                  {/* 4 Cognitive Games */}
                  <View style={styles.sectionHeader}>
                    <View>
                      <Text style={styles.sectionEyebrow}>CHOOSE BY PERSONAL PREFERENCE</Text>
                      <Text style={styles.sectionTitle}>4 Cognitive Games</Text>
                    </View>
                    <Text style={styles.durationHint}>2–5 min · Positive Reaffirmations</Text>
                  </View>

                  <View style={[styles.gameGrid, !isCompact && styles.gameGridWide]}>
                    {gameCards.map((g) => (
                      <Pressable
                        key={g.id}
                        style={[
                          styles.gameCard,
                          isDesktop
                            ? { width: "23.8%" }
                            : isTablet
                              ? { width: "48.8%" }
                              : { width: "48%" },
                        ]}
                        onPress={() => setActiveTool(g.id)}
                      >
                        <View style={[styles.gameArtBox, { backgroundColor: g.bg }]}>
                          {g.id === "pet" ? (
                            <PetAvatarSVG avatarId={preferredPet} size={46} happy />
                          ) : (
                            <MedicalIcon
                              name={
                                g.id === "spot"
                                  ? "eye"
                                  : g.id === "sort"
                                    ? "sparkles"
                                    : "sun"
                              }
                              size={26}
                              color={g.accent}
                            />
                          )}
                        </View>
                        <View style={styles.gameTagPill}>
                          <Text style={[styles.gameTagText, { color: g.accent }]}>{g.tag}</Text>
                        </View>
                        <Text style={styles.gameTitle}>{g.title}</Text>
                        <Text style={styles.gameSub}>{g.subtitle}</Text>
                      </Pressable>
                    ))}
                  </View>

                  {/* AI Zen Mode Card */}
                  <View style={styles.sectionHeader}>
                    <View>
                      <Text style={styles.sectionEyebrow}>MINDFULNESS AUDIO & VISUALS</Text>
                      <Text style={styles.sectionTitle}>Zen Mode</Text>
                    </View>
                  </View>

                  <Pressable style={styles.zenBanner} onPress={() => setActiveTool("zen")}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.zenEyebrow}>ZEN SOUNDSCAPE · 3 MIN</Text>
                      <Text style={styles.zenTitle}>A quiet nature pause, made for you</Text>
                      <Text style={styles.zenSub}>
                        Tibetan singing bowl audio · Breathing orb · 3 calming scenes
                      </Text>
                    </View>
                    <View style={styles.zenPlayCircle}>
                      <MedicalIcon name="play" size={20} color="#112A2A" />
                    </View>
                  </Pressable>

                  {/* Guided Relaxation Techniques */}
                  <View style={styles.sectionHeader}>
                    <View>
                      <Text style={styles.sectionEyebrow}>GUIDED EVIDENCE-BASED PRACTICES</Text>
                      <Text style={styles.sectionTitle}>Relaxation Techniques</Text>
                    </View>
                  </View>

                  <View style={[styles.relaxGrid, !isCompact && styles.relaxGridWide]}>
                    {[
                      {
                        id: "breathing" as ActiveActivity,
                        title: "Box Breathing 4-4-4-4",
                        sub: "4s Inhale · 4s Hold · 4s Exhale · 4s Hold voice + rain",
                        time: "2–5 min",
                        icon: "wind" as MedicalIconName,
                        accent: COLORS.sage,
                      },
                      {
                        id: "grounding" as ActiveActivity,
                        title: "5-4-3-2-1 Grounding",
                        sub: "Sensory reset for high-stress ICU moments",
                        time: "3 min",
                        icon: "leaf" as MedicalIconName,
                        accent: COLORS.sky,
                      },
                      {
                        id: "jpmr" as ActiveActivity,
                        title: "JPMR Muscle Relaxation",
                        sub: "5s gentle tense & 10s deep release",
                        time: "5 min",
                        icon: "heart" as MedicalIconName,
                        accent: COLORS.coral,
                      },
                    ].map((item) => (
                      <Pressable
                        key={item.title}
                        style={[styles.relaxCard, !isCompact && { flex: 1 }]}
                        onPress={() => setActiveTool(item.id)}
                      >
                        <View
                          style={[
                            styles.relaxIcon,
                            { backgroundColor: `${item.accent}18` },
                          ]}
                        >
                          <MedicalIcon name={item.icon} size={22} color={item.accent} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.relaxTitle}>{item.title}</Text>
                          <Text style={styles.relaxSub}>{item.sub}</Text>
                        </View>
                        <View style={styles.relaxTimePill}>
                          <Text style={styles.relaxTimeText}>{item.time}</Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {/* Safety Reminder */}
              <View style={styles.safetyFooter}>
                <MedicalIcon name="shield" size={17} color={COLORS.sage} />
                <Text style={styles.safetyFooterText}>
                  Use CalmICU only when safely away from active patient care or emergencies.
                </Text>
              </View>
            </>
          )}

          {tab === "My Activity" && (
            <View style={styles.tabPage}>
              <Text style={styles.eyebrow}>
                PERSONAL ACTIVITY · {participant.full_name.toUpperCase()} ({participant.study_id})
              </Text>
              <Text style={styles.pageTitle}>My Activity</Text>
              <Text style={styles.pageSub}>
                Live summary of your own completed games, breathing resets, and mindful minutes.
              </Text>

              <View style={styles.kpiGrid}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiVal}>{activity?.total_sessions ?? 0}</Text>
                  <Text style={styles.kpiLabel}>Sessions</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiVal}>{activity?.total_minutes ?? 0}m</Text>
                  <Text style={styles.kpiLabel}>Mindful Time</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiVal}>{sushiPoints}</Text>
                  <Text style={styles.kpiLabel}>Pet Points</Text>
                </View>
              </View>

              <View style={styles.chartCard}>
                <Text style={styles.cardHeading}>Your Weekly Minutes (Mon – Sun)</Text>
                <View style={styles.barsRow}>
                  {(activity?.weekly_minutes ?? [0, 0, 0, 0, 0, 0, 0]).map((mins, idx) => {
                    const h = mins === 0 ? 4 : Math.min(100, Math.max(14, (mins / maxWeeklyVal) * 100));
                    return (
                      <View key={idx} style={styles.barCol}>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                height: `${h}%`,
                                backgroundColor: mins > 0 ? COLORS.sage : COLORS.border,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.barDay}>
                          {["M", "T", "W", "T", "F", "S", "S"][idx]}
                        </Text>
                      </View>
                    );
                  })}
                </View>
                <Text style={styles.favText}>
                  Most Used Tool:{" "}
                  <Text style={{ fontWeight: "700", color: COLORS.sageDark }}>
                    {activity?.favorite_tool ?? "None yet"}
                  </Text>
                </Text>
              </View>

              <View style={styles.recentCard}>
                <Text style={styles.cardHeading}>Your Recent Sessions</Text>
                {!activity || activity.recent_sessions.length === 0 ? (
                  <Text style={styles.emptyActivityText}>
                    No sessions recorded yet for {participant.study_id}. Play a game or try Box
                    Breathing / Zen Mode to see your personal progress here.
                  </Text>
                ) : (
                  activity.recent_sessions.map((s) => (
                    <View key={s.id} style={styles.recentRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.recentName}>{s.activity_name}</Text>
                        <Text style={styles.recentMeta}>
                          Level {s.level} · {s.duration_seconds}s
                          {s.score > 0 ? ` · ${s.score} pts` : ""}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          s.completed ? styles.statusDone : styles.statusEarly,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            s.completed ? { color: COLORS.success } : { color: COLORS.amber },
                          ]}
                        >
                          {s.completed ? "Completed" : "Paused"}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}

          {tab === "Reminders" && (
            <View style={styles.tabPage}>
              <Text style={styles.eyebrow}>BREAK TIMER & WORKDAY NOTIFICATIONS</Text>
              <Text style={styles.pageTitle}>Break Timer & Reminders</Text>
              <Text style={styles.pageSub}>
                Start an active countdown timer for your next safe micro-break, or schedule daily
                shift reminders.
              </Text>

              {/* Active Break Countdown Timer */}
              <View style={styles.timerCard}>
                <View style={styles.timerHeader}>
                  <View>
                    <Text style={styles.cardHeading}>Quick Break Notification Timer</Text>
                    <Text style={styles.switchSub}>
                      Sends a local notification + gentle chime when ready
                    </Text>
                  </View>
                  <View style={styles.countdownBadge}>
                    <Text style={styles.countdownVal}>
                      {timerRunning ? formatTimer(timerSecondsLeft) : "Ready"}
                    </Text>
                  </View>
                </View>

                <View style={styles.timerPresetRow}>
                  {[
                    { sec: 10, label: "10s Test" },
                    { sec: 15 * 60, label: "15 Min" },
                    { sec: 30 * 60, label: "30 Min" },
                    { sec: 60 * 60, label: "60 Min" },
                  ].map((p) => (
                    <Pressable
                      key={p.label}
                      style={styles.timerPresetBtn}
                      onPress={() => void startBreakCountdown(p.sec, p.label)}
                    >
                      <MedicalIcon name="bell" size={14} color={COLORS.sageDark} />
                      <Text style={styles.timerPresetText}>{p.label}</Text>
                    </Pressable>
                  ))}
                </View>

                {timerRunning && (
                  <Pressable
                    style={styles.cancelTimerBtn}
                    onPress={() => void cancelBreakCountdown()}
                  >
                    <Text style={styles.cancelTimerText}>Cancel Running Timer</Text>
                  </Pressable>
                )}
              </View>

              {/* Daily Workday Windows */}
              <View style={styles.reminderCard}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchTitle}>Daily Shift Break Windows</Text>
                    <Text style={styles.switchSub}>
                      3 non-disruptive local reminders (HH:MM 24h)
                    </Text>
                  </View>
                  <Switch
                    value={reminders.enabled}
                    onValueChange={(v) => setReminders({ ...reminders, enabled: v })}
                    trackColor={{ false: COLORS.border, true: COLORS.sage }}
                  />
                </View>

                <View style={styles.windowsGrid}>
                  {[
                    { key: "window_1" as const, label: "Window 1" },
                    { key: "window_2" as const, label: "Window 2" },
                    { key: "window_3" as const, label: "Window 3" },
                  ].map((w) => (
                    <View key={w.key} style={styles.windowBox}>
                      <Text style={styles.windowLabel}>{w.label}</Text>
                      <TextInput
                        value={reminders[w.key]}
                        onChangeText={(txt) => setReminders({ ...reminders, [w.key]: txt })}
                        placeholder="11:30"
                        style={styles.windowInput}
                      />
                    </View>
                  ))}
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchTitle}>Respect Emergency / Active Care Silence</Text>
                    <Text style={styles.switchSub}>
                      Never repeat alerts during ICU emergencies
                    </Text>
                  </View>
                  <Switch
                    value={reminders.quiet_during_duty}
                    onValueChange={(v) =>
                      setReminders({ ...reminders, quiet_during_duty: v })
                    }
                    trackColor={{ false: COLORS.border, true: COLORS.sage }}
                  />
                </View>

                {reminderStatusMsg && (
                  <Text style={styles.savedMsg}>{reminderStatusMsg}</Text>
                )}

                <Pressable
                  style={styles.saveRemBtn}
                  onPress={async () => {
                    await saveReminderSettings(participant.study_id, reminders);
                    if (reminders.enabled) {
                      const count = await scheduleDailyBreakWindows([
                        reminders.window_1,
                        reminders.window_2,
                        reminders.window_3,
                      ]);
                      setReminderStatusMsg(
                        Platform.OS === "web"
                          ? `Saved ${count} break windows. Use the Quick Break Timer above for live alerts.`
                          : `Scheduled ${count} daily notification reminders on this device.`,
                      );
                    } else {
                      setReminderStatusMsg("Daily break reminders paused.");
                    }
                  }}
                >
                  <Text style={styles.saveRemText}>Save & Schedule Reminders</Text>
                </Pressable>
              </View>
            </View>
          )}

          {tab === "Week 8 Check" && (
            <View style={styles.tabPage}>
              <View style={styles.week8HeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eyebrow}>FOLLOW-UP CBI & PUBLISHED REPORT</Text>
                  <Text style={styles.pageTitle}>Week 8 Check</Text>
                </View>
                <Pressable
                  style={styles.refreshReportBtn}
                  onPress={() => void loadReportSummary()}
                >
                  <MedicalIcon name="refresh" size={15} color={COLORS.sageDark} />
                  <Text style={styles.refreshReportText}>Check Report</Text>
                </Pressable>
              </View>

              {effectiveReportPublished || effectiveWeek8 !== null ? (
                <View style={styles.reportCard}>
                  <View style={styles.reportBadge}>
                    <MedicalIcon name="award" size={18} color={COLORS.sageDark} />
                    <Text style={styles.reportBadgeText}>
                      {effectiveReportPublished
                        ? `Published Report · ${effectiveDoctorName}`
                        : "8-Week Study Comparison Ready"}
                    </Text>
                  </View>

                  <View style={styles.scorePair}>
                    <View style={styles.scoreBox}>
                      <Text style={styles.scorePhase}>Day 1 Baseline</Text>
                      <Text style={styles.scoreNum}>{effectiveBaseline ?? "—"}</Text>
                      <Text style={styles.scoreSev}>
                        {effectiveBaseline === null
                          ? "Recorded"
                          : effectiveBaseline >= 75
                            ? "High"
                            : effectiveBaseline >= 50
                              ? "Moderate"
                              : "Low"}
                      </Text>
                    </View>
                    <MedicalIcon name="arrow" size={22} color={COLORS.sage} />
                    <View style={[styles.scoreBox, styles.scoreBoxHighlight]}>
                      <Text style={styles.scorePhase}>Week 8 Follow-up</Text>
                      <Text style={[styles.scoreNum, { color: COLORS.sageDark }]}>
                        {effectiveWeek8 ?? "Pending"}
                      </Text>
                      <Text style={[styles.scoreSev, { color: COLORS.success }]}>
                        {effectiveWeek8 === null
                          ? "Awaiting Week 8"
                          : effectiveWeek8 >= 75
                            ? "High"
                            : effectiveWeek8 >= 50
                              ? "Moderate"
                              : "Low"}
                      </Text>
                    </View>
                  </View>

                  {cbiSummary?.baseline && (
                    <View style={styles.domainBreakdownCard}>
                      <Text style={styles.domainHeading}>CBI Domain Breakdown</Text>
                      {[
                        [
                          "Personal Burnout",
                          cbiSummary.baseline.personal_score,
                          cbiSummary.week8?.personal_score,
                        ],
                        [
                          "Work-Related Burnout",
                          cbiSummary.baseline.work_score,
                          cbiSummary.week8?.work_score,
                        ],
                        [
                          "Client-Related Burnout",
                          cbiSummary.baseline.client_score,
                          cbiSummary.week8?.client_score,
                        ],
                      ].map(([label, baseVal, w8Val]) => (
                        <View key={String(label)} style={styles.domainRowItem}>
                          <Text style={styles.domainRowLabel}>{String(label)}</Text>
                          <Text style={styles.domainRowVal}>
                            {String(baseVal)}
                            {w8Val !== undefined ? ` → ${w8Val}` : ""}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {cbiSummary?.report?.follow_up_recommended && (
                    <View style={styles.followUpAlert}>
                      <MedicalIcon name="warning" size={16} color={COLORS.coral} />
                      <Text style={styles.followUpAlertText}>
                        Your investigator recommended a 1-on-1 clinical follow-up.
                      </Text>
                    </View>
                  )}

                  {effectiveDoctorNote ? (
                    <View style={styles.docNoteBox}>
                      <Text style={styles.docNoteHeader}>
                        {effectiveDoctorName} · Principal Investigator Note
                      </Text>
                      <Text style={styles.docNoteBody}>“{effectiveDoctorNote}”</Text>
                    </View>
                  ) : null}

                  <Pressable
                    style={styles.retakeBtn}
                    onPress={() => setActiveTool("week8_cbi")}
                  >
                    <Text style={styles.retakeText}>
                      {effectiveWeek8 !== null
                        ? "Retake / Update Week 8 CBI"
                        : "Complete 19-Item Week 8 CBI"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.reportCard}>
                  <Text style={styles.cardHeading}>Complete Your Week 8 Follow-up CBI</Text>
                  <Text style={styles.pageSub}>
                    Compare your post-intervention Copenhagen Burnout Inventory score against
                    your Day 1 baseline
                    {effectiveBaseline !== null ? ` (${effectiveBaseline})` : ""}. Once your
                    investigator publishes your report, it will appear right here.
                  </Text>
                  <Pressable
                    style={styles.saveRemBtn}
                    onPress={() => setActiveTool("week8_cbi")}
                  >
                    <Text style={styles.saveRemText}>Start 19-Item Week 8 CBI</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Tab Bar on Compact Mobile */}
      {!wideNav && (
        <View style={styles.bottomBar}>
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                style={styles.bottomTab}
                onPress={() => setTab(t.key)}
              >
                <MedicalIcon
                  name={t.icon}
                  size={20}
                  color={active ? COLORS.sage : COLORS.muted}
                />
                <Text style={[styles.bottomLabel, active && styles.bottomLabelActive]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  topHeader: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  topHeaderInner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
  },
  syncBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.canvas,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  syncText: {
    fontSize: 10.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  topTabs: {
    flexDirection: "row",
    gap: 6,
  },
  topTabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  topTabBtnActive: {
    backgroundColor: COLORS.mint,
  },
  topTabText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  topTabTextActive: {
    color: COLORS.sageDark,
    fontWeight: "700",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  avatarLetter: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  scrollContent: {
    paddingVertical: 18,
    alignItems: "center",
  },
  inner: {
    width: "100%",
    gap: 16,
  },
  timerAlertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.mint,
    borderWidth: 1,
    borderColor: COLORS.sage,
    borderRadius: RADII.lg,
    padding: 13,
  },
  timerAlertText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.sageDark,
  },
  dismissText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.sage,
  },
  greetingRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  greetingMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.sage,
    marginBottom: 2,
  },
  greetingTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.ink,
  },
  weekSpan: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.muted,
  },
  greetingSub: {
    fontSize: 13.5,
    color: COLORS.muted,
    marginTop: 2,
  },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.coralSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  streakText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.coral,
  },
  reaffirmCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.mint,
    borderRadius: RADII.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  reaffirmCopy: {
    flex: 1,
    gap: 4,
  },
  reaffirmEyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1,
    color: COLORS.sageDark,
  },
  reaffirmQuote: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "600",
    color: COLORS.ink,
  },
  reaffirmIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 4,
  },
  sectionEyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1,
    color: COLORS.sage,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.ink,
  },
  durationHint: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  gameGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  gameGridWide: {
    justifyContent: "flex-start",
  },
  gameCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    ...SHADOWS.soft,
  },
  gameArtBox: {
    height: 68,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  gameTagPill: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.canvas,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  gameTagText: {
    fontSize: 10.5,
    fontWeight: "700",
  },
  gameTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  gameSub: {
    fontSize: 12,
    color: COLORS.muted,
  },
  zenBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#173736",
    borderRadius: RADII.xl,
    padding: 20,
    ...SHADOWS.card,
  },
  zenEyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#9DE0D6",
  },
  zenTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  zenSub: {
    fontSize: 12.5,
    color: "#BFE0DB",
  },
  zenPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#9DE0D6",
    alignItems: "center",
    justifyContent: "center",
  },
  relaxGrid: {
    gap: 10,
  },
  relaxGridWide: {
    flexDirection: "row",
  },
  relaxCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.soft,
  },
  relaxIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  relaxTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  relaxSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  relaxTimePill: {
    backgroundColor: COLORS.canvas,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  relaxTimeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  safetyFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  safetyFooterText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.muted,
  },
  controlCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 24,
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  controlTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.ink,
    textAlign: "center",
  },
  controlDesc: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.muted,
    textAlign: "center",
    maxWidth: 460,
  },
  previewBtn: {
    marginTop: 6,
    backgroundColor: COLORS.mint,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  previewBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  tabPage: {
    gap: 14,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: COLORS.sage,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: -8,
  },
  pageSub: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.muted,
    marginTop: -6,
  },
  kpiGrid: {
    flexDirection: "row",
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  kpiVal: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  kpiLabel: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  chartCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
  },
  barsRow: {
    flexDirection: "row",
    height: 120,
    alignItems: "flex-end",
    gap: 10,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    height: "100%",
  },
  barTrack: {
    flex: 1,
    width: "100%",
    backgroundColor: COLORS.canvas,
    borderRadius: 8,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    borderRadius: 8,
  },
  barDay: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  favText: {
    fontSize: 13,
    color: COLORS.muted,
  },
  recentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  emptyActivityText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.muted,
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSoft,
  },
  recentName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.ink,
  },
  recentMeta: {
    fontSize: 12,
    color: COLORS.muted,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  statusDone: {
    backgroundColor: COLORS.successSoft,
  },
  statusEarly: {
    backgroundColor: COLORS.amberSoft,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  timerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
    gap: 14,
    ...SHADOWS.soft,
  },
  timerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  countdownBadge: {
    backgroundColor: COLORS.mint,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.sage,
  },
  countdownVal: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  timerPresetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timerPresetBtn: {
    flex: 1,
    minWidth: 92,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.mint,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  timerPresetText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  cancelTimerBtn: {
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: RADII.md,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  cancelTimerText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.coral,
  },
  reminderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: COLORS.ink,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.muted,
  },
  windowsGrid: {
    flexDirection: "row",
    gap: 10,
  },
  windowBox: {
    flex: 1,
    gap: 5,
  },
  windowLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  windowInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.ink,
    backgroundColor: COLORS.surfaceTint,
  },
  savedMsg: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.success,
    backgroundColor: COLORS.successSoft,
    padding: 10,
    borderRadius: RADII.md,
  },
  saveRemBtn: {
    backgroundColor: COLORS.sage,
    paddingVertical: 14,
    borderRadius: RADII.md,
    alignItems: "center",
  },
  saveRemText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "700",
  },
  reportCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
  },
  reportBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    backgroundColor: COLORS.mint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  reportBadgeText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  scorePair: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  scoreBox: {
    flex: 1,
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.lg,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  scoreBoxHighlight: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.mintBorder,
  },
  scorePhase: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  scoreNum: {
    fontSize: 30,
    fontWeight: "700",
    color: COLORS.ink,
    marginVertical: 2,
  },
  scoreSev: {
    fontSize: 12.5,
    fontWeight: "700",
    color: COLORS.coral,
  },
  docNoteBox: {
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  docNoteHeader: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  docNoteBody: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.ink,
  },
  retakeBtn: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  retakeText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
  bottomBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
  },
  bottomTab: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  bottomLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  bottomLabelActive: {
    color: COLORS.sage,
    fontWeight: "700",
  },
  publishedHomeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
    borderRadius: RADII.lg,
    padding: 14,
  },
  publishedHomeTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  publishedHomeSub: {
    fontSize: 12,
    color: COLORS.inkSecondary,
  },
  week8HeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  refreshReportBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.mint,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.mintBorder,
  },
  refreshReportText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  domainBreakdownCard: {
    backgroundColor: COLORS.canvas,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    gap: 8,
  },
  domainHeading: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.ink,
  },
  domainRowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  domainRowLabel: {
    fontSize: 13,
    color: COLORS.inkSecondary,
  },
  domainRowVal: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.sageDark,
  },
  followUpAlert: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.coralSoft,
    borderRadius: RADII.md,
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  followUpAlertText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.coral,
  },
});
