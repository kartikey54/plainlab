# Plainlab

**Lab results in plain words. Nothing leaves your device.**

[![ci](https://github.com/kartikey54/plainlab/actions/workflows/ci.yml/badge.svg)](https://github.com/kartikey54/plainlab/actions/workflows/ci.yml)

Live: https://main.d2h7fkda6mdx29.amplifyapp.com · Demo video: https://youtu.be/Z-QhtyMQihU · Article: [Builder Center](https://builder.aws.com/project/3NbqQki2jv1HxGlf9W0LVmQKfB0/plainlab-lab-results-in-plain-words-with-nothing-leaving-your-device) · Built for the AWS Amplify Your Ideas competition (#social-good)

A lab result often reaches a clinic as a raw HL7 v2 message: codes, numbers, and the patient's name, birth date and record number mixed in. Plainlab turns it into something a patient, a relative or a volunteer can read, without sending the message anywhere. It also takes the lines people actually hold: type `K 5.8 H` from a printout and you get the same card.

![Result cards](docs/img/cards.png)

## What it does

- **Two inputs:** an HL7 v2 lab message, or lines typed from a printout (`K 5.8 H`, `Potassium 5.8 mmol/L 3.5-5.1`, `HbA1c: 6.9 % (4.0-5.6) High`). Common short names (K, Na, Hgb, A1c, BUN, WBC) are understood.
- **Result cards:** value, the lab's usual range, a clear Above / In / Below range label, one line on what the test measures, and one careful line that points back to a clinician.
- **A handout**, shown on the page and ready to print or copy, with no identifiers, and its reading level shown (Flesch-Kincaid grade; the sample reads at about grade 5).
- **A redacted copy** of the original message with names, dates, record numbers, phones and addresses replaced.
- **No server, no account, no tracking.** The message is parsed in the browser. Reading a result makes zero network requests, and the browser enforces it: a Content-Security-Policy set in Amplify Hosting (`customHttp.yml`, plus a meta tag) has `connect-src 'none'`, so the browser blocks the page from sending data with fetch, XHR, WebSocket or beacons.

![Privacy panel](docs/img/privacy.png)
- It never diagnoses. Unknown tests say "ask your clinician" instead of guessing.

## How it works

```mermaid
flowchart LR
  A[HL7 v2 ORU message, pasted] --> B[Parser: OBX lines]
  B --> C[Range logic: lab flag, then range]
  C --> D[Glossary: 14 tests by LOINC]
  D --> E[Result cards]
  A --> F[Identifier screen]
  F --> G[Redacted copy]
  E --> H[Handout + reading grade]
  subgraph Browser only
    B
    C
    D
    E
    F
    G
    H
  end
```

| File | Role |
|---|---|
| `site/lab.js` | Range logic, result cards, handout, reading grade |
| `site/glossary.js` | Plain-language notes keyed by LOINC code |
| `site/lib/` | HL7 v2 parser and identifier screen |
| `tests/lab.test.mjs` | Range logic, cards, no-leak check, grade 8 ceiling |
| `amplify.yml` | Amplify Hosting: serve `site/`, no build step |
| `customHttp.yml` | Amplify Hosting headers: CSP with `connect-src 'none'`, no-referrer |

## Verify it in 60 seconds

1. Open the [live app](https://main.d2h7fkda6mdx29.amplifyapp.com) and open DevTools > Network.
2. Click **Load a made-up example**: 7 cards: 3 above range (glucose, potassium, A1c), 2 in range (sodium, HDL), 2 below (hemoglobin, vitamin D). Vitamin D is not in the glossary, so its card says to ask a clinician instead of guessing.
3. Read the handout under the cards and its grade (about grade 5). Search it for "Samplepatient": not there.
4. The Network tab shows no requests after the page loaded. Response headers show the `Content-Security-Policy`.
5. Clear the box, type `K 5.8 H`, and click **Read it in plain words**.

## Run it

```sh
npm test        # Node 22+, no dependencies
npm run dev     # serves ./site on http://localhost:8090
```

## Deploy on AWS Amplify

The app was set up with the AWS Amplify skill from the AWS Agent Toolkit (`aws agent-toolkit add-skill --skill-name aws-amplify`). Amplify Hosting is connected to this repo's `main` branch and redeploys on every push. `amplify.yml` serves the `site/` folder as is.

![Amplify skill installed](docs/img/agent-toolkit-skill.png)

**Cost:** US$0. Static files only, inside the AWS Free Tier, with a US$2 budget alert as a guard.

## Limitations

- 14 common tests in the glossary, English only. Unknown tests get an honest "ask your clinician" card.
- The plain-language lines have not yet been reviewed by a clinician panel; that is the next step, with Spanish and large print.
- The identifier screen is tuned for HL7 messages; in printout mode only lines with a known test name and unit reach the cards and handout, and everything else is left out.

## Notes

The HL7 parser and identifier screen in `site/lib/` come from the author's earlier project Wardline. All sample data is invented. General information, not medical advice. Article: [docs/ARTICLE.md](docs/ARTICLE.md).

MIT licensed.
