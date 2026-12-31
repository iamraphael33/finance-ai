// Teste opcional com o SQL real do workflow, em PostgreSQL embarcado e descartável.
const {PGlite}=require('@electric-sql/pglite')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const {gerar}=require('./casos.cjs')
const {referencia}=require('./decisao.cjs')
const consulta=require('../../workflows/02-ai-processing.json').nodes.find(n=>n.name==='Concluir').parameters.query
const db=new PGlite()
async function run(){
  for(const n of ['01','02'])await db.exec(readFileSync(join(__dirname,'../../database/'+n+'.sql'),'utf8'))
  let total=0,alertas=0
  for(const {doc,id,esperado:e} of [...gerar('dev'),...gerar('final')].filter(x=>x.grupo==='duplicidade')){
    await db.exec('TRUNCATE fila CASCADE')
    const dados=({numero,emissor,valor})=>({documento:numero,cnpj:emissor,centavos:Number(valor.replace(',',''))})
    await db.query("INSERT INTO fila(id,origem,texto,estado,resultado) VALUES ('prev','ocr','simulado','aprovado',$1::jsonb)",
      [JSON.stringify(dados(doc.historico[0]))])
    await db.query("INSERT INTO fila(id,origem,texto,estado,reserva) VALUES ($1,'ocr',$2,'processando',now()+interval '15 minutes')",[id,doc.texto])
    const resultado=dados({...referencia(doc.texto),valor:e.valor})
    const row=await db.query(consulta,[JSON.stringify({id,versao:0,resultado})])
    assert.equal(row.rows[0].estado,e.duplicado?'possivel_duplicata':'revisao',id)
    total++
    if(e.duplicado)alertas++
  }
  assert.equal(total,20)
  assert.equal(alertas,10)
  console.log('SQL OK | 10 duplicatas e 10 controles')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close())
