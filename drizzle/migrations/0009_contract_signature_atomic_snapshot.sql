ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS signed_snapshot jsonb;
CREATE OR REPLACE FUNCTION public.finish_contract_signature(_token text, _name text, _doc text, _image text, _selfie text, _ip text, _agent text, _hash text)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c public.contracts; BEGIN
 SELECT * INTO c FROM public.contracts WHERE sign_token = _token FOR UPDATE;
 IF NOT FOUND OR c.signed_at IS NOT NULL OR c.sign_token_expires_at IS NULL OR c.sign_token_expires_at <= now() OR c.deleted_at IS NOT NULL OR c.status <> 'ativo' OR c.signed_snapshot IS NULL THEN RAISE EXCEPTION 'Link indisponível ou expirado'; END IF;
 UPDATE public.contracts SET signer_name = _name, signer_doc = _doc, signature_data = _image, signer_selfie_path = _selfie, signer_ip = _ip, signer_user_agent = _agent, signed_content_hash = _hash, signature_method = 'link', signed_at = now(), sign_token = NULL WHERE id = c.id;
 RETURN c.id;
END $$;
REVOKE ALL ON FUNCTION public.finish_contract_signature(text,text,text,text,text,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_contract_signature(text,text,text,text,text,text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.protect_client_signature() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF OLD.signed_at IS NOT NULL AND OLD.signature_method = 'link' AND
 (NEW.signature_data, NEW.signer_name, NEW.signer_doc, NEW.signed_at, NEW.signature_method, NEW.signer_selfie_path, NEW.signer_ip, NEW.signer_user_agent, NEW.signed_content_hash, NEW.signed_snapshot, NEW.sign_token, NEW.sign_token_expires_at)
 IS DISTINCT FROM
 (OLD.signature_data, OLD.signer_name, OLD.signer_doc, OLD.signed_at, OLD.signature_method, OLD.signer_selfie_path, OLD.signer_ip, OLD.signer_user_agent, OLD.signed_content_hash, OLD.signed_snapshot, OLD.sign_token, OLD.sign_token_expires_at)
 THEN RAISE EXCEPTION 'Comprovantes do contrato assinado não podem ser alterados'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_client_signature BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.protect_client_signature();