# Plainlab

Paste a lab result message and read it in plain words. Everything runs in your browser; nothing is sent anywhere.

- Result cards with value, usual range, above/in/below range, and one line on what each test measures
- A printable handout with no identifiers
- A copy of the original message with names, dates and record numbers replaced
- No server, no account, free to host

```sh
npm test        # Node 22+, no dependencies
npm run dev     # serves ./site on http://localhost:8090
```

Live: https://main.d2h7fkda6mdx29.amplifyapp.com

Hosting: AWS Amplify Hosting (`amplify.yml` serves `site/`). The HL7 parser and identifier screener in `site/lib/` come from the author's earlier project Wardline. All sample data is invented. This is general information, not medical advice.

MIT licensed.
