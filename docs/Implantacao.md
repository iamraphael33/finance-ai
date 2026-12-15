# Implantação local

Use Docker Compose, espaço para os modelos e internet no primeiro download. Trabalhe com exemplos sintéticos.

1. Copie `.env.example` para `.env`. Preencha os dois segredos com valores aleatórios longos e distintos. Guarde a chave do n8n. Crie a pasta `entrada` na raiz.
2. Execute na raiz:

```sh
docker compose config --quiet
docker compose up -d --build
docker compose exec ollama ollama pull qwen2.5:7b
docker compose ps
```

3. Abra http://localhost:5683 e importe [Finance.json](../workflows/Finance.json). Nos dois nós PostgreSQL e na memória, use host postgres, porta 5432, usuário e base finance e senha do arquivo local. Use a rede privada do Compose. A memória requer criação de tabela. Configure o modelo com URL http://ollama:11434. Para trocá-lo, baixe outro modelo com ferramentas e selecione-o no nó. O [prompt](../prompts/extracao.txt) está incorporado ao JSON.
4. Execute manualmente com a linha de exemplo do SQL. Confira se o modelo consultou a ferramenta e sugeriu 4290 centavos para o mercado. Veja a fila com:

```sh
docker compose exec postgres psql -U finance -d finance -c "SELECT id,origem,estado,tentativas,resultado FROM fila ORDER BY recebido"
```

5. Coloque em entrada um PNG com “Mercado TOTAL 42,90” e um WAV curto sintetizado com “metrô oito reais e cinquenta centavos”. O serviço verifica a pasta a cada minuto. Também aceita JPG, JPEG, MP3 e M4A até 10 MB. O primeiro áudio baixa o modelo configurado em WHISPER_MODEL. Confira o texto na coluna texto da fila e execute uma vez por item. A fala pode resultar em pendência. Confira cada resultado contra a fonte original.
6. Publique o fluxo localmente só depois da validação. Para parar os serviços preservando os volumes, use `docker compose stop`.

## Diagnóstico

Consulte `docker compose logs --tail 60 extrator n8n ollama`. O extrator repete leituras malsucedidas e limita o texto a 4.000 caracteres. Remova da entrada arquivos problemáticos. O SQL de inicialização só roda com volume vazio. Para reaplicar, use `docker compose exec -T postgres psql -U finance -d finance < database/01.sql`.

A reserva expira em quinze minutos. O agente tenta duas vezes por execução. Após três reservas sem sucesso, inspecione a linha pendente e os logs. Corrija a causa antes de redefinir tentativas e reserva da linha afetada com o fluxo parado. Respostas malformadas seguem para revisão sem valor. A revisão ocorre na fila, sem painel de aprovação. Texto e memória persistem nos volumes. Antes de usar fora da demonstração, defina retenção, controle de acesso, backups e versões fixas das imagens.
