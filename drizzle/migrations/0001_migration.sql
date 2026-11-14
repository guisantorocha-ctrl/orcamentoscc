create table public.whatsapp_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  client_id uuid,
  contact_name text not null default '',
  phone text not null,
  last_message_at timestamptz not null default now(),
  last_message_preview text,
  unread_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (owner_id, phone)
);
create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.whatsapp_conversations(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  direction text not null default 'out' check (direction in ('in','out')),
  kind text not null default 'text' check (kind in ('text','equipment','image')),
  body text not null default '',
  media_url text,
  equipment_id uuid,
  status text not null default 'pending' check (status in ('pending','sent','delivered','read','failed')),
  wa_message_id text,
  error text,
  created_at timestamptz not null default now()
);
create index on public.whatsapp_messages (conversation_id, created_at);
alter table public.whatsapp_conversations enable row level security;
alter table public.whatsapp_messages enable row level security;
grant select, insert, update, delete on public.whatsapp_conversations, public.whatsapp_messages to authenticated;
create policy "own conversations" on public.whatsapp_conversations for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own messages" on public.whatsapp_messages for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());