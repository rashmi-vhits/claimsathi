// Writes the complaint from the hearing's findings. The visitor adds their own details.
const rupees = (n) => (n ? `₹${n.toLocaleString("en-IN")}` : "[amount]");

export class Complaint {
  static write(c, hearing) {
    const wins = hearing.rounds.filter((r) => r.ruling.side === "patient");
    const asks = hearing.rounds.filter((r) => r.ruling.side === "unclear");
    const lines = [
      "To: The Grievance Officer, [insurer's name]",
      `Subject: Complaint about rejected health insurance claim ${c.claimNumber || "[claim number]"}`,
      "", "Dear Sir or Madam,", "",
      `You rejected my claim for ${rupees(c.amount)}${c.decisionDate ? ` in your letter dated ${c.decisionDate}` : ""}. I ask you to review that decision.`,
    ];
    if (wins.length) {
      lines.push("", "My reasons:");
      wins.forEach((r, i) => lines.push(`${i + 1}. ${Complaint.reason(r, c)}`, `   Rule: "${r.ruling.quote}"`, `   Source: ${r.ruling.source}, ${r.ruling.where}.`));
    }
    if (asks.length) {
      lines.push("", "Please send me in writing:");
      asks.forEach((r) => lines.push(`- ${Complaint.request(r.id)}`));
    }
    lines.push("", "Please reply in writing within one month. If I am not satisfied, I may take this to the Insurance Ombudsman under Rule 14 of the Insurance Ombudsman Rules, 2017.",
      "", "Yours faithfully,", "[Your name]", "[Policy number]", "[Phone and address]");
    return lines.join("\n");
  }

  static reason(r, c) {
    return {
      moratorium: `I had ${c.coverageMonths} months of continuous cover when you decided. You have not established fraud, so non-disclosure is not a valid ground.`,
      waiting: `The policy's waiting period is ${c.policyWaitingMonths} months. I had completed ${c.coverageMonths} months of cover.`,
      documents: "You rejected the claim for missing documents, but collecting them from the hospital is your job or your TPA's.",
      clause: "Your letter does not name the policy clause you relied on.",
    }[r.id];
  }

  static request(id) {
    return {
      moratorium: "the full record of my continuous cover, including any earlier insurer, and proof of any fraud you allege;",
      waiting: "the waiting-period clause that applies to my policy and your count of my months of cover;",
      documents: "a list of the documents you say are missing;",
      clause: "the exact policy clause you relied on, with its wording;",
      committee: "the date your Claims Review Committee or Product Management Committee approved this rejection;",
    }[id];
  }
}
