/**
 * Numbers shown on the /pitch page. Replace the estimates with real ones from
 * the receptionist before the meeting. Leave a value as null to hide that line.
 */
export const PITCH = {
  monthlyCostUsd: 70, // from the cost estimate in the design doc (Twilio + hosting + AI)
  rentalsPerMonthAssumed: 300, // assumption used for that estimate
  hoursSavedPerWeek: null as number | null, // e.g. 6 — ask the receptionist
  lateFeePerDay: 40,
};
