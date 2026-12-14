# Scan V3 — Owner-only preview runbook

Status: source-code preparation only. Do not merge into main, promote a deployment, enable a paid plan, or change V1/V2 as part of this procedure.

## Offline checks
Use Python 3 with the pinned requirements.txt (SymPy 1.14.0) and Node 18 or later. From the repository root:
```sh
python -m unittest discover -s tests -p 'test*.py'
node --test tests/scan-v3.test.mjs tests/method-proposals.test.mjs tests/python-v3-bridge.test.mjs tests/python-v3-evidence.test.mjs tests/scan-consent.test.mjs tests/scan-v3-preview.test.mjs
```
The existing file tests/test-python-v3.py also matches Python discovery. Tests use synthetic questions, test credentials and local/mocked requests only. Do not put real credentials or user uploads into the repository or test artifacts.

## Before any authorized preview enablement
- Confirm the exact Git SHA, Vercel project and preview deployment are from scan-v3. Do not alter production environment variables or aliases.
- Configure V3_PREVIEW_ENABLED=true only in the scan-v3 Preview environment, and only after explicit owner approval. Leave it unset or false elsewhere.
- Create a unique high-entropy V3_PYTHON_SECRET of at least 32 characters in the same preview environment. Never expose it to client code, logs, Git or chat.
- Confirm Vercel provides VERCEL_ENV=preview, VERCEL_GIT_COMMIT_REF=scan-v3, and VERCEL_URL for the exact deployment.
- Verify the existing authenticated Owner role and purpose-specific Scan permission. Beta/Regular must not have V3 access. Never use a real user's uploaded material for QA.
- Confirm the OpenRouter free-only route is available and has no paid fallback, and that provider data-use terms and free quotas are acceptable. V3 currently restricts both extraction and solving to openrouter/free. If the route cannot process a photo, fails, or reaches quota, stop; do not switch to paid providers.
- Confirm the Python function contains the shared Vault and its formula guides, not the private Method Bank. The signed request must remain on the same Vercel deployment. If Deployment Protection blocks the server-to-server call, stop and review supported free-tier access controls; do not make a private deployment public just to bypass the problem.
- No automatic method learning from user uploads. No shared Vault writing. Save personal worked guides only via a separate user action.

## Owner test
Open the approved preview URL with ?scan=v3, sign in as Owner, and use a synthetic photo. This flag opts in to the experimental photo extraction/batch path; it does not authorize access on its own. Typed solving is intentionally disabled in this mode. Check missing consent, Beta/Regular denial, disabled flag, no paid fallback, signed Python call, Vault metadata, timing, and review flags. A 200 response with a Python-unavailable status is not a successful Python integration test.
Measure detection, first-attempt correctness (including missing and unresolved answers), verified computation coverage, per-question latency and provider requests on two fresh independent 60-question sets. Do not score retries as first attempts. Do not release until these measures, account isolation, consent enforcement, retention and provider privacy have been reviewed.

## Stop / rollback
Unset V3_PREVIEW_ENABLED or set it to false in the branch-specific preview environment, then apply only the approved preview redeployment if necessary. Do not promote to production or alter main. No live accuracy or free-quota claim can be made from offline regression tests alone.
