
-- Stock quantity on equipment
ALTER TABLE public.equipments ADD COLUMN IF NOT EXISTS stock_quantity integer NOT NULL DEFAULT 1;

-- Contract items (snapshotted from quote items at generation time, used for reservations)
CREATE TABLE IF NOT EXISTS public.contract_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  equipment_id uuid REFERENCES public.equipments(id) ON DELETE SET NULL,
  equipment_snapshot jsonb,
  period text,
  qty numeric(12,2) NOT NULL DEFAULT 1,
  unit_price numeric(12,2) NOT NULL DEFAULT 0,
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contract_items TO authenticated;
GRANT ALL ON public.contract_items TO service_role;

ALTER TABLE public.contract_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owners manage contract_items" ON public.contract_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.contracts c WHERE c.id = contract_items.contract_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.contracts c WHERE c.id = contract_items.contract_id AND c.user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_contract_items_contract ON public.contract_items(contract_id);
CREATE INDEX IF NOT EXISTS idx_contract_items_equipment ON public.contract_items(equipment_id);

-- Function: reserved quantity for a given equipment within a date window, by active contracts
CREATE OR REPLACE FUNCTION public.equipment_reserved_qty(
  _equipment_id uuid,
  _start date,
  _end date,
  _exclude_contract uuid DEFAULT NULL
) RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(ci.qty), 0)
  FROM public.contract_items ci
  JOIN public.contracts c ON c.id = ci.contract_id
  WHERE ci.equipment_id = _equipment_id
    AND c.status = 'ativo'
    AND c.deleted_at IS NULL
    AND (_exclude_contract IS NULL OR c.id <> _exclude_contract)
    AND (
      c.start_date IS NULL OR c.end_date IS NULL
      OR (c.start_date <= COALESCE(_end, c.end_date) AND c.end_date >= COALESCE(_start, c.start_date))
    );
$$;
