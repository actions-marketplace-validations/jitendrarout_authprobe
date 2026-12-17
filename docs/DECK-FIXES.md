# Scenario deck: corrections and additions

## Corrections to existing slides
1. **Slide 8 (token claims):** claim-tampering scenarios must be run with a validly signed token issued by your identity provider, with only the named claim changed in a token you can legitimately obtain (for example a token minted for a test client). A token with edited claims and the original signature is expected to fail signature validation, so it tests the signature check, not the claim check. State this in the slide.
2. **Lowercase `bearer`:** the scheme name is case-insensitive (RFC 9110), so `bearer <valid token>` is ACCEPTED. The expected result is 2xx, and a 401 there is a compatibility note, not a pass.
3. **Undefined terms:** define LWC, `@AppIdAllowList`, `@ValidRoles` and `@UnAuthenticated` on first use, or replace them with the generic idea (client allow-list, role check, public endpoint).
4. **Expect column:** add the Expect column (401, 403, 401/403, 2xx) to the Group 2 and Group 3 tables, as in Group 1.

## Slides to add
- Introduction: what the tool does and what it does not test.
- How to run: copy `authprobe.mjs` to the repo root, then `node authprobe.mjs --base-url ... --token-url ... --i-have-authorization`.
- Verdict rules: 401 or 403 = pass, 400 or 422 = error (the auth layer was not reached), 2xx on an auth probe = critical gap, 404/405/410 = skip.
- Outputs: HTML, JSON, SARIF, Markdown; where the report is written.
- Production guard: no mutating methods, rate cap, reduced burst size.
- Deep suite and the sensitive-information detector (LEAK-002).
- Sample results from the ten sample apps, with the note that the samples are our own.
- Limitations.
