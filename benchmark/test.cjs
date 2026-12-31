const assert=require('node:assert/strict')
const {avaliar,executar,provedores}=require('./run.cjs')
const casos=require('./casos.json')
const resposta=([,valor,categoria])=>JSON.stringify({valor:valor??'',categoria:categoria??'outros'})
async function test(){
  assert.equal(new Set(casos.map(c=>c[0])).size,24)
  for(const c of casos){
    assert.ok(avaliar(c,resposta(c)).completo,c[0])
    assert.equal(avaliar(c,'invalid').completo,false)
    if(c[3]==='risco') for(const texto of c[0].match(/[\d.]+,\d{2}/g)||[])
      assert.equal(avaliar(c,JSON.stringify({valor:texto.replaceAll('.',''),categoria:'outros'})).passou,false,c[0])
  }
  const reports=[]
  for(const nome of Object.keys(provedores)){
    const pausas=[]
    let tempo=0
    const r=await executar(nome,24,'fake',async(url,opts)=>{
      const body=JSON.parse(opts.body)
      tempo+=450
      assert.equal(body.model,provedores[nome][0])
      if(nome==='groq120'){
        assert.equal(body.model,'openai/gpt-oss-120b')
        assert.equal(body.reasoning_effort,'low')
        assert.equal(url,'https://api.groq.com/openai/v1/chat/completions')
      }
      const c=casos.find(c=>c[0]===body.messages[1].content)
      return Response.json({choices:[{finish_reason:'stop',message:{content:resposta(c)}}],
        usage:{prompt_tokens:1000,completion_tokens:200}})
    },async ms=>{ pausas.push(ms); tempo+=ms },()=>tempo)
    const intervalo={groq:13000,groq120:13000,google:5000,openai:7000}[nome]
    assert.deepEqual(pausas,intervalo?Array(23).fill(intervalo):[])
    assert.equal(tempo,24*450+23*intervalo)
    assert.ok(r.itens.every(x=>x.ms===450))
    assert.equal(r.p95ms,450)
    reports.push(r)
    assert.equal(r.valores,16)
    assert.equal(r.categorias,16)
    assert.equal(r.complexos,8)
    assert.equal(r.abstencoes,8)
    assert.equal(r.riscosAceitos,0)
    assert.equal(new Set(r.itens.map(x=>x.id)).size,24)
    const custo={openai:0.0048,groq:0.005808,groq120:0.011328,google:0.0132}
    assert.ok(Math.abs(r.usdEstimado-custo[nome])<1e-9)
    const falha=await executar(nome,3,'fake',async()=>new Response('',{status:429,headers:{'Retry-After':'45'}}))
    assert.equal(falha.interrompido,'HTTP 429')
    assert.equal(falha.esperarSegundos,45)
    assert.equal(falha.itens.length,0)
  }
  for(const code of ['credit_balance_exhausted','rate_limit_exceeded','insufficient_quota','desconhecido']){
    let chamadas=0
    const falha=await executar('openai',3,'fake',async()=>{
      chamadas++
      return Response.json({error:{code,message:'privado'}},{status:429})
    })
    assert.equal(chamadas,1)
    assert.equal(falha.codigo,code==='desconhecido'?undefined:code)
    assert.ok(!JSON.stringify(falha).includes('privado'))
  }
  const comparar=require("./compare.cjs")
  assert.equal(comparar(reports)[0].qualidade,80)
  reports[0].itens[2].passou=true
  assert.equal(comparar(reports)[0].nota,null)
  assert.equal(comparar(reports.slice(1)).length,3)
  assert.equal(comparar(reports.filter(r=>r.model!=='openai/gpt-oss-120b')).length,3)
  assert.throws(()=>comparar(reports.slice(2)))
  assert.throws(()=>comparar([reports[1],reports[1],reports[2]]))
  reports[1].itens[0].usd=null
  assert.throws(()=>comparar(reports))
  console.log('24 gabaritos e 4 adaptadores simulados OK. Nenhuma inferência real.')
}
test().catch(e=>{console.error(e);process.exitCode=1})
