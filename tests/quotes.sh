#!/bin/bash
# Checks each quote against the text of the official PDFs. Usage: quotes.sh <folder with mc.pdf and omb.pdf>
cd "$(dirname "$0")/.." && node -e '
const {execFileSync}=require("child_process");const d=process.argv[1];
const norm=s=>s.replace(/[\u2018\u2019\u201f]/g,"\x27").replace(/Page \d+ of \d+/g,"").replace(/\b[123] ?\[/g,"[").replace(/\s+/g," ").replace(/three- member/g,"three-member").toLowerCase();
const text=f=>norm(execFileSync("pdftotext",["-layout",d+"/"+f,"-"],{encoding:"utf8"}));
const mc=text("mc.pdf"),om=text("omb.pdf");
import("./src/rules/js/rules.js").then(({RULES})=>{let bad=0;for(const[k,r]of Object.entries(RULES)){const t=r.source.title;const src=t.includes("Circular")?mc:t.includes("Ombudsman")?om:null;const ok=src?src.includes(norm(r.quote).replace(/\.$/,"")):null;console.log(k,ok===null?"WEB PAGE, check by hand":ok?"exact":"NOT FOUND");if(ok===false)bad++}process.exit(bad?1:0)})' "$1"
