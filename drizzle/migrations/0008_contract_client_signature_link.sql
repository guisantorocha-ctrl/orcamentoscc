ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS sign_token text,
  ADD COLUMN IF NOT EXISTS sign_token_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS signature_method text,
  ADD COLUMN IF NOT EXISTS signer_selfie_path text,
  ADD COLUMN IF NOT EXISTS signer_ip text,
  ADD COLUMN IF NOT EXISTS signer_user_agent text,
  ADD COLUMN IF NOT EXISTS signed_content_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS contracts_sign_token_key ON public.contracts (sign_token) WHERE sign_token IS NOT NULL;

CREATE POLICY "Owners read contract signature files" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'contract-signatures' AND (storage.foldername(name))[1] = (select auth.uid())::text);