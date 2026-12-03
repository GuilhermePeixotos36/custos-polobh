-- =====================================================================
-- FORNECEDOR COM VÁRIAS CONTAS BANCÁRIAS   (03/12/2026, pedido do Tiago)
--
-- O cadastro tinha UMA conta (`dados_bancarios`) e a tela nem a mostrava. Há fornecedor que
-- recebe em mais de uma. `contas_bancarias` é a lista (tipo PF/PJ, banco, agência, conta, Pix);
-- `dados_bancarios` continua sendo a conta principal/última usada, para o que já lê dela.
--
-- A lista nasce com o que já se sabe: a conta do cadastro e as contas diferentes que o mesmo
-- CPF/CNPJ já usou nas OSs. Na OS, "Dados bancários" passa a escolher entre elas.
-- =====================================================================
alter table public.fornecedores add column if not exists contas_bancarias jsonb not null default '[]'::jsonb;

with conta_vazia as (select '{"tipoConta":"","banco":"","agencia":"","conta":"","chavePix":""}'::jsonb as v),
candidatas as (
  -- a do cadastro primeiro (ordem 0), depois as das OSs, da mais nova para a mais antiga
  select f.id as fornecedor_id, f.dados_bancarios as conta, 0 as ordem, f.criado_em as em
    from public.fornecedores f
  union all
  select f.id, o.fornecedor -> 'dadosBancarios', 1, o.criado_em
    from public.fornecedores f
    join public.oss o
      on regexp_replace(coalesce(o.fornecedor ->> 'cnpj', ''), '\D', '', 'g') = regexp_replace(coalesce(f.cnpj, ''), '\D', '', 'g')
     and length(regexp_replace(coalesce(f.cnpj, ''), '\D', '', 'g')) in (11, 14)
),
limpas as (
  select fornecedor_id, ordem, em,
         jsonb_build_object(
           'tipoConta', coalesce(btrim(conta ->> 'tipoConta'), ''),
           'banco', coalesce(btrim(conta ->> 'banco'), ''),
           'agencia', coalesce(btrim(conta ->> 'agencia'), ''),
           'conta', coalesce(btrim(conta ->> 'conta'), ''),
           'chavePix', coalesce(btrim(conta ->> 'chavePix'), '')
         ) as conta
    from candidatas
   where jsonb_typeof(conta) = 'object'
     and (coalesce(btrim(conta ->> 'banco'), '') <> '' or coalesce(btrim(conta ->> 'conta'), '') <> '' or coalesce(btrim(conta ->> 'chavePix'), '') <> '')
),
unicas as (
  -- mesma conta = mesmo banco + agência + conta + Pix (sem caixa nem pontuação)
  select distinct on (fornecedor_id, chave) fornecedor_id, conta, ordem, em
    from (
      select *, lower(regexp_replace(conta->>'banco' || '|' || (conta->>'agencia') || '|' || (conta->>'conta') || '|' || (conta->>'chavePix'), '[\s.\-/]', '', 'g')) as chave
        from limpas
    ) x
   order by fornecedor_id, chave, ordem, em desc
),
listas as (
  select fornecedor_id, jsonb_agg(conta order by ordem, em desc) as contas from unicas group by fornecedor_id
)
update public.fornecedores f set contas_bancarias = l.contas
  from listas l
 where l.fornecedor_id = f.id and f.contas_bancarias = '[]'::jsonb;

-- Rede de segurança: a conta principal sempre está na lista. Quem grava o fornecedor sem mandar
-- a lista (tela antiga, outra rotina) não apaga as contas, e a conta nova usada numa OS entra.
create or replace function private.conta_principal_na_lista()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_p jsonb := new.dados_bancarios;
  v_chave text;
begin
  if new.contas_bancarias is null or jsonb_typeof(new.contas_bancarias) <> 'array' then
    new.contas_bancarias := '[]'::jsonb;
  end if;
  if jsonb_typeof(v_p) = 'object'
     and (coalesce(btrim(v_p ->> 'banco'), '') <> '' or coalesce(btrim(v_p ->> 'conta'), '') <> '' or coalesce(btrim(v_p ->> 'chavePix'), '') <> '') then
    v_chave := lower(regexp_replace(coalesce(v_p->>'banco','') || '|' || coalesce(v_p->>'agencia','') || '|' || coalesce(v_p->>'conta','') || '|' || coalesce(v_p->>'chavePix',''), '[\s.\-/]', '', 'g'));
    if not exists (
      select 1 from jsonb_array_elements(new.contas_bancarias) c
       where lower(regexp_replace(coalesce(c->>'banco','') || '|' || coalesce(c->>'agencia','') || '|' || coalesce(c->>'conta','') || '|' || coalesce(c->>'chavePix',''), '[\s.\-/]', '', 'g')) = v_chave
    ) then
      new.contas_bancarias := new.contas_bancarias || jsonb_build_array(jsonb_build_object(
        'tipoConta', coalesce(v_p->>'tipoConta', ''), 'banco', coalesce(btrim(v_p->>'banco'), ''),
        'agencia', coalesce(btrim(v_p->>'agencia'), ''), 'conta', coalesce(btrim(v_p->>'conta'), ''),
        'chavePix', coalesce(btrim(v_p->>'chavePix'), '')));
    end if;
  end if;
  return new;
end; $$;
revoke all on function private.conta_principal_na_lista() from public;

drop trigger if exists fornecedores_conta_principal_na_lista on public.fornecedores;
create trigger fornecedores_conta_principal_na_lista
  before insert or update of dados_bancarios, contas_bancarias on public.fornecedores
  for each row execute function private.conta_principal_na_lista();
