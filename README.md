# CalmICU — ICU Nurse Burnout Recovery Study (React Native + FastAPI + MySQL)

A responsive React Native (Expo) clinical research application and FastAPI + MySQL backend implementing the 8-week ICU Nurse Burnout Intervention Study.

## Project Structure

- `App.tsx` — Main React Native navigation & study flow router
- `src/screens/LoginScreen.tsx` — Role-based Nurse (`ICU-014`, `ICU-088`, or new enrollment) & Doctor Investigator login
- `src/screens/OnboardingScreen.tsx` — Basic details (Name, Age 21–60, Shift, ICU Unit), inclusion/exclusion verification, informed consent & safety agreement
- `src/screens/AssessmentScreen.tsx` — Complete 19-item Copenhagen Burnout Inventory (CBI) with frequency/degree scales and automatic Q10 reverse scoring
- `src/screens/FeatureGuideScreen.tsx` — Interactive 3-slide feature guide
- `src/screens/NurseDashboardScreen.tsx` — Responsive Wellness Dashboard, Control Group view, My Activity analytics, Shift Break Reminders, and Week 8 Check Report
- `src/screens/games/` — All 4 preference-based cognitive games with progressive levels & Positive Reaffirmations:
  - `SpotDifferenceGame.tsx` — Finding Differences (4 calming nature sceneries)
  - `SortingPuzzleGame.tsx` — Calm Sorting Puzzle (Candy-style match-3)
  - `MindfulMandalaGame.tsx` — Mindful Mandala Colouring (4 progressive mandalas + ring symmetry)
  - `SushiCatGame.tsx` — Sushi Cat & Friends (5 switchable animal avatars: Sushi Cat, Red Panda, Shiba Pup, Sea Otter, Cloud Bunny)
- `src/screens/relaxation/` — Evidence-informed relaxation & mindfulness modules:
  - `BoxBreathingScreen.tsx` — **4-4-4-4 Box Breathing** with synchronized guided voice & chime cues for **all 4 phases** (4s Inhale -> **4s Hold before exhale** -> 4s Exhale -> **4s Hold after exhale**) + Rain Audio
  - `GroundingScreen.tsx` — 5-4-3-2-1 Sensory Grounding
  - `JPMRScreen.tsx` — Jacobson's Progressive Muscle Relaxation (5s tense / 10s release)
  - `ZenModeScreen.tsx` — AI Zen Mode Mindfulness Visuals
- `src/screens/DoctorDashboardScreen.tsx` — Investigator Cohort Tracker, Feasibility & Adherence Breakdown, Clinical Note & Report Publishing, CSV Export, and Protocol CMS
- `backend/` — FastAPI + SQLAlchemy + PyMySQL API & MySQL Workbench schema (`backend/mysql_workbench_schema.sql`)

---

## 1. MySQL Workbench Setup

1. Open **MySQL Workbench** and connect to your local MySQL 8.0 server.
2. Open and execute `backend/mysql_workbench_schema.sql` (`File -> Open SQL Script`). This creates the `calmicu_db` database, all 10 tables, and the `v_cohort_outcomes` reporting view.
3. Copy `backend/.env.example` to `backend/.env` and set your `MYSQL_USER` and `MYSQL_PASSWORD`.

## 2. Start the FastAPI Backend

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API interactive docs: `http://localhost:8000/docs`

## 3. Start the React Native (Expo) App

```powershell
npm install
npx expo start
```

- Press `a` for Android Emulator, `i` for iOS Simulator, `w` for Web Browser, or scan the QR code with Expo Go.
- To point a physical phone at your local FastAPI server, set `EXPO_PUBLIC_API_URL=http://<YOUR_PC_LAN_IP>:8000`.
