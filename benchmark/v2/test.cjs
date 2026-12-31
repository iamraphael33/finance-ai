const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {gerar,tipos}=require('./casos.cjs')
const {analisar,decidir,prompt}=require('./decisao.cjs')
const {coletar,relatar,versao}=require('./executar.cjs')
const {comparar}=require('./relatorio.cjs')
async function test(dir){
  const dev=gerar('dev'), final=gerar('final'), casos=dev.concat(final)
  assert.equal(dev.length,100)
  assert.equal(final.length,100)
  assert.equal(new Set(casos.map(x=>x.doc.texto)).size,200)
  assert.equal(new Set(casos.map(x=>x.id)).size,200)
  assert.deepEqual(tipos.map(t=>casos.filter(x=>x.grupo===t).length),[30,25,20,20,15,20,15,20,15,20])
  const refs=new Map()
  for(const {doc,esperado:e} of casos){
    const resp=JSON.stringify({valor:e.valor??'',categoria:e.categoria??'outros'})
    refs.set(doc.texto,resp)
    const x=analisar(doc,resp)
    assert.equal(x.valido,!!e.valor,doc.texto)
    assert.equal(x.duplicado,e.duplicado)
    if(!e.valor){
      for(const v of doc.texto.match(/[0-9]+,[0-9]{2}/g)||[])
        assert.ok(!analisar(doc,JSON.stringify({valor:v,categoria:'outros'})).valido,doc.texto)
    }
  }
  const {id,doc,esperado}=dev[0], correto=analisar(doc,refs.get(doc.texto))
  const ruim=analisar(doc,'{'), errado={...correto,categoria:'outros'}
  const fazer=(a,b)=>comparar([dev[0]],{[id]:{...a,ms:2,usd:0.2}},{[id]:{...b,ms:4,usd:0.1}})
  const recupera=fazer(ruim,correto)
  assert.equal(recupera.resumo[3].recuperados,1)
  assert.equal(recupera.resumo[3].mediaMs,6)
  assert.equal(recupera.resumo[2].mediaMs,4)
  assert.equal(fazer(correto,errado).resumo[2].conflitos,1)
  assert.equal(fazer(correto,errado).resumo[1].introduzidos,1)
  assert.equal(decidir(doc,correto,errado,'paralelo',false).proposto,false)
  assert.ok(!decidir(doc,correto,errado,'condicional',false).usaB)
  assert.ok(decidir(doc,correto,errado,'condicional',true).usaB)
  assert.ok(esperado.valor)
  let tempo=100000000,calls=0,bloquear=true
  const opts={now:()=>tempo,wait:async ms=>{tempo+=ms},log:()=>{},send:async(url,opt)=>{
    calls++
    if(calls===3&&bloquear)return new Response('',{status:429,headers:{'retry-after':'60'}})
    const req=JSON.parse(opt.body)
    assert.equal(req.messages.length,2)
    assert.equal(req.messages[0].content,prompt)
    const content=refs.get(req.messages[1].content)
    assert.ok(content)
    return Response.json({choices:[{message:{content},finish_reason:'stop'}],
      usage:{prompt_tokens:123,completion_tokens:45}})
  }}
  const lote=(fase,nome,max=100)=>coletar(dir,fase,nome,max,'CHAVE-FICTICIA',opts)
  await assert.rejects(lote('final','google'),/dev/)
  await assert.rejects(lote('dev','google'),/429/)
  await assert.rejects(lote('dev','google'),/Retome depois/)
  assert.throws(()=>relatar(dir,'dev'),/Faltam/)
  bloquear=false
  tempo+=60001
  await lote('dev','google')
  assert.equal(calls,101)
  await lote('dev','google')
  assert.equal(calls,101)
  await lote('dev','groq120')
  const r=relatar(dir,'dev')
  assert.equal(r.detalhes.length,400)
  assert.ok(r.resumo.every(x=>x.acertosCandidato===100&&x.riscosAceitos===0))
  await assert.rejects(lote('final','groq120'),/Cota local/)
  tempo+=86400001
  await lote('final','groq120')
  await lote('final','google')
  assert.equal(calls,401)
  assert.equal(relatar(dir,'final').resumo.length,4)
  for(const file of fs.readdirSync(path.join(dir,versao))){
    const texto=fs.readFileSync(path.join(dir,versao,file),'utf8')
    assert.ok(!texto.includes('CHAVE-FICTICIA'))
  }
  console.log('V2 OK | 200 casos, 4 estrategias, retomada, cotas, JSON e CSV | sem chamadas reais')
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'financev2-'))
test(dir).catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
