# VoltEdge REE

Powering Future REEs. Independent AI-assisted Philippine electrical engineering board exam review platform, free during beta.

## Independent operation

The deployed website does not use a personal ChatGPT account, ChatGPT Plus, browser session, or conversation history. The production application uses Vercel for hosting and server functions, Supabase for account/data services, and independently configured Groq, Gemini and OpenRouter API credentials. A ChatGPT subscription ending does not change these runtime dependencies. Each external service remains subject to its own availability, quota, credentials and terms.

Keep all provider secrets in server-side Vercel environment variables. Never commit secret values or expose service-role keys in HTML. Existing solver configuration references GROQ_API_KEY, GEMINI_API_KEY, OPENROUTER_API_KEY, optional GEMINI_MODEL, SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL), and Supabase keys. Review current source and deployment settings before changing them; do not rotate working keys merely because a ChatGPT subscription expires.

OpenAI API is implemented as an optional second fallback for detailed text solving, disabled by default. It does not participate in image extraction or quick-answer batches and is not an independent second opinion on successful AI answers. To opt in, configure server-side ENABLE_OPENAI=true and OPENAI_API_KEY in Vercel, with optional OPENAI_MODEL (default gpt-4.1-mini). Billing is separate from ChatGPT Plus. Keep disabled until account-level API abuse protection and spending controls have been reviewed; no hard spending cap is implemented by this integration. Missing credentials disable the provider; HTTP errors and timeouts use existing fallback handling. Redeploy after changing environment variables. Verify with a test deployment and mocked/live provider-failure tests before enabling for public beta. Never automate a personal ChatGPT browser session for website users.

## Maintenance

Production: https://voltedge-ree.vercel.app/ . Main branch is the deployment source. Check Vercel deployment status after each commit; test before claiming a release works. Keep backups of code and authorized database data; never commit private student data or API secrets. Preserve current account and scanning safeguards, the free beta policy, and the existing UI branding.

## Accuracy and development roadmap

1. Expand independently tested engineering calculation modules; verify formulas, units, conditions and rounding. Existing modules cover limited problem families, not the entire REE syllabus.
2. Build a curated knowledge bank from authorized materials, with private provenance and code-edition metadata. Do not promote AI guesses to shared verified knowledge. No review-center names in public UI or solver content.
3. Preserve exact scanned questions and choices; flag unreadable images and missing data. Never force a choice or invent a table value. Quick and detailed answers should agree. Unverified results must not be represented as independently verified.
4. Improve routing and provider-specific quota/cooldown handling without discarding completed results. Keep optional paid providers off until explicitly configured and budgeted.
5. Enforce account-level scan quotas and access controls server-side; target 10 scans/day during beta. Audit actual enforcement before claiming it works.
6. Build durable per-user mistake history, adaptive review and readiness estimates. Keep Daily 10 and Recap Quiz separate. Preserve student data and active quiz progress across updates. Do not claim readiness estimates are official exam predictions.
7. Maintain SEO metadata and sitemap; Google Search Console ownership verification requires the site owner. Indexing is not guaranteed.

## Release checks

Test account login, scans (including unclear photos and diagram-dependent questions), quick/detailed consistency, original answer choices, supported calculations, rate-limit fallback, save/reload, mobile layout, and quiz progress. Regression examples: 100 cd lamp 2 m above center of a 3 m square horizontal table gives corner illuminance 0.749776 fc; 100 kVA transformer at 75% load, 98% maximum efficiency and unity PF gives iron loss 765.306 W. Verify inputs and assumptions before applying these examples. Test all changes on representative variants and cases with no matching option. Do not claim guaranteed AI correctness.

This document records maintenance policy and planned work; it does not certify that pending features or live deployment tests are complete.

### Owner Scan V3 reader fallback

The V3 Owner preview orders photo readers as Gemini → Groq → OpenRouter, skipping
providers without a key. For text-only requests it starts with Groq. Requests are
sequential and remain subject to the existing AI request budget. If available
readers disagree on a number or unit in a re-read, the item is held for review.

Set optional sensitive Preview variables only on the `scan-v3` branch:
- `V3_GEMINI_FREE_API_KEY`: key from a confirmed unbilled Gemini API project.
- `V3_GROQ_FREE_API_KEY`: key from a confirmed Groq Free organization.

OpenRouter uses `openrouter/free` only. The optional keys must stay unset until
their account billing tier is verified. Alternatively, explicitly enable an
existing project key with `VE_OWNER_GEMINI_FREE_CONFIRMED=true` or
`VE_OWNER_GROQ_FREE_CONFIRMED=true`, scoped to Preview and the `scan-v3` branch.
Only set these flags for the confirmed unbilled account/project. Reconfirm before
changing a key or upgrading the provider account. These settings are evidence
of an owner/operator check; they do not enforce a provider's billing plan.
Use an authorized test image, and inspect Copy diagnostics for reader attempts
and whether the original question produced a Python plan. A successful reader
or solve response is not proof of Python execution or answer accuracy.
