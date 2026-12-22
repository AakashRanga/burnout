"""CalmICU FastAPI Application — Clinical ICU Burnout Intervention & Research Backend."""
from __future__ import annotations

import csv
import io
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, inspect, text
from sqlalchemy.orm import Session

from app.cbi_scoring import CBI_ITEM_DEFINITIONS, compute_cbi_scores
from app.config import get_settings
from app.database import Base, SessionLocal, check_db_health, engine, get_db
from app.models import (
    ActivitySession,
    CBIAssessment,
    ClinicalReport,
    CMSActivity,
    CMSGame,
    CMSQuestion,
    CMSReaffirmation,
    Investigator,
    Participant,
    ReminderPreference,
)
from app.schemas import (
    ActivitySessionCreate,
    ActivitySessionOut,
    CBISubmitRequest,
    CMSActivityCreate,
    CMSGameUpdate,
    CMSQuestionCreate,
    CMSReaffirmationCreate,
    DoctorLoginRequest,
    NurseLoginRequest,
    NurseRegisterRequest,
    OnboardingRequest,
    ParticipantOut,
    PetPreferenceUpdate,
    PublishReportRequest,
    ReminderPrefUpdate,
    SushiProgressUpdate,
)
from app.seed import seed_initial_data

logger = logging.getLogger(__name__)


def _ensure_participant_columns():
    """Safely add newly introduced columns if an older MySQL table already exists."""
    inspector = inspect(engine)
    if "participants" not in inspector.get_table_names():
        return
    cols = {c["name"] for c in inspector.get_columns("participants")}
    with engine.begin() as conn:
        if "sushi_cat_points" not in cols:
            conn.execute(text("ALTER TABLE participants ADD COLUMN sushi_cat_points INT NOT NULL DEFAULT 0"))
        if "sushi_cat_level" not in cols:
            conn.execute(text("ALTER TABLE participants ADD COLUMN sushi_cat_level INT NOT NULL DEFAULT 1"))
        if "onboarding_completed" not in cols:
            conn.execute(text("ALTER TABLE participants ADD COLUMN onboarding_completed TINYINT(1) NOT NULL DEFAULT 1"))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        Base.metadata.create_all(bind=engine)
        _ensure_participant_columns()
        with SessionLocal() as db:
            seed_initial_data(db)
        logger.info("CalmICU database tables verified and seeded.")
    except Exception as exc:
        logger.error("Database startup warning: %s", exc)
    yield


settings = get_settings()
app = FastAPI(
    title="CalmICU Clinical Study API",
    version="2.0.0",
    description="FastAPI + MySQL backend for ICU nurse burnout intervention, CBI scoring, cognitive games, and investigator analytics.",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()] or ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _serialize_participant(p: Participant) -> ParticipantOut:
    phases = {a.phase for a in p.assessments}
    return ParticipantOut(
        id=p.id,
        study_id=p.study_id,
        full_name=p.full_name,
        age=p.age,
        gender=p.gender,
        shift=p.shift,
        icu_unit=p.icu_unit,
        study_group=p.study_group,
        preferred_pet=p.preferred_pet,
        sushi_cat_points=p.sushi_cat_points or 0,
        sushi_cat_level=p.sushi_cat_level or 1,
        onboarding_completed=bool(p.onboarding_completed),
        study_week=p.study_week,
        streak_days=p.streak_days,
        has_baseline_cbi="baseline" in phases,
        has_week8_cbi="week8" in phases,
        report_published=bool(p.report and p.report.published),
    )


def _get_participant_or_404(db: Session, study_id: str) -> Participant:
    p = db.query(Participant).filter(Participant.study_id == study_id.upper()).first()
    if not p:
        raise HTTPException(status_code=404, detail=f"Participant {study_id} not found")
    return p


@app.get("/health")
def health():
    return {"status": "ok", "database": check_db_health()}


