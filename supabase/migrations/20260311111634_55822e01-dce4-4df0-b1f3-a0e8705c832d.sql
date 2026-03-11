
-- Tabela de equipamentos
CREATE TABLE public.equipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text,
  image text,
  price_daily numeric DEFAULT 0,
  price_weekly numeric DEFAULT 0,
  price_biweekly numeric DEFAULT 0,
  price_monthly numeric DEFAULT 0,
  unit text DEFAULT 'un',
  available boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.equipments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read equipments" ON public.equipments FOR SELECT USING (true);
CREATE POLICY "Public insert equipments" ON public.equipments FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update equipments" ON public.equipments FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Public delete equipments" ON public.equipments FOR DELETE USING (true);

-- Tabela de clientes
CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  company text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read clients" ON public.clients FOR SELECT USING (true);
CREATE POLICY "Public insert clients" ON public.clients FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update clients" ON public.clients FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Public delete clients" ON public.clients FOR DELETE USING (true);

-- Tabela de configurações da loja
CREATE TABLE public.store_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_name text DEFAULT 'Locadora de Equipamentos',
  whatsapp_number text DEFAULT '',
  currency text DEFAULT 'R$',
  message_template text,
  global_discount numeric DEFAULT 0,
  logo_url text
);

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read store_settings" ON public.store_settings FOR SELECT USING (true);
CREATE POLICY "Public insert store_settings" ON public.store_settings FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update store_settings" ON public.store_settings FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Public delete store_settings" ON public.store_settings FOR DELETE USING (true);
