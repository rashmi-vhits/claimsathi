// Asks another site through the runtime's action bridge, after the visitor agrees.
import { ActionBridgeClient } from "../runtime/action-transport.js";

export class Peer {
  constructor(site) { this.site = site; this.client = null; this.seq = 0; }
  async connect() {
    const client = new ActionBridgeClient(`${this.site.base}/bridge/action-bridge.html`, this.site.label);
    await client.connect();
    this.client = client;
  }
  async ask(name, args) {
    return this.client.request("execute", { name, args, requestId: `hearing-${Date.now()}-${++this.seq}`, slyData: {} });
  }
  close() { this.client?.dispose(); this.client = null; }
}