# ---------------------------------------------------------------------------
# Authentication & Onboarding
# ---------------------------------------------------------------------------
@app.post("/api/auth/nurse-register")
def nurse_register(payload: NurseRegisterRequest, db: Session = Depends(get_db)):
    sid = payload.study_id.strip().upper()
    existing = db.query(Participant).filter(Participant.study_id == sid).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Study ID {sid} is already registered. Please sign in instead.",
        )
    p = Participant(
        study_id=sid,
        full_name="Pending Onboarding",
        age=25,
        gender="Prefer not to say",
        shift="Morning",
        icu_unit="Medical ICU",
        pin_code=payload.pin_code.strip(),
        study_group="intervention",
        onboarding_completed=False,
        streak_days=0,
    )
    db.add(p)
    db.flush()
    db.add(ReminderPreference(participant_id=p.id))
    db.commit()
    db.refresh(p)
    return {"participant": _serialize_participant(p)}


@app.post("/api/auth/nurse-login")
def nurse_login(payload: NurseLoginRequest, db: Session = Depends(get_db)):
    sid = payload.study_id.strip().upper()
    participant = db.query(Participant).filter(Participant.study_id == sid).first()
    if not participant:
        raise HTTPException(
            status_code=404,
            detail=f"Study ID {sid} is not registered. Please create an account first.",
        )
    if participant.pin_code != payload.pin_code.strip():
        raise HTTPException(status_code=401, detail="Invalid 4-digit PIN for this Study ID.")
    return {
        "exists": True,
        "participant": _serialize_participant(participant),
    }


@app.post("/api/auth/doctor-login")
def doctor_login(payload: DoctorLoginRequest, db: Session = Depends(get_db)):
    inv = db.query(Investigator).filter(Investigator.email == payload.email.strip().lower()).first()
    if not inv or inv.password_hash != payload.password:
        raise HTTPException(status_code=401, detail="Invalid investigator email or password.")
    return {
        "email": inv.email,
        "full_name": inv.full_name,
        "title": inv.title,
    }


@app.post("/api/participants/onboard", response_model=ParticipantOut)
def onboard_participant(payload: OnboardingRequest, db: Session = Depends(get_db)):
    if not payload.inclusion_verified or not payload.exclusion_cleared:
        raise HTTPException(status_code=400, detail="Inclusion/exclusion study criteria must be satisfied.")
    if not payload.consent_signed or not payload.safety_agreed:
        raise HTTPException(status_code=400, detail="Informed consent and patient-safety agreement are required.")

    sid = payload.study_id.strip().upper()
    participant = db.query(Participant).filter(Participant.study_id == sid).first()
    if participant:
        participant.full_name = payload.full_name.strip()
        participant.age = payload.age
        participant.gender = payload.gender
        participant.shift = payload.shift
        participant.icu_unit = payload.icu_unit
        participant.study_group = payload.study_group
        participant.inclusion_verified = payload.inclusion_verified
        participant.exclusion_cleared = payload.exclusion_cleared
        participant.consent_signed = payload.consent_signed
        participant.safety_agreed = payload.safety_agreed
        participant.onboarding_completed = True
    else:
        participant = Participant(
            study_id=sid,
            full_name=payload.full_name.strip(),
            age=payload.age,
            gender=payload.gender,
            shift=payload.shift,
            icu_unit=payload.icu_unit,
            pin_code=payload.pin_code,
            study_group=payload.study_group,
            inclusion_verified=payload.inclusion_verified,
            exclusion_cleared=payload.exclusion_cleared,
            consent_signed=payload.consent_signed,
            safety_agreed=payload.safety_agreed,
            onboarding_completed=True,
            streak_days=0,
        )
        db.add(participant)
        db.flush()
        db.add(ReminderPreference(participant_id=participant.id))

    db.commit()
    db.refresh(participant)
    return _serialize_participant(participant)


@app.get("/api/participants/{study_id}", response_model=ParticipantOut)
def get_participant(study_id: str, db: Session = Depends(get_db)):
    return _serialize_participant(_get_participant_or_404(db, study_id))


@app.patch("/api/participants/{study_id}/pet")
def update_preferred_pet(study_id: str, payload: PetPreferenceUpdate, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, study_id)
    p.preferred_pet = payload.preferred_pet
    db.commit()
    return {"study_id": p.study_id, "preferred_pet": p.preferred_pet}


