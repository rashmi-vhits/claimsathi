import { LetterReader } from "./letter.js";
import { SAMPLES } from "./samples.js";
import { Hearing } from "./hearing.js";
import { Complaint } from "./complaint.js";
import { INSURER, RULES } from "./config.js";
import { WORDS, GROUND_WORDS, STAGE_WORDS } from "./words.js";

const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text) e.textContent = text; return e; };

/** The page. Its buttons and the assistant's actions call the same methods. */
export class App {
  constructor() {
    this.lang = 0; this.facts = null; this.hearing = null; this.complaint = ""; this.busy = false; this.run = 0;
  }

  word(key) { return WORDS[key][this.lang]; }
  text(pair) { return this.lang ? pair.hi : pair.en; }

  start() {
    for (const s of SAMPLES) {
      const b = el("button", "sample"); b.type = "button"; b.dataset.sample = s.id;
      b.addEventListener("click", () => this.loadSample(s.id));
      $("samples").append(b);
    }
    $("read").addEventListener("click", () => this.readLetter($("letter").value));
    $("facts").addEventListener("submit", (e) => { e.preventDefault(); this.startHearing(); });
    $("facts").addEventListener("input", () => this.readForm());
    $("write").addEventListener("click", () => this.draftComplaint());
    $("copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText($("complaint").value); $("copy").textContent = this.word("copied"); }
      catch { $("complaint").select(); }
    });
    $("complaint").addEventListener("input", () => { this.complaint = $("complaint").value; });
    $("lang").addEventListener("click", () => this.setLanguage(this.lang ? 0 : 1));
    this.setLanguage(0);
  }

  setLanguage(lang) {
    this.lang = lang;
    document.documentElement.lang = lang ? "hi" : "en";
    $("lang").textContent = lang ? "English" : "हिन्दी";
    for (const node of document.querySelectorAll("[data-w]")) node.textContent = this.word(node.dataset.w);
    for (const b of document.querySelectorAll("[data-sample]")) { const s = SAMPLES.find((x) => x.id === b.dataset.sample); b.textContent = this.text(s); }
    this.fillOptions($("ground"), GROUND_WORDS); this.fillOptions($("stage"), STAGE_WORDS);
    if (this.hearing) this.showHearing();
  }

  fillOptions(select, words) {
    const value = select.value; select.replaceChildren();
    for (const [key, pair] of Object.entries(words)) { const o = el("option", "", pair[this.lang]); o.value = key; select.append(o); }
    if (value) select.value = value;
  }

  loadSample(id) {
    const s = SAMPLES.find((x) => x.id === id);
    if (!s) return { ok: false, reason: "There is no such sample case." };
    $("letter").value = s.letter;
    return this.readLetter(s.letter);
  }

  readLetter(text) {
    if (!text.trim()) { this.status("letterHelp"); $("letter").focus(); return { ok: false, reason: "The letter is empty." }; }
    this.facts = { ...LetterReader.read(text), sumInsuredIncreased: false, stage: "not_complained", stageDate: null };
    this.clearHearing(); this.showFacts();
    return this.getState();
  }

  /** Change facts from the assistant. Unknown names are refused by the action's schema. */
  updateFacts(changes) {
    if (!this.facts) return { ok: false, reason: "Read a letter or load a sample case first." };
    Object.assign(this.facts, changes); this.clearHearing(); this.showFacts();
    return this.getState();
  }

  showFacts() {
    const f = this.facts;
    $("ground").value = f.ground; $("months").value = f.coverageMonths ?? ""; $("wait").value = f.policyWaitingMonths ?? "";
    $("date").value = f.decisionDate ?? ""; $("clause").value = f.clauseQuoted == null ? "unsure" : f.clauseQuoted ? "yes" : "no";
    $("fraud").checked = Boolean(f.fraudAlleged); $("increased").checked = Boolean(f.sumInsuredIncreased);
    $("stage").value = f.stage; $("stageDate").value = f.stageDate ?? "";
    $("facts-panel").hidden = false; this.toggleFields();
  }

  toggleFields() {
    $("wait-field").hidden = $("ground").value !== "waiting_period";
    $("stage-date-field").hidden = !["no_reply", "unhappy_with_reply"].includes($("stage").value);
  }

  readForm() {
    if (!this.facts) return;
    const number = (id) => ($(id).value === "" ? null : Number($(id).value));
    Object.assign(this.facts, {
      ground: $("ground").value, coverageMonths: number("months"), policyWaitingMonths: number("wait"), decisionDate: $("date").value || null,
      clauseQuoted: { yes: true, no: false, unsure: null }[$("clause").value], fraudAlleged: $("fraud").checked, sumInsuredIncreased: $("increased").checked,
      stage: $("stage").value, stageDate: $("stageDate").value || null,
    });
    this.toggleFields();
    if (this.hearing) { this.clearHearing(); this.status("changed"); }
  }

  clearHearing() { this.run++; this.hearing = null; this.complaint = ""; $("hearing-panel").hidden = true; $("complaint-panel").hidden = true; $("complaint").value = ""; this.status(null); }
  status(key, before = "") { $("status").textContent = key ? `${before}${this.word(key)}` : ""; }

  /** Ask before contacting the other sites, then hold the hearing. */
  async startHearing() {
    if (!this.facts || this.busy) return;
    const useInsurer = Boolean(this.facts.claimNumber && SAMPLES.some((s) => s.id === this.facts.claimNumber));
    if (!await this.askConsent(useInsurer)) { this.status("declined"); return; }
    this.busy = true; $("start").disabled = true; this.clearHearing(); this.status("working");
    const run = this.run, facts = { ...this.facts };
    const { Peer } = await import("./peers.js");
    const peers = [new Peer(RULES), ...(useInsurer ? [new Peer(INSURER)] : [])];
    try {
      for (const p of peers) {
        try { await p.connect(); } catch { this.status("unreachable", `${p.site.label} `); return; }
      }
      const [rules, insurer] = peers;
      const result = await Hearing.run(facts, rules.ask.bind(rules), insurer ? insurer.ask.bind(insurer) : null);
      // The facts changed while the sites answered, so this result is out of date.
      if (run !== this.run) { this.status("changed"); return; }
      if (!result.ok) { $("status").textContent = result.reason; return; }
      this.hearing = result; this.status(null); this.showHearing();
      $("hearing-panel").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      $("verdict").focus({ preventScroll: true });
    } catch (error) { $("status").textContent = error.message; }
    finally { for (const p of peers) p.close(); this.busy = false; $("start").disabled = false; }
  }

  askConsent(useInsurer) {
    const dialog = $("consent"), list = $("consent-list"); list.replaceChildren();
    const row = (site, key) => { const li = el("li"); li.append(el("strong", "", `${site.label} (${new URL(site.base).host}) `), this.word(key)); list.append(li); };
    row(RULES, "consentRules"); if (useInsurer) row(INSURER, "consentInsurer");
    dialog.returnValue = "";
    return new Promise((resolve) => { dialog.addEventListener("close", () => resolve(dialog.returnValue === "allow"), { once: true }); dialog.showModal(); });
  }

  showHearing() {
    const h = this.hearing, box = $("rounds"); box.replaceChildren();
    $("hearing-panel").hidden = false; $("verdict").textContent = this.word(h.verdict); $("verdict").dataset.verdict = h.verdict;
    for (const r of h.rounds) {
      const round = el("li", "round");
      const say = (who, className, body) => { const p = el("div", `turn ${className}`); p.append(el("span", "who", this.word(who)), body); round.append(p); return p; };
      say("you", "you", el("p", "", this.text(r.ask)));
      const reply = say("insurer", "insurer", el("p", r.reply ? "" : "quiet", r.reply ? this.text(r.reply) : this.word("noReply")));
      if (r.reply?.concedes) reply.append(el("span", "tag", this.word("concedes")));
      const body = el("div"); body.append(el("p", "", this.text(r.ruling)));
      const side = { patient: "patient", insurer: "insurerSide", unclear: "unclear" }[r.ruling.side];
      const quote = el("blockquote", "", r.ruling.quote); quote.lang = "en";
      const link = el("a", "", `${this.word("source")}: ${r.ruling.where}`); link.href = r.ruling.url; link.target = "_blank"; link.rel = "noopener"; link.title = r.ruling.source;
      body.append(quote, link);
      const ruling = say("rules", "ruling", body); ruling.dataset.side = r.ruling.side; ruling.querySelector(".who").append(el("b", "side", this.word(side)));
      box.append(round);
    }
    $("notes").replaceChildren(...h.notes.map((n) => el("li", "", this.text(n))));
    $("next-text").textContent = this.text(h.nextStep);
  }

  draftComplaint() {
    if (!this.hearing) return { ok: false, reason: "Ask the visitor to press Start the hearing first. The complaint uses its findings." };
    this.complaint = Complaint.write(this.facts, this.hearing);
    $("complaint").value = this.complaint; $("complaint-panel").hidden = false; $("copy").textContent = this.word("copy");
    return { ok: true, shownOnPage: true, complaint: this.complaint };
  }

  /** What the assistant can read. The letter itself is left out. */
  getState() {
    return { ok: true, facts: this.facts, samples: SAMPLES.map(({ id, en }) => ({ id, title: en })),
      hearing: this.hearing && { verdict: this.hearing.verdict, rounds: this.hearing.rounds.map((r) => ({ point: r.id, insurer: r.reply?.en ?? null, insurerConcedes: r.reply?.concedes ?? null, ruling: r.ruling.en, helps: r.ruling.side, source: `${r.ruling.source}, ${r.ruling.where}`, url: r.ruling.url })), nextStep: this.hearing.nextStep.en },
      complaintShown: Boolean(this.complaint) };
  }
}
App.page = new App();
App.page.start();
