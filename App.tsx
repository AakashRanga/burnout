import React, { useEffect, useState } from "react";
import { AppState } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CBIScoreSummary } from "@/data/cbiQuestions";
import {
  flushPendingSyncQueue,
  getLocalCBISummary,
  ParticipantProfile,
} from "@/services/api";
import { AssessmentScreen } from "@/screens/AssessmentScreen";
import { DoctorDashboardScreen } from "@/screens/DoctorDashboardScreen";
import { FeatureGuideScreen } from "@/screens/FeatureGuideScreen";
import { LoginScreen } from "@/screens/LoginScreen";
import { NurseDashboardScreen } from "@/screens/NurseDashboardScreen";
import { OnboardingScreen } from "@/screens/OnboardingScreen";

type AppRoute =
  | { name: "login" }
  | { name: "onboarding"; studyId: string; pinCode: string }
  | { name: "assessment"; participant: ParticipantProfile }
  | { name: "guide"; participant: ParticipantProfile; baselineSummary?: CBIScoreSummary }
  | { name: "nurse_dashboard"; participant: ParticipantProfile; baselineSummary?: CBIScoreSummary }
  | { name: "doctor_dashboard"; doctorName: string };

export default function App() {
  const [route, setRoute] = useState<AppRoute>({ name: "login" });
  const [backendConnected, setBackendConnected] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [priyaReportPublished, setPriyaReportPublished] = useState(false);
  const [priyaReportNote, setPriyaReportNote] = useState("");

  const runAutoSync = async () => {
    const res = await flushPendingSyncQueue();
    setBackendConnected(res.connected);
    setPendingSyncCount(res.remaining);
  };

  // Auto-sync queued offline changes on launch, on AppState focus, and every 15 seconds
  useEffect(() => {
    void runAutoSync();
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void runAutoSync();
      }
    });
    const timer = setInterval(() => {
      void runAutoSync();
    }, 15000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {route.name === "login" && (
        <LoginScreen
          onNurseAuthenticated={async (participant, pinCode, connected) => {
            setBackendConnected(connected);
            const savedBaseline = await getLocalCBISummary(participant.study_id, "baseline");

            if (!participant.onboarding_completed) {
              setRoute({
                name: "onboarding",
                studyId: participant.study_id,
                pinCode,
              });
            } else if (!participant.has_baseline_cbi) {
              setRoute({ name: "assessment", participant });
            } else {
              setRoute({
                name: "nurse_dashboard",
                participant,
                baselineSummary: savedBaseline ?? undefined,
              });
            }
          }}
          onDoctorAuthenticated={(doctor, connected) => {
            setBackendConnected(connected);
            setRoute({ name: "doctor_dashboard", doctorName: doctor.full_name });
          }}
        />
      )}

      {route.name === "onboarding" && (
        <OnboardingScreen
          initialStudyId={route.studyId}
          initialPin={route.pinCode}
          onBack={() => setRoute({ name: "login" })}
          onComplete={(participant) => {
            setRoute({
              name: "assessment",
              participant: { ...participant, onboarding_completed: true },
            });
          }}
        />
      )}

      {route.name === "assessment" && (
        <AssessmentScreen
          studyId={route.participant.study_id}
          phase="baseline"
          onBack={() => setRoute({ name: "login" })}
          onComplete={(summary) => {
            setRoute({
              name: "guide",
              participant: {
                ...route.participant,
                onboarding_completed: true,
                has_baseline_cbi: true,
              },
              baselineSummary: summary,
            });
          }}
        />
      )}

      {route.name === "guide" && (
        <FeatureGuideScreen
          baselineSummary={route.baselineSummary}
          onBack={() => setRoute({ name: "assessment", participant: route.participant })}
          onComplete={() => {
            setRoute({
              name: "nurse_dashboard",
              participant: route.participant,
              baselineSummary: route.baselineSummary,
            });
          }}
        />
      )}

      {route.name === "nurse_dashboard" && (
        <NurseDashboardScreen
          participant={route.participant}
          baselineSummary={route.baselineSummary}
          reportPublished={priyaReportPublished || route.participant.report_published}
          publishedReportNote={priyaReportNote}
          backendConnected={backendConnected}
          pendingSyncCount={pendingSyncCount}
          onManualSync={runAutoSync}
          onLogout={() => setRoute({ name: "login" })}
        />
      )}

      {route.name === "doctor_dashboard" && (
        <DoctorDashboardScreen
          doctorName={route.doctorName}
          backendConnected={backendConnected}
          onPublishPriyaReport={(note) => {
            setPriyaReportNote(note);
            setPriyaReportPublished(true);
          }}
          onLogout={() => setRoute({ name: "login" })}
        />
      )}
    </SafeAreaProvider>
  );
}
