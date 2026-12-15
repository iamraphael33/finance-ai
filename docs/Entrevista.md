# Guia de entrevista

**Em 30 segundos** — O Finance AI organiza despesas recebidas por imagem e áudio. O modelo propõe uma categoria e um valor. Uma regra confere se o valor aparece na origem. A pessoa revisa a proposta antes de usá-la.

**Demonstração** — Mostre o total de R$ 51,40, repita o metrô e explique a pendência da padaria. Depois apresente o fluxo avançado, deixando claro que a demo começa com texto.

**Por que centavos?** Somar inteiros evita diferenças de arredondamento de ponto flutuante. O contrato atual aceita apenas reais em formato restrito.

**Como controlar duplicatas?** A demo compara linhas idênticas. O serviço usa hash do arquivo e chave primária. Uma nova foto da mesma compra gera outro hash. Duas viagens iguais podem ser compras legítimas.

**Como lidar com concorrência?** Uma operação SQL reserva a linha com SKIP LOCKED. O número da tentativa protege contra gravações atrasadas. Uma análise lenta ainda pode gerar inferência repetida.

**Como avaliar o agente?** Mediria acerto de centavos, categorias e taxa de revisão por modalidade. A correspondência textual não detecta um OCR errado que pareça válido. O agente pode consultar a ferramenta local, sem permissão para executar SQL ou pagamentos.
