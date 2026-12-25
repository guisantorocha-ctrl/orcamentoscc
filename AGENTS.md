# Architecture rules

- Commercial reports aggregate in security-invoker RPCs with explicit role checks and owner scope; received totals use Brasília payment dates, contracted totals use issuance dates, and recovery/export share one paginated query, so row caps and UI permissions never corrupt totals or expose other stores.

- Invoice collection uses `storeDocuments` and the saved invoice amount with tenant payment preferences; paid/canceled invoices never expose collection actions, and printing/sharing never marks an invoice paid. Legal company details are added to unsigned contract prints only.
- Link-signed contract prints and their WhatsApp summaries use only the accepted snapshot, including store, items, clauses and promissory text; unavailable snapshots block output instead of falling back to live data. New contracts copy the store's configurable clauses and promissory template into an immutable terms snapshot, and unsigned prints share the same resolver as signing to prevent clause drift.

- Store configuration uses owner-scoped `store_settings` JSON profiles and section-specific patches through `useStoreConfiguration`; invalidate the catalog settings cache after saving so legacy appearance edits cannot overwrite operational settings. Payment preferences are tenant receipts, never platform subscription payment settings.

- CRM pipeline and agenda share `src/lib/crmFlow.ts` for stage normalization and local-date rules, so legacy leads and overdue indicators remain consistent.
- CRM contact insertion updates the lead through an invoker-rights database trigger in the same transaction; a required result prevents partial contact completion.
- CRM stage changes use existing lead ownership policies; do not infer store membership from the freely editable lead unit.
- CRM AI prospecting searches Places (New) only from authenticated edge requests, caches bounded results per user, and scores only supplied companies against the real catalog, so discovery never fabricates leads.
- CRM AI analysis streams NDJSON with explicit cancellation and no automatic retries; provider access denials persist per user, preventing repeated blocked calls after reload.
- Google place IDs identify imported CRM leads uniquely per owner; AI ratings are advisory and are saved only after an explicit user action, preventing duplicate discovery and unintended stage changes.
- All-segment discovery makes at most six sequential Places searches, interleaves results before deduplication and caps analysis at twenty companies, keeping each segment represented without unbounded fan-out.
- SaaS tenancy: organizations + organization_members (one org per user); rows stay owned by user_id and only equipments and admin overrides widen to the org via security-definer `same_org()`, preserving per-login store privacy inside a company.
- Subscription status, trial and paid-until change only through security-definer RPCs (platform admins confirm Pix payments), so tenants cannot grant themselves access; access rules live in `src/lib/subscription.ts` with tests.
- Client contract signing uses a single-use 7-day link served only by the `contract-sign` edge function from a frozen, hashed contract snapshot; completion runs in a service-only DB function and link-signed evidence is immutable, so clients never touch tables directly and signed terms cannot drift.
- Dashboard sector navigation shares one entry list for desktop hover/click menus and mobile accordions; scope shared motion IDs with LayoutGroup and respect reduced motion, preserving visibility checks and preventing animation collisions.
- Driver routes are computed client-side (nearest-neighbour + 2-opt on contract work coordinates, `src/lib/routeOptimizer.ts`) and opened in Google Maps links split into ≤10-stop legs, avoiding paid routing APIs.
- Renewals, returns and equipment exchanges run through invoker-rights RPCs with frozen contract prices; late charges, partial balances, asset allocation and maintenance orders change atomically, preventing duplicate invoices or orphaned machine status.
- Driver logistics: pickup/delivery orders store a snapshot of client, site and items so the `motorista` role never needs contract, client or invoice access; drivers only change orders through security-definer RPCs scoped to `driver_id = auth.uid()`, and driver-only accounts are redirected to `/motorista` by RoleGuard.

- Rental tolerance is frozen by an invoker-rights INSERT trigger on contracts (including quote conversion); null timing retains legacy daily billing, and renewals/exchanges preserve the frozen reference. Timed return RPCs validate the civil Brasília timestamp and recalculate charges atomically.
- Timing wording lives in `_shared/rentalTiming.ts` and travels in signature snapshots; signed output never reads live timing.
- Rental late-charge previews use decimal.js half-up rounding to match PostgreSQL numeric charges, including discounted half-cent amounts. Other rental settings remain optional suggestions, never automatic charges.

- Logistics suggestions use one-way straight-line depot–work distance plus configured base fees, remain editable, and never mutate issued documents. Pickup requirements are frozen by an INSERT/UPDATE trigger and enforced in driver RPCs without giving drivers store-settings access.
