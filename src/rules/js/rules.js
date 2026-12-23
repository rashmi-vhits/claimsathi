// The rule book and the checker. Plain code decides every point; no AI model is used.
// Each rule quotes an official document that was read on 23 December 2026.

const CIRCULAR = {
  title: "IRDAI Master Circular on Health Insurance Business, IRDAI/HLT/CIR/PRO/84/5/2024, 29 May 2024",
  url: "https://irdai.gov.in/documents/37343/365525/%e0%a4%b8%e0%a5%8d%e0%a4%b5%e0%a4%be%e0%a4%b8%e0%a5%8d%e0%a4%a5%e0%a5%8d%e0%a4%af+%e0%a4%ac%e0%a5%80%e0%a4%ae%e0%a4%be+%e0%a4%b5%e0%a5%8d%e0%a4%af%e0%a4%b5%e0%a4%b8%e0%a4%be%e0%a4%af+%e0%a4%aa%e0%a4%b0+%e0%a4%ae%e0%a4%be%e0%a4%b8%e0%a5%8d%e0%a4%9f%e0%a4%b0+%e0%a4%aa%e0%a4%b0%e0%a4%bf%e0%a4%aa%e0%a4%a4%e0%a5%8d%e0%a4%b0+_+Master+Circular++on+Health++Insurance+Business++29052024.pdf/5e707a91-b5de-1ec1-cf18-b66273a6839d?t=1716962621002&version=1.0",
};
const OMBUDSMAN = {
  title: "Insurance Ombudsman Rules, 2017, as amended to 9 November 2023",
  url: "https://www.cioins.co.in/notification/Insurance%20Ombudsman%20Rules,%202017(%20as%20amended%20till%2009.11.2023).pdf",
};

export const RULES = {
  moratorium: {
    where: "Chapter I, para 13", source: CIRCULAR,
    quote: "No policy and claim of health insurance shall be contestable on any grounds of non-disclosure and/or misrepresentation except for established fraud, after the completion of the Moratorium Period, i.e. 60 months of continuous coverage",
  },
  credits: {
    where: "Chapter I, para 13 (note)", source: CIRCULAR,
    quote: "The accrued credits gained under the ported and migrated policies shall be counted for the purpose of calculating the Moratorium period.",
  },
  committee: {
    where: "Chapter I, para 17(a)", source: CIRCULAR,
    quote: "No claim shall be repudiated without the approval of PMC or a three-member sub-group of PMC called the Claims Review Committee (CRC).",
  },
  clause: {
    where: "Chapter I, para 17(b)", source: CIRCULAR,
    quote: "In case, the claim is repudiated or disallowed partially, details shall be conveyed to the claimant along with full details giving reference to the specific terms and conditions of the policy document.",
  },
  documents: {
    where: "Chapter I, para 17(c)", source: CIRCULAR,
    quote: "Pursuant to intimation of the claim, Insurers and Third Party Administrators (TPAs) shall collect the required documents from the Hospitals. Policyholder shall not be required to submit the documents.",
  },
  waiting: {
    where: "Health insurance FAQ, waiting period", source: { title: "IRDAI Health Department FAQ", url: "https://irdai.gov.in/health-dept" },
    quote: "Maximum waiting period under health insurance policy shall not be more than 36 months.",
  },
  complain_first: {
    where: "Rule 14(3)(a)", source: OMBUDSMAN,
    quote: "the complainant had not received any reply within a period of one month after the insurer [or insurance broker, as the case may be,] received his representation",
  },
  one_year: { where: "Rule 14(3)(b)", source: OMBUDSMAN, quote: "The complaint is made within one year" },
  cap: { where: "Rule 17(3)", source: OMBUDSMAN, quote: "not award compensation exceeding rupees [fifty] lakhs (including relevant expenses, if any)" },
};

export const GROUNDS = ["non_disclosure", "waiting_period", "missing_documents", "not_necessary", "exclusion", "other"];
export const STAGES = ["not_complained", "waiting_for_reply", "no_reply", "unhappy_with_reply", "court"];
const CIRCULAR_DATE = "2024-05-29";
const PRODUCTS_DUE = "2024-09-30";

/** Checks facts about a rejected claim. It takes no names, letters or medical details. */
export class RuleDesk {
  static finding(id, rule, side, en, hi) {
    const r = RULES[rule];
    return { id, side, en, hi, where: r.where, quote: r.quote, source: r.source.title, url: r.source.url };
  }

