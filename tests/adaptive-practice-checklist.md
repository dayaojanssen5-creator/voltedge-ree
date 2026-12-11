# Adaptive practice regression checks

Run the following checks using two isolated test accounts and a tagged question bank. Use distinct, original question identities and verified EASY / MEDIUM / HARD tags.

- A new account receives only introductory items; when enough eligible questions exist, exactly 40 solving and 10 theory are selected.
- Three consecutive distinct correct answers in the same subject, topic and current tier advance one tier for subsequent sets only.
- Repeating the same prompt or original question does not advance the streak.
- One wrong answer clears the correct run; two consecutive wrong answers lower one tier (minimum introductory).
- Other subjects/topics do not share progression. Old unordered history contributes to review weighting only.
- Existing active deck IDs and saved answers stay unchanged; sign out/in and verify new answers and tier selection persist through daily_answers.
- Shortages remain visible; no duplicate or above-tier questions are used to fill the quota.
- Mock Exam remains protected, independent and unchanged; solutions only appear after submitting.
- Verify no additional AI API requests, no visible difficulty labels, and no changes to completed-set analytics.

Current limitations: the shared regular bank must be populated with verified tagged questions; old untagged items default to introductory. Existing mock pilot has 15 questions in its protected bank. Full subject exam expansion requires a reviewed question bank and server-side exam changes.
