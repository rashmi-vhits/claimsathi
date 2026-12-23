# ClaimSathi

Agents on three websites argue a rejected Indian health insurance claim: the patient's side, the insurer's side and the rulebook. Built for the Open Agentic Web Challenge (MVP Profile 0.3).

| Site | Network | Job |
| --- | --- | --- |
| ClaimSathi | `claimsathi` | Reads the letter, runs the hearing, writes the complaint |
| Nakli Bima | `nakli_bima` | A made-up insurer that defends three demo claims |
| Claim Rules Desk | `claim_rules_desk` | Checks facts against official rules. Any agent site can call it |

The hearing needs no AI key: the page asks the other two sites through the action bridge, after the visitor agrees. Fixed code decides each point. The chat agents need the visitor's own key.

## Run it (Node.js 22 or newer)

    node build.mjs          # builds dist/
    ./serve.sh              # then open http://127.0.0.1:8080/
    node --test tests/*.test.mjs
    node tests/browser.mjs <folder for screenshots>   # needs Chrome and ./serve.sh

To publish, put the three https addresses in `origins.json` (see `build.mjs`) and run `node build.mjs live`.

## Privacy

The letter stays in the browser. The rules site gets only the reason, months, dates and yes/no facts. The insurer gets only a demo claim number and the questions. If you use the chat, your messages and the case facts go to the AI provider you choose.

## Limits

- Guidance, not legal advice. No insurance expert has reviewed the rules yet, and no native speaker has reviewed the Hindi.
- The 36-month waiting-period limit comes from an IRDAI FAQ. An older IRDAI page still says 48.
- Real insurers have no agent to question, so a real letter gets the rules check without the insurer's answers.
- "Treatment not covered" and "hospital stay not needed" get no verdict, because no rule here settles them.
- Letters are read with text patterns, so the visitor must check the facts. Scans and photos are not supported.

`kit/` is from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) (Apache 2.0). `tests/quotes.sh` checks the rule quotes against the official PDFs.
