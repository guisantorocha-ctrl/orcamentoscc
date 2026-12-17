CREATE OR REPLACE FUNCTION public.register_timed_rental_return(_id uuid, _contract uuid, _date date, _responsible text, _observations text, _items jsonb, _charge boolean, _invoice uuid, _returned_at timestamp without time zone)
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
ELSE INSERT INTO public.invoices(invoice_number,contract_id,client_id,client_snapshot,description,amount,due_date,period_start,period_end,created_by) VALUES(public.next_doc_number('FAT'),c.id,c.client_id,c.client_snapshot,'Diárias excedentes — contrato '||c.number||' — '||_days||' dia(s)',_late,_date,CASE WHEN c.rental_timing IS NULL THEN c.end_date+1 ELSE c.end_date END,_date,auth.uid()) RETURNING id INTO _inv; END IF;
END IF;
SELECT coalesce(sum(ci.qty-coalesce((SELECT sum(ri.qty_returned) FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=ci.id AND r.status<>'cancelada'),0)),0) INTO _remaining FROM public.contract_items ci WHERE ci.contract_id=c.id AND ci.period<>'venda';
UPDATE public.returns SET damage_total=_damage,late_total=_late,late_invoice_id=_inv,status=CASE WHEN _remaining<=0 THEN 'total'::public.return_status ELSE 'parcial'::public.return_status END WHERE id=_id;
IF _remaining<=0 THEN UPDATE public.contracts SET status='finalizado',finalized_at=now() WHERE id=c.id; END IF;
RETURN _id;
END $function$;