"""Initial database seed data for CalmICU study protocol."""
from __future__ import annotations

from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from app.cbi_scoring import CBI_ITEM_DEFINITIONS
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


def seed_initial_data(db: Session) -> None:
    if db.query(Investigator).count() == 0:
        db.add(
            Investigator(
                email="morgan@hospital.org",
                full_name="Dr. Morgan",
                title="Principal Investigator · ICU Burnout Study",
                password_hash="calmicu2026",
            )
        )

    if db.query(CMSQuestion).count() == 0:
        for item in CBI_ITEM_DEFINITIONS:
            db.add(
                CMSQuestion(
                    question_order=item["id"],
                    domain=item["domain"],
                    scale_type=item["scale"],
                    question_text=item["text"],
                    is_reverse_scored=item["reverse"],
                    active=True,
                )
            )

    if db.query(CMSGame).count() == 0:
        games = [
            ("spot_difference", "Finding Differences", "Nature visual relaxation", 6, "Nature Scenery Pack", True),
            ("sorting_puzzle", "Calm Sorting Puzzle", "Candy-style pattern match", 8, "Botanical Gems Pack", True),
            ("mindful_mandala", "Mindful Mandala", "Symmetrical colour calm", 6, "Sacred Geometry Pack", True),
            ("sushi_cat", "Sushi Cat & Friends", "Cozy pet feeder", 6, "Animal Companions Pack", True),
        ]
        for slug, title, subtitle, max_levels, pack_name, enabled in games:
            db.add(
                CMSGame(
                    slug=slug,
                    title=title,
                    subtitle=subtitle,
                    max_levels=max_levels,
                    pack_name=pack_name,
                    enabled=enabled,
                )
            )

    if db.query(CMSActivity).count() == 0:
        activities = [
            (
                "Box Breathing 4-4-4-4",
                "Relaxation Exercise",
                "4 mins",
                "Inhale slowly for 4s\nHold gently before exhale for 4s\nExhale slowly for 4s\nHold still after exhale for 4s",
                "rain-ambient.mp3",
                True,
            ),
            (
                "5-4-3-2-1 Grounding",
                "Relaxation Exercise",
                "5 mins",
                "Notice 5 things you see, 4 you feel, 3 you hear, 2 you smell, and 1 you taste.",
                "grounding-voice.mp3",
                True,
            ),
            (
                "JPMR Muscle Relaxation",
                "Relaxation Exercise",
                "8 mins",
                "Gently tense each muscle group for 5 seconds, then release completely for 10 seconds.",
                "jpmr-guided.mp3",
                True,
            ),
            (
                "Peaceful Forest AI Zen Video",
                "Zen Video",
                "3 mins",
                "Let your shoulders drop away from your ears with every slow breath.",
                "forest-stream-zen.mp4",
                True,
            ),
        ]
        for title, cat, dur, instr, media, active in activities:
            db.add(
                CMSActivity(
                    title=title,
                    category=cat,
                    duration_label=dur,
                    instructions=instr,
                    media_name=media,
                    active=active,
                )
            )

    if db.query(CMSReaffirmation).count() == 0:
        quotes = [
            "Your focus saves lives—thank you for taking 3 minutes for yourself.",
            "Great focus! Small pauses build lasting clinical resilience.",
            "You made space to reset. That is meaningful progress.",
            "A calm mind is part of compassionate care. You are doing enough.",
            "Stepping back for a breath helps you return steadier and stronger.",
        ]
        for q in quotes:
            db.add(CMSReaffirmation(quote_text=q, active=True))

    if db.query(Participant).count() == 0:
        sample_nurses = [
            ("ICU-014", "Priya", 29, "Female", "Morning", "Medical ICU", "1234", "intervention", 8, 6, 68.0, 74.0, 62.0, 68.0, "Moderate", 42.0, 48.0, 36.0, 42.0, "Low"),
            ("ICU-027", "Meera", 34, "Female", "Night", "Cardiac ICU", "1234", "intervention", 8, 4, 78.0, 80.0, 70.0, 76.0, "High", 60.0, 64.0, 59.0, 61.0, "Moderate"),
            ("ICU-031", "Ananya", 26, "Female", "Evening", "Surgical ICU", "1234", "intervention", 8, 3, 82.0, 85.0, 76.0, 81.0, "High", 75.0, 77.0, 72.0, 75.0, "High"),
            ("ICU-046", "Kavya", 41, "Female", "Morning", "Neuro ICU", "1234", "intervention", 8, 7, 60.0, 64.0, 53.0, 59.0, "Moderate", 38.0, 40.0, 33.0, 37.0, "Low"),
            ("ICU-058", "Nisha", 32, "Female", "Night", "Medical ICU", "1234", "intervention", 4, 2, 74.0, 76.0, 66.0, 72.0, "High", None, None, None, None, None),
            ("ICU-088", "Rhea", 38, "Female", "Evening", "Trauma ICU", "1234", "control", 4, 1, 64.0, 67.0, 58.0, 63.0, "Moderate", None, None, None, None, None),
        ]

        now = datetime.utcnow()
        for idx, row in enumerate(sample_nurses):
            (
                sid, name, age, gender, shift, unit, pin, group, week, streak,
                b_pers, b_work, b_client, b_all, b_sev,
                w_pers, w_work, w_client, w_all, w_sev
            ) = row
            p = Participant(
                study_id=sid,
                full_name=name,
                age=age,
                gender=gender,
                shift=shift,
                icu_unit=unit,
                pin_code=pin,
                study_group=group,
                onboarding_completed=True,
                study_week=week,
                streak_days=streak,
                enrolled_at=now - timedelta(days=56 - idx * 3),
            )
            db.add(p)
            db.flush()

            db.add(ReminderPreference(participant_id=p.id))
            db.add(
                CBIAssessment(
                    participant_id=p.id,
                    phase="baseline",
                    answers_json={"seed": True},
                    personal_score=b_pers,
                    work_score=b_work,
                    client_score=b_client,
                    overall_score=b_all,
                    severity=b_sev,
                    completed_at=now - timedelta(days=56),
                )
            )
            if w_all is not None:
                db.add(
                    CBIAssessment(
                        participant_id=p.id,
                        phase="week8",
                        answers_json={"seed": True},
                        personal_score=w_pers,
                        work_score=w_work,
                        client_score=w_client,
                        overall_score=w_all,
                        severity=w_sev,
                        completed_at=now - timedelta(days=1),
                    )
                )

            if group == "intervention":
                sample_sessions = [
                    ("breathing", "Box Breathing 4-4-4-4", 1, 240, True, False, 0, 1),
                    ("game", "Finding Differences", 2, 195, True, False, 100, 2),
                    ("game", "Mindful Mandala", 3, 210, True, False, 100, 3),
                    ("game", "Calm Sorting Puzzle", 2, 180, True, False, 240, 4),
                    ("game", "Sushi Cat & Friends", 2, 165, True, False, 180, 5),
                    ("zen", "Peaceful Forest AI Zen Video", 1, 180, True, False, 0, 6),
                    ("jpmr", "JPMR Muscle Relaxation", 1, 110, False, True, 0, 7),
                ]
                for act_type, act_name, lvl, dur, comp, early, score, days_ago in sample_sessions:
                    db.add(
                        ActivitySession(
                            participant_id=p.id,
                            activity_type=act_type,
                            activity_name=act_name,
                            level=lvl,
                            duration_seconds=dur,
                            completed=comp,
                            exited_early=early,
                            score=score,
                            started_at=now - timedelta(days=days_ago),
                            ended_at=now - timedelta(days=days_ago) + timedelta(seconds=dur),
                        )
                    )

    db.commit()
