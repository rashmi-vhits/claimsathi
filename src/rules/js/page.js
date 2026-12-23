import { RULES } from "./rules.js";
const list = document.getElementById("list");
for (const r of Object.values(RULES)) {
  const box = document.createElement("article"), h = document.createElement("h2"), q = document.createElement("blockquote"), a = document.createElement("a");
  h.textContent = r.where; q.textContent = r.quote; a.textContent = r.source.title; a.href = r.source.url; a.rel = "noopener"; box.append(h, q, a); list.append(box);
}
