import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import {
  CBI_QUESTIONS,
  CBIQuestion,
  CBIScoreSummary,
  calculateLocalCBIScores,
} from "@/data/cbiQuestions";
import { POSITIVE_REAFFIRMATIONS } from "@/data/reaffirmations";

function resolveApiBase(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  if (envUrl) return envUrl;

  if (Platform.OS === "web") {
    return "http://127.0.0.1:8000";
  }

  // Automatically resolve the dev PC's LAN IP from Expo Go hostUri so mobile devices reach FastAPI!
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants.manifest2 as any)?.extra?.expoGo?.debuggerHost;
  if (hostUri && typeof hostUri === "string") {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:8000`;
    }
  }

  return Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://127.0.0.1:8000";
}

export const API_BASE_URL = resolveApiBase();

export type ShiftType = "Morning" | "Evening" | "Night";
export type StudyGroup = "intervention" | "control";
export type PetAvatarId = "sushi_cat" | "red_panda" | "shiba_pup" | "sea_otter" | "cloud_bunny";

export interface ParticipantProfile {
  id: number;
  study_id: string;
  full_name: string;
  age: number;
  gender: string;
  shift: ShiftType;
  icu_unit: string;
  study_group: StudyGroup;
  preferred_pet: PetAvatarId;
  sushi_cat_points: number;
  sushi_cat_level: number;
  onboarding_completed: boolean;
  study_week: number;
  streak_days: number;
  has_baseline_cbi: boolean;
  has_week8_cbi: boolean;
  report_published: boolean;
}

export interface ActivitySessionPayload {
  study_id: string;
  activity_type: "game" | "breathing" | "zen" | "grounding" | "jpmr";
  activity_name: string;
  level: number;
  duration_seconds: number;
  completed: boolean;
  exited_early: boolean;
  score: number;
  metadata_json?: Record<string, unknown>;
}

export interface ActivitySummaryResponse {
  study_id: string;
  total_sessions: number;
  completed_sessions: number;
  early_exits: number;
  total_minutes: number;
  streak_days: number;
  favorite_tool: string;
  weekly_minutes: number[];
  recent_sessions: Array<{
    id: number;
    activity_type: string;
    activity_name: string;
    level: number;
    duration_seconds: number;
    completed: boolean;
    exited_early: boolean;
    score: number;
    started_at: string;
  }>;
}

export interface CohortParticipantRecord {
  study_id: string;
  name: string;
  age: number;
  shift: ShiftType;
  icu_unit: string;
  study_group: StudyGroup;
  day1: number;
  day1_level: string;
  week8: number;
  week8_level: string;
  change: number;
  minutes: number;
  total_sessions: number;
  completed_sessions: number;
  early_exits: number;
  ready: boolean;
  alert: boolean;
  published: boolean;
  doctor_note: string;
  domains: {
    personal: { baseline: number; week8: number };
    work: { baseline: number; week8: number };
    client: { baseline: number; week8: number };
  };
  adherence_breakdown: Array<{
    name: string;
    completed: number;
    total: number;
    early_exits: number;
  }>;
}

export interface CohortResponse {
  kpis: {
    enrolled_count: number;
    target_sample_size: number;
    avg_day1_cbi: number;
    avg_week8_cbi: number;
    top_activity: string;
  };
  participants: CohortParticipantRecord[];
}

export interface ReminderSettings {
  enabled: boolean;
  window_1: string;
  window_2: string;
  window_3: string;
  quiet_during_duty: boolean;
}

interface StoredLocalAccount {
  pin_code: string;
  profile: ParticipantProfile;
}

interface StoredDoctorAccount {
  email: string;
  full_name: string;
  title: string;
  password: string;
}

const ACCOUNTS_KEY = "calmicu_nurse_accounts_v2";
const DOCTORS_KEY = "calmicu_doctor_accounts_v2";
const SESSIONS_PREFIX = "calmicu_sessions_v2_";
const CBI_PREFIX = "calmicu_cbi_v2_";
const REMINDER_PREFIX = "calmicu_reminders_v2_";
const SUSHI_PREFIX = "calmicu_sushi_v2_";
const SYNC_QUEUE_KEY = "calmicu_pending_sync_queue_v1";

export interface SushiProgressData {
  preferred_pet: PetAvatarId;
  points: number;
  level: number;
}

type SyncOpType =
  | "nurse_register"
  | "onboard"
  | "cbi_submit"
  | "activity_session"
  | "sushi_progress"
  | "reminder_prefs";

interface QueuedSyncItem {
  id: string;
  type: SyncOpType;
  study_id: string;
  payload: Record<string, unknown>;
  created_at: string;
}

async function getSyncQueue(): Promise<QueuedSyncItem[]> {
  try {
    const raw = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedSyncItem[]) : [];
  } catch {
    return [];
  }
}

async function enqueueSyncItem(
  type: SyncOpType,
  studyId: string,
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    const queue = await getSyncQueue();
    // Deduplicate latest state for idempotent progress/reminder updates
    const filtered =
      type === "sushi_progress" || type === "reminder_prefs"
        ? queue.filter((q) => !(q.type === type && q.study_id === studyId))
        : queue;
    filtered.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      study_id: studyId,
      payload,
      created_at: new Date().toISOString(),
    });
    await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage quota errors
  }
}

export async function getPendingSyncCount(): Promise<number> {
  const q = await getSyncQueue();
  return q.length;
}

/**
 * Push all locally stored offline actions back to FastAPI/MySQL when connection is available.
 */
export async function flushPendingSyncQueue(): Promise<{
  synced: number;
  remaining: number;
  connected: boolean;
}> {
  const queue = await getSyncQueue();
  if (queue.length === 0) {
    try {
      await apiFetch("/health");
      return { synced: 0, remaining: 0, connected: true };
    } catch {
      return { synced: 0, remaining: 0, connected: false };
    }
  }

  let synced = 0;
  const remaining: QueuedSyncItem[] = [];

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i];
    try {
      if (item.type === "nurse_register") {
        try {
          await apiFetch("/api/auth/nurse-register", {
            method: "POST",
            body: JSON.stringify(item.payload),
          });
        } catch (err) {
          // 409 means account already exists on server; safe to drop from queue
          if (!(err instanceof ApiError && err.status === 409)) throw err;
        }
      } else if (item.type === "onboard") {
        await apiFetch("/api/participants/onboard", {
          method: "POST",
          body: JSON.stringify(item.payload),
        });
      } else if (item.type === "cbi_submit") {
        await apiFetch("/api/cbi/submit", {
          method: "POST",
          body: JSON.stringify(item.payload),
        });
      } else if (item.type === "activity_session") {
        await apiFetch("/api/sessions", {
          method: "POST",
          body: JSON.stringify(item.payload),
        });
      } else if (item.type === "sushi_progress") {
        await apiFetch(`/api/participants/${item.study_id}/sushi-progress`, {
          method: "PATCH",
          body: JSON.stringify(item.payload),
        });
      } else if (item.type === "reminder_prefs") {
        await apiFetch(`/api/participants/${item.study_id}/reminders`, {
          method: "PUT",
          body: JSON.stringify(item.payload),
        });
      }
      synced += 1;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 404) {
        // Drop invalid 4xx items so queue never deadlocks, except 404 (participant may not be synced yet)
        continue;
      }
      // Network/server still unavailable: keep remaining items in queue
      remaining.push(...queue.slice(i));
      await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remaining));
      return { synced, remaining: remaining.length, connected: false };
    }
  }

  await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length, connected: true };
}

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const parsed = await res.json();
        if (parsed?.detail) detail = String(parsed.detail);
      } catch {
        const txt = await res.text();
        if (txt) detail = txt;
      }
      throw new ApiError(res.status, detail);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

async function getLocalAccounts(): Promise<Record<string, StoredLocalAccount>> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredLocalAccount>) : {};
  } catch {
    return {};
  }
}

async function saveLocalAccount(studyId: string, pinCode: string, profile: ParticipantProfile) {
  const map = await getLocalAccounts();
  map[studyId.toUpperCase()] = { pin_code: pinCode, profile };
  await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(map));
}

async function getLocalDoctors(): Promise<Record<string, StoredDoctorAccount>> {
  try {
    const raw = await AsyncStorage.getItem(DOCTORS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, StoredDoctorAccount>) : {};
    // Seed default investigator credential if none exists locally yet
    if (!parsed["morgan@hospital.org"]) {
      parsed["morgan@hospital.org"] = {
        email: "morgan@hospital.org",
        full_name: "Dr. Morgan",
        title: "Principal Investigator · ICU Burnout Study",
        password: "calmicu2026",
      };
    }
    return parsed;
  } catch {
    return {};
  }
}

export async function registerNurse(
  studyId: string,
  pinCode: string,
): Promise<{ participant: ParticipantProfile; backendConnected: boolean }> {
  const sid = studyId.trim().toUpperCase();
  const cleanPin = pinCode.trim();

  try {
    const data = await apiFetch<{ participant: ParticipantProfile }>(
      "/api/auth/nurse-register",
      {
        method: "POST",
        body: JSON.stringify({ study_id: sid, pin_code: cleanPin }),
      },
    );
    await saveLocalAccount(sid, cleanPin, data.participant);
    return { participant: data.participant, backendConnected: true };
  } catch (err) {
    if (err instanceof ApiError) throw err;

    // Network unreachable: enforce duplicate check & account creation in local AsyncStorage
    const accounts = await getLocalAccounts();
    if (accounts[sid]) {
      throw new Error(`Study ID ${sid} is already registered. Please sign in instead.`);
    }
    const newProfile: ParticipantProfile = {
      id: Date.now(),
      study_id: sid,
      full_name: "Pending Onboarding",
      age: 25,
      gender: "Prefer not to say",
      shift: "Morning",
      icu_unit: "Medical ICU",
      study_group: "intervention",
      preferred_pet: "sushi_cat",
      sushi_cat_points: 0,
      sushi_cat_level: 1,
      onboarding_completed: false,
      study_week: 1,
      streak_days: 0,
      has_baseline_cbi: false,
      has_week8_cbi: false,
      report_published: false,
    };
    await saveLocalAccount(sid, cleanPin, newProfile);
    await enqueueSyncItem("nurse_register", sid, { study_id: sid, pin_code: cleanPin });
    return { participant: newProfile, backendConnected: false };
  }
}

export async function loginNurse(
  studyId: string,
  pinCode: string,
): Promise<{ participant: ParticipantProfile; backendConnected: boolean }> {
  const sid = studyId.trim().toUpperCase();
  const cleanPin = pinCode.trim();

  // Attempt to push any pending offline registration/onboarding before login check
  await flushPendingSyncQueue();

  try {
    const data = await apiFetch<{ exists: boolean; participant: ParticipantProfile }>(
      "/api/auth/nurse-login",
      {
        method: "POST",
        body: JSON.stringify({ study_id: sid, pin_code: cleanPin }),
      },
    );
    // Merge any higher locally-saved Sushi Cat points if offline progress exists
    const localSushi = await loadSushiProgress(sid);
    if (localSushi && localSushi.points > (data.participant.sushi_cat_points || 0)) {
      data.participant.sushi_cat_points = localSushi.points;
      data.participant.sushi_cat_level = localSushi.level;
      data.participant.preferred_pet = localSushi.preferred_pet;
    }
    await saveLocalAccount(sid, cleanPin, data.participant);
    return { participant: data.participant, backendConnected: true };
  } catch (err) {
    if (err instanceof ApiError) throw err;

    // Network unreachable: authenticate strictly against locally saved accounts
    const accounts = await getLocalAccounts();
    const record = accounts[sid];
    if (!record) {
      throw new Error(`Study ID ${sid} is not registered. Please create an account first.`);
    }
    if (record.pin_code !== cleanPin) {
      throw new Error("Invalid 4-digit PIN for this Study ID.");
    }
    const localSushi = await loadSushiProgress(sid);
    if (localSushi) {
      record.profile.sushi_cat_points = Math.max(
        record.profile.sushi_cat_points || 0,
        localSushi.points,
      );
      record.profile.sushi_cat_level = Math.max(
        record.profile.sushi_cat_level || 1,
        localSushi.level,
      );
      record.profile.preferred_pet = localSushi.preferred_pet;
    }
    return { participant: record.profile, backendConnected: false };
  }
}

export async function loginDoctor(
  email: string,
  password: string,
): Promise<{ email: string; full_name: string; title: string; backendConnected: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const res = await apiFetch<{ email: string; full_name: string; title: string }>(
      "/api/auth/doctor-login",
      {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, password }),
      },
    );
    return { ...res, backendConnected: true };
  } catch (err) {
    if (err instanceof ApiError) throw err;

    const doctors = await getLocalDoctors();
    const doc = doctors[cleanEmail];
    if (!doc || doc.password !== password) {
      throw new Error("Invalid investigator email or password.");
    }
    return {
      email: doc.email,
      full_name: doc.full_name,
      title: doc.title,
      backendConnected: false,
    };
  }
}

export async function onboardParticipant(payload: {
  study_id: string;
  full_name: string;
  age: number;
  gender: string;
  shift: ShiftType;
  icu_unit: string;
  pin_code: string;
  study_group: StudyGroup;
  inclusion_verified: boolean;
  exclusion_cleared: boolean;
  consent_signed: boolean;
  safety_agreed: boolean;
}): Promise<ParticipantProfile> {
  const sid = payload.study_id.trim().toUpperCase();
  try {
    const profile = await apiFetch<ParticipantProfile>("/api/participants/onboard", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    await saveLocalAccount(sid, payload.pin_code, profile);
    return profile;
  } catch (err) {
    if (err instanceof ApiError) throw err;

    const accounts = await getLocalAccounts();
    const prev = accounts[sid]?.profile;
    const updated: ParticipantProfile = {
      id: prev?.id ?? Date.now(),
      study_id: sid,
      full_name: payload.full_name.trim(),
      age: payload.age,
      gender: payload.gender,
      shift: payload.shift,
      icu_unit: payload.icu_unit,
      study_group: payload.study_group,
      preferred_pet: prev?.preferred_pet ?? "sushi_cat",
      sushi_cat_points: prev?.sushi_cat_points ?? 0,
      sushi_cat_level: prev?.sushi_cat_level ?? 1,
      onboarding_completed: true,
      study_week: prev?.study_week ?? 1,
      streak_days: prev?.streak_days ?? 0,
      has_baseline_cbi: prev?.has_baseline_cbi ?? false,
      has_week8_cbi: prev?.has_week8_cbi ?? false,
      report_published: prev?.report_published ?? false,
    };
    await saveLocalAccount(sid, payload.pin_code, updated);
    await enqueueSyncItem("onboard", sid, payload);
    return updated;
  }
}

export async function submitCBIAssessment(
  studyId: string,
  phase: "baseline" | "week8",
  answers: Record<string, number>,
): Promise<CBIScoreSummary> {
  const sid = studyId.trim().toUpperCase();
  const localScores = calculateLocalCBIScores(answers);
  try {
    await AsyncStorage.setItem(`${CBI_PREFIX}${sid}_${phase}`, JSON.stringify(localScores));
    const accounts = await getLocalAccounts();
    if (accounts[sid]) {
      if (phase === "baseline") accounts[sid].profile.has_baseline_cbi = true;
      else accounts[sid].profile.has_week8_cbi = true;
      await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    }
  } catch {
    // Ignore storage issues
  }

  try {
    return await apiFetch<CBIScoreSummary>("/api/cbi/submit", {
      method: "POST",
      body: JSON.stringify({ study_id: sid, phase, answers }),
    });
  } catch {
    await enqueueSyncItem("cbi_submit", sid, { study_id: sid, phase, answers });
    return localScores;
  }
}

export async function getLocalCBISummary(
  studyId: string,
  phase: "baseline" | "week8",
): Promise<CBIScoreSummary | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CBI_PREFIX}${studyId.toUpperCase()}_${phase}`);
    return raw ? (JSON.parse(raw) as CBIScoreSummary) : null;
  } catch {
    return null;
  }
}

