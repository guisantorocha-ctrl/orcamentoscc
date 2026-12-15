ALTER TABLE public.contracts ADD COLUMN rental_timing jsonb;
ALTER TABLE public.returns ADD COLUMN returned_at timestamp without time zone;
COMMENT ON COLUMN public.contracts.rental_timing IS 'Horário de emissão e tolerância congelados no novo contrato; NULL preserva a cobrança legada por data. Referência civil America/Sao_Paulo.';
COMMENT ON COLUMN public.returns.returned_at IS 'Data e horário civil de Brasília informados na devolução. NULL para devoluções anteriores.';
CREATE FUNCTION public.freeze_rental_timing() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE rules jsonb; mins numeric := 0; issued timestamptz;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.rental_timing IS DISTINCT FROM OLD.rental_timing THEN RAISE EXCEPTION 'As condições de horário e tolerância do contrato não podem ser alteradas'; END IF;
  RETURN NEW;
 END IF;
 SELECT rental_rules INTO rules FROM public.store_settings WHERE user_id=NEW.user_id LIMIT 1;
 IF coalesce(rules->>'toleranceMinutes','') <> '' THEN
  IF (rules->>'toleranceMinutes') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'Tolerância inválida nas configurações'; END IF;
  mins := (rules->>'toleranceMinutes')::numeric;
  IF mins > 2147483647 THEN RAISE EXCEPTION 'Tolerância excede o limite de minutos'; END IF;
 END IF;
 issued := date_trunc('minute', statement_timestamp());
 NEW.rental_timing := jsonb_build_object('mode','emission','issued_at',issued,'reference_time',to_char(issued AT TIME ZONE 'America/Sao_Paulo','HH24:MI'),'tolerance_minutes',mins,'timezone','America/Sao_Paulo');
 RETURN NEW;
END $$;
CREATE TRIGGER freeze_rental_timing BEFORE INSERT OR UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.freeze_rental_timing();
CREATE FUNCTION public.rental_late_days(_end date, _timing jsonb, _returned timestamp without time zone, _date date) RETURNS integer LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE deadline timestamp without time zone; minutes numeric;
BEGIN
 IF _timing IS NULL THEN RETURN greatest(0,_date-coalesce(_end,_date)); END IF;
 IF _returned IS NULL OR _returned::date IS DISTINCT FROM _date THEN RAISE EXCEPTION 'Informe a data e o horário de devolução (Brasília)'; END IF;
 IF _end IS NULL THEN RETURN 0; END IF;
 IF _timing->>'mode' <> 'emission' OR coalesce(_timing->>'reference_time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN RAISE EXCEPTION 'Condições de horário inválidas no contrato'; END IF;
 minutes := (_timing->>'tolerance_minutes')::numeric;
 IF minutes IS NULL OR minutes<0 OR minutes>2147483647 THEN RAISE EXCEPTION 'Tolerância inválida no contrato'; END IF;
 deadline := _end + (_timing->>'reference_time')::time + minutes * interval '1 minute';
 RETURN greatest(0,ceil(extract(epoch FROM (_returned-deadline))/86400))::integer;
END $$;
CREATE FUNCTION public.register_timed_rental_return(_id uuid, _contract uuid, _date date, _responsible text, _observations text, _items jsonb, _charge boolean, _invoice uuid, _returned_at timestamp without time zone)
 RETURNS uuid LANGUAGE plpgsql SET search_path TO public AS $function$
DECLARE c public.contracts; i public.contract_items; x jsonb; _qty numeric; _remaining numeric; _late numeric:=0; _damage numeric:=0; _days integer; _rate numeric; _inv uuid; _asset uuid; _allocated integer; _chosen integer;
BEGIN
SELECT * INTO c FROM public.contracts WHERE id=_contract AND user_id=auth.uid() AND deleted_at IS NULL FOR UPDATE;
IF EXISTS(SELECT 1 FROM public.returns WHERE id=_id AND contract_id=_contract AND user_id=auth.uid()) THEN RETURN _id; END IF;
IF c.id IS NULL OR c.status<>'ativo' OR _date IS NULL OR _date<coalesce(c.start_date,_date) OR jsonb_array_length(_items)=0 THEN RAISE EXCEPTION 'Devolução inválida'; END IF;
IF _returned_at IS NOT NULL AND _returned_at::date IS DISTINCT FROM _date THEN RAISE EXCEPTION 'Data e horário de devolução inconsistentes'; END IF;
IF c.rental_timing IS NOT NULL AND _returned_at < (c.rental_timing->>'issued_at')::timestamptz AT TIME ZONE 'America/Sao_Paulo' THEN RAISE EXCEPTION 'A devolução não pode ser anterior à emissão do contrato'; END IF;
_days:=public.rental_late_days(c.end_date,c.rental_timing,_returned_at,_date);
INSERT INTO public.returns(id,user_id,contract_id,return_date,returned_at,responsible,observations,status,late_days) VALUES(_id,auth.uid(),c.id,_date,_returned_at,_responsible,_observations,'parcial',_days);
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
ELSE INSERT INTO public.invoices(invoice_number,contract_id,client_id,client_snapshot,description,amount,due_date,period_start,period_end,created_by) VALUES(public.next_doc_number('FAT'),c.id,c.client_id,c.client_snapshot,'Diárias excedentes — contrato '||c.number||' — '||_days||' dia(s)',_late,_date,c.end_date,_date,auth.uid()) RETURNING id INTO _inv; END IF;
END IF;
SELECT coalesce(sum(ci.qty-coalesce((SELECT sum(ri.qty_returned) FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=ci.id AND r.status<>'cancelada'),0)),0) INTO _remaining FROM public.contract_items ci WHERE ci.contract_id=c.id AND ci.period<>'venda';
UPDATE public.returns SET damage_total=_damage,late_total=_late,late_invoice_id=_inv,status=CASE WHEN _remaining<=0 THEN 'total'::public.return_status ELSE 'parcial'::public.return_status END WHERE id=_id;
IF _remaining<=0 THEN UPDATE public.contracts SET status='finalizado',finalized_at=now() WHERE id=c.id; END IF;
RETURN _id;
END $function$;
REVOKE ALL ON FUNCTION public.register_timed_rental_return(uuid,uuid,date,text,text,jsonb,boolean,uuid,timestamp without time zone) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.register_timed_rental_return(uuid,uuid,date,text,text,jsonb,boolean,uuid,timestamp without time zone) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.register_rental_return(_id uuid, _contract uuid, _date date, _responsible text, _observations text, _items jsonb, _charge boolean DEFAULT false, _invoice uuid DEFAULT NULL::uuid)
RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT public.register_timed_rental_return(_id,_contract,_date,_responsible,_observations,_items,_charge,_invoice,NULL); $$;
REVOKE ALL ON FUNCTION public.register_rental_return(uuid,uuid,date,text,text,jsonb,boolean,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.register_rental_return(uuid,uuid,date,text,text,jsonb,boolean,uuid) TO authenticated,service_role;