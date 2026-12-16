# V3 five-batch release gate

This coordinated patch targets all five workstreams, not completion of all live checks. Only scan-v3 is changed. Quiz, Vault development and Main remain independent.

1. Calculation: previous Python consolidation passed CI; fix stale 60/36 registry expectations, add bounded reverse solving for RLC, ellipse and hydrostatics, validate ellipse domain and show unit-aware substitutions. Further broad formula coverage pending.
2. Interpretation/OCR: source-bound forward and reverse routes, preserve gauge/absolute and semiaxis qualifiers, split complete A-D suffix instead of first A. Real multi-image OCR, provider interpretation and incomplete response recovery still need live evidence.
3. Performance: request-local role lookup reuse, concurrent read-only catalog reads. No quotas or providers changed. Measure latency before tuning timeouts. No live speed claim.
4. Testing: offline 60-case targeted numerical holdout (20 per subject, six templates), old tests, safety and OCR regression. Not equivalent to 60 diverse real board-style live scans; require fresh broad mixed tests >=18/20 each, repeated, no forced choice, no false verification. Test actual mobile/PC and multiple image items, role denial before provider calls, and owner-only preview. Check real provider quota, OCR and solution p50/p95; record pass/fail and system/valid review/wrong/false review categories separately.
5. Release: do not merge or promote. Review code and benchmark evidence; only enter To Implement in Main when all gates pass. No removal of unproven unused code. No separate per-feature push.
