import { RuleDesk, RULES, GROUNDS, STAGES } from "./rules.js";

const nullable = (type, extra = {}) => ({ type, ...extra });
export const CHECK_INPUT = {
  type: "object", additionalProperties: false, required: ["ground"],
  properties: {
    ground: { type: "string", enum: GROUNDS, description: "The insurer's main reason." },
    coverageMonths: nullable("integer", { minimum: 0, maximum: 1200, description: "Months of continuous cover, ported policies included. Leave out if unknown." }),
    policyWaitingMonths: nullable("integer", { minimum: 0, maximum: 120, description: "Waiting period written in the policy. Leave out if unknown." }),
    fraudAlleged: { type: "boolean", description: "The insurer says there was fraud." },
    clauseQuoted: { type: "boolean", description: "The letter names the exact policy clause. Leave out if unknown." },
    committeeStated: { type: "boolean", description: "The insurer says its review committee approved the rejection." },
    sumInsuredIncreased: { type: "boolean" },
    decisionDate: { type: "string", maxLength: 10, description: "Rejection letter date, YYYY-MM-DD." },
    stage: { type: "string", enum: STAGES, description: "How far the complaint has gone." },
    stageDate: { type: "string", maxLength: 10, description: "For no_reply, when the complaint was sent. For unhappy_with_reply, when the reply came. YYYY-MM-DD." },
  },
};
const base = (shared) => ({ effect: "read", ...(shared ? { availability: "bridge", callerOrigins: ["*"] } : {}) });

export function register(actions, shared) {
  actions.register({ ...base(shared), name: "check_claim",
    description: "Check a rejected Indian health insurance claim against IRDAI and Ombudsman rules. Code decides each point and quotes its source. Send facts only, never names, claim numbers or medical details. Call it before saying who is right.",
    inputSchema: CHECK_INPUT, execute: (args) => RuleDesk.check(args) });
  actions.register({ ...base(shared), name: "list_rules",
    description: "List every rule this desk uses, with its exact quote, paragraph and official source. Call it for questions about the rules themselves.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => ({ rules: Object.entries(RULES).map(([id, r]) => ({ id, where: r.where, quote: r.quote, source: r.source.title, url: r.source.url })), checkedOn: "2026-12-23" }) });
}
