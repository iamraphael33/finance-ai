BEGIN;
ALTER TABLE fila ADD COLUMN IF NOT EXISTS arquivo text,
 ADD COLUMN IF NOT EXISTS truncado boolean DEFAULT false,
 ADD COLUMN IF NOT EXISTS fim timestamptz,
 ADD COLUMN IF NOT EXISTS versao int NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS categorias(nome text PRIMARY KEY, ativa boolean DEFAULT true);
INSERT INTO categorias(nome) SELECT unnest(ARRAY['alimentacao','transporte','moradia','saude','educacao','lazer','assinaturas','servicos','compras','outros']) ON CONFLICT DO NOTHING;
CREATE INDEX IF NOT EXISTS fila_ativa ON fila(recebido,id) WHERE estado='pendente';
CREATE TABLE IF NOT EXISTS incidentes(execucao text PRIMARY KEY, fluxo text, etapa text, data timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS decisoes(
 id text REFERENCES fila PRIMARY KEY, acao text NOT NULL, operador text NOT NULL,
 centavos int, categoria text REFERENCES categorias, data timestamptz DEFAULT now());
CREATE OR REPLACE FUNCTION decidir(p jsonb) RETURNS text LANGUAGE plpgsql AS $$
DECLARE m fila%ROWTYPE; a text:=p->>'acao'; c int; k text;
BEGIN
 SELECT * INTO m FROM fila WHERE id=p->>'id' AND versao=(p->>'versao')::int
 AND estado IN ('revisao','possivel_duplicata') FOR UPDATE;
 IF NOT FOUND THEN RETURN 'conflito'; END IF;
 IF a='aprovar' THEN
 c:=(m.resultado->>'centavos')::int; k:=m.resultado->>'categoria';
 ELSIF a='editar' THEN c:=(p->>'centavos')::int; k:=p->>'categoria';
 ELSIF a IS DISTINCT FROM 'rejeitar' THEN RETURN 'invalido'; END IF;
 IF a<>'rejeitar' AND (c IS NULL OR c NOT BETWEEN 1 AND 999999999 OR NOT EXISTS(SELECT FROM categorias WHERE nome=k AND ativa)) THEN RETURN 'invalido'; END IF;
 INSERT INTO decisoes VALUES(m.id,a,p->>'operador',c,k,now());
 UPDATE fila SET estado=CASE WHEN a='rejeitar' THEN 'rejeitado' ELSE 'aprovado' END,versao=versao+1 WHERE id=m.id;
 RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION decidir(jsonb) FROM PUBLIC;
CREATE OR REPLACE VIEW painel AS
 SELECT f.id,origem,texto,arquivo,estado,recebido,versao,tentativas,resultado,
 d.centavos confirmado,d.categoria final,d.data,d.operador,d.acao,
 extract(epoch FROM fim-recebido) segundos FROM fila f LEFT JOIN decisoes d USING(id);
COMMIT;
