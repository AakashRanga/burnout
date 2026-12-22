export type CBIScaleType = "frequency" | "degree";

export interface CBIQuestion {
  id: number;
  domain: "Personal Burnout" | "Work-Related Burnout" | "Client-Related Burnout";
  scale: CBIScaleType;
  reverse: boolean;
  text: string;
}

export const FREQUENCY_OPTIONS = [
  { label: "Always", value: 100, sub: "100%" },
  { label: "Often", value: 75, sub: "75%" },
  { label: "Sometimes", value: 50, sub: "50%" },
  { label: "Seldom", value: 25, sub: "25%" },
  { label: "Never or almost never", value: 0, sub: "0%" },
];

export const DEGREE_OPTIONS = [
  { label: "To a very high degree", value: 100, sub: "100%" },
  { label: "To a high degree", value: 75, sub: "75%" },
  { label: "Somewhat", value: 50, sub: "50%" },
  { label: "To a low degree", value: 25, sub: "25%" },
  { label: "To a very low degree", value: 0, sub: "0%" },
];

/**
 * Exact 19 questions from the attached Copenhagen Burnout Inventory (CBI) PDF.
 * Note: Item 10 ("Do you have enough energy for family and friends during leisure time?")
 * is reverse scored (Always = 0%, Never = 100%).
 */
export const CBI_QUESTIONS: CBIQuestion[] = [
  // Personal Burnout (Q1 - Q6)
  { id: 1, domain: "Personal Burnout", scale: "frequency", reverse: false, text: "How often do you feel tired?" },
  { id: 2, domain: "Personal Burnout", scale: "frequency", reverse: false, text: "How often are you physically exhausted?" },
  { id: 3, domain: "Personal Burnout", scale: "frequency", reverse: false, text: "How often are you emotionally exhausted?" },
  { id: 4, domain: "Personal Burnout", scale: "frequency", reverse: false, text: 'How often do you think: "I can\'t take it anymore?"' },
  { id: 5, domain: "Personal Burnout", scale: "frequency", reverse: false, text: "How often do you feel worn out?" },
  { id: 6, domain: "Personal Burnout", scale: "frequency", reverse: false, text: "How often do you feel weak and susceptible to illness?" },

  // Work-Related Burnout (Q7 - Q13)
  { id: 7, domain: "Work-Related Burnout", scale: "frequency", reverse: false, text: "Do you feel worn out at the end of the working day?" },
  { id: 8, domain: "Work-Related Burnout", scale: "frequency", reverse: false, text: "Are you exhausted in the morning at the thought of another day at work?" },
  { id: 9, domain: "Work-Related Burnout", scale: "frequency", reverse: false, text: "Do you feel that every working hour is tiring for you?" },
  { id: 10, domain: "Work-Related Burnout", scale: "frequency", reverse: true, text: "Do you have enough energy for family and friends during leisure time?" },
  { id: 11, domain: "Work-Related Burnout", scale: "degree", reverse: false, text: "Is your work emotionally exhausting?" },
  { id: 12, domain: "Work-Related Burnout", scale: "degree", reverse: false, text: "Does your work frustrate you?" },
  { id: 13, domain: "Work-Related Burnout", scale: "degree", reverse: false, text: "Do you feel burnt out because of your work?" },

  // Client / Patient-Related Burnout (Q14 - Q19)
  { id: 14, domain: "Client-Related Burnout", scale: "degree", reverse: false, text: "Do you find it hard to work with clients/patients?" },
  { id: 15, domain: "Client-Related Burnout", scale: "degree", reverse: false, text: "Does it drain your energy to work with clients/patients?" },
  { id: 16, domain: "Client-Related Burnout", scale: "degree", reverse: false, text: "Do you find it frustrating to work with clients/patients?" },
  { id: 17, domain: "Client-Related Burnout", scale: "degree", reverse: false, text: "Do you feel that you give more than you get back when you work with clients/patients?" },
  { id: 18, domain: "Client-Related Burnout", scale: "frequency", reverse: false, text: "Are you tired of working with clients/patients?" },
  { id: 19, domain: "Client-Related Burnout", scale: "frequency", reverse: false, text: "Do you sometimes wonder how long you will be able to continue working with clients/patients?" },
];

export interface CBIScoreSummary {
  personal_score: number;
  work_score: number;
  client_score: number;
  overall_score: number;
  severity: "Low" | "Moderate" | "High";
}

export function calculateLocalCBIScores(answers: Record<string, number>): CBIScoreSummary {
  const personal: number[] = [];
  const work: number[] = [];
  const client: number[] = [];

  for (const q of CBI_QUESTIONS) {
    const raw = answers[String(q.id)] ?? 50;
    const score = q.reverse ? 100 - raw : raw;
    if (q.domain === "Personal Burnout") personal.push(score);
    else if (q.domain === "Work-Related Burnout") work.push(score);
    else client.push(score);
  }

  const avg = (arr: number[]) =>
    Math.round((arr.reduce((a, b) => a + b, 0) / Math.max(arr.length, 1)) * 10) / 10;

  const p = avg(personal);
  const w = avg(work);
  const c = avg(client);
  const overall = Math.round(((p + w + c) / 3) * 10) / 10;
  const severity: "Low" | "Moderate" | "High" =
    overall >= 75 ? "High" : overall >= 50 ? "Moderate" : "Low";

  return {
    personal_score: p,
    work_score: w,
    client_score: c,
    overall_score: overall,
    severity,
  };
}
