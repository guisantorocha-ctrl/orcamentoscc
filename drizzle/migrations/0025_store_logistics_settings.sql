ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS logistics_settings jsonb;
COMMENT ON COLUMN public.store_settings.logistics_settings IS 'Sugestões de frete, janelas e instruções; exigências de comprovação aplicadas somente às novas ordens.';

ALTER TABLE public.pickup_requests ADD COLUMN IF NOT EXISTS driver_requirements jsonb;
COMMENT ON COLUMN public.pickup_requests.driver_requirements IS 'Exigências de comprovação congeladas na emissão; nulo preserva o comportamento legado.';

CREATE OR REPLACE FUNCTION public.logistics_driver_requirements(_settings jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$
SELECT jsonb_build_object(
  'requireReceiverDocument', coalesce(CASE WHEN jsonb_typeof(_settings->'requireReceiverDocument')='boolean' THEN (_settings->>'requireReceiverDocument')::boolean END,false),
  'requireSignature', coalesce(CASE WHEN jsonb_typeof(_settings->'requireSignature')='boolean' THEN (_settings->>'requireSignature')::boolean END,true),
  'requireCheckinGps', coalesce(CASE WHEN jsonb_typeof(_settings->'requireCheckinGps')='boolean' THEN (_settings->>'requireCheckinGps')::boolean END,false),
  'requireCompletionGps', coalesce(CASE WHEN jsonb_typeof(_settings->'requireCompletionGps')='boolean' THEN (_settings->>'requireCompletionGps')::boolean END,false),
  'minimumPhotos', CASE WHEN coalesce(_settings->>'minimumPhotos','') ~ '^\d{1,2}$' THEN least(12,(_settings->>'minimumPhotos')::integer) ELSE 0 END
);
$$;
REVOKE EXECUTE ON FUNCTION public.logistics_driver_requirements(jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.logistics_driver_requirements(jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.create_pickup_request(_contract uuid,_kind text,_date date,_window text,_contact text,_phone text,_instructions text,_driver uuid,_items jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE c public.contracts; i public.contract_items; x jsonb; rid uuid; bal numeric; reserved numeric; q numeric; codes text; idx integer:=0; config jsonb; windows jsonb; requirements jsonb; instructions text;
BEGIN SELECT * INTO c FROM public.contracts WHERE id=_contract AND status='ativo' AND deleted_at IS NULL FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Contrato não disponível'; END IF;
IF _date IS NULL OR _kind IS NULL OR _kind NOT IN ('entrega','retirada') OR jsonb_typeof(_items) IS DISTINCT FROM 'array' OR jsonb_array_length(_items)=0 THEN RAISE EXCEPTION 'Informe data, tipo e equipamentos'; END IF;
IF (SELECT count(DISTINCT v->>'contract_item_id') FROM jsonb_array_elements(_items) v)<>jsonb_array_length(_items) THEN RAISE EXCEPTION 'Item duplicado'; END IF;
SELECT coalesce(s.logistics_settings,'{}'::jsonb) INTO config FROM public.store_settings s WHERE s.user_id=c.user_id; config=coalesce(config,'{}'::jsonb);
windows=CASE WHEN jsonb_typeof(config->'timeWindows')='array' AND jsonb_array_length(config->'timeWindows')>0 THEN config->'timeWindows' ELSE jsonb_build_array('Manhã (08h–12h)','Tarde (13h–17h)','Horário comercial','Urgente') END;
IF _window IS NULL OR NOT windows ? _window THEN RAISE EXCEPTION 'Escolha um horário configurado pela loja'; END IF;
requirements=public.logistics_driver_requirements(config);
instructions=coalesce(nullif(trim(_instructions),''),nullif(trim(config->>'defaultInstructions'),''));
INSERT INTO public.pickup_requests(number,kind,contract_id,contract_number,client_name,work_name,work_address,work_lat,work_lng,site_contact,site_phone,scheduled_date,time_window,instructions,driver_id,driver_requirements) VALUES(public.next_doc_number(CASE WHEN _kind='entrega' THEN 'ENT' ELSE 'REC' END),_kind,c.id,c.number,c.client_snapshot->>'name',c.work_name,c.work_address,c.work_lat,c.work_lng,_contact,_phone,_date,_window,instructions,_driver,requirements) RETURNING id INTO rid;
FOR x IN SELECT * FROM jsonb_array_elements(_items) LOOP SELECT * INTO i FROM public.contract_items WHERE id=(x->>'contract_item_id')::uuid AND contract_id=c.id AND period IS DISTINCT FROM 'venda'; IF NOT FOUND THEN RAISE EXCEPTION 'Equipamento não pertence à locação'; END IF; q=(x->>'qty')::numeric;
SELECT i.qty-coalesce(sum(ri.qty_returned),0) INTO bal FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id AND r.status<>'cancelada' WHERE ri.contract_item_id=i.id;
SELECT coalesce(sum(pi.qty_planned),0) INTO reserved FROM public.pickup_request_items pi JOIN public.pickup_requests pr ON pr.id=pi.request_id WHERE pi.contract_item_id=i.id AND pr.kind=_kind AND pr.status IN ('pendente','em_rota');
IF q IS NULL OR q<=0 OR q>greatest(0,bal-reserved) THEN RAISE EXCEPTION 'Quantidade indisponível: devolução ou solicitação já registrada para %',i.equipment_snapshot->>'name'; END IF;
SELECT string_agg(concat_ws(' / ',a.asset_code,a.serial_number),', ') INTO codes FROM public.contract_asset_allocations ca JOIN public.equipment_assets a ON a.id=ca.asset_id WHERE ca.contract_item_id=i.id AND ca.returned_at IS NULL;
INSERT INTO public.pickup_request_items(request_id,contract_item_id,equipment_name,asset_codes,qty_planned,sort_order) VALUES(rid,i.id,coalesce(i.equipment_snapshot->>'name','Equipamento'),codes,q,idx); idx=idx+1; END LOOP; RETURN rid; END $$;
REVOKE EXECUTE ON FUNCTION public.create_pickup_request(uuid,text,date,text,text,text,text,uuid,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.create_pickup_request(uuid,text,date,text,text,text,text,uuid,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.driver_complete_pickup(_id uuid,_lat numeric,_lng numeric,_receiver text,_doc text,_signature text,_photos jsonb,_notes text,_items jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.pickup_requests; x jsonb; pi public.pickup_request_items; path text; requirements jsonb; minimum_photos integer;
BEGIN SELECT * INTO o FROM public.pickup_requests WHERE id=_id AND driver_id=auth.uid() AND status='em_rota' FOR UPDATE; IF NOT FOUND OR NOT public.has_role(auth.uid(),'motorista') THEN RAISE EXCEPTION 'Registre a chegada na sua ordem antes de concluir'; END IF;
requirements=public.logistics_driver_requirements(coalesce(o.driver_requirements,'{}'::jsonb));
IF coalesce(trim(_receiver),'')='' THEN RAISE EXCEPTION 'Informe o nome do responsável'; END IF;
IF coalesce(_signature,'')<>'' AND (coalesce(_signature,'') !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$' OR length(_signature)>2000000) THEN RAISE EXCEPTION 'Assinatura inválida'; END IF;
IF (requirements->>'requireSignature')::boolean AND coalesce(_signature,'')='' THEN RAISE EXCEPTION 'Colete a assinatura do responsável'; END IF;
IF (requirements->>'requireReceiverDocument')::boolean AND coalesce(trim(_doc),'')='' THEN RAISE EXCEPTION 'Informe o documento do responsável'; END IF;
IF (requirements->>'requireCompletionGps')::boolean AND (_lat IS NULL OR _lng IS NULL) THEN RAISE EXCEPTION 'Ative a localização para concluir esta ordem'; END IF;
IF jsonb_typeof(_items) IS DISTINCT FROM 'array' OR jsonb_array_length(_items)<>(SELECT count(*) FROM public.pickup_request_items WHERE request_id=_id) THEN RAISE EXCEPTION 'Confira todos os equipamentos'; END IF;
IF (SELECT count(DISTINCT v->>'id') FROM jsonb_array_elements(_items) v)<>jsonb_array_length(_items) THEN RAISE EXCEPTION 'Item duplicado'; END IF;
FOR x IN SELECT * FROM jsonb_array_elements(_items) LOOP SELECT * INTO pi FROM public.pickup_request_items WHERE id=(x->>'id')::uuid AND request_id=_id; IF NOT FOUND OR (x->>'qty_done') IS NULL OR (x->>'qty_done')::numeric<0 OR (x->>'qty_done')::numeric>pi.qty_planned OR (x->>'condition') IS NULL OR x->>'condition' NOT IN ('ok','avaria_leve','avaria_grave','extraviado') THEN RAISE EXCEPTION 'Quantidade ou estado inválido'; END IF; UPDATE public.pickup_request_items SET qty_done=(x->>'qty_done')::numeric,condition=x->>'condition',notes=x->>'notes' WHERE id=pi.id; END LOOP;
IF jsonb_typeof(coalesce(_photos,'[]'::jsonb))<>'array' OR jsonb_array_length(coalesce(_photos,'[]'::jsonb))>12 THEN RAISE EXCEPTION 'Limite de 12 fotos por ordem'; END IF;
minimum_photos=(requirements->>'minimumPhotos')::integer;
IF jsonb_array_length(coalesce(_photos,'[]'::jsonb))<minimum_photos THEN RAISE EXCEPTION 'Anexe ao menos % foto(s) para concluir',minimum_photos; END IF;
FOR path IN SELECT jsonb_array_elements_text(coalesce(_photos,'[]'::jsonb)) LOOP IF split_part(path,'/',1)<>_id::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='pickup-photos' AND name=path) THEN RAISE EXCEPTION 'Foto inválida para esta ordem'; END IF; END LOOP;
IF (_lat IS NOT NULL AND (_lat < -90 OR _lat > 90)) OR (_lng IS NOT NULL AND (_lng < -180 OR _lng > 180)) THEN RAISE EXCEPTION 'Localização inválida'; END IF;
UPDATE public.pickup_requests SET status='concluida',completed_at=now(),complete_lat=_lat,complete_lng=_lng,receiver_name=_receiver,receiver_doc=_doc,signature_data=nullif(_signature,''),photos=coalesce(_photos,'[]'::jsonb),driver_notes=_notes WHERE id=_id; END $$;
REVOKE EXECUTE ON FUNCTION public.driver_complete_pickup(uuid,numeric,numeric,text,text,text,jsonb,text,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.driver_complete_pickup(uuid,numeric,numeric,text,text,text,jsonb,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.driver_checkin(_id uuid,_lat numeric,_lng numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE requirements jsonb;
BEGIN
IF NOT public.has_role(auth.uid(),'motorista') OR (_lat IS NOT NULL AND (_lat < -90 OR _lat > 90)) OR (_lng IS NOT NULL AND (_lng < -180 OR _lng > 180)) THEN RAISE EXCEPTION 'Motorista ou localização inválida'; END IF;
SELECT public.logistics_driver_requirements(coalesce(o.driver_requirements,'{}'::jsonb)) INTO requirements FROM public.pickup_requests o WHERE o.id=_id AND o.driver_id=auth.uid() AND o.status IN ('pendente','em_rota') FOR UPDATE OF o;
IF NOT FOUND THEN RAISE EXCEPTION 'Ordem não disponível para este motorista'; END IF;
IF (requirements->>'requireCheckinGps')::boolean AND (_lat IS NULL OR _lng IS NULL) THEN RAISE EXCEPTION 'Ative a localização para registrar a chegada'; END IF;
UPDATE public.pickup_requests SET status='em_rota',checkin_at=coalesce(checkin_at,now()),checkin_lat=coalesce(checkin_lat,_lat),checkin_lng=coalesce(checkin_lng,_lng) WHERE id=_id AND driver_id=auth.uid() AND status IN ('pendente','em_rota');
END $$;
REVOKE EXECUTE ON FUNCTION public.driver_checkin(uuid,numeric,numeric) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.driver_checkin(uuid,numeric,numeric) TO authenticated;