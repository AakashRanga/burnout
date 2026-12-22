export const POSITIVE_REAFFIRMATIONS = [
  "Your focus saves lives—thank you for taking 3 minutes for yourself.",
  "Great focus! Taking a short reset builds lasting clinical resilience.",
  "You are allowed to pause. The care you give yourself matters, too.",
  "A calm mind is part of compassionate ICU care. Well done.",
  "Every small break protects your energy and restores clarity.",
  "You made space to breathe and reset—that is meaningful progress.",
];

export const GUIDE_SLIDES = [
  {
    eyebrow: "Pause with purpose",
    title: "2–5 Min Micro-Breaks",
    description:
      "Brief, guided resets designed for moments outside active patient care. Step away safely, breathe, and return steadier.",
    points: [
      "Choose a 2, 3, or 5 minute reset tailored to your shift",
      "Non-disruptive break reminders scheduled around ICU duty",
      "Never use during active patient care or emergencies",
    ],
  },
  {
    eyebrow: "Refresh your focus",
    title: "4 Cognitive Games",
    description:
      "Choose from 4 relaxing games based on your personal preference, with progressively engaging levels and positive reaffirmations.",
    points: [
      "Finding Differences in calming nature sceneries",
      "Calm Sorting Puzzle, Mindful Mandala & Sushi Cat (with custom pets!)",
      "Positive reaffirmation messages after every completed level",
    ],
  },
  {
    eyebrow: "Settle your nervous system",
    title: "AI Zen Videos & Relaxation",
    description:
      "Evidence-informed relaxation techniques paired with calming AI Zen visuals and synchronized 4-4-4-4 voice & rain audio.",
    points: [
      "Box Breathing (4s Inhale · 4s Hold · 4s Exhale · 4s Hold)",
      "5-4-3-2-1 Grounding & JPMR guided muscle relaxation",
      "8-week study progress tracked securely for your wellbeing",
    ],
  },
];

export function pickRandomReaffirmation(): string {
  return POSITIVE_REAFFIRMATIONS[Math.floor(Math.random() * POSITIVE_REAFFIRMATIONS.length)];
}
