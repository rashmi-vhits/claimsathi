import { CLAIMS, CLAUSES } from "./claims.js";
const list = document.getElementById("list");
for (const [id, c] of Object.entries(CLAIMS)) {
  const box = document.createElement("article"), h = document.createElement("h2"), p = document.createElement("p"), q = document.createElement("blockquote");
  h.textContent = `${id}: ${c.treatment}, ₹${c.amount.toLocaleString("en-IN")}`; p.textContent = `Rejected on ${c.decisionDate} after ${c.coverageMonths} months of cover. ${c.reason}`;
  q.textContent = c.clause ? `Clause ${c.clause}: ${CLAUSES[c.clause]}` : "The letter names no clause."; box.append(h, p, q); list.append(box);
}
