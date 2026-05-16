-- 1. Create the timestamp function if missing
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- 2. Secure existing functions
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- 3. Clean up and tighten RLS for store_settings
DROP POLICY IF EXISTS "Users can view their own store settings" ON public.store_settings;
DROP POLICY IF EXISTS "Users can insert their own store settings" ON public.store_settings;
DROP POLICY IF EXISTS "Users can update their own store settings" ON public.store_settings;

CREATE POLICY "Users can view their own store settings" 
ON public.store_settings FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own store settings" 
ON public.store_settings FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own store settings" 
ON public.store_settings FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 4. Clean up and tighten RLS for clients
DROP POLICY IF EXISTS "Users can view their own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can insert their own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can update their own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can delete their own clients" ON public.clients;

CREATE POLICY "Users can view their own clients" 
ON public.clients FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own clients" 
ON public.clients FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own clients" 
ON public.clients FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own clients" 
ON public.clients FOR DELETE 
USING (auth.uid() = user_id);

-- 5. Clean up and tighten RLS for imported_price_rows
DROP POLICY IF EXISTS "Users can view their own imported prices" ON public.imported_price_rows;
DROP POLICY IF EXISTS "Users can insert their own imported prices" ON public.imported_price_rows;
DROP POLICY IF EXISTS "Users can delete their own imported prices" ON public.imported_price_rows;

CREATE POLICY "Users can view their own imported prices" 
ON public.imported_price_rows FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own imported prices" 
ON public.imported_price_rows FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own imported prices" 
ON public.imported_price_rows FOR DELETE 
USING (auth.uid() = user_id);

-- 6. Equipments (Global Read, Auth Write)
DROP POLICY IF EXISTS "Equipments are viewable by all authenticated users" ON public.equipments;
DROP POLICY IF EXISTS "Authenticated users can manage equipments" ON public.equipments;

CREATE POLICY "Equipments are viewable by all authenticated users" 
ON public.equipments FOR SELECT 
USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can insert equipments" 
ON public.equipments FOR INSERT 
WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update equipments" 
ON public.equipments FOR UPDATE 
USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete equipments" 
ON public.equipments FOR DELETE 
USING (auth.role() = 'authenticated');

-- 7. Add updated_at triggers
DROP TRIGGER IF EXISTS update_store_settings_updated_at ON public.store_settings;
CREATE TRIGGER update_store_settings_updated_at
BEFORE UPDATE ON public.store_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_clients_updated_at ON public.clients;
CREATE TRIGGER update_clients_updated_at
BEFORE UPDATE ON public.clients
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