export async function logActivitySession(payload: ActivitySessionPayload): Promise<void> {
  const sid = payload.study_id.trim().toUpperCase();
  try {
    const raw = await AsyncStorage.getItem(`${SESSIONS_PREFIX}${sid}`);
    const existing = raw ? (JSON.parse(raw) as Array<any>) : [];
    existing.unshift({
      id: Date.now() + Math.floor(Math.random() * 1000),
      ...payload,
      study_id: sid,
      started_at: new Date().toISOString(),
    });
    await AsyncStorage.setItem(`${SESSIONS_PREFIX}${sid}`, JSON.stringify(existing.slice(0, 100)));
  } catch {
    // Ignore
  }

  try {
    await apiFetch("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ ...payload, study_id: sid }),
    });
  } catch {
    await enqueueSyncItem("activity_session", sid, { ...payload, study_id: sid });
  }
}

export async function loadSushiProgress(studyId: string): Promise<SushiProgressData | null> {
  const sid = studyId.trim().toUpperCase();
  try {
    const raw = await AsyncStorage.getItem(`${SUSHI_PREFIX}${sid}`);
    if (raw) return JSON.parse(raw) as SushiProgressData;
  } catch {
    // Ignore
  }
  return null;
}

export async function saveSushiProgress(
  studyId: string,
  preferredPet: PetAvatarId,
  points: number,
  level: number,
): Promise<void> {
  const sid = studyId.trim().toUpperCase();
  const data: SushiProgressData = { preferred_pet: preferredPet, points, level };
  try {
    await AsyncStorage.setItem(`${SUSHI_PREFIX}${sid}`, JSON.stringify(data));
    const accounts = await getLocalAccounts();
    if (accounts[sid]) {
      accounts[sid].profile.preferred_pet = preferredPet;
      accounts[sid].profile.sushi_cat_points = points;
      accounts[sid].profile.sushi_cat_level = level;
      await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    }
  } catch {
    // Ignore
  }

  const body = {
    preferred_pet: preferredPet,
    sushi_cat_points: points,
    sushi_cat_level: level,
  };
  try {
    await apiFetch(`/api/participants/${sid}/sushi-progress`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  } catch {
    await enqueueSyncItem("sushi_progress", sid, body);
  }
}

export async function updatePreferredPet(studyId: string, pet: PetAvatarId): Promise<void> {
  const sid = studyId.trim().toUpperCase();
  try {
    const accounts = await getLocalAccounts();
    if (accounts[sid]) {
      accounts[sid].profile.preferred_pet = pet;
      await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    }
  } catch {
    // Ignore
  }

  try {
    await apiFetch(`/api/participants/${sid}/pet`, {
      method: "PATCH",
      body: JSON.stringify({ preferred_pet: pet }),
    });
  } catch {
    // Local state stays updated
  }
}

export async function fetchParticipantActivity(studyId: string): Promise<ActivitySummaryResponse> {
  const sid = studyId.trim().toUpperCase();
  try {
    return await apiFetch<ActivitySummaryResponse>(`/api/participants/${sid}/activity`);
  } catch {
    let sessions: ActivitySummaryResponse["recent_sessions"] = [];
    try {
      const raw = await AsyncStorage.getItem(`${SESSIONS_PREFIX}${sid}`);
      if (raw) {
        sessions = JSON.parse(raw) as ActivitySummaryResponse["recent_sessions"];
      }
    } catch {
      sessions = [];
    }

    const totalSeconds = sessions.reduce((acc, s) => acc + (s.duration_seconds || 0), 0);
    const completedSessions = sessions.filter((s) => s.completed).length;
    const earlyExits = sessions.filter((s) => s.exited_early).length;

    const counts: Record<string, number> = {};
    for (const s of sessions) {
      counts[s.activity_name] = (counts[s.activity_name] || 0) + 1;
    }
    const favoriteTool =
      Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || "None yet";

    // Compute real per-day weekly minutes (Mon..Sun) from this user's own sessions
    const weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    const now = new Date();
    const mondayOffset = (now.getDay() + 6) % 7;
    const weekStart = new Date(now);
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - mondayOffset);

    const activeDayKeys = new Set<string>();
    for (const s of sessions) {
      const d = new Date(s.started_at);
      if (Number.isNaN(d.getTime())) continue;
      activeDayKeys.add(d.toISOString().slice(0, 10));
      if (d >= weekStart) {
        const idx = (d.getDay() + 6) % 7;
        weeklyMinutes[idx] += Math.max(1, Math.round((s.duration_seconds || 0) / 60));
      }
    }

    return {
      study_id: sid,
      total_sessions: sessions.length,
      completed_sessions: completedSessions,
      early_exits: earlyExits,
      total_minutes: Math.round(totalSeconds / 60),
      streak_days: activeDayKeys.size,
      favorite_tool: favoriteTool,
      weekly_minutes: weeklyMinutes,
      recent_sessions: sessions.slice(0, 15),
    };
  }
}

