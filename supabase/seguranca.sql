-- =========================================================
-- Regras de segurança do canal em tempo real.
-- Cole isto em: Supabase → SQL Editor → New query → Run.
--
-- O que faz: cada usuário logado só pode enviar e receber
-- mensagens no canal "pc:<o próprio id>". Ninguém mais entra.
-- =========================================================

-- (A tabela realtime.messages já vem com RLS ligado no Supabase.)

drop policy if exists "dono recebe do proprio canal" on realtime.messages;
drop policy if exists "dono envia no proprio canal" on realtime.messages;

-- Receber (ler) mensagens
create policy "dono recebe do proprio canal"
on realtime.messages
for select
to authenticated
using ( realtime.topic() = 'pc:' || auth.uid()::text );

-- Enviar (escrever) mensagens
create policy "dono envia no proprio canal"
on realtime.messages
for insert
to authenticated
with check ( realtime.topic() = 'pc:' || auth.uid()::text );
