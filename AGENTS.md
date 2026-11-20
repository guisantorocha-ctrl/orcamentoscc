# Architecture rules

- CRM pipeline and agenda share `src/lib/crmFlow.ts` for stage normalization and local-date rules, so legacy leads and overdue indicators remain consistent.
- CRM contact insertion updates the lead through an invoker-rights database trigger in the same transaction; a required result prevents partial contact completion.
- CRM stage changes use existing lead ownership policies; do not infer store membership from the freely editable lead unit.
- CRM AI prospecting searches Places (New) only from authenticated edge requests, caches bounded results per user, and scores only supplied companies against the real catalog, so discovery never fabricates leads.
- CRM AI analysis streams NDJSON with explicit cancellation and no automatic retries; provider access denials persist per user, preventing repeated blocked calls after reload.
- Google place IDs identify imported CRM leads uniquely per owner; AI ratings are advisory and are saved only after an explicit user action, preventing duplicate discovery and unintended stage changes.
- All-segment discovery makes at most six sequential Places searches, interleaves results before deduplication and caps analysis at twenty companies, keeping each segment represented without unbounded fan-out.