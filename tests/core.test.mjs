import assert from "node:assert/strict";
import test from "node:test";
import { RuleDesk, RULES } from "../src/rules/js/rules.js";
import { CLAIMS, ClaimsDesk } from "../src/insurer/js/claims.js";
import { LetterReader } from "../src/claimsathi/js/letter.js";
import { SAMPLES } from "../src/claimsathi/js/samples.js";
import { Hearing } from "../src/claimsathi/js/hearing.js";
import { Complaint } from "../src/claimsathi/js/complaint.js";
import { WORDS } from "../src/claimsathi/js/words.js";

const TODAY = "2026-12-23";
const check = (f) => RuleDesk.check(f, TODAY);
const main = (f) => check({ decisionDate: "2026-11-20", ...f });
const rules = async (n, a) => RuleDesk.check(a, TODAY);
const insurer = async (n, a) => ClaimsDesk.answer(a.claimNumber, a.point);

test("60 months is the exact edge for non-disclosure", () => {
  assert.equal(main({ ground: "non_disclosure", coverageMonths: 59 }).verdict, "weak");
  assert.equal(main({ ground: "non_disclosure", coverageMonths: 60 }).verdict, "strong");
  assert.equal(main({ ground: "non_disclosure", coverageMonths: 72, fraudAlleged: true }).verdict, "needs_information");
  assert.equal(main({ ground: "non_disclosure" }).verdict, "needs_information");
});
test("waiting period uses the policy's own number and flags more than 36", () => {
  const w = (coverageMonths, policyWaitingMonths) => main({ ground: "waiting_period", coverageMonths, policyWaitingMonths }).verdict;
  assert.equal(w(35, 36), "weak"); assert.equal(w(36, 36), "strong"); assert.equal(w(40, 48), "needs_information"); assert.equal(w(30, 48), "weak"); assert.equal(w(48, 48), "strong");
});
test("a rejection older than the circular never gets a firm verdict", () => {
  const r = check({ ground: "non_disclosure", coverageMonths: 90, decisionDate: "2024-05-28" });
  assert.equal(r.verdict, "needs_information"); assert.ok(r.findings.every((f) => f.side === "unclear"));
});
test("reasons without a rule stay undecided", () => {
  for (const ground of ["not_necessary", "exclusion", "other"]) assert.equal(main({ ground, coverageMonths: 99, clauseQuoted: false }).verdict, "needs_information");
});
test("Ombudsman dates", () => {
  const next = (stage, stageDate) => check({ ground: "other", stage, stageDate }).nextStep;
  assert.equal(next("unhappy_with_reply", "2026-12-01").deadline, "2027-12-01");
  assert.equal(next("no_reply", "2026-10-31").deadline, "2027-11-30");
  assert.equal(next("no_reply", "2026-12-10").who, "wait");
  assert.match(next("unhappy_with_reply", "2025-01-01").en, /limit passed/);
  assert.equal(next("court").who, "court");
  assert.equal(RuleDesk.addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(check({ ground: "other", decisionDate: "2026-02-30" }).ok, false);
  assert.equal(check({ ground: "other", decisionDate: "2027-01-01" }).ok, false);
});
test("sample letters read the same facts as the insurer's records", () => {
  for (const s of SAMPLES) {
    const f = LetterReader.read(s.letter), c = CLAIMS[s.id];
    for (const k of ["ground", "amount", "clause", "decisionDate", "firstPolicyDate", "coverageMonths", "committeeStated", "fraudAlleged"]) assert.equal(f[k], c[k], `${s.id} ${k}`);
    assert.equal(f.policyWaitingMonths, c.policyWaitingMonths ?? null);
  }
});
test("letters in other wordings", () => {
  const r = LetterReader.read("Dated 05/06/2026\nPolicy inception date: 01.02.2020\nClaim of Rs. 2,40,500 repudiated due to misrepresentation under Section 5.2(b).");
  assert.deepEqual([r.ground, r.amount, r.decisionDate, r.firstPolicyDate, r.clause], ["non_disclosure", 240500, "2026-06-05", "2020-02-01", "5.2(b)"]);
  assert.equal(LetterReader.read("Discharge summary not submitted by you.").ground, "missing_documents");
  assert.equal(LetterReader.read("Claim denied as fraud was found.").fraudAlleged, true);
  assert.equal(LetterReader.read("hello").ground, "other");
});
test("hearings end strong, weak and undecided, so the site does not flatter", async () => {
  const verdicts = [];
  for (const s of SAMPLES) verdicts.push((await Hearing.run({ ...LetterReader.read(s.letter), stage: "not_complained" }, rules, insurer)).verdict);
  assert.deepEqual(verdicts, ["strong", "weak", "needs_information"]);
});
test("the rules site gets facts only", () => {
  const sent = JSON.stringify(Hearing.factsForRules({ ...LetterReader.read(SAMPLES[0].letter), stage: "not_complained" }));
  assert.doesNotMatch(sent, /NB-1001|180000|knee|6\.1/i);
});
test("the complaint argues only points the rules support", async () => {
  for (const s of SAMPLES) {
    const c = { ...LetterReader.read(s.letter), stage: "not_complained" }, h = await Hearing.run(c, rules, insurer), text = Complaint.write(c, h);
    assert.doesNotMatch(text, /undefined|null|NaN/);
    assert.equal((text.match(/Rule: "/g) || []).length, h.rounds.filter((r) => r.ruling.side === "patient").length);
  }
});
test("every rule has a quote, place and https source, and every label has both languages", () => {
  for (const r of Object.values(RULES)) assert.ok(r.quote && r.where && r.source.url.startsWith("https://"));
  for (const [k, w] of Object.entries(WORDS)) assert.ok(w.length === 2 && w[0] && w[1], k);
});