@app.patch("/api/participants/{study_id}/sushi-progress")
def update_sushi_progress(
    study_id: str, payload: SushiProgressUpdate, db: Session = Depends(get_db)
):
    p = _get_participant_or_404(db, study_id)
    p.preferred_pet = payload.preferred_pet
    p.sushi_cat_points = payload.sushi_cat_points
    p.sushi_cat_level = payload.sushi_cat_level
    db.commit()
    return {
        "study_id": p.study_id,
        "preferred_pet": p.preferred_pet,
        "sushi_cat_points": p.sushi_cat_points,
        "sushi_cat_level": p.sushi_cat_level,
    }


# ---------------------------------------------------------------------------
# CBI Assessment & Scoring
# ---------------------------------------------------------------------------
@app.get("/api/cbi/questions")
def get_cbi_questions(db: Session = Depends(get_db)):
    rows = db.query(CMSQuestion).filter(CMSQuestion.active.is_(True)).order_by(CMSQuestion.question_order).all()
    if not rows:
        return CBI_ITEM_DEFINITIONS
    return [
        {
            "id": r.id,
            "order": r.question_order,
            "domain": r.domain,
            "scale": r.scale_type,
            "reverse": r.is_reverse_scored,
            "text": r.question_text,
        }
        for r in rows
    ]


@app.post("/api/cbi/submit")
def submit_cbi(payload: CBISubmitRequest, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, payload.study_id)
    scores = compute_cbi_scores(payload.answers)

    existing = (
        db.query(CBIAssessment)
        .filter(CBIAssessment.participant_id == p.id, CBIAssessment.phase == payload.phase)
        .first()
    )
    if existing:
        existing.answers_json = payload.answers
        existing.personal_score = scores["personal_score"]
        existing.work_score = scores["work_score"]
        existing.client_score = scores["client_score"]
        existing.overall_score = scores["overall_score"]
        existing.severity = scores["severity"]
        existing.completed_at = datetime.utcnow()
        record = existing
    else:
        record = CBIAssessment(
            participant_id=p.id,
            phase=payload.phase,
            answers_json=payload.answers,
            personal_score=scores["personal_score"],
            work_score=scores["work_score"],
            client_score=scores["client_score"],
            overall_score=scores["overall_score"],
            severity=scores["severity"],
        )
        db.add(record)

    if payload.phase == "week8":
        p.study_week = 8

    db.commit()
    db.refresh(record)
    return {
        "study_id": p.study_id,
        "phase": record.phase,
        **scores,
        "completed_at": record.completed_at,
    }


@app.get("/api/participants/{study_id}/cbi-summary")
def get_participant_cbi_summary(study_id: str, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, study_id)
    baseline = next((a for a in p.assessments if a.phase == "baseline"), None)
    week8 = next((a for a in p.assessments if a.phase == "week8"), None)
    rep = p.report
    return {
        "study_id": p.study_id,
        "full_name": p.full_name,
        "baseline": {
            "personal_score": round(baseline.personal_score, 1),
            "work_score": round(baseline.work_score, 1),
            "client_score": round(baseline.client_score, 1),
            "overall_score": round(baseline.overall_score, 1),
            "severity": baseline.severity,
            "completed_at": baseline.completed_at,
        }
        if baseline
        else None,
        "week8": {
            "personal_score": round(week8.personal_score, 1),
            "work_score": round(week8.work_score, 1),
            "client_score": round(week8.client_score, 1),
            "overall_score": round(week8.overall_score, 1),
            "severity": week8.severity,
            "completed_at": week8.completed_at,
        }
        if week8
        else None,
        "report": {
            "doctor_name": rep.doctor_name,
            "doctor_note": rep.doctor_note,
            "follow_up_recommended": bool(rep.follow_up_recommended),
            "published": bool(rep.published),
            "published_at": rep.published_at,
        }
        if rep
        else None,
    }


# ---------------------------------------------------------------------------
# Activity Sessions, Engagement & Feasibility Metrics
# ---------------------------------------------------------------------------
@app.post("/api/sessions", response_model=ActivitySessionOut)
def log_activity_session(payload: ActivitySessionCreate, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, payload.study_id)
    now = datetime.utcnow()
    session = ActivitySession(
        participant_id=p.id,
        activity_type=payload.activity_type,
        activity_name=payload.activity_name,
        level=payload.level,
        duration_seconds=payload.duration_seconds,
        completed=payload.completed,
        exited_early=payload.exited_early,
        score=payload.score,
        metadata_json=payload.metadata_json,
        started_at=now,
        ended_at=now,
    )
    db.add(session)
    if payload.completed:
        p.streak_days = max(p.streak_days, 1)
    db.commit()
    db.refresh(session)
    return session


