authprobe 0.12.2

Paste this folder anywhere in your repository (e.g. tools/authprobe/) and run from the repository root:

  node tools/authprobe/authprobe.mjs --list
  API_TOKEN=... node tools/authprobe/authprobe.mjs --base-url http://localhost:8080 --token-env API_TOKEN --i-have-authorization

Requires Node.js 20+. No install step. Apache-2.0 (LICENSE, NOTICE).
