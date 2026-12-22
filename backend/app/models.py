"""SQLAlchemy ORM models matching backend/mysql_workbench_schema.sql."""
from __future__ import annotations

from datetime import datetime
from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Participant(Base):
    __tablename__ = "participants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    study_id: Mapped[str] = mapped_column(String(24), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    gender: Mapped[str] = mapped_column(String(32), default="Prefer not to say")
    shift: Mapped[str] = mapped_column(
        Enum("Morning", "Evening", "Night", name="shift_enum"),
        default="Morning",
    )
    icu_unit: Mapped[str] = mapped_column(String(80), default="Medical ICU")
    pin_code: Mapped[str] = mapped_column(String(16), nullable=False)
    study_group: Mapped[str] = mapped_column(
        Enum("intervention", "control", name="study_group_enum"),
        default="intervention",
    )
    inclusion_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    exclusion_cleared: Mapped[bool] = mapped_column(Boolean, default=True)
    consent_signed: Mapped[bool] = mapped_column(Boolean, default=True)
    safety_agreed: Mapped[bool] = mapped_column(Boolean, default=True)
    preferred_pet: Mapped[str] = mapped_column(String(32), default="sushi_cat")
    sushi_cat_points: Mapped[int] = mapped_column(Integer, default=0)
    sushi_cat_level: Mapped[int] = mapped_column(Integer, default=1)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    study_week: Mapped[int] = mapped_column(Integer, default=1)
    streak_days: Mapped[int] = mapped_column(Integer, default=1)
    enrolled_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    assessments: Mapped[list["CBIAssessment"]] = relationship(
        back_populates="participant", cascade="all, delete-orphan"
    )
    sessions: Mapped[list["ActivitySession"]] = relationship(
        back_populates="participant", cascade="all, delete-orphan"
    )
    report: Mapped["ClinicalReport | None"] = relationship(
        back_populates="participant", uselist=False, cascade="all, delete-orphan"
    )
    reminders: Mapped["ReminderPreference | None"] = relationship(
        back_populates="participant", uselist=False, cascade="all, delete-orphan"
    )


class Investigator(Base):
    __tablename__ = "investigators"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    title: Mapped[str] = mapped_column(String(120), default="Principal Investigator")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class CBIAssessment(Base):
    __tablename__ = "cbi_assessments"
    __table_args__ = (UniqueConstraint("participant_id", "phase", name="uq_participant_phase"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    participant_id: Mapped[int] = mapped_column(ForeignKey("participants.id", ondelete="CASCADE"))
    phase: Mapped[str] = mapped_column(
        Enum("baseline", "week8", name="cbi_phase_enum"), nullable=False
    )
    answers_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    personal_score: Mapped[float] = mapped_column(Float, nullable=False)
    work_score: Mapped[float] = mapped_column(Float, nullable=False)
    client_score: Mapped[float] = mapped_column(Float, nullable=False)
    overall_score: Mapped[float] = mapped_column(Float, nullable=False)
    severity: Mapped[str] = mapped_column(
        Enum("Low", "Moderate", "High", name="severity_enum"), nullable=False
    )
    completed_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    participant: Mapped["Participant"] = relationship(back_populates="assessments")


class ActivitySession(Base):
    __tablename__ = "activity_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    participant_id: Mapped[int] = mapped_column(ForeignKey("participants.id", ondelete="CASCADE"))
    activity_type: Mapped[str] = mapped_column(
        Enum("game", "breathing", "zen", "grounding", "jpmr", name="activity_type_enum"),
        nullable=False,
    )
    activity_name: Mapped[str] = mapped_column(String(100), nullable=False)
    level: Mapped[int] = mapped_column(Integer, default=1)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    completed: Mapped[bool] = mapped_column(Boolean, default=True)
    exited_early: Mapped[bool] = mapped_column(Boolean, default=False)
    score: Mapped[int] = mapped_column(Integer, default=0)
    metadata_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    participant: Mapped["Participant"] = relationship(back_populates="sessions")


class ClinicalReport(Base):
    __tablename__ = "clinical_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    participant_id: Mapped[int] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE"), unique=True
    )
    doctor_name: Mapped[str] = mapped_column(String(120), default="Dr. Morgan")
    doctor_note: Mapped[str] = mapped_column(Text, default="")
    follow_up_recommended: Mapped[bool] = mapped_column(Boolean, default=False)
    published: Mapped[bool] = mapped_column(Boolean, default=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    participant: Mapped["Participant"] = relationship(back_populates="report")


class ReminderPreference(Base):
    __tablename__ = "reminder_preferences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    participant_id: Mapped[int] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE"), unique=True
    )
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    window_1: Mapped[str] = mapped_column(String(16), default="11:30")
    window_2: Mapped[str] = mapped_column(String(16), default="15:30")
    window_3: Mapped[str] = mapped_column(String(16), default="20:30")
    quiet_during_duty: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    participant: Mapped["Participant"] = relationship(back_populates="reminders")


class CMSQuestion(Base):
    __tablename__ = "cms_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    question_order: Mapped[int] = mapped_column(Integer, nullable=False)
    domain: Mapped[str] = mapped_column(
        Enum(
            "Personal Burnout",
            "Work-Related Burnout",
            "Client-Related Burnout",
            name="cbi_domain_enum",
        ),
        nullable=False,
    )
    scale_type: Mapped[str] = mapped_column(
        Enum("frequency", "degree", name="cbi_scale_enum"), default="frequency"
    )
    question_text: Mapped[str] = mapped_column(String(500), nullable=False)
    is_reverse_scored: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class CMSActivity(Base):
    __tablename__ = "cms_activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(
        Enum("Relaxation Exercise", "Zen Video", name="cms_activity_cat_enum"),
        nullable=False,
    )
    duration_label: Mapped[str] = mapped_column(String(40), nullable=False)
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    media_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class CMSGame(Base):
    __tablename__ = "cms_games"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String(48), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    subtitle: Mapped[str] = mapped_column(String(120), nullable=False)
    max_levels: Mapped[int] = mapped_column(Integer, default=6)
    pack_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)


class CMSReaffirmation(Base):
    __tablename__ = "cms_reaffirmations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    quote_text: Mapped[str] = mapped_column(String(280), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