export async function fetchCohort(filterMode?: "week8" | "alert"): Promise<CohortResponse> {
  const qs = filterMode ? `?filter_mode=${filterMode}` : "";
  try {
    return await apiFetch<CohortResponse>(`/api/doctor/cohort${qs}`);
  } catch {
    return {
      kpis: {
        enrolled_count: 0,
        target_sample_size: 80,
        avg_day1_cbi: 0,
        avg_week8_cbi: 0,
        top_activity: "No backend connection",
      },
      participants: [],
    };
  }
}

export interface ClinicalReportOut {
  doctor_name: string;
  doctor_note: string;
  follow_up_recommended: boolean;
  published: boolean;
  published_at: string | null;
}

export interface ParticipantCBISummaryResponse {
  study_id: string;
  full_name: string;
  baseline: CBIScoreSummary | null;
  week8: CBIScoreSummary | null;
  report: ClinicalReportOut | null;
}

const REPORTS_PREFIX = "calmicu_reports_v2_";
const CMS_QUESTIONS_KEY = "calmicu_cms_questions_v2";
const CMS_QUOTES_KEY = "calmicu_cms_quotes_v2";

export async function fetchParticipantCBISummary(
  studyId: string,
): Promise<ParticipantCBISummaryResponse> {
  const sid = studyId.trim().toUpperCase();
  try {
    const res = await apiFetch<ParticipantCBISummaryResponse>(
      `/api/participants/${sid}/cbi-summary`,
    );
    if (res.report) {
      await AsyncStorage.setItem(`${REPORTS_PREFIX}${sid}`, JSON.stringify(res.report));
    }
    return res;
  } catch {
    const baseline = await getLocalCBISummary(sid, "baseline");
    const week8 = await getLocalCBISummary(sid, "week8");
    let report: ClinicalReportOut | null = null;
    try {
      const raw = await AsyncStorage.getItem(`${REPORTS_PREFIX}${sid}`);
      if (raw) report = JSON.parse(raw) as ClinicalReportOut;
    } catch {
      report = null;
    }
    return {
      study_id: sid,
      full_name: sid,
      baseline,
      week8,
      report,
    };
  }
}

