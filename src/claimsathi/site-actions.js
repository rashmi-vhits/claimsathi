import { App } from "./js/app.js";
import { SAMPLES } from "./js/samples.js";
import { CHECKED_FACTS } from "./js/fact-schema.js";
const none = { type: "object", properties: {}, additionalProperties: false };
export function registerActions(actions) {
  actions.register({ name: "get_case", effect: "read", inputSchema: none, execute: () => App.page.getState(),
    description: "Read the case on this page: checked facts, sample cases, the hearing's findings with sources, and the next step. The letter text is not included. Call it before answering about the case, in each turn that needs it." });
  actions.register({ name: "load_sample_case", effect: "write", execute: (a) => App.page.loadSample(a.id),
    inputSchema: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: "string", enum: SAMPLES.map((s) => s.id) } } },
    description: "Call it only when the visitor asks. Load a made-up sample letter into the page and read its facts. Replaces the case on the page." });
  actions.register({ name: "update_facts", effect: "write", execute: (a) => App.page.updateFacts(a), inputSchema: CHECKED_FACTS,
    description: "Call it only when the visitor asks or gives a corrected fact. Change facts of the case on the page. Clears the last hearing." });
  actions.register({ name: "draft_complaint", effect: "write", inputSchema: none, execute: () => App.page.draftComplaint(),
    description: "Call it only when the visitor asks. Write the complaint from the hearing's findings and show it on the page. Sends nothing. The visitor must have run the hearing on the page first." });
}
