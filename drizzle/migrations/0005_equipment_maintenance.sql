CREATE TABLE public.equipment_maintenance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  equipment_id uuid NOT NULL REFERENCES public.equipments(id) ON DELETE CASCADE,
  return_item_id uuid REFERENCES public.return_items(id) ON DELETE SET NULL,
  qty numeric NOT NULL DEFAULT 1 CHECK (qty > 0),
  reason text,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','concluida')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipment_maintenance TO authenticated;
GRANT ALL ON public.equipment_maintenance TO service_role;
ALTER TABLE public.equipment_maintenance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own maintenance" ON public.equipment_maintenance FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE INDEX equipment_maintenance_open_idx ON public.equipment_maintenance(equipment_id) WHERE status = 'aberta';

CREATE OR REPLACE FUNCTION public.return_item_to_maintenance() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.equipment_id IS NOT NULL AND NEW.condition IN ('avaria_leve','avaria_grave') AND NEW.qty_returned > 0 THEN
    INSERT INTO public.equipment_maintenance(user_id, equipment_id, return_item_id, qty, reason)
    SELECT r.user_id, NEW.equipment_id, NEW.id, NEW.qty_returned,
           COALESCE(NULLIF(NEW.damage_description,''), 'Avaria na devolução')
    FROM public.returns r WHERE r.id = NEW.return_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER return_item_to_maintenance AFTER INSERT ON public.return_items
  FOR EACH ROW EXECUTE FUNCTION public.return_item_to_maintenance();

CREATE OR REPLACE FUNCTION public.equipment_reserved_qty(
  _equipment_id uuid, _start date, _end date, _exclude_contract uuid DEFAULT NULL
) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((
    SELECT SUM(ci.qty) FROM public.contract_items ci
    JOIN public.contracts c ON c.id = ci.contract_id
    WHERE ci.equipment_id = _equipment_id AND c.status = 'ativo' AND c.deleted_at IS NULL
      AND (_exclude_contract IS NULL OR c.id <> _exclude_contract)
      AND (c.start_date IS NULL OR c.end_date IS NULL
        OR (c.start_date <= COALESCE(_end, c.end_date) AND c.end_date >= COALESCE(_start, c.start_date)))
  ),0) + COALESCE((
    SELECT SUM(m.qty) FROM public.equipment_maintenance m
    WHERE m.equipment_id = _equipment_id AND m.status = 'aberta'
  ),0);
$$;