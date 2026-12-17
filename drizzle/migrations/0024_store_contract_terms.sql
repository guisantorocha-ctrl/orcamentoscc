ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS contract_terms jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.store_settings.contract_terms IS 'Modelo de cláusulas e nota promissória com variáveis; aplicado somente aos novos contratos.';

ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS terms_config_snapshot jsonb;

COMMENT ON COLUMN public.contracts.terms_config_snapshot IS 'Cópia imutável do modelo de termos vigente na emissão; NULL em contratos anteriores a este recurso.';

CREATE OR REPLACE FUNCTION public.freeze_contract_terms_config()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT contract_terms INTO NEW.terms_config_snapshot
    FROM public.store_settings
    WHERE user_id = NEW.user_id
    LIMIT 1;
    NEW.terms_config_snapshot := COALESCE(NEW.terms_config_snapshot, '{}'::jsonb);
    RETURN NEW;
  END IF;

  IF NEW.terms_config_snapshot IS DISTINCT FROM OLD.terms_config_snapshot THEN
    RAISE EXCEPTION 'Os termos congelados do contrato não podem ser alterados.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS freeze_contract_terms_config ON public.contracts;
CREATE TRIGGER freeze_contract_terms_config
BEFORE INSERT OR UPDATE ON public.contracts
FOR EACH ROW EXECUTE FUNCTION public.freeze_contract_terms_config();

REVOKE ALL ON FUNCTION public.freeze_contract_terms_config() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.freeze_contract_terms_config() TO service_role;