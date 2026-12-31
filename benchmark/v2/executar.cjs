const fs=require('node:fs'), path=require('node:path')
const {createHash}=require('node:crypto')
const {setTimeout:pausar}=require('node:timers/promises')
const {gerar}=require('./casos.cjs')
const {comparar,csv}=require('./relatorio.cjs')
const {modelos,limites,consultar}=require('./api.cjs')
const {prompt}=require('./decisao.cjs')
const hash=createHash('sha256')
for(const file of ['casos.cjs','decisao.cjs','api.cjs','relatorio.cjs','../../workflows/validate.cjs']){
  hash.update(fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n'))
}
const versao=hash.update(JSON.stringify(modelos)).digest('hex').slice(0,16)
const ler=(p,d)=>fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):d
function salvar(p,obj){
  const tmp=p+'.tmp'
  fs.writeFileSync(tmp,typeof obj==='string'?obj:JSON.stringify(obj,null,2),{mode:0o600,flush:true})
  fs.renameSync(tmp,p)
}
async function coletar(dir,fase,nome,max,key,opts={}){
  if(!Object.hasOwn(modelos,nome)||!['dev','final'].includes(fase)||!Number.isInteger(max)||max<1||max>100)
    throw Error('Use dev ou final, groq120 ou google e de 1 a 100 novos casos')
  if(!key.trim())throw Error('Chave ausente')
  const {now=Date.now,wait=pausar,send=fetch,log=console.log}=opts
  const pasta=path.join(dir,versao)
  fs.mkdirSync(pasta,{recursive:true})
  const lock=path.join(dir,nome+'.lock')
  if(fs.existsSync(lock))throw Error('Execução em curso ou trava residual. Consulte o README.')
  fs.closeSync(fs.openSync(lock,'wx'))
  try{
    if(fase==='final' && !fs.existsSync(path.join(pasta,'dev-relatorio.json')))
      throw Error('Conclua e compare o dev antes de abrir a validação final')
    const file=path.join(pasta,fase+'-'+nome+'.json')
    const cota=path.join(dir,nome+'-cota.json')
    const dados=ler(file,{versao,fase,nome,prompt,itens:{}})
    const historico=ler(cota,{tentativas:[],proxima:0})
    const {dia,pausa}=limites[nome]
    let novos=0
    for(const {id,doc} of gerar(fase)){
      if(dados.itens[id])continue
      if(novos>=max)break
      historico.tentativas=historico.tentativas.filter(t=>now()-t<86400000)
      if(historico.tentativas.length>=dia)
        throw Error('Cota local de 24 h atingida. Retome depois de '+new Date(historico.tentativas[0]+86400000).toISOString())
      const delay=historico.proxima-now()
      if(delay>pausa+1000)throw Error('Retome depois de '+new Date(historico.proxima).toISOString())
      if(delay>0)await wait(delay)
      historico.tentativas.push(now())
      historico.proxima=now()+pausa
      salvar(cota,historico)
      const item=await consultar(nome,doc,key.trim(),send)
      historico.proxima=now()+Math.max(pausa,(item.espera||0)*1000)
      if(item.erro){
        salvar(cota,historico)
        throw Error(item.erro+' em '+id+'. Retome a mesma fase. Verifique credencial ou cota.')
      }
      dados.itens[id]=item
      salvar(file,dados)
      salvar(cota,historico)
      novos++
      const todos=Object.values(dados.itens)
      const tokens=todos.every(x=>x.usd!==null)?todos.reduce((n,x)=>n+x.input+x.output,0):'n/d'
      log('['+todos.length+'/100] '+nome+' '+id+' | '+item.ms+' ms | tokens acumulados '+tokens)
    }
    log(novos+' novos. '+Object.keys(dados.itens).length+'/100 salvos em '+file)
    return dados
  } finally { fs.unlinkSync(lock) }
}
function relatar(dir,fase){
  const casos=gerar(fase), pasta=path.join(dir,versao)
  const [A,B]=Object.keys(modelos).map(nome=>{
    const d=ler(path.join(pasta,fase+'-'+nome+'.json'),null)
    if(d?.versao!==versao||d.nome!==nome||d.fase!==fase||
      !casos.every(c=>d.itens[c.id]?.model===modelos[nome][0]))throw Error('Faltam casos em '+nome+' / '+fase)
    return d.itens
  })
  const r=comparar(casos,A,B)
  const base=path.join(pasta,fase+'-relatorio')
  salvar(base+'.csv',csv(r.resumo))
  salvar(base+'.json',{versao,fase,prompt,modelos,casos,A,B,...r})
  return r
}
module.exports={coletar,relatar,versao}
if(require.main===module){
  const [acao,fase,nome,max]=process.argv.slice(2)
  const dir='/dados'
  async function main(){
    console.log('Finance AI V2 | '+versao)
    if(acao==='status'){
      for(const f of ['dev','final'])for(const n of Object.keys(modelos)){
        const d=ler(path.join(dir,versao,f+'-'+n+'.json'),{itens:{}})
        console.log(f,n,Object.keys(d.itens).length+'/100')
      }
    }else if(acao==='comparar') console.table(relatar(dir,fase).resumo)
    else if(acao==='real') await coletar(dir,fase,nome,Number(max),fs.readFileSync(0,'utf8'))
    else throw Error('Escolha status, real ou comparar')
  }
  main().catch(e=>{console.error(e.message);process.exitCode=1})
}
