"""Pydantic request and response schemas for CalmICU FastAPI."""
from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class NurseLoginRequest(BaseModel):
    study_id: str = Field(..., min_length=3, max_length=24)
    pin_code: str = Field(..., min_length=4, max_length=16)


class NurseRegisterRequest(BaseModel):
    study_id: str = Field(..., min_length=3, max_length=24)
    pin_code: str = Field(..., min_length=4, max_length=16)


class DoctorLoginRequest(BaseModel):
    email: str
    password: str


class OnboardingRequest(BaseModel):
    study_id: str = Field(..., min_length=3, max_length=24)
    full_name: str = Field(..., min_length=2, max_length=120)
    age: int = Field(..., ge=21, le=60)
    gender: str = "Prefer not to say"
    shift: Literal["Morning", "Evening", "Night"] = "Morning"
    icu_unit: str = "Medical ICU"
    pin_code: str = "1234"
    study_group: Literal["intervention", "control"] = "intervention"
    inclusion_verified: bool = True
    exclusion_cleared: bool = True
    consent_signed: bool = True
    safety_agreed: bool = True


class ParticipantOut(BaseModel):
    id: int
    study_id: str
    full_name: str
    age: int
    gender: str
    shift: str
    icu_unit: str
    study_group: str
    preferred_pet: str
    sushi_cat_points: int = 0
    sushi_cat_level: int = 1
    onboarding_completed: bool = False
    study_week: int
    streak_days: int
    has_baseline_cbi: bool = False
    has_week8_cbi: bool = False
    report_published: bool = False

    model_config = {"from_attributes": True}


class SushiProgressUpdate(BaseModel):
    preferred_pet: str
    sushi_cat_points: int = Field(..., ge=0)
    sushi_cat_level: int = Field(..., ge=1)


class CBISubmitRequest(BaseModel):
    study_id: str
    phase: Literal["baseline", "week8"] = "baseline"
    answers: dict[str, int]


class CBIAssessmentOut(BaseModel):
    phase: str
    personal_score: float
    work_score: float
    client_score: float
    overall_score: float
    severity: str
    completed_at: datetime

    model_config = {"from_attributes": True}


class ActivitySessionCreate(BaseModel):
    study_id: str
    activity_type: Literal["game", "breathing", "zen", "grounding", "jpmr"]
    activity_name: str
    level: int = 1
    duration_seconds: int = Field(..., ge=0)
    completed: bool = True
    exited_early: bool = False
    score: int = 0
    metadata_json: Optional[dict] = None


class ActivitySessionOut(BaseModel):
    id: int
    activity_type: str
    activity_name: str
    level: int
    duration_seconds: int
    completed: bool
    exited_early: bool
    score: int
    started_at: datetime

    model_config = {"from_attributes": True}


class PetPreferenceUpdate(BaseModel):
    preferred_pet: str


class ReminderPrefUpdate(BaseModel):
    enabled: bool = True
    window_1: str = "11:30"
    window_2: str = "15:30"
    window_3: str = "20:30"
    quiet_during_duty: bool = True


class PublishReportRequest(BaseModel):
    doctor_note: str = Field(..., max_length=1000)
    follow_up_recommended: bool = False
    doctor_name: str = "Dr. Morgan"


class CMSQuestionCreate(BaseModel):
    question_text: str
    domain: Literal["Personal Burnout", "Work-Related Burnout", "Client-Related Burnout"]
    scale_type: Literal["frequency", "degree"] = "frequency"
    is_reverse_scored: bool = False


class CMSActivityCreate(BaseModel):
    title: str
    category: Literal["Relaxation Exercise", "Zen Video"]
    duration_label: str
    instructions: Optional[str] = None
    media_name: Optional[str] = None
    active: bool = True


class CMSGameUpdate(BaseModel):
    enabled: Optional[bool] = None
    max_levels: Optional[int] = Field(None, ge=1, le=12)
    pack_name: Optional[str] = None


class CMSReaffirmationCreate(BaseModel):
    quote_text: str = Field(..., min_length=4, max_length=280)
