-- Add user_id column to tables
ALTER TABLE public.store_settings ADD COLUMN user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid();
ALTER TABLE public.clients ADD COLUMN user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid();
ALTER TABLE public.imported_price_rows ADD COLUMN user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid();

-- Update existing rows to link to first user if any (optional cleanup)
UPDATE public.store_settings SET user_id = (SELECT id FROM auth.users LIMIT 1) WHERE user_id IS NULL;
UPDATE public.clients SET user_id = (SELECT id FROM auth.users LIMIT 1) WHERE user_id IS NULL;
UPDATE public.imported_price_rows SET user_id = (SELECT id FROM auth.users LIMIT 1) WHERE user_id IS NULL;

-- Enable RLS
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imported_price_rows ENABLE ROW LEVEL SECURITY;

-- Drop existing generic policies if they exist (just in case)
DROP POLICY IF EXISTS "Allow all" ON public.store_settings;
DROP POLICY IF EXISTS "Allow all" ON public.clients;
DROP POLICY IF EXISTS "Allow all" ON public.imported_price_rows;

-- Create Tenant-specific policies
CREATE POLICY "Users can view their own store settings" ON public.store_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own store settings" ON public.store_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own store settings" ON public.store_settings FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own clients" ON public.clients FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own clients" ON public.clients FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own clients" ON public.clients FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own clients" ON public.clients FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own imported prices" ON public.imported_price_rows FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own imported prices" ON public.imported_price_rows FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own imported prices" ON public.imported_price_rows FOR DELETE USING (auth.uid() = user_id);

-- Equipments: Global viewing, but management requires auth
ALTER TABLE public.equipments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipments are viewable by all authenticated users" ON public.equipments FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can manage equipments" ON public.equipments FOR ALL USING (auth.role() = 'authenticated');

-- Function to initialize store settings on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.store_settings (user_id, store_name, currency, whatsapp_number, global_discount)
  VALUES (NEW.id, 'Minha Loja', 'R$', '', 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