export async function publishClinicalReport(
  studyId: string,
  doctorNote: string,
  followUpRecommended: boolean,
): Promise<void> {
  const sid = studyId.trim().toUpperCase();
  const reportObj: ClinicalReportOut = {
    doctor_name: "Dr. Morgan",
    doctor_note: doctorNote,
    follow_up_recommended: followUpRecommended,
    published: true,
    published_at: new Date().toISOString(),
  };
  try {
    await AsyncStorage.setItem(`${REPORTS_PREFIX}${sid}`, JSON.stringify(reportObj));
  } catch {
    // Ignore
  }
  await apiFetch(`/api/doctor/participants/${sid}/publish-report`, {
    method: "POST",
    body: JSON.stringify({
      doctor_note: doctorNote,
      follow_up_recommended: followUpRecommended,
      doctor_name: "Dr. Morgan",
    }),
  });
}

export interface CMSQuestionRecord {
  id: number;
  question_order: number;
  domain: "Personal Burnout" | "Work-Related Burnout" | "Client-Related Burnout";
  scale_type: "frequency" | "degree";
  question_text: string;
  is_reverse_scored: boolean;
  active: boolean;
}

export interface CMSReaffirmationRecord {
  id: number;
  quote_text: string;
  active: boolean;
}

function defaultCMSQuestions(): CMSQuestionRecord[] {
  return CBI_QUESTIONS.map((q) => ({
    id: q.id,
    question_order: q.id,
    domain: q.domain,
    scale_type: q.scale,
    question_text: q.text,
    is_reverse_scored: q.reverse,
    active: true,
  }));
}

