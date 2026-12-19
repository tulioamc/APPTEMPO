-- V3.05.11 (19/12): proteção do log de atividade do Mac.
-- 1) tempo_settings_hist guarda uma cópia do valor antigo antes de o log (actlog:/lixeira:) diminuir ou ser apagado.
-- 2) actlog:: uma gravação nunca tira registros do log, a não ser os apagados de propósito (logEdits "apagar");
--    se chegar uma lista menor (aparelho com cópia velha), o banco junta as duas.
create table if not exists public.tempo_settings_hist (
  id bigserial primary key,
  setting_id uuid,
  user_id uuid,
  key text,
  value jsonb,
  reason text,
  saved_at timestamptz not null default now()
);
create index if not exists tempo_settings_hist_key_idx on public.tempo_settings_hist (user_id, key, saved_at);
create index if not exists tempo_settings_hist_saved_idx on public.tempo_settings_hist (saved_at);
alter table public.tempo_settings_hist enable row level security;
drop policy if exists tempo_settings_hist_select on public.tempo_settings_hist;
create policy tempo_settings_hist_select on public.tempo_settings_hist for select using (user_id = auth.uid());

create or replace function public.tempo_settings_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dead jsonb := '{}'::jsonb;
  nids jsonb;
  merged jsonb;
  perdeu boolean;
begin
  if tg_op = 'DELETE' then
    if old.key like 'actlog:%' or old.key like 'lixeira:%' then
      insert into tempo_settings_hist (setting_id, user_id, key, value, reason) values (old.id, old.user_id, old.key, old.value, 'linha apagada');
    end if;
    return old;
  end if;
  if new.key like 'actlog:%' and jsonb_typeof(old.value) = 'array' and jsonb_typeof(new.value) = 'array' then
    select coalesce(jsonb_object_agg(coalesce(n->>'rid', (n->>'from') || (n->>'app'), n::text), true), '{}'::jsonb) into nids
      from jsonb_array_elements(new.value) n;
    select exists (
      select 1 from jsonb_array_elements(old.value) o
       where not (nids ? coalesce(o->>'rid', (o->>'from') || (o->>'app'), o::text))
    ) into perdeu;
    if perdeu then
      select coalesce(jsonb_object_agg(e->>'rid', true), '{}'::jsonb) into dead
        from tempo_settings s, jsonb_array_elements(case when jsonb_typeof(s.value) = 'array' then s.value else '[]'::jsonb end) e
       where s.user_id = new.user_id and s.key = 'logEdits' and e->>'kind' = 'apagar' and e->>'rid' is not null;
      select exists (
        select 1 from jsonb_array_elements(old.value) o
         where not (nids ? coalesce(o->>'rid', (o->>'from') || (o->>'app'), o::text))
           and not (dead ? coalesce(o->>'rid', ''))
      ) into perdeu;
    end if;
    if perdeu then
      insert into tempo_settings_hist (setting_id, user_id, key, value, reason) values (old.id, old.user_id, old.key, old.value, 'lista menor: juntada');
      select jsonb_agg(x order by (x->>'from')) into merged from (
        select n as x from jsonb_array_elements(new.value) n
        union all
        select o from jsonb_array_elements(old.value) o
         where not (nids ? coalesce(o->>'rid', (o->>'from') || (o->>'app'), o::text))
           and not (dead ? coalesce(o->>'rid', ''))
      ) u;
      new.value := coalesce(merged, '[]'::jsonb);
    end if;
  elsif (new.key like 'actlog:%' or new.key like 'lixeira:%') and old.value is not null
        and (new.value is null or length(new.value::text) < length(old.value::text)) then
    insert into tempo_settings_hist (setting_id, user_id, key, value, reason) values (old.id, old.user_id, old.key, old.value, 'antes de diminuir');
  end if;
  if random() < 0.02 then delete from tempo_settings_hist where saved_at < now() - interval '60 days'; end if;
  return new;
end $$;

drop trigger if exists tempo_settings_guard on public.tempo_settings;
create trigger tempo_settings_guard before update or delete on public.tempo_settings
  for each row execute function public.tempo_settings_guard();
