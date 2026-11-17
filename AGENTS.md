# Architecture rules

- CRM pipeline and agenda share `src/lib/crmFlow.ts` for stage normalization and local-date rules, so legacy leads and overdue indicators remain consistent.
- CRM contact insertion updates the lead through an invoker-rights database trigger in the same transaction; a required result prevents partial contact completion.
- CRM stage changes use existing lead ownership policies; do not infer store membership from the freely editable lead unit.