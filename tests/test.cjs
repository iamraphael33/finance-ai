const fs=require('fs'),assert=require('node:assert/strict'),validar=require('../workflows/validate.cjs')
const queries={}
for(const f of fs.readdirSync('workflows').filter(s=>s.endsWith('.json'))){
 const w=require('../workflows/'+f)
 assert(!w.active)
 for(const n of w.nodes){
 if(n.parameters.query)queries[n.name]=n.parameters.query
 if(n.parameters.jsCode)new Function('$json','$',n.parameters.jsCode)
 if(n.name==='Validar')assert(n.parameters.jsCode.includes(validar.toString()))
 }
 for(const edge of Object.values(w.connections))assert(w.nodes.some(n=>n.name===edge.main[0][0].node))
}
const input=(texto,valor='42,90',origem='ocr',truncado=false)=>validar({texto,categorias:['outros'],origem,truncado},JSON.stringify({categoria:'outros',valor}))
const groups=[
 [25,i=>['TOTAL R$ '+i+',90',i+',90',i*100+90]],
 [15,i=>['SUBTOTAL '+i+',90 TOTAL 1.042,90 TROCO 42,90','1042,90',104290]],
 [10,i=>['R$ '+i+',?0','42,90',undefined]],
 [15,i=>['gastei '+i+' reais e cinquenta centavos',i+',50',i*100+50,'audio']],
 [10,i=>['ruído '+i+' reais e ...','42,90',undefined,'audio']],
 [10,i=>['TOTAL '+i+',00 PAGO '+i+',00',i+',00',i*100]],
 [10,i=>['TOTAL '+i+'.042,90',i+'042,90',i*100000+4290]],
 [5,i=>['TOTAL 42,90 '+i,'42,90',undefined,'ocr',true]]
]
let count=0
for(const [n,gen] of groups)for(let i=1;i<=n;i++){
 const [t,v,c,o,cut]=gen(i)
 assert.equal(input(t,v,o,cut).centavos,c,t);count++
}
console.log(count,'casos sintéticos de validação')
for(const t of ['TOTAL 1.042,90 TROCO 42,90','−42,90','- 42,90','42,90%','US$ 42,90','42,90 e 9,00','Troco 42,90','TOTAL 42,90 TOTAL 42,90'])assert(input(t).motivo,t)
assert.equal(input('gastei quarenta e dois reais e noventa centavos','42,90','audio').centavos,4290)
async function banco(){
 const {PGlite}=require('@electric-sql/pglite'),db=new PGlite()
 for(const n of ['01','02','02'])await db.exec(fs.readFileSync('database/'+n+'.sql','utf8'))
 async function q(k,p){return (await db.query(queries[k],p?[JSON.stringify(p)]:[])).rows}
 await db.exec("insert into fila(id,origem,texto,estado) select i::text,'audio','teste','recebido' from generate_series(1,4) i")
 await q('Receber extrações')
 const rows=await q('Reservar')
 assert.equal(rows.length,5);assert.equal((await q('Reservar')).length,0)
 for(const [i,m] of rows.entries()){
 if(i===4)break
 const obj={...m,resultado:i===3?{}:{centavos:4290,categoria:'outros',estabelecimento:'loja',data:'hoje'}}
 const result=await q('Concluir',obj)
 if(i===1)assert.equal(result[0].estado,'possivel_duplicata')
 assert.equal((await q('Concluir',obj))[0].estado,'reserva_perdida')
 const d={...m,operador:'teste',acao:['aprovar','editar','rejeitar','aprovar'][i],centavos:100,categoria:'outros'}
 assert.equal((await q('Registrar',d))[0].status,i===3?'invalido':'ok')
 if(i<3)assert.equal((await q('Registrar',d))[0].status,'conflito')
 }
 assert.equal(Number((await db.query('select sum(confirmado) s from painel')).rows[0].s),4390)
 await db.exec("update fila set tentativas=3,reserva=now()-interval '1 minute' where estado='processando'")
 assert.equal((await q('Recuperar'))[0].estado,'erro')
 await db.exec(fs.readFileSync("tests/metrics.sql","utf8"))
 await db.close()
 console.log('SQL OK')
}
if(process.argv.includes('--db'))banco().catch(e=>{console.error(e.message);process.exitCode=1})

assert.equal(input('Total R$ 40,00. Troco R$ 60,00','40,00').centavos,4000)
assert.equal(input('Total 40,00.','40,00').centavos,4000)
for(const t of ['40,000','40,00.50','40,00,10'])assert.ok(input(t,'40,00').motivo)
const corrida=(texto,categoria)=>validar({texto,categorias:['transporte','alimentacao']},JSON.stringify({valor:'25,00',categoria}))
assert.ok(corrida('Corrida de Uber R$ 25,00','alimentacao').motivo)
assert.equal(corrida('Corrida de Uber R$ 25,00','transporte').centavos,2500)
assert.equal(corrida('Uber Eats R$ 25,00','alimentacao').centavos,2500)

for(const texto of ['SUB TOTAL 42,90','Sub-total R$ 42,90','SUB\nTOTAL 42,90'])
 assert.equal(input(texto).motivo,'Total ambíguo')
assert.equal(input('SUB TOTAL 45,00 TOTAL R$ 42,90').centavos,4290)
assert.equal(input('(R$ 1.042,90)','1042,90').motivo,'Verifique moeda ou sinal')
assert.equal(validar({texto:'TOTAL 42,90',categorias:null},'{}').motivo,'Categoria inválida')
