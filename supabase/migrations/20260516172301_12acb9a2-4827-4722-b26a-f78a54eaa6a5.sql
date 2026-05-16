-- Reinforce NOT NULL constraints for isolated tables
ALTER TABLE public.clients ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.store_settings ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE public.imported_price_rows ALTER COLUMN user_id SET NOT NULL;

-- Ensure default values are set to auth.uid()
ALTER TABLE public.clients ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.store_settings ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.imported_price_rows ALTER COLUMN user_id SET DEFAULT auth.uid();
