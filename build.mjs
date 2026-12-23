// Builds the three sites into dist/. Usage: node build.mjs [local|live]
// "live" reads origins.json: {"claimsathi": "https://...", "insurer": "https://...", "rules": "https://..."}.
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { SITES, PARTNER_RULES } from "./networks.mjs";

const root = import.meta.dirname, mode = process.argv[2] || "local";
const origins = mode === "live" ? JSON.parse(await readFile(path.join(root, "origins.json"), "utf8"))
  : { claimsathi: "http://127.0.0.1:8080", insurer: "http://localhost:8081", rules: "http://[::1]:8083" };
const fill = (t) => t.replaceAll("__MAIN__", origins.claimsathi).replaceAll("__INSURER__", origins.insurer).replaceAll("__RULES__", origins.rules);
const template = (name) => readFile(path.join(root, "kit/templates", name), "utf8");
const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`Template changed: ${from.slice(0, 60)}`); return text.replace(from, () => to); };
const out = path.join(root, mode === "live" ? "dist-live" : "dist");
await rm(out, { recursive: true, force: true });

for (const [key, s] of Object.entries(SITES)) {
  const dir = path.join(out, key);
  await mkdir(out, { recursive: true });
  await cp(path.join(root, "src", key), dir, { recursive: true });
  await cp(path.join(root, "kit/runtime"), path.join(dir, "runtime"), { recursive: true });
  for (const f of await readdir(dir, { recursive: true })) {
    if (!f.startsWith("runtime") && /\.(js|html|css)$/.test(f)) { const p = path.join(dir, f); await writeFile(p, fill(await readFile(p, "utf8"))); }
  }
  // Assistant section, styles and mount code come from the challenge's templates.
  let section = await template("assistant-section.html");
  section = section.slice(section.indexOf("<section"));
  section = swap(swap(section, "Ask <Site name>", s.heading), "TODO: one sentence on what the assistant can do here.", s.blurb);
  const page = path.join(dir, "index.html");
  await writeFile(page, swap(await readFile(page, "utf8"), "<!--ASSISTANT-->", section));
  const css = (await template("assistant.css")).replace("--ns-primary: #2563eb", `--ns-primary: ${s.color}`).replace("--ns-accent: #2563eb", `--ns-accent: ${s.color}`).replace("height: 720px", "height: 440px");
  await writeFile(path.join(dir, "styles.css"), `${await readFile(path.join(dir, "styles.css"), "utf8")}\n${css}`);
  let mount = await template("site.js");
  mount = swap(mount, 'import { App } from "./script.js";\n', "");
  mount = swap(mount, "TODO: one or two plain sentences, such as: I can check sizes and prices, and place an order for you.", s.greeting);
  mount = mount.replace(/static DIALOGS = \{[\s\S]*?\n  \};/, "static DIALOGS = {};").replace(/^\/\/ TODO:[\s\S]*?live URL mode\.\n/m, "").replace(/    \/\/ TODO: return details[\s\S]*?    return \{\};/, "    return {};");
  await writeFile(path.join(dir, "site.js"), mount);

  const urls = Object.fromEntries(Object.keys(s.peers).map((p) => [p, `${origins[p]}/${SITES[p].network}`]));
  const network = {
    metadata: { description: s.description, sample_queries: s.queries },
    llm_config: { model_name: "alibaba/qwen3.8-flash" }, max_steps: 12, cruse: { version: 1 },
    ...(Object.keys(urls).length ? { link_labels: Object.fromEntries(Object.entries(urls).map(([p, u]) => [u, s.peers[p]])), commondefs: { replacement_strings: { partner_rules: PARTNER_RULES } } } : {}),
    tools: s.agents(urls),
  };
  await writeFile(path.join(dir, `${s.network}.hocon`), JSON.stringify(network, null, 2));
  const m = JSON.parse(await template("agent-manifest.json"));
  Object.assign(m, { brand: s.brand, theme: { primary: s.color }, allowed_peers: Object.keys(s.peers).map((p) => new URL(origins[p]).origin) });
  m.networks = [{ name: s.network, front_man: s.front, hocon: `./${s.network}.network.json`, description: s.description, tags: ["agentified-website", "health-insurance", "india"], sample_queries: s.queries }];
  m.peer_policy.note = Object.keys(s.peers).length ? "Calls only the partner sites in allowed_peers, after the visitor agrees." : m.peer_policy.note;
  Object.assign(m.agent_mcp, { protocol: "nsdeploy-agent-mcp/v1", network: s.network, front_man: s.front });
  m.linking.protocol = "nsdeploy-link/v1";
  m.linking.exports = [{ network: s.network, front_man: s.front, aliases: [s.network, s.front], url: s.network }];
  m.actions.agentTools = s.actions;
  await writeFile(path.join(dir, "agent-manifest.json"), JSON.stringify(m, null, 2));
  await writeFile(path.join(dir, "links.json"), JSON.stringify({ version: 1, networks: { [s.network]: {} } }, null, 2));
  const cors = ["agent-manifest.json", `${s.network}.network.json`, "links.json", "agent-mcp.json", ".well-known/*"].map((f) => `/${f}\n  Access-Control-Allow-Origin: *`).join("\n");
  await writeFile(path.join(dir, "_headers"), `${cors}\n/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'\n`);
  for (const check of [[], ["--check"]]) {
    console.log(execFileSync("node", [path.join(root, "kit/scripts/build_network.mjs"), path.join(dir, `${s.network}.hocon`), "--manifest", path.join(dir, "agent-manifest.json"), ...check], { encoding: "utf8" }));
  }
}
