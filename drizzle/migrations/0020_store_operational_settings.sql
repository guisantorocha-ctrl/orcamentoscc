ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS company_profile jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS payment_preferences jsonb NOT NULL DEFAULT '{}'::jsonb;
COMMENT ON COLUMN public.store_settings.company_profile IS 'Identificação legal, contatos e localização do depósito da loja; não modifica documentos já emitidos.';
COMMENT ON COLUMN public.store_settings.payment_preferences IS 'Dados de recebimento da locadora, independentes da cobrança da assinatura SaaS; não confirma pagamentos.';