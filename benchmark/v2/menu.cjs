// Menu de terminal para Docker -it. Nenhum arquivo PowerShell é necessário.
const fs = require('node:fs')
const path = require('node:path')
const {Writable} = require('node:stream')
const {createInterface} = require('node:readline/promises')
const {execFileSync} = require('node:child_process')
const {coletar,relatar,versao} = require('./executar.cjs')

function offline(){
  execFileSync(process.execPath,[path.join(__dirname,'test.cjs')],{stdio:['ignore','inherit','inherit']})
}
async function menu(dir){
  if(!process.stdin.isTTY || !process.stdout.isTTY) throw Error('Use docker run -it em um terminal interativo.')
  fs.mkdirSync(dir,{recursive:true})
  fs.accessSync(dir,fs.constants.W_OK)
  offline()
  let ocultar=false
  const out=new Writable({write(data,enc,done){
    if(ocultar) done()
    else process.stdout.write(data,enc,done)
  }})
  const rl=createInterface({input:process.stdin,output:out,terminal:true,historySize:0})
  const ask=async msg=>(await rl.question(msg)).trim()
  let parar=false
  rl.on('SIGINT',()=>{parar=true;rl.close()})
  rl.on('close',()=>{parar=true})
  try{
    while(!parar){
      console.log('\nFinance AI V2 | '+versao)
      for(const fase of ['dev','final'])for(const nome of ['groq120','google']){
        const file=path.join(dir,versao,fase+'-'+nome+'.json')
        const n=fs.existsSync(file)?Object.keys(JSON.parse(fs.readFileSync(file,'utf8')).itens).length:0
        console.log(fase,nome,n+'/100')
      }
      console.log('1 Teste offline | 2 Groq 120B | 3 Gemini | 4 Comparar | 0 Sair')
      const op=await ask('Opção: ')
      if(op==='0')break
      if(op==='1'){offline();continue}
      if(!['2','3','4'].includes(op))continue
      const fase=await ask('Fase (dev ou final): ')
      if(!['dev','final'].includes(fase))continue
      try{
        if(op==='4'){
          console.table(relatar(dir,fase).resumo)
          console.log('Pasta dos relatórios: '+versao)
          continue
        }
        const nome=op==='2'?'groq120':'google'
        const n=await ask('Máximo de chamadas REAIS para '+nome+' (1 a 100, pode gerar custo, Enter cancela): ')
        if(!/^(100|[1-9][0-9]?)$/.test(n))continue
        if(!process.stdin.isRaw) throw Error('Terminal sem entrada protegida.')
        process.stdout.write('Chave de '+nome+' (oculta, Enter cancela se vazia): ')
        let key
        ocultar=true
        try{key=await ask('')}finally{ocultar=false;console.log()}
        if(!key)continue
        try{await coletar(dir,fase,nome,Number(n),key)}finally{key=undefined}
      }catch(e){console.error(e.message)}
    }
  }finally{rl.close()}
}
module.exports=menu
if(require.main===module)menu('/dados').catch(e=>{console.error(e.message);process.exitCode=1})
