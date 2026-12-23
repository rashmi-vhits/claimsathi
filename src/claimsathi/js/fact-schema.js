export const CHECKED_FACTS = { type: "object", additionalProperties: false, properties: {
  ground: { type: "string", enum: ["non_disclosure", "waiting_period", "missing_documents", "not_necessary", "exclusion", "other"] },
  coverageMonths: { type: "integer", minimum: 0, maximum: 1200 }, policyWaitingMonths: { type: "integer", minimum: 0, maximum: 120 },
  decisionDate: { type: "string", maxLength: 10, description: "YYYY-MM-DD" }, clauseQuoted: { type: "boolean" }, fraudAlleged: { type: "boolean" }, sumInsuredIncreased: { type: "boolean" },
  stage: { type: "string", enum: ["not_complained", "waiting_for_reply", "no_reply", "unhappy_with_reply", "court"] }, stageDate: { type: "string", maxLength: 10, description: "YYYY-MM-DD" },
} };
