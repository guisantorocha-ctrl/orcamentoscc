ALTER TABLE public.store_settings ADD COLUMN registration_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX store_settings_registration_token_idx ON public.store_settings(registration_token);
ALTER TABLE public.clients ADD COLUMN registration_source text NOT NULL DEFAULT 'manual';
ALTER TABLE public.clients ADD COLUMN registration_consent_at timestamptz;
ALTER TABLE public.client_documents DROP CONSTRAINT client_documents_doc_type_check;
ALTER TABLE public.client_documents ADD CONSTRAINT client_documents_doc_type_check CHECK (doc_type IN ('contrato_social','cnh','rg','cpf','comprovante_endereco','outro','selfie_doc','cartao_cnpj','doc_socio','selfie_socio'));
CREATE TABLE public.registration_rate_limits (key_hash text PRIMARY KEY, window_start timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 1);
GRANT ALL ON public.registration_rate_limits TO service_role;
ALTER TABLE public.registration_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.claim_registration_attempt(_key text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE n integer;
BEGIN
 INSERT INTO public.registration_rate_limits(key_hash) VALUES (_key)
 ON CONFLICT(key_hash) DO UPDATE SET attempts=CASE WHEN registration_rate_limits.window_start < now()-interval '1 hour' THEN 1 ELSE registration_rate_limits.attempts+1 END, window_start=CASE WHEN registration_rate_limits.window_start < now()-interval '1 hour' THEN now() ELSE registration_rate_limits.window_start END
 RETURNING attempts INTO n;
 RETURN n<=5;
END $$;
REVOKE ALL ON FUNCTION public.claim_registration_attempt(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_registration_attempt(text) TO service_role;
CREATE OR REPLACE FUNCTION public.submit_digital_registration(_token uuid, _id uuid, _data jsonb, _docs jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE owner_uid uuid; c public.clients;
BEGIN
 SELECT user_id INTO owner_uid FROM public.store_settings WHERE registration_token=_token;
 IF owner_uid IS NULL THEN RAISE EXCEPTION 'Link indisponível'; END IF;
 IF EXISTS(SELECT 1 FROM public.clients WHERE id=_id AND user_id=owner_uid AND registration_source='digital') THEN RETURN _id; END IF;
 SELECT * INTO c FROM jsonb_populate_record(NULL::public.clients,_data);
 INSERT INTO public.clients(id,user_id,name,phone,email,person_type,cpf,rg,birth_date,legal_name,trade_name,cnpj,state_registration,contact_person,contact_person_cpf,address_zip,address_street,address_number,address_complement,address_neighborhood,address_city,address_state,analysis_status,registration_source,registration_consent_at)
 VALUES (_id,owner_uid,c.name,c.phone,c.email,c.person_type,c.cpf,c.rg,c.birth_date,c.legal_name,c.trade_name,c.cnpj,c.state_registration,c.contact_person,c.contact_person_cpf,c.address_zip,c.address_street,c.address_number,c.address_complement,c.address_neighborhood,c.address_city,c.address_state,'pendente','digital',now());
 INSERT INTO public.client_documents(client_id,user_id,doc_type,file_name,storage_path,file_size,mime_type,notes)
 SELECT _id,owner_uid,d->>'doc_type',d->>'file_name',d->>'storage_path',(d->>'file_size')::bigint,d->>'mime_type',d->>'notes' FROM jsonb_array_elements(_docs) d;
 RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.submit_digital_registration(uuid,uuid,jsonb,jsonb) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_digital_registration(uuid,uuid,jsonb,jsonb) TO service_role;