const fs=require('node:fs')
const assert=require('node:assert/strict')
const {provedores}=require('./run.cjs')
const casos=require('./casos.json')
function comparar(reports){
  assert.ok([3,4].includes(reports.length))
  const modelos=new Set(reports.map(r=>r.model))
  assert.equal(modelos.size,reports.length)
  for(const modelo of modelos) assert.ok(Object.values(provedores).some(([id])=>id===modelo))
  const linhas=reports.map(r=>{
    assert.ok(!r.interrompido && r.itens.length===24 && new Set(r.itens.map(x=>x.id)).size===24)
    for(const x of r.itens){
      assert.ok(Number.isInteger(x.id)&&casos[x.id-1]?.[3]===x.grupo)
      assert.ok(Number.isFinite(x.usd)&&x.usd>=0&&Number.isFinite(x.ms)&&x.ms>=0)
    }
    const acertos=k=>r.itens.filter(x=>x[k]===true).length
    const complexos=r.itens.filter(x=>x.grupo==='complexo'&&x.completo).length
    const seguros=r.itens.filter(x=>x.grupo==='risco'&&x.completo).length
    const erros=acertos('passou')
    const qualidade=30*acertos('valor')/16+20*acertos('categoria')/16+15*complexos/8+15*seguros/8
    return {modelo:r.model,qualidade,erros,p95:r.itens.map(x=>x.ms).sort((a,b)=>a-b)[22],
      usd:r.itens.reduce((s,x)=>s+x.usd,0)}
  })
  const menor=k=>Math.min(...linhas.map(x=>x[k]))
  return linhas.map(x=>({...x,nota:x.erros?null:x.qualidade+
    10*(x.p95?menor('p95')/x.p95:1)+10*(x.usd?menor('usd')/x.usd:1)}))
}
module.exports=comparar
if(require.main===module)console.table(comparar(process.argv.slice(2).map(f=>
  JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')))))
