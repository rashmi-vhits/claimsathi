// Reads a rejection letter in the browser. Plain patterns, no AI, nothing is sent.
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export class LetterReader {
  static isoDate(text) {
    let m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{4})\b/);
    let parts = null;
    if (m && MONTHS.includes(m[2].slice(0, 3).toLowerCase())) parts = [m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, m[1]];
    if (!parts && (m = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) parts = [m[1], m[2], m[3]];
    // Indian letters write day first.
    if (!parts && (m = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/))) parts = [m[3], m[2], m[1]];
    if (!parts) return null;
    const iso = `${parts[0]}-${String(parts[1]).padStart(2, "0")}-${String(parts[2]).padStart(2, "0")}`;
    const d = new Date(`${iso}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
  }

  static monthsBetween(from, to) {
    if (!from || !to || from > to) return null;
    const [a, b, c] = from.split("-").map(Number), [x, y, z] = to.split("-").map(Number);
    return (x - a) * 12 + (y - b) - (z < c ? 1 : 0);
  }

  static lineDate(text, pattern) {
    for (const line of text.split(/\n/)) if (pattern.test(line)) {
      const d = LetterReader.isoDate(line.slice(line.search(pattern)));
      if (d) return d;
    }
    return null;
  }

  static ground(t) {
    if (/non[\s-]?disclos|not (been )?(disclosed|declared)|misrepresent|suppress|conceal/i.test(t)) return "non_disclosure";
    if (/waiting period|pre[\s-]?existing/i.test(t)) return "waiting_period";
    if (/(documents?|papers|records?|summary|bills?|reports?|receipts?)[^.\n]{0,40}(not (been )?(received|submitted|provided)|missing|pending|awaited)|(non[\s-]?submission|failure to submit)/i.test(t)) return "missing_documents";
    if (/not medically necessary|medical(ly)? necess|could have been (treated|managed)|OPD basis|hospitali[sz]ation (was )?not (required|justified|necessary)/i.test(t)) return "not_necessary";
    if (/exclu(ded|sion)|not covered/i.test(t)) return "exclusion";
    return "other";
  }

  static read(text) {
    const t = String(text || "").slice(0, 20000);
    const amount = t.match(/(?:₹|Rs\.?|INR)\s*([\d,]{3,})/i);
    const clause = t.match(/\b(?:clause|section|exclusion|condition)\s*(?:no\.?\s*)?([A-Z]{0,4}[\s-]?\d+(?:\.\d+)*(?:\([a-z0-9]+\))?)/i);
    const claim = t.match(/\bNB-\d{4}\b/);
    const wait = t.match(/waiting period[^.\n]{0,40}?(\d{1,3})\s*(months?|years?)/i) || t.match(/(\d{1,3})\s*(months?|years?)['’]?\s*(?:of\s+)?waiting period/i);
    const decisionDate = LetterReader.lineDate(t, /^\s*(date|dated)\b/i);
    const firstPolicyDate = LetterReader.lineDate(t, /first policy|policy (start|inception)|inception date|insured since|continuous(ly)? (cover|insured)[^.\n]*since/i);
    const noFraud = /no (allegation of )?fraud|not alleg\w* (any )?fraud/i.test(t);
    return {
      ground: LetterReader.ground(t),
      amount: amount ? Number(amount[1].replace(/,/g, "")) : null,
      claimNumber: claim ? claim[0] : null,
      clause: clause ? clause[1].trim() : null,
      clauseQuoted: Boolean(clause),
      decisionDate, firstPolicyDate,
      coverageMonths: LetterReader.monthsBetween(firstPolicyDate, decisionDate),
      policyWaitingMonths: wait ? Number(wait[1]) * (/year/i.test(wait[2]) ? 12 : 1) : null,
      fraudAlleged: !noFraud && /fraud/i.test(t),
      committeeStated: /claims? review committee|\bCRC\b/i.test(t),
    };
  }
}
