CREATE OR REPLACE FUNCTION public.finish_contract_signature(_token text, _name text, _doc text, _image text, _selfie text, _ip text, _agent text, _hash text)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c public.contracts; BEGIN
 SELECT * INTO c FROM public.contracts WHERE sign_token = _token FOR UPDATE;
 IF NOT FOUND OR c.signed_at IS NOT NULL OR c.sign_token_expires_at IS NULL OR c.sign_token_expires_at <= now() OR c.deleted_at IS NOT NULL OR c.status <> 'ativo' OR c.signed_snapshot IS NULL OR c.signed_content_hash IS DISTINCT FROM _hash THEN RAISE EXCEPTION 'Link indisponível ou expirado'; END IF;
 UPDATE public.contracts SET signer_name = _name, signer_doc = _doc, signature_data = _image, signer_selfie_path = _selfie, signer_ip = _ip, signer_user_agent = _agent, signed_content_hash = _hash, signature_method = 'link', signed_at = now(), sign_token = NULL WHERE id = c.id;
 RETURN c.id;
END $$;
REVOKE ALL ON FUNCTION public.finish_contract_signature(text,text,text,text,text,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_contract_signature(text,text,text,text,text,text,text,text) TO service_role;