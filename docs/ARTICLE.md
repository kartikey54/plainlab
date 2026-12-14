# Plainlab: lab results in plain words, with nothing leaving your device

Category: #social-good

Live app: https://main.d2h7fkda6mdx29.amplifyapp.com  |  Code: https://github.com/kartikey54/plainlab  |  Demo video: <ADD VIDEO URL>

## The problem

A lab result is the most personal page of a person's health record, and it is often the least readable. A result arrives as a portal line that says "K 5.8 H" or, one step earlier, as an HL7 message with a name, a birth date and a record number mixed in with the numbers. People who work at free clinics and community health centres see this every day. They sit with a patient, try to explain a page of codes, and sometimes have to paste the message into a tool they are not sure is safe.

I have spent years around healthcare integration, where HL7 v2 is the pipe that carries these results, and the same thing keeps coming back. The people who most need a result explained in plain words are the people with the least time and the least access to someone who can do it.

## What Plainlab does

You paste a lab result message. Plainlab shows each test as a card: the value, the lab's usual range, whether the value is above, below or inside it, one line on what the test measures, and one careful line on what a high or low reading is often linked to. It then builds a short handout you can print or copy, and a copy of the original message with names, dates and record numbers replaced.

It does not diagnose. Every note says it is general information and points back to a clinician. I kept the wording conservative on purpose, because a tool that sounds sure about the wrong thing is worse than no tool.

The whole app is static. There is no server, no database and no account. The message is read in your browser and is gone when you close the tab. That is also why it costs nothing to run.

## How it is built

The site is plain HTML, CSS and JavaScript hosted on AWS Amplify Hosting. I started from the HL7 parser and the identifier screener from an earlier project of mine, Wardline, and added a small layer that turns an ORU lab message into result cards. A short glossary covers about fifteen common tests (glucose, potassium, creatinine, A1c, cholesterol and so on). If a test is not in the glossary the card says so and tells you to ask a clinician. It does not guess.

Tests run on GitHub Actions. They check the range logic, that a sample message becomes the right cards, and that neither the handout nor the redacted copy contains any of the identifiers from the original.

I used the Amplify skill in the AWS Agent Toolkit to set up and deploy the hosting side.

## The "aha" moment

I first built the screener for engineers, to keep patient data out of a language model. Halfway through this build I realised the same screening answers a different question: what is safe to hand to the patient, a relative or a volunteer interpreter? A handout needs the opposite of what an engineer needs. The engineer wants every field. The reader wants the test, the number and what it means, and nothing else. Once I saw that, the design got smaller and better.

## A tip for other builders

If your app touches sensitive data, try to make it so that the sensitive data never has to travel. A static site that does its work in the browser is easier to explain, easier to trust and, with Amplify Hosting, free to run. I wrote the leak test before I wrote the screen. It caught two mistakes early.

## What I learned and would do differently

Plain language is hard to write. Each glossary line went through several drafts, and some tests I left out because I could not say anything honest in one sentence. Next I would add Spanish and other languages, reviewed by native speakers and clinicians, and a large-print mode. I would also add FHIR input, since more clinics are getting results that way.

## What it costs to run

Nothing beyond the free tier. The app is static files on Amplify Hosting with no backend, no database and no paid services. I set a US$2 monthly budget alert on the account and will state the actual bill in the final submission.

## Who it is for

Community health workers, free clinic volunteers and patients who want to understand their own results before the next appointment. It is small, but it is the kind of small that makes one conversation easier.
