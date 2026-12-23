# Plainlab: lab results in plain words, with nothing leaving your device

**App category: Social Good (#social-good)**

- Live app: https://main.d2h7fkda6mdx29.amplifyapp.com
- Code (MIT): https://github.com/kartikey54/plainlab
- Demo video: https://youtu.be/_UZTLctnx18

## Meet Rosa

Rosa volunteers two evenings a week at a free clinic. She is a composite of the community health workers I have met through years of building healthcare integrations, but her evening is real enough. A man sits down with a printout from the lab. It says "K 5.8 H" and "HbA1c 6.9 % H". He asks her one question: "Is this bad?"

Rosa is not a nurse. She has no time to look up two tests, and she should not paste his record into a chatbot to find out, because the printout carries his name, birth date and record number. The clinic's records system already holds the lab message behind that printout. So she tells him to wait for the doctor, who he will see in six weeks.

Plainlab is built for that moment. Rosa takes a photo of his printout with the phone or laptop in front of her. A text-reading model that came with the page reads it right there, on the device, in about a second; the photo goes nowhere. She can also type the two lines, or paste the lab message if the clinic has it. In one click she can show him what each test is, which values are outside the lab's range, and which line is worth a call to the clinic this week instead of in six weeks.

![Plainlab result cards](https://raw.githubusercontent.com/kartikey54/plainlab/main/docs/img/cards.png)

## Overview: what I built, why it matters and what problem it solves

A lab result is the most personal page of a health record, and often the least readable. Behind the portal line sits an HL7 v2 message, the format most labs still use to send results. It mixes the numbers with the patient's name, birth date, address and record number. People who most need a result explained have the least access to someone who can explain it: patients with low health literacy, people reading in a second language, and the volunteers who help them.

Plainlab turns that message into plain words in one click:

1. Take a photo of a printout, paste a lab message, type the lines from a printout ("K 5.8 H", "HbA1c 6.9 % H"), or load the invented examples.
2. Each test becomes a card: the value, the lab's usual range, a clear "Above range", "In range" or "Below range" label, one line on what the test measures, and one careful line on what a high or low value is often linked to.
3. Plainlab builds a handout to print or copy, with no name, date or number that identifies anyone, and a copy of the original message with those details replaced.

It never diagnoses. The handout ends by pointing back to a clinician, and if a test is not in the glossary the card says so instead of guessing.

The measurable part: the sample result goes from a raw message nobody outside a lab can read to a handout at about a grade 5 reading level (Flesch-Kincaid), below the grade 6 to 8 ceiling that health literacy guidance sets for patient material. The app shows that grade every time, and a test fails CI if the handout ever goes above grade 8. The invented example has seven tests: three above range (glucose, potassium, A1c), two in range (sodium, HDL) and two below (hemoglobin, vitamin D). Vitamin D is not in the glossary, so its card says "ask your clinician" instead of guessing. In the demo the app found and replaced every patient identifier (name, birth date, record number, address, phone) and, once the page had loaded, made zero network requests.

## How it is built

The whole app is static HTML, CSS and JavaScript on AWS Amplify Hosting. There is no server, no database and no account. The message is parsed in the browser and is gone when the tab closes, which is the only privacy promise I can make honestly. Amplify Hosting then makes the browser enforce it: a `customHttp.yml` sets a Content-Security-Policy with `connect-src 'none'` on every page, so the browser blocks fetch, XHR, WebSocket and beacon requests even if a future change tried to make one. Anyone can check the header in DevTools.

- **Reuse:** the HL7 parser and the identifier screen come from Wardline, an earlier project of mine built to keep patient data away from language models. Everything else here is new.
- **Parsing:** a small HL7 v2 parser reads the OBX result lines (test code, value, unit, range, abnormal flag). HL7 v2 is still how most labs send results, and its tests carry LOINC codes, so one glossary keyed by LOINC works across labs. When there is no HL7, a line reader takes what is on a printout, including short names like K, Na, Hgb and A1c, and uses only lines whose test name and unit are on a known list, so a name typed by mistake is left out of the handout.
- **Reading a photo, on the device:** this is the part I am proudest of. Tesseract's LSTM text recognizer, compiled to WebAssembly (tesseract.js-core), runs in a Web Worker. Its 3 MB English model ships with the site as a static script, so nothing is downloaded from anywhere else and the CSP can stay at `connect-src 'none'`: I only added `'wasm-unsafe-eval'` so the browser may compile that WebAssembly, and `worker-src 'self'`. Inside the worker, `fetch` is replaced by a stub that refuses every URL. The photo is first cleaned up on a canvas (scaled to about 2,000 pixels wide, greyed, contrast stretched), which took the sample from dropped decimal points to a clean read. The model reads the invented sample photo in about a second in Chromium, Firefox and WebKit.
- **Checking every number from a photo:** text recognition fails quietly. In testing it read "5.6" as "56" and "11.2" as "12". So the text goes into the box for the person to compare with the paper, and Plainlab marks any line where the model's confidence in a number was low, the two ends of a range disagree on decimals (`4.0-56`), or a value sits far outside its range. Those cards carry "Check this number on the paper". A high-confidence wrong digit would still get through, which is why the comparison step is never skipped.
- **Range logic:** the lab's own flag wins; otherwise the value is compared with ranges like `3.5-5.1`, `<5.7` or `>40`.
- **Glossary:** fourteen common tests keyed by LOINC code with a name fallback (glucose, potassium, sodium, creatinine, A1c, cholesterol, TSH and more).
- **Identifier screen:** patient names, dates, record numbers, phone numbers and addresses are found and replaced before anything is shown in the handout or the copy.
- **Reading level:** a Flesch-Kincaid grade is computed on the handout itself.
- **Tests:** Node's built-in test runner on GitHub Actions, no dependencies. One test runs the same WebAssembly model on the sample photo and checks all seven values and flags; others check the number checks, that both CSPs keep `connect-src 'none'`, the range logic, that the sample becomes the right cards, that neither the handout nor the redacted copy contains any identifier from the original, and that the handout stays at or below grade 8.

I installed the AWS Amplify skill from the AWS Agent Toolkit (`aws agent-toolkit add-skill --skill-name aws-amplify`) into my coding agent and used it to set up Amplify Hosting: an `amplify.yml` that serves the `site/` folder with no build step, the GitHub connection on the `main` branch, and a deploy on every push.

## The "aha" moment

I first wrote the identifier screen for engineers, to keep patient data away from a language model. Halfway through this build I saw that the same screen answers a different question: what is safe to hand to a patient, a relative or a volunteer like Rosa? An engineer wants every field. A reader wants the test, the number and what it means, and nothing else. Once I saw that the handout is just "everything the screen removed, inverted", the design got smaller and the app got better.

## A tip for the builder community

If your app touches sensitive data, design it so the sensitive data never has to travel. A static site that does its work in the browser is easier to explain, easier to trust and, on Amplify Hosting, free to run. On Amplify Hosting, add a `customHttp.yml` with a strict Content-Security-Policy so the browser holds you to that design. Then write the leak test before you write the screen: my test lists the identifiers in the sample and fails if any of them shows up in the output. A useful resource: the free CDC "Clear Communication Index" and plain-language guides are a good checklist for any app that explains something to the public.

## What I learned and what I would do differently

Plain language is harder to write than code. Each glossary line went through several drafts, and I left some tests out because I could not say anything honest about them in one sentence. Measuring the reading level changes how you write: a number on the screen is harder to argue with than a feeling that a sentence is clear.

What I would do differently: involve a clinician and a community health worker from day one, not after the first version. The photo reader was tested on invented printouts only; next it needs real, varied printouts (with the identifiers removed) to find where it breaks, and a crop step for photos with a lot of background. I would also add Spanish and other languages reviewed by native speakers and clinicians, a large-print mode, and FHIR input, since more clinics now receive results that way (the identifier screen already reads FHIR, so it is a short step).

## The cost of running the application

US$0.00 a month so far. Plainlab is static files on Amplify Hosting with no backend, no database, no functions and no paid services, so it sits inside the AWS Free Tier (build minutes, storage and data transfer). I set an AWS budget alert at US$2 a month on the account as a guard. Because the work happens in the visitor's browser, reading more results adds no compute cost, not even for the photo reader: the model runs on the visitor's device instead of a paid inference endpoint. Only page downloads count toward the hosting allowance (the reader's files are about 8 MB, fetched once, only by people who read a photo).

## App category

Social Good (#social-good). Plainlab helps people with low health literacy, and the volunteers who support them, understand their own lab results, straight from the paper in their hand, without giving their data to anyone.

Live app: https://main.d2h7fkda6mdx29.amplifyapp.com | Code: https://github.com/kartikey54/plainlab | Video: https://youtu.be/_UZTLctnx18

General information, not medical advice. All sample data is invented.
