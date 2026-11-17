ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'primeiro_contato_pendente';
ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'primeiro_contato_realizado';
ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'qualificado';
ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'em_negociacao';
ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'aguardando_retorno';
ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'inativo';
ALTER TABLE public.crm_interactions ADD COLUMN result TEXT;
CREATE FUNCTION public.crm_apply_contact_result() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF nullif(trim(NEW.summary), '') IS NULL OR nullif(trim(NEW.result), '') IS NULL THEN
    RAISE EXCEPTION 'Informe o resumo e o resultado do contato';
  END IF;
  UPDATE public.crm_leads SET last_contact_at = NEW.created_at, next_contact_at = NEW.next_contact_at WHERE id = NEW.lead_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lead indisponível para atualizar o contato'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.crm_apply_contact_result() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.crm_apply_contact_result() TO authenticated, service_role;
CREATE TRIGGER crm_apply_contact_result AFTER INSERT ON public.crm_interactions FOR EACH ROW EXECUTE FUNCTION public.crm_apply_contact_result();