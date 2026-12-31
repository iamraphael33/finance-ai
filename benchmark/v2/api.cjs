const {provedores}=require('../run.cjs')
const {analisar,prompt}=require('./decisao.cjs')
const modelos={groq120:provedores.groq120,google:provedores.google}
const limites={groq120:{dia:100,pausa:13000},google:{dia:500,pausa:5000}}
async function consultar(nome,doc,key,send=fetch){
  const [model,url,,precoIn,precoOut]=modelos[nome]
  const body={model,messages:[{role:'system',content:prompt},{role:'user',content:doc.texto}],
    ...(nome==='google'?{max_tokens:1024}:{max_completion_tokens:1024,reasoning_effort:'low'})}
  const start=performance.now()
  let data
  try{
    const res=await send(url+'/chat/completions',{method:'POST',redirect:'error',
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(45000)})
    if(!res.ok){
      const retry=res.headers.get('retry-after')
      return {erro:'HTTP '+res.status,espera:/^\d+$/.test(retry)?Number(retry):null}
    }
    data=await res.json()
  }catch{return {erro:'Rede, timeout ou resposta inválida'}}
  const ms=Math.round(performance.now()-start)
  const msg=data?.choices?.[0]
  const {prompt_tokens:input,completion_tokens:output}=data?.usage||{}
  const usd=[input,output].every(x=>Number.isSafeInteger(x)&&x>=0)?(input*precoIn+output*precoOut)/1e6:null
  const p=analisar(doc,msg?.finish_reason==='stop'?msg.message?.content:'')
  return {...p,model,versao:data?.model||model,fim:msg?.finish_reason??null,
    input,output,usd,ms,data:new Date().toISOString()}
}
module.exports={modelos,limites,consultar}
