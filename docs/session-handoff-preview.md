# Session handoff preview — staging only
Base: c93afdf840a5fbe3a37ec086f4ca183b74a5d179. No live database change or production promotion.
The free app-level mechanism uses the signed Supabase session_id and a private latest-login pointer.
The new device claims its actual session on login/startup. Older sessions cannot reclaim the pointer.
The profile and vault history policies/trigger and Mock Exam RPC check the pointer; Mock Exam deadline and grading remain server-owned.
The browser checks on focus/visibility/online, not in a background interval. A replaced device signs out locally, not globally.
Regular Quiz and Mock Exam unsynced caches are scoped to the login session to prevent old browser caches overriding cloud data. Previously acknowledged cloud saves remain on the account.
Legacy browser-only unsynced data is intentionally not imported automatically; migration needs a review/backup strategy before release.
This patch is not full sitewide enforcement: audit every protected RPC/API (including recap, VaultLabs, scan, role and analytics endpoints), and finish error handling and race-condition regression before production. Network outages can leave unsaved local answers that do not transfer to the other device. An offline device cannot instantly know it was replaced.
## Required staging tests
- Two accounts, two devices: sign in A on phone, save answer, sign in same A on laptop, resume same deck/options/answer/deadline, old phone mutation rejected.
- Re-login old device, newest session wins; logout newer device, stale token must not reactivate; refresh retains session identity.
- Distinct accounts isolated; original role checks and attempt locks still apply.
- Login, OTP, password recovery, auth restore, logout, network loss, rapid saves, stale pending changes, timed expiry, duplicate submit, completed review.
- Confirm no extra polling/network activity; measure profile save latency and database lock contention.
- Verify all RLS policies/grants, server-side entry points and migration rollback in staging. Do not apply SQL to production until these pass.