@app.get("/api/participants/{study_id}/activity")
def get_participant_activity(study_id: str, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, study_id)
    sessions = (
        db.query(ActivitySession)
        .filter(ActivitySession.participant_id == p.id)
        .order_by(ActivitySession.started_at.desc())
        .all()
    )
    total_seconds = sum(s.duration_seconds for s in sessions)
    completed_count = sum(1 for s in sessions if s.completed)
    early_exit_count = sum(1 for s in sessions if s.exited_early)

    # Calculate real consecutive active-day streak from participant's own sessions
    active_dates = sorted({s.started_at.date() for s in sessions}, reverse=True)
    streak = 0
    if active_dates:
        cursor = datetime.utcnow().date()
        if active_dates[0] == cursor or active_dates[0] == cursor - timedelta(days=1):
            expected = active_dates[0]
            for d in active_dates:
                if d == expected:
                    streak += 1
                    expected = d - timedelta(days=1)
                else:
                    break
    p.streak_days = streak
    db.commit()

    # Top used component
    counts: dict[str, int] = {}
    for s in sessions:
        counts[s.activity_name] = counts.get(s.activity_name, 0) + 1
    favorite_tool = max(counts, key=lambda k: counts[k]) if counts else "None yet"

    # Weekly buckets (Mon..Sun for current week)
    today = datetime.utcnow().date()
    week_start = today - timedelta(days=today.weekday())
    weekly_minutes = [0, 0, 0, 0, 0, 0, 0]
    for s in sessions:
        s_date = s.started_at.date()
        if week_start <= s_date <= today:
            weekly_minutes[s_date.weekday()] += max(1, round(s.duration_seconds / 60))

    return {
        "study_id": p.study_id,
        "total_sessions": len(sessions),
        "completed_sessions": completed_count,
        "early_exits": early_exit_count,
        "total_minutes": round(total_seconds / 60),
        "streak_days": streak,
        "favorite_tool": favorite_tool,
        "weekly_minutes": weekly_minutes,
        "recent_sessions": [
            {
                "id": s.id,
                "activity_type": s.activity_type,
                "activity_name": s.activity_name,
                "level": s.level,
                "duration_seconds": s.duration_seconds,
                "completed": s.completed,
                "exited_early": s.exited_early,
                "score": s.score,
                "started_at": s.started_at,
            }
            for s in sessions[:15]
        ],
    }


