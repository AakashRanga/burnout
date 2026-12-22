"""Official Copenhagen Burnout Inventory (CBI) scoring engine (Kristensen et al., 2005 / 2019).

- Personal Burnout: Items 1-6 (Frequency scale)
- Work-Related Burnout: Items 7-10 (Frequency; Item 10 is REVERSE SCORED!), Items 11-13 (Degree)
- Client-Related Burnout: Items 14-17 (Degree), Items 18-19 (Frequency)
- Subscale score = arithmetic mean of items in that subscale (0-100)
- Overall burnout score = arithmetic mean of the 3 subscale scores (0-100)
"""
from __future__ import annotations

CBI_ITEM_DEFINITIONS = [
    # Personal Burnout (Q1-Q6)
    {"id": 1, "domain": "Personal Burnout", "scale": "frequency", "reverse": False, "text": "How often do you feel tired?"},
    {"id": 2, "domain": "Personal Burnout", "scale": "frequency", "reverse": False, "text": "How often are you physically exhausted?"},
    {"id": 3, "domain": "Personal Burnout", "scale": "frequency", "reverse": False, "text": "How often are you emotionally exhausted?"},
    {"id": 4, "domain": "Personal Burnout", "scale": "frequency", "reverse": False, "text": 'How often do you think: "I can\'t take it anymore?"'},
    {"id": 5, "domain": "Personal Burnout", "scale": "frequency", "reverse": False, "text": "How often do you feel worn out?"},
    {"id": 6, "domain": "Personal Burnout", "scale": "frequency", "reverse": False, "text": "How often do you feel weak and susceptible to illness?"},
    # Work-Related Burnout (Q7-Q13)
    {"id": 7, "domain": "Work-Related Burnout", "scale": "frequency", "reverse": False, "text": "Do you feel worn out at the end of the working day?"},
    {"id": 8, "domain": "Work-Related Burnout", "scale": "frequency", "reverse": False, "text": "Are you exhausted in the morning at the thought of another day at work?"},
    {"id": 9, "domain": "Work-Related Burnout", "scale": "frequency", "reverse": False, "text": "Do you feel that every working hour is tiring for you?"},
    {"id": 10, "domain": "Work-Related Burnout", "scale": "frequency", "reverse": True, "text": "Do you have enough energy for family and friends during leisure time?"},
    {"id": 11, "domain": "Work-Related Burnout", "scale": "degree", "reverse": False, "text": "Is your work emotionally exhausting?"},
    {"id": 12, "domain": "Work-Related Burnout", "scale": "degree", "reverse": False, "text": "Does your work frustrate you?"},
    {"id": 13, "domain": "Work-Related Burnout", "scale": "degree", "reverse": False, "text": "Do you feel burnt out because of your work?"},
    # Client-Related Burnout (Q14-Q19)
    {"id": 14, "domain": "Client-Related Burnout", "scale": "degree", "reverse": False, "text": "Do you find it hard to work with clients/patients?"},
    {"id": 15, "domain": "Client-Related Burnout", "scale": "degree", "reverse": False, "text": "Does it drain your energy to work with clients/patients?"},
    {"id": 16, "domain": "Client-Related Burnout", "scale": "degree", "reverse": False, "text": "Do you find it frustrating to work with clients/patients?"},
    {"id": 17, "domain": "Client-Related Burnout", "scale": "degree", "reverse": False, "text": "Do you feel that you give more than you get back when you work with clients/patients?"},
    {"id": 18, "domain": "Client-Related Burnout", "scale": "frequency", "reverse": False, "text": "Are you tired of working with clients/patients?"},
    {"id": 19, "domain": "Client-Related Burnout", "scale": "frequency", "reverse": False, "text": "Do you sometimes wonder how long you will be able to continue working with clients/patients?"},
]


def classify_severity(score: float) -> str:
    if score >= 75:
        return "High"
    if score >= 50:
        return "Moderate"
    return "Low"


def compute_cbi_scores(answers: dict[str, int]) -> dict:
    """Compute domain and overall CBI scores from raw item scores (0, 25, 50, 75, 100).

    Note: If the caller sends the raw selection value (where Always=100, Never=0),
    this helper automatically applies reverse scoring (100 - value) to Q10 unless
    `answers` is already reverse-adjusted; to avoid ambiguity, callers should send
    standard choice values {100, 75, 50, 25, 0} corresponding to Always..Never or
    Very High..Very Low, and this function handles Q10 reversal cleanly.
    """
    personal_vals: list[float] = []
    work_vals: list[float] = []
    client_vals: list[float] = []

    for item in CBI_ITEM_DEFINITIONS:
        key = str(item["id"])
        raw_val = float(answers.get(key, 50))
        score_val = (100.0 - raw_val) if item["reverse"] else raw_val

        if item["domain"] == "Personal Burnout":
            personal_vals.append(score_val)
        elif item["domain"] == "Work-Related Burnout":
            work_vals.append(score_val)
        else:
            client_vals.append(score_val)

    personal = round(sum(personal_vals) / max(len(personal_vals), 1), 2)
    work = round(sum(work_vals) / max(len(work_vals), 1), 2)
    client = round(sum(client_vals) / max(len(client_vals), 1), 2)
    overall = round((personal + work + client) / 3.0, 2)

    return {
        "personal_score": personal,
        "work_score": work,
        "client_score": client,
        "overall_score": overall,
        "severity": classify_severity(overall),
    }
