ALTER TABLE public.return_items ADD COLUMN asset_ids uuid[] NOT NULL DEFAULT '{}';
CREATE OR REPLACE FUNCTION public.return_item_to_maintenance() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE a uuid; _rest numeric;
BEGIN
IF NEW.equipment_id IS NOT NULL AND NEW.condition IN ('avaria_leve','avaria_grave') AND NEW.qty_returned>0 THEN
FOR a IN SELECT unnest(NEW.asset_ids) LOOP
INSERT INTO public.equipment_maintenance(user_id,equipment_id,return_item_id,qty,reason,asset_id) SELECT r.user_id,NEW.equipment_id,NEW.id,1,coalesce(nullif(NEW.damage_description,''),'Avaria na devolução'),a FROM public.returns r WHERE r.id=NEW.return_id;
END LOOP;
_rest:=NEW.qty_returned-cardinality(NEW.asset_ids);
IF _rest>0 THEN INSERT INTO public.equipment_maintenance(user_id,equipment_id,return_item_id,qty,reason) SELECT r.user_id,NEW.equipment_id,NEW.id,_rest,coalesce(nullif(NEW.damage_description,''),'Avaria na devolução') FROM public.returns r WHERE r.id=NEW.return_id; END IF;
END IF; RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.copy_return_asset_ids() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF NEW.asset_ids='{}'::uuid[] THEN SELECT coalesce(array_agg(l.asset_id),'{}'::uuid[]) INTO NEW.asset_ids FROM public.contract_asset_allocations l WHERE l.contract_item_id=NEW.contract_item_id AND l.returned_at>=transaction_timestamp(); END IF;
RETURN NEW; END $$;
CREATE TRIGGER copy_return_asset_ids BEFORE INSERT ON public.return_items FOR EACH ROW EXECUTE FUNCTION public.copy_return_asset_ids();
CREATE OR REPLACE FUNCTION public.validate_asset_edit() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF NEW.equipment_id<>OLD.equipment_id OR NEW.user_id<>OLD.user_id THEN RAISE EXCEPTION 'Equipamento e proprietário do patrimônio não podem ser alterados'; END IF;
IF NEW.status<>OLD.status AND NEW.status<>'disponivel' AND EXISTS(SELECT 1 FROM public.contract_asset_allocations WHERE asset_id=OLD.id AND returned_at IS NULL) THEN RAISE EXCEPTION 'Devolva ou substitua esta máquina antes de alterar seu status'; END IF;
IF NEW.status='disponivel' AND OLD.status='manutencao' AND EXISTS(SELECT 1 FROM public.equipment_maintenance WHERE asset_id=OLD.id AND status='aberta') THEN RAISE EXCEPTION 'Conclua a ordem de manutenção antes de liberar a máquina'; END IF;
RETURN NEW; END $$;
CREATE TRIGGER validate_asset_edit BEFORE UPDATE ON public.equipment_assets FOR EACH ROW EXECUTE FUNCTION public.validate_asset_edit();
CREATE OR REPLACE FUNCTION public.complete_rental_maintenance(_id uuid) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE m public.equipment_maintenance;
BEGIN SELECT * INTO m FROM public.equipment_maintenance WHERE id=_id FOR UPDATE;
IF m.id IS NULL OR m.status<>'aberta' THEN RAISE EXCEPTION 'Manutenção indisponível'; END IF;
UPDATE public.equipment_maintenance SET status='concluida',completed_at=now() WHERE id=m.id;
IF m.asset_id IS NOT NULL THEN UPDATE public.equipment_assets SET status='disponivel' WHERE id=m.asset_id; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.complete_rental_maintenance(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.complete_rental_maintenance(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.equipment_reserved_qty(_equipment_id uuid,_start date,_end date,_exclude_contract uuid DEFAULT NULL) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT coalesce((SELECT sum(greatest(0,ci.qty-coalesce((SELECT sum(ri.qty_returned) FROM public.return_items ri JOIN public.returns r ON r.id=ri.return_id WHERE ri.contract_item_id=ci.id AND r.status<>'cancelada'),0))) FROM public.contract_items ci JOIN public.contracts c ON c.id=ci.contract_id WHERE ci.equipment_id=_equipment_id AND ci.period IS DISTINCT FROM 'venda' AND c.status='ativo' AND c.deleted_at IS NULL AND (_exclude_contract IS NULL OR c.id<>_exclude_contract) AND (c.start_date IS NULL OR c.end_date IS NULL OR (c.start_date<=coalesce(_end,c.end_date) AND c.end_date>=coalesce(_start,c.start_date)))),0)+coalesce((SELECT sum(m.qty) FROM public.equipment_maintenance m WHERE m.equipment_id=_equipment_id AND m.status='aberta'),0);
$$;