# ---------------------------------------------------------------------------
# Break Reminder Preferences
# ---------------------------------------------------------------------------
@app.get("/api/participants/{study_id}/reminders")
def get_reminders(study_id: str, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, study_id)
    if not p.reminders:
        pref = ReminderPreference(participant_id=p.id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
        return pref
    return p.reminders


@app.put("/api/participants/{study_id}/reminders")
def update_reminders(study_id: str, payload: ReminderPrefUpdate, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, study_id)
    pref = p.reminders
    if not pref:
        pref = ReminderPreference(participant_id=p.id)
        db.add(pref)
    pref.enabled = payload.enabled
    pref.window_1 = payload.window_1
    pref.window_2 = payload.window_2
    pref.window_3 = payload.window_3
    pref.quiet_during_duty = payload.quiet_during_duty
    db.commit()
    db.refresh(pref)
    return pref


# ---------------------------------------------------------------------------
# Doctor / Investigator Cohort Analytics & Evaluation
# ---------------------------------------------------------------------------
@app.get("/api/doctor/cohort")
def get_doctor_cohort(filter_mode: Optional[str] = None, db: Session = Depends(get_db)):
    participants = db.query(Participant).order_by(Participant.study_id).all()
    records = []
    baseline_scores = []
    week8_scores = []

    for p in participants:
        baseline = next((a for a in p.assessments if a.phase == "baseline"), None)
        week8 = next((a for a in p.assessments if a.phase == "week8"), None)
        total_secs = sum(s.duration_seconds for s in p.sessions)
        total_sessions = len(p.sessions)
        completed = sum(1 for s in p.sessions if s.completed)
        early = sum(1 for s in p.sessions if s.exited_early)

        day1 = round(baseline.overall_score, 1) if baseline else 0.0
        w8 = round(week8.overall_score, 1) if week8 else 0.0
        if baseline:
            baseline_scores.append(day1)
        if week8:
            week8_scores.append(w8)

        alert = (week8 and w8 >= 70) or (not week8 and day1 >= 72)
        ready = week8 is not None

        if filter_mode == "week8" and not ready:
            continue
        if filter_mode == "alert" and not alert:
            continue

        # Activity adherence breakdown
        breakdown_map: dict[str, dict] = {}
        for s in p.sessions:
            entry = breakdown_map.setdefault(
                s.activity_name, {"name": s.activity_name, "completed": 0, "total": 0, "early_exits": 0}
            )
            entry["total"] += 1
            if s.completed:
                entry["completed"] += 1
            if s.exited_early:
                entry["early_exits"] += 1

        records.append(
            {
                "study_id": p.study_id,
                "name": p.full_name,
                "age": p.age,
                "shift": p.shift,
                "icu_unit": p.icu_unit,
                "study_group": p.study_group,
                "day1": day1,
                "day1_level": baseline.severity if baseline else "Pending",
                "week8": w8,
                "week8_level": week8.severity if week8 else "Pending",
                "change": round(w8 - day1, 1) if ready else 0.0,
                "minutes": round(total_secs / 60),
                "total_sessions": total_sessions,
                "completed_sessions": completed,
                "early_exits": early,
                "ready": ready,
                "alert": alert,
                "published": bool(p.report and p.report.published),
                "doctor_note": p.report.doctor_note if p.report else "",
                "domains": {
                    "personal": {
                        "baseline": round(baseline.personal_score, 1) if baseline else 0,
                        "week8": round(week8.personal_score, 1) if week8 else 0,
                    },
                    "work": {
                        "baseline": round(baseline.work_score, 1) if baseline else 0,
                        "week8": round(week8.work_score, 1) if week8 else 0,
                    },
                    "client": {
                        "baseline": round(baseline.client_score, 1) if baseline else 0,
                        "week8": round(week8.client_score, 1) if week8 else 0,
                    },
                },
                "adherence_breakdown": list(breakdown_map.values()),
            }
        )

    top_activity_row = (
        db.query(ActivitySession.activity_name, func.count(ActivitySession.id).label("cnt"))
        .group_by(ActivitySession.activity_name)
        .order_by(func.count(ActivitySession.id).desc())
        .first()
    )

    return {
        "kpis": {
            "enrolled_count": len(participants),
            "target_sample_size": 80,
            "avg_day1_cbi": round(sum(baseline_scores) / max(len(baseline_scores), 1), 1),
            "avg_week8_cbi": round(sum(week8_scores) / max(len(week8_scores), 1), 1),
            "top_activity": top_activity_row[0] if top_activity_row else "Mindful Mandala",
        },
        "participants": records,
    }


@app.post("/api/doctor/participants/{study_id}/publish-report")
def publish_clinical_report(
    study_id: str, payload: PublishReportRequest, db: Session = Depends(get_db)
):
    p = _get_participant_or_404(db, study_id)
    report = p.report
    if not report:
        report = ClinicalReport(participant_id=p.id)
        db.add(report)
    report.doctor_name = payload.doctor_name
    report.doctor_note = payload.doctor_note
    report.follow_up_recommended = payload.follow_up_recommended
    report.published = True
    report.published_at = datetime.utcnow()
    db.commit()
    return {"study_id": p.study_id, "published": True, "published_at": report.published_at}


@app.get("/api/doctor/participants/{study_id}/export-csv")
def export_participant_csv(study_id: str, db: Session = Depends(get_db)):
    p = _get_participant_or_404(db, study_id)
    baseline = next((a for a in p.assessments if a.phase == "baseline"), None)
    week8 = next((a for a in p.assessments if a.phase == "week8"), None)
    total_minutes = round(sum(s.duration_seconds for s in p.sessions) / 60)

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["Study ID", "Name", "Age", "Shift", "Group", "Day 1 CBI", "Week 8 CBI", "Change", "Total Minutes"]
    )
    day1 = baseline.overall_score if baseline else 0
    w8 = week8.overall_score if week8 else 0
    writer.writerow(
        [p.study_id, p.full_name, p.age, p.shift, p.study_group, day1, w8, round(w8 - day1, 2), total_minutes]
    )
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{p.study_id}-study-result.csv"'},
    )


