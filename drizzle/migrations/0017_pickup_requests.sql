CREATE TABLE public.pickup_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  number text NOT NULL,
  kind text NOT NULL DEFAULT 'retirada' CHECK (kind IN ('retirada','entrega')),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE SET NULL,
  contract_number text,
  client_name text,
  work_name text,
  work_address text,
  work_lat numeric,
  work_lng numeric,
  site_contact text,
  site_phone text,
  scheduled_date date NOT NULL DEFAULT current_date,
  time_window text,
  instructions text,
  driver_id uuid,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','em_rota','concluida','cancelada')),
  checkin_at timestamptz, checkin_lat numeric, checkin_lng numeric,
  completed_at timestamptz, complete_lat numeric, complete_lng numeric,
  receiver_name text, receiver_doc text, signature_data text,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  driver_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pickup_requests TO authenticated;
GRANT ALL ON public.pickup_requests TO service_role;
ALTER TABLE public.pickup_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX pickup_requests_user_idx ON public.pickup_requests(user_id, scheduled_date DESC);
CREATE INDEX pickup_requests_driver_idx ON public.pickup_requests(driver_id, scheduled_date);
CREATE INDEX pickup_requests_contract_idx ON public.pickup_requests(contract_id);
CREATE POLICY pickup_select ON public.pickup_requests FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR driver_id = (select auth.uid()) OR ((select public.has_role((select auth.uid()),'admin')) AND public.same_org(user_id)));
CREATE POLICY pickup_insert ON public.pickup_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND (driver_id IS NULL OR public.same_org(driver_id)));
CREATE POLICY pickup_update ON public.pickup_requests FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) OR ((select public.has_role((select auth.uid()),'admin')) AND public.same_org(user_id)))
  WITH CHECK (driver_id IS NULL OR public.same_org(driver_id));
CREATE POLICY pickup_delete ON public.pickup_requests FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
CREATE TRIGGER pickup_requests_updated BEFORE UPDATE ON public.pickup_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.pickup_request_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.pickup_requests(id) ON DELETE CASCADE,
  contract_item_id uuid REFERENCES public.contract_items(id) ON DELETE SET NULL,
  equipment_name text NOT NULL,
  asset_codes text,
  qty_planned numeric NOT NULL DEFAULT 1,
  qty_done numeric,
  condition text CHECK (condition IS NULL OR condition IN ('ok','avaria_leve','avaria_grave','extraviado')),
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pickup_request_items TO authenticated;
GRANT ALL ON public.pickup_request_items TO service_role;
ALTER TABLE public.pickup_request_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX pickup_items_request_idx ON public.pickup_request_items(request_id);
CREATE INDEX pickup_items_contract_item_idx ON public.pickup_request_items(contract_item_id);
CREATE POLICY pickup_items_select ON public.pickup_request_items FOR SELECT TO authenticated
  USING (request_id IN (SELECT id FROM public.pickup_requests));
CREATE POLICY pickup_items_insert ON public.pickup_request_items FOR INSERT TO authenticated
  WITH CHECK (request_id IN (SELECT id FROM public.pickup_requests WHERE user_id = (select auth.uid())));
CREATE POLICY pickup_items_update ON public.pickup_request_items FOR UPDATE TO authenticated
  USING (request_id IN (SELECT id FROM public.pickup_requests WHERE user_id = (select auth.uid())));
CREATE POLICY pickup_items_delete ON public.pickup_request_items FOR DELETE TO authenticated
  USING (request_id IN (SELECT id FROM public.pickup_requests WHERE user_id = (select auth.uid())));

-- Drivers in the same company, for assignment
CREATE OR REPLACE FUNCTION public.list_org_drivers() RETURNS TABLE(id uuid, email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.email::text FROM auth.users u
  JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'motorista'
  WHERE public.same_org(u.id) ORDER BY u.email;
$$;
REVOKE EXECUTE ON FUNCTION public.list_org_drivers() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_org_drivers() TO authenticated, service_role;

-- Driver actions: only on orders assigned to them
CREATE OR REPLACE FUNCTION public.driver_checkin(_id uuid, _lat numeric, _lng numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.pickup_requests SET status='em_rota', checkin_at=coalesce(checkin_at, now()), checkin_lat=_lat, checkin_lng=_lng
  WHERE id=_id AND driver_id=auth.uid() AND status IN ('pendente','em_rota');
  IF NOT FOUND THEN RAISE EXCEPTION 'Ordem não disponível para este motorista'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.driver_checkin(uuid,numeric,numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.driver_checkin(uuid,numeric,numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.driver_complete_pickup(_id uuid, _lat numeric, _lng numeric, _receiver text, _doc text, _signature text, _photos jsonb, _notes text, _items jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE x jsonb;
BEGIN
  IF coalesce(trim(_receiver),'')='' OR coalesce(_signature,'')='' THEN RAISE EXCEPTION 'Nome e assinatura do responsável são obrigatórios'; END IF;
  UPDATE public.pickup_requests SET status='concluida', completed_at=now(), complete_lat=_lat, complete_lng=_lng,
    checkin_at=coalesce(checkin_at, now()), receiver_name=_receiver, receiver_doc=_doc, signature_data=_signature,
    photos=coalesce(_photos,'[]'::jsonb), driver_notes=_notes
  WHERE id=_id AND driver_id=auth.uid() AND status IN ('pendente','em_rota');
  IF NOT FOUND THEN RAISE EXCEPTION 'Ordem não disponível para este motorista'; END IF;
  FOR x IN SELECT * FROM jsonb_array_elements(coalesce(_items,'[]'::jsonb)) LOOP
    UPDATE public.pickup_request_items SET qty_done=greatest(0,(x->>'qty_done')::numeric), condition=nullif(x->>'condition',''), notes=nullif(x->>'notes','')
    WHERE id=(x->>'id')::uuid AND request_id=_id;
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.driver_complete_pickup(uuid,numeric,numeric,text,text,text,jsonb,text,jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.driver_complete_pickup(uuid,numeric,numeric,text,text,text,jsonb,text,jsonb) TO authenticated;

-- Photos: folder = request id
CREATE POLICY pickup_photos_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id='pickup-photos' AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.pickup_requests));
CREATE POLICY pickup_photos_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='pickup-photos' AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.pickup_requests WHERE driver_id=(select auth.uid()) OR user_id=(select auth.uid())));