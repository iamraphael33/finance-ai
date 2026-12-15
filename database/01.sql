CREATE TABLE IF NOT EXISTS fila (
 id text PRIMARY KEY, origem text NOT NULL, texto text NOT NULL,
 recebido timestamptz DEFAULT now(), reserva timestamptz, tentativas int DEFAULT 0,
 estado text DEFAULT 'pendente', resultado jsonb
);
INSERT INTO fila(id,origem,texto) VALUES ('demo','ocr','Mercado TOTAL R$ 42,90') ON CONFLICT DO NOTHING;