function defaultCMSQuotes(): CMSReaffirmationRecord[] {
  return POSITIVE_REAFFIRMATIONS.map((text, i) => ({
    id: i + 1,
    quote_text: text,
    active: true,
  }));
}

export async function fetchCMSData(): Promise<{
  questions: CMSQuestionRecord[];
  reaffirmations: CMSReaffirmationRecord[];
}> {
  try {
    const res = await apiFetch<{
      questions: CMSQuestionRecord[];
      reaffirmations: CMSReaffirmationRecord[];
    }>("/api/cms/overview");
    await AsyncStorage.setItem(CMS_QUESTIONS_KEY, JSON.stringify(res.questions));
    await AsyncStorage.setItem(CMS_QUOTES_KEY, JSON.stringify(res.reaffirmations));
    return { questions: res.questions, reaffirmations: res.reaffirmations };
  } catch {
    let questions = defaultCMSQuestions();
    let reaffirmations = defaultCMSQuotes();
    try {
      const qRaw = await AsyncStorage.getItem(CMS_QUESTIONS_KEY);
      if (qRaw) questions = JSON.parse(qRaw) as CMSQuestionRecord[];
      const rRaw = await AsyncStorage.getItem(CMS_QUOTES_KEY);
      if (rRaw) reaffirmations = JSON.parse(rRaw) as CMSReaffirmationRecord[];
    } catch {
      // Fallback to defaults
    }
    return { questions, reaffirmations };
  }
}

