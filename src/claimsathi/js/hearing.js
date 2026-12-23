// Runs the hearing: asks the insurer's site and the rules site, then sets out both sides.
const ASK = {
  moratorium: { en: "You say something was not disclosed. How long was this person insured, and are you alleging fraud?", hi: "आप कहते हैं कि जानकारी नहीं दी गई। यह व्यक्ति कितने समय से बीमित था, और क्या आप धोखाधड़ी का आरोप लगा रहे हैं?" },
  waiting: { en: "You say the waiting period was not over. Show the clause and the months of cover.", hi: "आप कहते हैं कि प्रतीक्षा अवधि पूरी नहीं हुई थी। शर्त और बीमा के महीने बताएं।" },
  documents: { en: "You rejected this for missing documents. Why didn't you collect them from the hospital?", hi: "आपने दस्तावेज़ न होने पर दावा ठुकराया। आपने उन्हें अस्पताल से क्यों नहीं लिया?" },
  clause: { en: "Which exact policy clause did you rely on?", hi: "आपने पॉलिसी की किस शर्त पर दावा ठुकराया?" },
  committee: { en: "Did your review committee approve this rejection?", hi: "क्या आपकी समीक्षा समिति ने इस अस्वीकृति को मंज़ूरी दी थी?" },
};

export class Hearing {
  /** The facts the rules site gets. Never the letter, amount, clause text or claim number. */
  static factsForRules(c) {
    const out = {};
    for (const key of ["ground", "coverageMonths", "policyWaitingMonths", "fraudAlleged", "clauseQuoted", "committeeStated", "sumInsuredIncreased", "decisionDate", "stage", "stageDate"]) {
      if (c[key] !== null && c[key] !== undefined && c[key] !== "") out[key] = c[key];
    }
    return out;
  }

  /**
   * :param c: The case.
   * :param rules: Asks the rules site: (action, args) => result.
   * :param insurer: Asks the insurer's site, or null when it has no agent.
   */
  static async run(c, rules, insurer) {
    const ruling = await rules("check_claim", Hearing.factsForRules(c));
    if (!ruling.ok) return ruling;
    const rounds = [];
    for (const f of ruling.findings) {
      const reply = insurer && f.id !== "documents" ? await insurer("answer_challenge", { claimNumber: c.claimNumber, point: f.id }) : null;
      rounds.push({ id: f.id, ask: ASK[f.id], reply: reply && reply.ok ? { en: reply.en, hi: reply.hi, concedes: reply.concedes } : null, ruling: f });
    }
    return { ok: true, verdict: ruling.verdict, rounds, notes: ruling.notes, nextStep: ruling.nextStep, insurerAnswered: Boolean(insurer) };
  }
}
