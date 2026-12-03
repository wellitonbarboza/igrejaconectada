-- Rascunho automático da tela Reuniões › ATA e campos da ATA.
-- Somente adiciona colunas (não altera nem apaga dados).
alter table public.setor_reunioes
  add column if not exists rascunho jsonb,
  add column if not exists rascunho_em timestamptz,
  add column if not exists rascunho_por text,
  add column if not exists ata_dados jsonb;

comment on column public.setor_reunioes.rascunho is
  'Rascunho automático: {observacoes, presencas:{membro_id:{presente,justificativa}}, ata:{local,secretario,pastor}}. Limpo ao salvar definitivo.';
comment on column public.setor_reunioes.ata_dados is
  'Campos da ATA salvos em definitivo: {local, secretario, pastor}.';
