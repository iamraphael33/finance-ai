-- Use no psql com dados fictícios. Medidas do banco excluem o tempo de OCR.
SELECT origem, count(*) entradas,
 count(*) FILTER (WHERE resultado->>'centavos' IS NOT NULL) propostas,
 count(*) FILTER (WHERE estado='erro') erros,
 count(*) FILTER (WHERE acao='editar') edicoes,
 count(acao) decisoes,
 percentile_cont(.50) WITHIN GROUP (ORDER BY segundos) FILTER(WHERE estado IN ('aprovado','rejeitado','revisao','possivel_duplicata')) p50_s,
 percentile_cont(.95) WITHIN GROUP (ORDER BY segundos) FILTER(WHERE estado IN ('aprovado','rejeitado','revisao','possivel_duplicata')) p95_s
FROM painel GROUP BY origem;
-- Crie uma tabela temporária de rótulos independentes para a avaliação.
CREATE TEMP TABLE IF NOT EXISTS referencia(id text PRIMARY KEY, centavos int, categoria text);
-- Após preencher referencia, repita o SELECT abaixo.
SELECT origem, count(*) rotuladas,
 round(avg((resultado->>'centavos' IS NOT NULL)::int),3) cobertura,
 round(avg(((resultado->>'centavos')::int=r.centavos)::int),3) precisao_propostas,
 round(avg(coalesce((resultado->>'categoria'=r.categoria)::int,0)),3) acerto_categoria
 FROM referencia r LEFT JOIN painel USING(id) GROUP BY origem;
