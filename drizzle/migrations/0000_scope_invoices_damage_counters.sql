DROP POLICY IF EXISTS "auth users manage invoices" ON public.invoices;
CREATE POLICY "owners manage invoices" ON public.invoices FOR ALL TO authenticated
USING (created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.contracts c WHERE c.id = invoices.contract_id AND c.user_id = auth.uid()))
WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "auth users manage damage charges" ON public.damage_charges;
CREATE POLICY "owners manage damage charges" ON public.damage_charges FOR ALL TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.contracts c WHERE c.id = damage_charges.contract_id AND c.user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.returns r WHERE r.id = damage_charges.return_id AND r.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.contracts c WHERE c.id = damage_charges.contract_id AND c.user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.returns r WHERE r.id = damage_charges.return_id AND r.user_id = auth.uid())
);

DROP POLICY IF EXISTS "auth read counters" ON public.doc_counters;
DROP POLICY IF EXISTS "auth write counters" ON public.doc_counters;
REVOKE ALL ON public.doc_counters FROM anon, authenticated;
GRANT ALL ON public.doc_counters TO service_role;