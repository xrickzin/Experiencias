-- Avisos (ADR 046): os eventos entram numa fila já com o horário de envio (nunca entre 22h e 8h no fuso
-- do Laço) e, a cada minuto, o que venceu vai para o serviço de push do Expo pelo pg_net, direto do
-- banco. Sem Edge Function e sem segredo guardado: o token do aparelho é o endereço.

create extension if not exists pg_net;

-- ---------------------------------------------------------------------------------------------
-- Preferências: cada tipo de aviso pode ser desligado pela própria pessoa, em Ajustes.
-- ---------------------------------------------------------------------------------------------
alter table public.membros
  add column avisar_outra_pessoa boolean not null default true,
  add column avisar_comeco boolean not null default true,
  add column avisar_impressao boolean not null default true;

-- A política `membros_edita_o_proprio_nome` já limita a escrita à própria linha.
grant update (avisar_outra_pessoa, avisar_comeco, avisar_impressao) on public.membros to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Aparelhos: o token de push de cada celular, de quem está entrando nele agora.
-- ---------------------------------------------------------------------------------------------
create table public.dispositivos (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[^]]+\]$'),
  membro_id uuid not null references public.membros (id) on delete cascade,
  atualizado_em timestamptz not null default now()
);

create index dispositivos_membro_id_idx on public.dispositivos (membro_id);
-- Sem acesso direto: só pelas funções abaixo.
alter table public.dispositivos enable row level security;

