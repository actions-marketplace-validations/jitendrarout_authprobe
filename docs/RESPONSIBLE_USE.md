# Responsible use

authprobe sends requests that imitate attacks (missing, malformed, forged, expired and low-privilege credentials, header and path tricks, bursts of requests). Run it only against systems you own or have written permission to test.

- Start on local or non-production environments. Production runs refuse mutating methods and cap the request rate, and `--burst-size` is reduced there.
- Credentials come from environment variables and are redacted from every report.
- Reports can contain masked fragments of sensitive data that an API leaked in an error body. Store and share them like any other security finding.
- Findings are evidence for your own team to fix. Report vulnerabilities you find in other people's software through their disclosure process.
- The guard flags are speed bumps against accidents, not an authorisation control.
