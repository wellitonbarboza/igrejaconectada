-- Histórico de certificados (Secretaria › Certificados). Tabela nova; não altera dados existentes.
create table if not exists public.certificados_emitidos (
  id uuid primary key default gen_random_uuid(),
  igreja_id uuid references public.igrejas(id) on delete set null,
  tipo text not null check (tipo in ('ordenacao','apresentacao','batismo')),
  membro_id uuid references public.membros(id) on delete set null,
  membro_nome text not null,
  dados jsonb not null default '{}'::jsonb,
  emitido_em timestamptz not null default now(),
  emitido_por text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists certificados_emitidos_membro_idx on public.certificados_emitidos (membro_id);
create index if not exists certificados_emitidos_emitido_idx on public.certificados_emitidos (emitido_em desc);

alter table public.certificados_emitidos enable row level security;

create policy certificados_select_auth on public.certificados_emitidos
  for select using (auth.role() = 'authenticated');
create policy certificados_mutation_auth on public.certificados_emitidos
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

comment on table public.certificados_emitidos is
  'Histórico de certificados (ordenação, apresentação, batismo). dados = campos usados no certificado (inclui a data da apresentação, que não existe no cadastro).';