-- O mesmo celular pode trocar de pessoa (sair e entrar com outra conta): o token passa a ser dela.
create function public.registrar_dispositivo(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := public.meu_membro_id();
begin
  if eu is null then
    raise exception 'sem_laco';
  end if;
  insert into public.dispositivos (token, membro_id) values (p_token, eu)
    on conflict (token) do update set membro_id = eu, atualizado_em = now();
end;
$$;

-- Ao sair da conta, o celular deixa de receber os avisos dela.
create function public.esquecer_dispositivo(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.dispositivos where token = p_token and membro_id = public.meu_membro_id();
$$;

revoke all on function public.registrar_dispositivo(text) from public, anon;
revoke all on function public.esquecer_dispositivo(text) from public, anon;
grant execute on function public.registrar_dispositivo(text) to authenticated;
grant execute on function public.esquecer_dispositivo(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- A fila. Só o servidor lê e escreve.
-- ---------------------------------------------------------------------------------------------
create table public.avisos (
  id bigint generated always as identity primary key,
  membro_id uuid not null references public.membros (id) on delete cascade,
  tipo text not null check (tipo in ('outra_pessoa', 'comeco', 'impressao')),
  titulo text not null,
  corpo text not null,
  experiencia_id uuid references public.experiencias (id) on delete cascade,
  -- Um mesmo acontecimento nunca avisa duas vezes.
  chave text not null unique,
  enviar_em timestamptz not null,
  enviado_em timestamptz,
  -- 'enviado', 'desligado' (preferência), 'sem_aparelho', 'ja_escreveu', 'vencido'
  resultado text
);

create index avisos_pendentes_idx on public.avisos (enviar_em) where enviado_em is null;
alter table public.avisos enable row level security;

-- O instante em que o aviso pode sair: fora do silêncio das 22h às 8h, no fuso do Laço.
create function public.interno_horario_de_aviso(p_laco uuid, p_quando timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare
  fuso text := coalesce((select l.fuso from public.lacos l where l.id = p_laco), 'America/Sao_Paulo');
  local timestamp := p_quando at time zone fuso;
  hora int := extract(hour from local);
begin
  if hora >= 22 then
    return ((local::date + 1) + time '08:00') at time zone fuso;
  elsif hora < 8 then
    return (local::date + time '08:00') at time zone fuso;
  end if;
  return p_quando;
end;
$$;

-- A preferência da pessoa para um tipo de aviso.
create function public.interno_quer_aviso(p_membro uuid, p_tipo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_tipo
    when 'outra_pessoa' then m.avisar_outra_pessoa
    when 'comeco' then m.avisar_comeco
    when 'impressao' then m.avisar_impressao
    else false
  end
  from public.membros m where m.id = p_membro
$$;

create function public.interno_avisar(
  p_membro uuid, p_tipo text, p_titulo text, p_corpo text, p_experiencia uuid, p_chave text,
  p_quando timestamptz default now()
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  laco uuid := (select m.laco_id from public.membros m where m.id = p_membro);
begin
  if laco is null or not coalesce(public.interno_quer_aviso(p_membro, p_tipo), false) then
    return;
  end if;
  insert into public.avisos (membro_id, tipo, titulo, corpo, experiencia_id, chave, enviar_em)
    values (p_membro, p_tipo, p_titulo, p_corpo, p_experiencia, p_chave,
            public.interno_horario_de_aviso(laco, greatest(p_quando, now())))
    on conflict (chave) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Os acontecimentos.
-- ---------------------------------------------------------------------------------------------

-- A outra pessoa escreveu a impressão (só a primeira vez; editar não avisa de novo). A regra de
-- privacidade (ADR 005) esconde até se a outra pessoa escreveu, para quem ainda não escreveu a sua:
-- por isso o aviso só vai para quem já escreveu a própria, e o texto nunca vai nele.
create function public.interno_aviso_de_impressao() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  titulo text := (select e.titulo from public.experiencias e where e.id = new.experiencia_id);
  autor text := (select m.nome from public.membros m where m.id = new.membro_id);
  outro uuid := (select m.id from public.membros m where m.laco_id = new.laco_id and m.id <> new.membro_id limit 1);
begin
  if new.texto is null or (tg_op = 'UPDATE' and old.texto is not null) or outro is null
    or not exists (
      select 1 from public.impressoes i
        where i.experiencia_id = new.experiencia_id and i.membro_id = outro and i.texto is not null
    ) then
    return new;
  end if;
  perform public.interno_avisar(
    outro, 'outra_pessoa', titulo,
    autor || ' também escreveu sobre esse dia. Já dá para ler.',
    new.experiencia_id, 'impressao:' || new.experiencia_id || ':' || new.membro_id);
  return new;
end;
$$;

create trigger impressoes_aviso after insert or update of texto on public.impressoes
  for each row execute function public.interno_aviso_de_impressao();

-- A outra pessoa guardou fotos: um aviso por experiência por dia, por mais fotos que sejam.
create function public.interno_aviso_de_fotos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  e record;
  autor text := (select m.nome from public.membros m where m.id = new.autor_id);
  outro uuid;
  hoje date;
begin
  select x.id, x.titulo, x.laco_id, l.fuso into e
    from public.experiencias x join public.lacos l on l.id = x.laco_id where x.id = new.experiencia_id;
  outro := (select m.id from public.membros m where m.laco_id = e.laco_id and m.id <> new.autor_id limit 1);
  if new.autor_id is null or outro is null then
    return new;
  end if;
  hoje := (now() at time zone e.fuso)::date;
  perform public.interno_avisar(
    outro, 'outra_pessoa', e.titulo, autor || ' guardou fotos novas.',
    e.id, 'fotos:' || e.id || ':' || new.autor_id || ':' || hoje);
  return new;
end;
$$;

create trigger registros_aviso_de_fotos after insert on public.registros
  for each row when (new.tipo = 'foto')
  execute function public.interno_aviso_de_fotos();

-- Começou (à mão ou pela automação da Fase 7) e, ao virar memória, o convite à impressão no dia
-- seguinte às 10h.
create function public.interno_aviso_de_estado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m record;
  fuso text := coalesce((select l.fuso from public.lacos l where l.id = new.laco_id), 'America/Sao_Paulo');
  amanha_as_dez timestamptz := (((now() at time zone fuso)::date + 1) + time '10:00') at time zone fuso;
begin
  if new.estado = old.estado then
    return new;
  end if;
  for m in select id from public.membros where laco_id = new.laco_id loop
    if new.estado = 'vivendo' then
      perform public.interno_avisar(
        m.id, 'comeco', new.titulo, 'Começou. Aproveitem cada pedaço.',
        new.id, 'comeco:' || new.id || ':' || m.id || ':' || (now() at time zone fuso)::date);
    elsif new.estado = 'memoria' then
      perform public.interno_avisar(
        m.id, 'impressao', new.titulo, 'Uma lembrança de ontem. Como foi para você?',
        new.id, 'convite:' || new.id || ':' || m.id, amanha_as_dez);
    end if;
  end loop;
  return new;
end;
$$;

create trigger experiencias_aviso_de_estado after update of estado on public.experiencias
  for each row execute function public.interno_aviso_de_estado();

-- Amanhã começa: na véspera do dia de início, às 19h no fuso do Laço. Roda de hora em hora.
-- `p_agora` existe para os testes.
create function public.gerar_avisos_de_vespera(p_agora timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  e record;
  m record;
  gerados integer := 0;
begin
  for e in
    select x.id, x.titulo, x.laco_id, x.referencia_inicio, l.fuso
      from public.experiencias x join public.lacos l on l.id = x.laco_id
      where x.estado = 'planejamento'
        and x.referencia_precisao in ('data', 'data_horario', 'periodo')
        and x.referencia_inicio = (p_agora at time zone l.fuso)::date + 1
  loop
    for m in select id from public.membros where laco_id = e.laco_id loop
      perform public.interno_avisar(
        m.id, 'comeco', e.titulo, 'Amanhã é o dia.',
        e.id, 'vespera:' || e.id || ':' || m.id || ':' || e.referencia_inicio,
        greatest(p_agora, ((e.referencia_inicio - 1) + time '19:00') at time zone e.fuso));
      gerados := gerados + 1;
    end loop;
  end loop;
  return gerados;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- O envio. Confere de novo a preferência (pode ter sido desligada depois) e, no convite, se a pessoa
-- já escreveu. `p_enviar` false só marca e devolve as mensagens (para os testes, sem rede).
-- ---------------------------------------------------------------------------------------------
create function public.despachar_avisos(p_agora timestamptz default now(), p_enviar boolean default true)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a record;
  tokens text[];
  mensagens jsonb := '[]'::jsonb;
  desta jsonb;
begin
  for a in
    select * from public.avisos
      where enviado_em is null and enviar_em <= p_agora
      order by enviar_em
      limit 100
      for update skip locked
  loop
    -- Um aviso que ficou dois dias parado (servidor fora do ar, por exemplo) já não faz sentido.
    if a.enviar_em < p_agora - interval '2 days' then
      update public.avisos set enviado_em = p_agora, resultado = 'vencido' where id = a.id;
      continue;
    end if;
    if not coalesce(public.interno_quer_aviso(a.membro_id, a.tipo), false) then
      update public.avisos set enviado_em = p_agora, resultado = 'desligado' where id = a.id;
      continue;
    end if;
    if a.tipo = 'impressao' and exists (
      select 1 from public.impressoes i
        where i.experiencia_id = a.experiencia_id and i.membro_id = a.membro_id and i.texto is not null
    ) then
      update public.avisos set enviado_em = p_agora, resultado = 'ja_escreveu' where id = a.id;
      continue;
    end if;
    select array_agg(d.token) into tokens from public.dispositivos d where d.membro_id = a.membro_id;
    if tokens is null then
      update public.avisos set enviado_em = p_agora, resultado = 'sem_aparelho' where id = a.id;
      continue;
    end if;
    select jsonb_agg(jsonb_build_object(
        'to', t, 'title', a.titulo, 'body', a.corpo, 'sound', 'default', 'channelId', 'avisos',
        'data', jsonb_build_object('url', 'laco://experiencia/' || a.experiencia_id)))
      into desta from unnest(tokens) t;
    if p_enviar then
      perform net.http_post(
        url := 'https://exp.host/--/api/v2/push/send',
        body := desta,
        headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb);
    end if;
    mensagens := mensagens || desta;
    update public.avisos set enviado_em = p_agora, resultado = 'enviado' where id = a.id;
  end loop;
  return mensagens;
end;
$$;

-- Só o servidor: nunca o aplicativo.
revoke all on function public.interno_horario_de_aviso(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.interno_quer_aviso(uuid, text) from public, anon, authenticated;
revoke all on function public.interno_avisar(uuid, text, text, text, uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.gerar_avisos_de_vespera(timestamptz) from public, anon, authenticated;
revoke all on function public.despachar_avisos(timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.gerar_avisos_de_vespera(timestamptz) to service_role;
grant execute on function public.despachar_avisos(timestamptz, boolean) to service_role;
grant execute on function public.interno_horario_de_aviso(uuid, timestamptz) to service_role;

-- Mesmo nome: reaplicar substitui o agendamento em vez de duplicar.
select cron.schedule('despachar-avisos', '* * * * *', 'select public.despachar_avisos()');
select cron.schedule('avisos-de-vespera', '5 * * * *', 'select public.gerar_avisos_de_vespera()');