export async function createCMSQuestion(payload: {
  question_text: string;
  domain: CMSQuestionRecord["domain"];
  scale_type: CMSQuestionRecord["scale_type"];
  is_reverse_scored: boolean;
}): Promise<CMSQuestionRecord> {
  try {
    return await apiFetch<CMSQuestionRecord>("/api/cms/questions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch {
    const { questions } = await fetchCMSData();
    const created: CMSQuestionRecord = {
      id: Date.now(),
      question_order: questions.length + 1,
      ...payload,
      active: true,
    };
    const next = [...questions, created];
    await AsyncStorage.setItem(CMS_QUESTIONS_KEY, JSON.stringify(next));
    return created;
  }
}

export async function updateCMSQuestion(
  id: number,
  payload: {
    question_text: string;
    domain: CMSQuestionRecord["domain"];
    scale_type: CMSQuestionRecord["scale_type"];
    is_reverse_scored: boolean;
  },
): Promise<CMSQuestionRecord> {
  try {
    return await apiFetch<CMSQuestionRecord>(`/api/cms/questions/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } catch {
    const { questions } = await fetchCMSData();
    let updatedItem: CMSQuestionRecord | null = null;
    const next = questions.map((q) => {
      if (q.id === id) {
        updatedItem = { ...q, ...payload };
        return updatedItem;
      }
      return q;
    });
    await AsyncStorage.setItem(CMS_QUESTIONS_KEY, JSON.stringify(next));
    return updatedItem ?? { id, question_order: id, ...payload, active: true };
  }
}

export async function deleteCMSQuestion(id: number): Promise<void> {
  try {
    await apiFetch(`/api/cms/questions/${id}`, { method: "DELETE" });
  } catch {
    const { questions } = await fetchCMSData();
    const next = questions.filter((q) => q.id !== id);
    await AsyncStorage.setItem(CMS_QUESTIONS_KEY, JSON.stringify(next));
  }
}

export async function createCMSReaffirmation(quoteText: string): Promise<CMSReaffirmationRecord> {
  try {
    return await apiFetch<CMSReaffirmationRecord>("/api/cms/reaffirmations", {
      method: "POST",
      body: JSON.stringify({ quote_text: quoteText }),
    });
  } catch {
    const { reaffirmations } = await fetchCMSData();
    const created: CMSReaffirmationRecord = { id: Date.now(), quote_text: quoteText, active: true };
    await AsyncStorage.setItem(CMS_QUOTES_KEY, JSON.stringify([...reaffirmations, created]));
    return created;
  }
}

export async function updateCMSReaffirmation(
  id: number,
  quoteText: string,
): Promise<CMSReaffirmationRecord> {
  try {
    return await apiFetch<CMSReaffirmationRecord>(`/api/cms/reaffirmations/${id}`, {
      method: "PUT",
      body: JSON.stringify({ quote_text: quoteText }),
    });
  } catch {
    const { reaffirmations } = await fetchCMSData();
    const next = reaffirmations.map((r) => (r.id === id ? { ...r, quote_text: quoteText } : r));
    await AsyncStorage.setItem(CMS_QUOTES_KEY, JSON.stringify(next));
    return { id, quote_text: quoteText, active: true };
  }
}

export async function deleteCMSReaffirmation(id: number): Promise<void> {
  try {
    await apiFetch(`/api/cms/reaffirmations/${id}`, { method: "DELETE" });
  } catch {
    const { reaffirmations } = await fetchCMSData();
    const next = reaffirmations.filter((r) => r.id !== id);
    await AsyncStorage.setItem(CMS_QUOTES_KEY, JSON.stringify(next));
  }
}

export function cmsQuestionsToAssessment(records: CMSQuestionRecord[]): CBIQuestion[] {
  return records
    .filter((r) => r.active !== false)
    .map((r) => ({
      id: r.question_order || r.id,
      domain: r.domain,
      scale: r.scale_type,
      reverse: r.is_reverse_scored,
      text: r.question_text,
    }));
}

export async function loadReminderSettings(studyId: string): Promise<ReminderSettings> {
  const sid = studyId.trim().toUpperCase();
  const defaults: ReminderSettings = {
    enabled: true,
    window_1: "11:30",
    window_2: "15:30",
    window_3: "20:30",
    quiet_during_duty: true,
  };
  try {
    const res = await apiFetch<ReminderSettings>(`/api/participants/${sid}/reminders`);
    await AsyncStorage.setItem(`${REMINDER_PREFIX}${sid}`, JSON.stringify(res));
    return res;
  } catch {
    try {
      const raw = await AsyncStorage.getItem(`${REMINDER_PREFIX}${sid}`);
      return raw ? (JSON.parse(raw) as ReminderSettings) : defaults;
    } catch {
      return defaults;
    }
  }
}

export async function saveReminderSettings(
  studyId: string,
  prefs: ReminderSettings,
): Promise<void> {
  const sid = studyId.trim().toUpperCase();
  try {
    await AsyncStorage.setItem(`${REMINDER_PREFIX}${sid}`, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
  try {
    await apiFetch(`/api/participants/${sid}/reminders`, {
      method: "PUT",
      body: JSON.stringify(prefs),
    });
  } catch {
    await enqueueSyncItem("reminder_prefs", sid, { ...prefs });
  }
}
