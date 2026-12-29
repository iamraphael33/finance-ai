// Banco descartável. Executa o SQL e os nós Code do projeto, sem rede.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {PGlite} = require('@electric-sql/pglite')
const nodes = new Map()
for (const file of ['01-ingestion','02-ai-processing','03-human-approval','04-recovery']) {
  for (const n of require('../workflows/'+file+'.json').nodes) nodes.set(n.name,n.parameters)
}
function code(name,json,row) {
  const get = name => {
    assert.equal(name,'Reservar')
    return {item:{json:row}}
  }
  return new Function('$json','$',nodes.get(name).jsCode)(json,get).json
}
async function run(db) {
  for (const n of ['01','02']) await db.exec(readFileSync('database/'+n+'.sql','utf8'))
  async function sql(name,data) {
    return (await db.query(nodes.get(name).query,data ? [JSON.stringify(data)] : [])).rows
  }
  await db.exec("DELETE FROM fila WHERE id='demo'")
  const cases = [
    ['Mercado 20/12/2026 TOTAL 42,90','42,90','aprovar'],
    ['Mercado 20/12/2026 TOTAL 42,90','42,90','rejeitar'],
    ['SUB TOTAL 42,90','42,90','editar'],
    ['(R$ 1.042,90)','1042,90','rejeitar'],
    ['TOTAL 48,00','84,00','rejeitar']
  ]
  for(const [i,[texto]] of cases.entries()) {
    await db.query("INSERT INTO fila(id,origem,texto,estado) VALUES ($1,'ocr',$2,'recebido')",[String(i),texto])
  }
  assert.equal((await sql('Receber extrações')).length,5)
  const rows = (await sql('Reservar')).sort((a,b)=>a.id.localeCompare(b.id))
  assert.equal(rows.length,5)
  for(const row of rows) {
    const [texto,valor,acao] = cases[row.id]
    const request = code('Preparar',row)
    assert.equal(request.messages.at(-1).content,texto)
    assert.ok(request.format.properties.categoria.enum.includes('outros'))
    const content = JSON.stringify({valor,categoria:'outros',estabelecimento:'Mercado',documento:'',cnpj:'',data:'20/12/2026'})
    const payload = code('Validar',{message:{content}},row)
    if(Number(row.id)>=2) assert.ok(payload.resultado.motivo)
    else assert.equal(payload.resultado.centavos,4290)
    const [result] = await sql('Concluir',payload)
    assert.equal(code('Verificar',result).estado,row.id==='1'?'possivel_duplicata':'revisao')
    const decision = {id:row.id,versao:row.versao,operador:'teste',acao}
    if(payload.resultado.motivo)
      assert.equal((await sql('Registrar',{...decision,acao:'aprovar'}))[0].status,'invalido')
    if(acao==='editar') Object.assign(decision,{centavos:1250,categoria:'outros'})
    assert.equal((await sql('Registrar',decision))[0].status,'ok')
    assert.equal((await sql('Registrar',decision))[0].status,'conflito')
  }
  const [balance] = (await db.query('SELECT sum(confirmado)::int total FROM painel')).rows
  assert.equal(balance.total,5540)
  await db.exec("INSERT INTO fila(id,origem,texto) VALUES ('retry','ocr','TOTAL 42,90')")
  for(let i=1;i<=3;i++) {
    const [row] = await sql('Reservar')
    const failure = code('Validar',{error:'timeout'},row)
    assert.equal((await sql('Concluir',failure))[0].estado,i===3?'erro':'pendente')
    assert.equal((await sql('Reservar')).length,0)
    await db.exec("UPDATE fila SET reserva=now()-interval '1 second' WHERE estado='pendente'")
  }
  assert.equal((await db.query('SELECT sum(confirmado)::int total FROM painel')).rows[0].total,5540)
  assert.equal((await db.query('SELECT count(*)::int n FROM decisoes')).rows[0].n,5)
  console.log('Fluxo OK | 5 decisões | 5540 centavos | falha isolada após 3 tentativas')
}
const db = new PGlite()
run(db).finally(()=>db.close()).catch(e=>{console.error(e); process.exitCode=1})
