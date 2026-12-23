import { ClaimsDesk } from "./claims.js";
const number = { type: "string", enum: ["NB-1001", "NB-1002", "NB-1003"], description: "A demo claim number." };
export function register(actions, shared) {
  const base = { effect: "read", ...(shared ? { availability: "bridge", callerOrigins: ["*"] } : {}) };
  actions.register({ ...base, name: "explain_rejection",
    description: "Read why this made-up insurer rejected a demo claim: reason, clause and its text, dates, months of cover. Call it before answering about a claim.",
    inputSchema: { type: "object", additionalProperties: false, required: ["claimNumber"], properties: { claimNumber: number } },
    execute: (a) => ClaimsDesk.explain(a.claimNumber) });
  actions.register({ ...base, name: "answer_challenge",
    description: "Get the insurer's answer to one challenge to a demo claim. concedes true means its record cannot support the point.",
    inputSchema: { type: "object", additionalProperties: false, required: ["claimNumber", "point"], properties: { claimNumber: number, point: { type: "string", enum: ["moratorium", "waiting", "clause", "committee"] } } },
    execute: (a) => ClaimsDesk.answer(a.claimNumber, a.point) });
}