# ---------------------------------------------------------------------------
# Doctor Content & Protocol CMS
# ---------------------------------------------------------------------------
@app.get("/api/cms/overview")
def get_cms_overview(db: Session = Depends(get_db)):
    return {
        "questions": db.query(CMSQuestion).order_by(CMSQuestion.question_order).all(),
        "activities": db.query(CMSActivity).all(),
        "games": db.query(CMSGame).all(),
        "reaffirmations": db.query(CMSReaffirmation).all(),
    }


@app.post("/api/cms/questions")
def add_cms_question(payload: CMSQuestionCreate, db: Session = Depends(get_db)):
    max_order = db.query(func.max(CMSQuestion.question_order)).scalar() or 0
    q = CMSQuestion(
        question_order=max_order + 1,
        domain=payload.domain,
        scale_type=payload.scale_type,
        question_text=payload.question_text,
        is_reverse_scored=payload.is_reverse_scored,
        active=True,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return q


@app.put("/api/cms/questions/{question_id}")
def update_cms_question(question_id: int, payload: CMSQuestionCreate, db: Session = Depends(get_db)):
    q = db.query(CMSQuestion).filter(CMSQuestion.id == question_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    q.question_text = payload.question_text
    q.domain = payload.domain
    q.scale_type = payload.scale_type
    q.is_reverse_scored = payload.is_reverse_scored
    db.commit()
    db.refresh(q)
    return q


@app.delete("/api/cms/questions/{question_id}")
def delete_cms_question(question_id: int, db: Session = Depends(get_db)):
    q = db.query(CMSQuestion).filter(CMSQuestion.id == question_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    db.delete(q)
    db.commit()
    return {"deleted": question_id}


@app.post("/api/cms/activities")
def add_cms_activity(payload: CMSActivityCreate, db: Session = Depends(get_db)):
    act = CMSActivity(**payload.model_dump())
    db.add(act)
    db.commit()
    db.refresh(act)
    return act


@app.patch("/api/cms/activities/{activity_id}/toggle")
def toggle_cms_activity(activity_id: int, db: Session = Depends(get_db)):
    act = db.query(CMSActivity).filter(CMSActivity.id == activity_id).first()
    if not act:
        raise HTTPException(status_code=404, detail="Activity not found")
    act.active = not act.active
    db.commit()
    return act


@app.patch("/api/cms/games/{game_id}")
def update_cms_game(game_id: int, payload: CMSGameUpdate, db: Session = Depends(get_db)):
    game = db.query(CMSGame).filter(CMSGame.id == game_id).first()
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(game, k, v)
    db.commit()
    db.refresh(game)
    return game


@app.post("/api/cms/reaffirmations")
def add_reaffirmation(payload: CMSReaffirmationCreate, db: Session = Depends(get_db)):
    r = CMSReaffirmation(quote_text=payload.quote_text, active=True)
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


@app.put("/api/cms/reaffirmations/{quote_id}")
def update_reaffirmation(
    quote_id: int, payload: CMSReaffirmationCreate, db: Session = Depends(get_db)
):
    r = db.query(CMSReaffirmation).filter(CMSReaffirmation.id == quote_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Quote not found")
    r.quote_text = payload.quote_text
    db.commit()
    db.refresh(r)
    return r


@app.delete("/api/cms/reaffirmations/{quote_id}")
def delete_reaffirmation(quote_id: int, db: Session = Depends(get_db)):
    r = db.query(CMSReaffirmation).filter(CMSReaffirmation.id == quote_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Quote not found")
    db.delete(r)
    db.commit()
    return {"deleted": quote_id}
