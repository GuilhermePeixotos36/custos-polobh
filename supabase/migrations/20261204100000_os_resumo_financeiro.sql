-- OS SIMPLIFICADA DO FINANCEIRO (04/12/2026): nova ação `oss · resumo_financeiro`, que mostra o
-- botão de baixar a OS resumida (fornecedor, item, faturamento e acertos) para o diretor
-- financeiro. Marcada na Coordenação Administrativo-Financeira e na Diretoria Produção; o
-- Administrador de sistema tem tudo. Editável depois em Acessos › Grupos de permissão.
select set_config('polobh.acesso_interno', '1', true);
insert into public.acesso_grupo_permissao (grupo_id, tela, acao)
select id, 'oss', 'resumo_financeiro' from public.acesso_grupo
 where nome in ('Coordenação Administrativo-Financeira', 'Diretoria Produção')
on conflict do nothing;