  /** Tell whether a string is a real calendar date. */
  static isDate(text) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text || "")) return false;
    const d = new Date(`${text}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
  }

  /** Add months, staying in the target month: 31 January plus one month is 28 February. */
  static addMonths(date, months) {
    const [y, m, d] = date.split("-").map(Number);
    const last = new Date(Date.UTC(y, m - 1 + months + 1, 0));
    last.setUTCDate(Math.min(d, last.getUTCDate()));
    return last.toISOString().slice(0, 10);
  }

  static check(facts, today = new Date().toISOString().slice(0, 10)) {
    for (const key of ["decisionDate", "stageDate"]) {
      if (facts[key] && !RuleDesk.isDate(facts[key])) return { ok: false, reason: `${key} is not a real date.` };
      if (facts[key] && facts[key] > today) return { ok: false, reason: `${key} is in the future.` };
    }
    const main = RuleDesk.mainPoint(facts);
    const findings = [main, ...RuleDesk.process(facts)].filter(Boolean);
    const notes = [];
    if (facts.decisionDate && facts.decisionDate < CIRCULAR_DATE) {
      for (const f of findings) {
        f.side = "unclear";
        f.en = "The rejection is older than this rule, so older rules may apply. Ask the Ombudsman's office which ones.";
        f.hi = "यह अस्वीकृति इस नियम से पुरानी है, इसलिए पुराने नियम लागू हो सकते हैं। लोकपाल कार्यालय से पूछें।";
      }
    } else if (!facts.decisionDate) {
      notes.push({ en: "Add the date of the rejection letter: these rules date from 29 May 2024.", hi: "अस्वीकृति पत्र की तारीख जोड़ें: ये नियम 29 मई 2024 के हैं।" });
    } else if (facts.decisionDate <= PRODUCTS_DUE) {
      notes.push({ en: "Insurers had until 30 September 2024 to update older policies. Check whether yours was updated.", hi: "बीमा कंपनियों को पुरानी पॉलिसी बदलने के लिए 30 सितंबर 2024 तक का समय था। देखें कि आपकी पॉलिसी बदली गई थी या नहीं।" });
    }
    if (facts.sumInsuredIncreased && facts.ground === "non_disclosure") {
      notes.push({ en: "You increased your cover. For the added amount, the 60 months start from the date of the increase.", hi: "आपने बीमा राशि बढ़ाई थी। बढ़ी हुई राशि के लिए 60 महीने बढ़ोतरी की तारीख से गिने जाते हैं।" });
    }
    const verdict = !main || main.side === "unclear" ? "needs_information" : main.side === "patient" ? "strong" : "weak";
    return { ok: true, verdict, findings, notes, nextStep: RuleDesk.nextStep(facts, today), checkedBy: "code, not an AI model" };
  }

  static mainPoint(f) {
    const months = f.coverageMonths;
    if (f.ground === "non_disclosure") {
      if (months == null) return RuleDesk.finding("moratorium", "moratorium", "unclear", "How long you were insured without a break decides this. Add your first policy date.", "आप बिना रुकावट कितने समय से बीमित थे, इसी से तय होगा। पहली पॉलिसी की तारीख जोड़ें।");
      if (months < 60) return RuleDesk.finding("moratorium", "moratorium", "insurer", `You had ${months} months of cover. The 60-month protection had not started, so the insurer may raise this reason. It must still prove it.`, `आपका बीमा ${months} महीने का था। 60 महीने की सुरक्षा शुरू नहीं हुई थी, इसलिए कंपनी यह कारण उठा सकती है। फिर भी उसे इसे साबित करना होगा।`);
      if (f.fraudAlleged) return RuleDesk.finding("moratorium", "moratorium", "unclear", `You had ${months} months of cover, but the insurer says there was fraud. After 60 months it needs established fraud, so ask for its proof.`, `आपका बीमा ${months} महीने का था, पर कंपनी धोखाधड़ी बता रही है। 60 महीने बाद धोखाधड़ी साबित होनी चाहिए, इसलिए सबूत मांगें।`);
      return RuleDesk.finding("moratorium", "moratorium", "patient", `You had ${months} months of continuous cover. After 60 months, non-disclosure is not a valid reason unless fraud is established.`, `आपका बीमा लगातार ${months} महीने का था। 60 महीने बाद, धोखाधड़ी साबित हुए बिना जानकारी छिपाने का कारण मान्य नहीं है।`);
    }
    if (f.ground === "waiting_period") {
      const wait = f.policyWaitingMonths;
      if (months == null || wait == null) return RuleDesk.finding("waiting", "waiting", "unclear", "Add your months of cover and the waiting period written in your policy.", "अपने बीमा के महीने और पॉलिसी में लिखी प्रतीक्षा अवधि जोड़ें।");
      if (months >= wait) return RuleDesk.finding("waiting", "waiting", "patient", `Your policy's waiting period is ${wait} months and you had ${months}. It was already over.`, `आपकी पॉलिसी की प्रतीक्षा अवधि ${wait} महीने है और आपके ${months} महीने पूरे थे। अवधि खत्म हो चुकी थी।`);
      if (wait > 36 && months >= 36) return RuleDesk.finding("waiting", "waiting", "unclear", `Your policy says ${wait} months, but IRDAI's current FAQ gives 36 as the maximum. An older IRDAI page still says 48. Ask which applies to your policy.`, `आपकी पॉलिसी में ${wait} महीने लिखे हैं, पर IRDAI के मौजूदा FAQ में अधिकतम 36 है। IRDAI के एक पुराने पेज पर अब भी 48 है। पूछें कि आपकी पॉलिसी पर कौन सा लागू है।`);
      return RuleDesk.finding("waiting", "waiting", "insurer", `Your policy's waiting period is ${wait} months and you had ${months}. It was not over.`, `आपकी पॉलिसी की प्रतीक्षा अवधि ${wait} महीने है और आपके ${months} महीने हुए थे। अवधि पूरी नहीं हुई थी।`);
    }
    if (f.ground === "missing_documents") return RuleDesk.finding("documents", "documents", "patient", "The insurer or its TPA must collect the documents from the hospital, not you.", "दस्तावेज़ अस्पताल से लेना बीमा कंपनी या TPA का काम है, आपका नहीं।");
    return null;
  }

  static process(f) {
    const list = [];
    if (f.clauseQuoted === false) list.push(RuleDesk.finding("clause", "clause", "patient", "The letter does not name the policy clause it relies on. It has to.", "पत्र में यह नहीं लिखा कि पॉलिसी की किस शर्त पर दावा ठुकराया गया। यह लिखना ज़रूरी है।"));
    else if (f.clauseQuoted) list.push(RuleDesk.finding("clause", "clause", "insurer", "The letter names a policy clause, as it must. Check that the clause says what the letter claims.", "पत्र में पॉलिसी की शर्त लिखी है, जो ज़रूरी है। जांचें कि शर्त में वही लिखा है जो पत्र कहता है।"));
    else list.push(RuleDesk.finding("clause", "clause", "unclear", "Check whether the letter names the exact policy clause.", "देखें कि पत्र में पॉलिसी की सही शर्त लिखी है या नहीं।"));
    if (f.committeeStated) list.push(RuleDesk.finding("committee", "committee", "insurer", "The insurer says its review committee approved the rejection, as the rule needs.", "कंपनी कहती है कि उसकी समीक्षा समिति ने अस्वीकृति को मंज़ूरी दी, जो नियम में ज़रूरी है।"));
    else list.push(RuleDesk.finding("committee", "committee", "unclear", "A review committee must approve every rejection. The letter does not have to say so, so ask for the approval.", "हर अस्वीकृति को समीक्षा समिति की मंज़ूरी चाहिए। पत्र में यह लिखना ज़रूरी नहीं, इसलिए मंज़ूरी का प्रमाण मांगें।"));
    return list;
  }

  /** Work out where to complain next, and the last date when the rules give one. */
  static nextStep(f, today) {
    const step = (who, en, hi, deadline = null, rule = "complain_first") => ({ who, en, hi, deadline, where: RULES[rule].where, quote: RULES[rule].quote, source: RULES[rule].source.title, url: RULES[rule].source.url });
    if (f.stage === "court") return step("court", "The Ombudsman cannot take a case that a court, consumer forum or arbitrator has or had. Speak to a lawyer.", "जो मामला अदालत, उपभोक्ता फोरम या मध्यस्थ के पास है या था, उसे लोकपाल नहीं ले सकता। वकील से बात करें।");
    if (f.stage === "unhappy_with_reply" || f.stage === "no_reply") {
      if (!f.stageDate) return step("ombudsman", "You can go to the Insurance Ombudsman within one year. Add the date to work out your last day.", "आप एक साल के अंदर बीमा लोकपाल के पास जा सकते हैं। आखिरी दिन जानने के लिए तारीख जोड़ें।", null, "one_year");
      const start = f.stage === "no_reply" ? RuleDesk.addMonths(f.stageDate, 1) : f.stageDate;
      if (f.stage === "no_reply" && start > today) return step("wait", `Wait for the insurer's reply until ${start}. After that you can go to the Ombudsman.`, `${start} तक कंपनी के जवाब का इंतज़ार करें। उसके बाद आप लोकपाल के पास जा सकते हैं।`, start);
      const last = RuleDesk.addMonths(start, 12);
      if (last < today) return step("ombudsman", `The one-year limit passed on ${last}. The Ombudsman can still accept a late complaint for good reasons, so explain the delay.`, `एक साल की सीमा ${last} को खत्म हो गई। ठोस कारण हो तो लोकपाल देर से आई शिकायत भी ले सकता है, इसलिए देरी का कारण बताएं।`, last, "one_year");
      return step("ombudsman", `You can go to the Insurance Ombudsman. File by ${last}.`, `आप बीमा लोकपाल के पास जा सकते हैं। ${last} तक शिकायत करें।`, last, "one_year");
    }
    if (f.stage === "waiting_for_reply") return step("wait", "Give the insurer one month to reply. If it does not, you can go to the Ombudsman.", "कंपनी को जवाब के लिए एक महीना दें। जवाब न मिले तो आप लोकपाल के पास जा सकते हैं।");
    return step("insurer", "Send a written complaint to the insurer first. If it refuses, or does not reply in one month, go to the Insurance Ombudsman.", "पहले बीमा कंपनी को लिखित शिकायत भेजें। वह मना करे या एक महीने में जवाब न दे, तो बीमा लोकपाल के पास जाएं।");
  }
}
