ALTER TABLE public.store_settings 
  ADD COLUMN IF NOT EXISTS sale_message_template TEXT,
  ADD COLUMN IF NOT EXISTS sale_quote_template TEXT;