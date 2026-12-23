// Records of a made-up insurer. No real company, person or claim is shown here.
export const CLAIMS = {
  "NB-1001": {
    amount: 180000, treatment: "Knee surgery", decisionDate: "2026-11-20", firstPolicyDate: "2020-11-05", coverageMonths: 72,
    ground: "non_disclosure", clause: "6.1", committeeStated: false, fraudAlleged: false,
    reason: "High blood pressure was not declared in the proposal form.",
  },
  "NB-1002": {
    amount: 95000, treatment: "Thyroid surgery", decisionDate: "2026-12-01", firstPolicyDate: "2025-09-10", coverageMonths: 14,
    ground: "waiting_period", clause: "4.2", policyWaitingMonths: 36, committeeStated: true, fraudAlleged: false,
    reason: "The thyroid condition existed before the policy, and its waiting period is not over.",
  },
  "NB-1003": {
    amount: 62000, treatment: "Three days in hospital for dengue", decisionDate: "2026-12-08", firstPolicyDate: "2023-04-01", coverageMonths: 44,
    ground: "not_necessary", clause: null, committeeStated: false, fraudAlleged: false,
    reason: "Our doctor's view is that the patient could have been treated at home.",
  },
};
export const CLAUSES = {
  "4.2": "Pre-existing diseases are covered after 36 months of continuous cover.",
  "6.1": "The Company may refuse a claim if the Insured did not disclose a material fact in the proposal form.",
};

export class ClaimsDesk {
  static explain(claimNumber) {
    const c = CLAIMS[claimNumber];
    if (!c) return { ok: false, reason: "This demo insurer has only NB-1001, NB-1002 and NB-1003." };
    return { ok: true, claimNumber, ...c, clauseText: c.clause ? CLAUSES[c.clause] : null, demo: true };
  }

  /** Answer one challenge the way this insurer's desk would, from its own record only. */
  static answer(claimNumber, point) {
    const c = CLAIMS[claimNumber];
    if (!c) return ClaimsDesk.explain(claimNumber);
    const say = (concedes, en, hi) => ({ ok: true, claimNumber, point, concedes, en, hi, demo: true });
    if (point === "moratorium") {
      if (c.ground !== "non_disclosure") return say(false, "We did not reject this claim for non-disclosure.", "हमने यह दावा जानकारी छिपाने के कारण नहीं ठुकराया।");
      return say(false, `We rely on clause ${c.clause}: "${CLAUSES[c.clause]}" Our record shows ${c.coverageMonths} months of cover. We have not alleged fraud.`, `हम शर्त ${c.clause} पर निर्भर हैं। हमारे रिकॉर्ड में ${c.coverageMonths} महीने का बीमा है। हमने धोखाधड़ी का आरोप नहीं लगाया है।`);
    }
    if (point === "waiting") {
      if (c.ground !== "waiting_period") return say(false, "We did not reject this claim for a waiting period.", "हमने यह दावा प्रतीक्षा अवधि के कारण नहीं ठुकराया।");
      return say(false, `Clause ${c.clause} says: "${CLAUSES[c.clause]}" Cover had run for ${c.coverageMonths} months.`, `शर्त ${c.clause} के अनुसार पुरानी बीमारी 36 महीने बाद कवर होती है। बीमा ${c.coverageMonths} महीने चला था।`);
    }
    if (point === "clause") return c.clause
      ? say(false, `Our letter names clause ${c.clause}.`, `हमारे पत्र में शर्त ${c.clause} लिखी है।`)
      : say(true, "Our letter does not name a clause. We cannot point to one in this record.", "हमारे पत्र में कोई शर्त नहीं लिखी है। इस रिकॉर्ड में हम कोई शर्त नहीं दिखा सकते।");
    return c.committeeStated
      ? say(false, "Our Claims Review Committee approved this rejection.", "हमारी दावा समीक्षा समिति ने इस अस्वीकृति को मंज़ूरी दी।")
      : say(true, "This record has no committee approval in it.", "इस रिकॉर्ड में समिति की मंज़ूरी नहीं है।");
  }
}
