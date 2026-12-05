CREATE TABLE public.equipment_assets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), equipment_id uuid NOT NULL REFERENCES public.equipments(id), user_id uuid NOT NULL DEFAULT auth.uid(), asset_code text NOT NULL, serial_number text, status text NOT NULL DEFAULT 'disponivel' CHECK(status IN ('disponivel','manutencao','baixado')), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,asset_code));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.equipment_assets TO authenticated; GRANT ALL ON public.equipment_assets TO service_role;
ALTER TABLE public.equipment_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY assets_access ON public.equipment_assets FOR ALL TO authenticated USING(public.same_org(user_id)) WITH CHECK(public.same_org(user_id) AND EXISTS(SELECT 1 FROM public.equipments e WHERE e.id=equipment_id AND public.same_org(e.user_id)));
CREATE INDEX assets_equipment_idx ON public.equipment_assets(equipment_id);
CREATE TABLE public.contract_asset_allocations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contract_item_id uuid NOT NULL REFERENCES public.contract_items(id), asset_id uuid NOT NULL REFERENCES public.equipment_assets(id), returned_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.contract_asset_allocations TO authenticated; GRANT ALL ON public.contract_asset_allocations TO service_role;
ALTER TABLE public.contract_asset_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY allocations_access ON public.contract_asset_allocations FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM public.contract_items i JOIN public.contracts c ON c.id=i.contract_id WHERE i.id=contract_item_id AND c.user_id=(select auth.uid()))) WITH CHECK(EXISTS(SELECT 1 FROM public.contract_items i JOIN public.contracts c ON c.id=i.contract_id JOIN public.equipment_assets a ON a.equipment_id=i.equipment_id WHERE i.id=contract_item_id AND a.id=asset_id AND c.user_id=(select auth.uid()) AND public.same_org(a.user_id)));
CREATE INDEX allocations_item_idx ON public.contract_asset_allocations(contract_item_id);
CREATE UNIQUE INDEX allocations_active_asset_idx ON public.contract_asset_allocations(asset_id) WHERE returned_at IS NULL;
CREATE TABLE public.contract_operations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contract_id uuid NOT NULL REFERENCES public.contracts(id), user_id uuid NOT NULL DEFAULT auth.uid(), kind text NOT NULL CHECK(kind IN ('renovacao','troca')), details jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT ON public.contract_operations TO authenticated; GRANT ALL ON public.contract_operations TO service_role;
ALTER TABLE public.contract_operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_read ON public.contract_operations FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY operations_insert ON public.contract_operations FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND EXISTS(SELECT 1 FROM public.contracts c WHERE c.id=contract_id AND c.user_id=(select auth.uid())));
CREATE INDEX operations_contract_idx ON public.contract_operations(contract_id);
CREATE INDEX operations_user_idx ON public.contract_operations(user_id,created_at DESC);
ALTER TABLE public.returns ADD COLUMN late_days integer NOT NULL DEFAULT 0, ADD COLUMN late_total numeric NOT NULL DEFAULT 0, ADD COLUMN late_invoice_id uuid REFERENCES public.invoices(id);
CREATE INDEX returns_invoice_idx ON public.returns(late_invoice_id);
ALTER TABLE public.equipment_maintenance ADD COLUMN asset_id uuid REFERENCES public.equipment_assets(id);
CREATE INDEX maintenance_asset_idx ON public.equipment_maintenance(asset_id);
CREATE OR REPLACE FUNCTION public.rental_period_days(_period text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE _period WHEN 'daily' THEN 1 WHEN 'weekly' THEN 7 WHEN 'biweekly' THEN 15 ELSE 30 END $$;
CREATE OR REPLACE FUNCTION public.validate_asset_allocation() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE _i public.contract_items; _c public.contracts; _a public.equipment_assets; _used numeric;
BEGIN
IF TG_OP='UPDATE' THEN IF NEW.asset_id<>OLD.asset_id OR NEW.contract_item_id<>OLD.contract_item_id OR OLD.returned_at IS NOT NULL THEN RAISE EXCEPTION 'Vínculo de patrimônio imutável'; END IF; RETURN NEW; END IF;
SELECT * INTO _i FROM public.contract_items WHERE id=NEW.contract_item_id; SELECT * INTO _c FROM public.contracts WHERE id=_i.contract_id FOR UPDATE;
SELECT * INTO _a FROM public.equipment_assets WHERE id=NEW.asset_id FOR UPDATE;
IF _c.user_id IS DISTINCT FROM auth.uid() OR _c.status<>'ativo' OR _a.equipment_id IS DISTINCT FROM _i.equipment_id OR _a.status<>'disponivel' OR _i.period='venda' THEN RAISE EXCEPTION 'Patrimônio indisponível para este contrato'; END IF;
SELECT coalesce(sum(ri.qty_returned),0) INTO _used FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=_i.id AND r.status<>'cancelada';
IF (SELECT count(*) FROM public.contract_asset_allocations WHERE contract_item_id=_i.id AND returned_at IS NULL)>=_i.qty-_used THEN RAISE EXCEPTION 'Quantidade de patrimônios excede o saldo do item'; END IF;
RETURN NEW; END $$;
CREATE TRIGGER validate_asset_allocation BEFORE INSERT OR UPDATE ON public.contract_asset_allocations FOR EACH ROW EXECUTE FUNCTION public.validate_asset_allocation();
CREATE OR REPLACE FUNCTION public.renew_rental_contract(_contract uuid,_expected_end date,_period text,_invoice boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE c public.contracts; _end date; _amount numeric; _inv uuid;
BEGIN
SELECT * INTO c FROM public.contracts WHERE id=_contract AND user_id=auth.uid() AND deleted_at IS NULL FOR UPDATE;
IF c.id IS NULL OR c.status<>'ativo' OR c.end_date IS NULL OR c.end_date IS DISTINCT FROM _expected_end THEN RAISE EXCEPTION 'Contrato indisponível ou já renovado; atualize a tela'; END IF;
IF _period NOT IN ('daily','weekly','biweekly','monthly') THEN RAISE EXCEPTION 'Período inválido'; END IF;
_end:=c.end_date+public.rental_period_days(_period);
SELECT coalesce(sum(round((coalesce(nullif(i.equipment_snapshot->'prices'->>_period,''),'0')::numeric)*(i.qty-coalesce((SELECT sum(ri.qty_returned) FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=i.id AND r.status<>'cancelada'),0))*greatest(0,1-i.discount_percent/100),2)),0) INTO _amount FROM public.contract_items i WHERE i.contract_id=c.id AND i.period<>'venda';
IF _amount<=0 THEN RAISE EXCEPTION 'Não há itens pendentes com preço para este período'; END IF;
IF _invoice THEN INSERT INTO public.invoices(invoice_number,contract_id,client_id,client_snapshot,description,amount,due_date,period_start,period_end,created_by) VALUES(public.next_doc_number('FAT'),c.id,c.client_id,c.client_snapshot,'Renovação — contrato '||c.number,_amount,c.end_date+1,c.end_date+1,_end,auth.uid()) RETURNING id INTO _inv; END IF;
INSERT INTO public.contract_operations(contract_id,kind,details) VALUES(c.id,'renovacao',jsonb_build_object('period_start',c.end_date+1,'period_end',_end,'period',_period,'amount',_amount,'invoice_id',_inv));
UPDATE public.contracts SET end_date=_end,billing_period=_period,renewal_count=renewal_count+1 WHERE id=c.id;
RETURN jsonb_build_object('periodStart',c.end_date+1,'periodEnd',_end,'rentalAmount',_amount,'invoiceId',_inv);
END $$;
CREATE OR REPLACE FUNCTION public.register_rental_return(_id uuid,_contract uuid,_date date,_responsible text,_observations text,_items jsonb,_charge boolean DEFAULT false,_invoice uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE c public.contracts; i public.contract_items; x jsonb; _qty numeric; _remaining numeric; _late numeric:=0; _damage numeric:=0; _days integer; _rate numeric; _inv uuid; _asset uuid; _allocated integer; _chosen integer;
BEGIN
SELECT * INTO c FROM public.contracts WHERE id=_contract AND user_id=auth.uid() AND deleted_at IS NULL FOR UPDATE;
IF EXISTS(SELECT 1 FROM public.returns WHERE id=_id AND contract_id=_contract AND user_id=auth.uid()) THEN RETURN _id; END IF;
IF c.id IS NULL OR c.status<>'ativo' OR _date IS NULL OR _date<coalesce(c.start_date,_date) OR jsonb_array_length(_items)=0 THEN RAISE EXCEPTION 'Devolução inválida'; END IF;
_days:=greatest(0,_date-coalesce(c.end_date,_date));
INSERT INTO public.returns(id,user_id,contract_id,return_date,responsible,observations,status,late_days) VALUES(_id,auth.uid(),c.id,_date,_responsible,_observations,'parcial',_days);
FOR x IN SELECT * FROM jsonb_array_elements(_items) LOOP
SELECT * INTO i FROM public.contract_items WHERE id=(x->>'contract_item_id')::uuid AND contract_id=c.id;
_qty:=(x->>'qty_returned')::numeric;
SELECT i.qty-coalesce(sum(ri.qty_returned),0) INTO _remaining FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=i.id AND r.status<>'cancelada';
IF i.id IS NULL OR i.period='venda' OR _qty<=0 OR _qty>_remaining OR coalesce((x->>'damage_cost')::numeric,0)<0 THEN RAISE EXCEPTION 'Quantidade devolvida inválida'; END IF;
_rate:=coalesce((i.equipment_snapshot->'prices'->>'daily')::numeric,i.unit_price/public.rental_period_days(i.period))*greatest(0,1-i.discount_percent/100);
_late:=_late+round(_rate*_qty*_days,2); _damage:=_damage+coalesce((x->>'damage_cost')::numeric,0);
SELECT count(*) INTO _allocated FROM public.contract_asset_allocations WHERE contract_item_id=i.id AND returned_at IS NULL;
_chosen:=jsonb_array_length(coalesce(x->'asset_ids','[]'::jsonb));
IF _chosen>_qty OR (_allocated>0 AND _chosen<>least(_qty,_allocated)) THEN RAISE EXCEPTION 'Selecione os patrimônios devolvidos'; END IF;
FOR _asset IN SELECT value::uuid FROM jsonb_array_elements_text(coalesce(x->'asset_ids','[]'::jsonb)) LOOP
UPDATE public.contract_asset_allocations SET returned_at=now() WHERE asset_id=_asset AND contract_item_id=i.id AND returned_at IS NULL;
IF NOT FOUND THEN RAISE EXCEPTION 'Patrimônio não pertence ao item'; END IF;
IF x->>'condition' IN ('avaria_leve','avaria_grave') THEN UPDATE public.equipment_assets SET status='manutencao' WHERE id=_asset; END IF;
END LOOP;
INSERT INTO public.return_items(return_id,contract_item_id,equipment_id,equipment_name,qty_returned,condition,damage_cost,damage_description,photos) VALUES(_id,i.id,i.equipment_id,coalesce(i.equipment_snapshot->>'name','Equipamento'),_qty,(x->>'condition')::public.return_item_condition,coalesce((x->>'damage_cost')::numeric,0),x->>'damage_description',coalesce(x->'photos','[]'::jsonb));
END LOOP;
IF _charge AND _late>0 THEN
IF _invoice IS NOT NULL THEN UPDATE public.invoices SET amount=amount+_late,description=coalesce(description,'')||' · Atraso na devolução: '||_days||' dia(s)' WHERE id=_invoice AND contract_id=c.id AND status IN ('pendente','vencido') RETURNING id INTO _inv; IF _inv IS NULL THEN RAISE EXCEPTION 'Selecione uma fatura em aberto deste contrato'; END IF;
ELSE INSERT INTO public.invoices(invoice_number,contract_id,client_id,client_snapshot,description,amount,due_date,period_start,period_end,created_by) VALUES(public.next_doc_number('FAT'),c.id,c.client_id,c.client_snapshot,'Diárias excedentes — contrato '||c.number||' — '||_days||' dia(s)',_late,_date,c.end_date+1,_date,auth.uid()) RETURNING id INTO _inv; END IF;
END IF;
SELECT coalesce(sum(i.qty-coalesce((SELECT sum(ri.qty_returned) FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=i.id AND r.status<>'cancelada'),0)),0) INTO _remaining FROM public.contract_items i WHERE i.contract_id=c.id AND i.period<>'venda';
UPDATE public.returns SET damage_total=_damage,late_total=_late,late_invoice_id=_inv,status=CASE WHEN _remaining<=0 THEN 'total'::public.return_status ELSE 'parcial'::public.return_status END WHERE id=_id;
IF _remaining<=0 THEN UPDATE public.contracts SET status='finalizado',finalized_at=now() WHERE id=c.id; END IF;
RETURN _id;
END $$;
CREATE OR REPLACE FUNCTION public.exchange_rental_equipment(_item uuid,_equipment uuid,_qty integer,_reason text,_old_asset uuid DEFAULT NULL,_new_asset uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE i public.contract_items; c public.contracts; e public.equipments; _returned numeric; _new uuid; _asset_count integer;
BEGIN
SELECT * INTO i FROM public.contract_items WHERE id=_item; SELECT * INTO c FROM public.contracts WHERE id=i.contract_id AND user_id=auth.uid() FOR UPDATE;
SELECT * INTO e FROM public.equipments WHERE id=_equipment FOR UPDATE;
IF c.id IS NULL OR c.status<>'ativo' OR c.deleted_at IS NOT NULL OR i.period='venda' OR e.id IS NULL OR NOT e.available OR e.item_type='sale' OR _qty<=0 OR nullif(trim(_reason),'') IS NULL THEN RAISE EXCEPTION 'Troca inválida'; END IF;
SELECT coalesce(sum(ri.qty_returned),0) INTO _returned FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=i.id AND r.status<>'cancelada';
IF _qty>i.qty-_returned OR e.stock_quantity-public.equipment_reserved_qty(e.id,c.start_date,c.end_date,NULL)<_qty THEN RAISE EXCEPTION 'Quantidade indisponível para troca'; END IF;
SELECT count(*) INTO _asset_count FROM public.contract_asset_allocations WHERE contract_item_id=i.id AND returned_at IS NULL;
IF _asset_count>0 AND (_old_asset IS NULL OR _new_asset IS NULL OR _qty<>1) THEN RAISE EXCEPTION 'Troque um patrimônio por vez e selecione as duas máquinas'; END IF;
IF _old_asset IS NOT NULL THEN
UPDATE public.contract_asset_allocations SET returned_at=now() WHERE contract_item_id=i.id AND asset_id=_old_asset AND returned_at IS NULL; IF NOT FOUND THEN RAISE EXCEPTION 'Patrimônio antigo inválido'; END IF;
UPDATE public.equipment_assets SET status='manutencao' WHERE id=_old_asset;
END IF;
INSERT INTO public.equipment_maintenance(user_id,equipment_id,qty,reason,asset_id) VALUES(auth.uid(),i.equipment_id,_qty,_reason,_old_asset);
UPDATE public.contract_items SET qty=qty-_qty,subtotal=round((qty-_qty)*unit_price*greatest(0,1-discount_percent/100),2) WHERE id=i.id;
INSERT INTO public.contract_items(contract_id,equipment_id,equipment_snapshot,period,qty,unit_price,discount_percent,subtotal,sort_order) VALUES(c.id,e.id,jsonb_build_object('id',e.id,'name',e.name,'code',e.code,'prices',jsonb_build_object('daily',e.price_daily,'weekly',e.price_weekly,'biweekly',e.price_biweekly,'monthly',e.price_monthly)),i.period,_qty,i.unit_price,i.discount_percent,round(_qty*i.unit_price*greatest(0,1-i.discount_percent/100),2),i.sort_order+1) RETURNING id INTO _new;
IF _new_asset IS NOT NULL THEN INSERT INTO public.contract_asset_allocations(contract_item_id,asset_id) VALUES(_new,_new_asset); END IF;
INSERT INTO public.contract_operations(contract_id,kind,details) VALUES(c.id,'troca',jsonb_build_object('old_name',i.equipment_snapshot->>'name','new_name',e.name,'qty',_qty,'reason',_reason,'old_asset',_old_asset,'new_asset',_new_asset));
RETURN _new;
END $$;
REVOKE EXECUTE ON FUNCTION public.renew_rental_contract(uuid,date,text,boolean),public.register_rental_return(uuid,uuid,date,text,text,jsonb,boolean,uuid),public.exchange_rental_equipment(uuid,uuid,integer,text,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.renew_rental_contract(uuid,date,text,boolean),public.register_rental_return(uuid,uuid,date,text,text,jsonb,boolean,uuid),public.exchange_rental_equipment(uuid,uuid,integer,text,uuid,uuid) TO authenticated,service_role;