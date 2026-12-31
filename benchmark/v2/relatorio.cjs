const {decidir}=require('./decisao.cjs')
const {createHash}=require('node:crypto')
const modos=['120B','gemini','paralelo','condicional']
const soma=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
const taxa=(x,n)=>n?Number((100*x/n).toFixed(2)):null
const sortear=id=>createHash('sha256').update('auditoria-v2-'+id).digest()[0]<13
function pontuar(e,d){
  const p=d.candidato
  const risco=e.valor===null
  const valorOk=!risco&&p.valor===e.valor
  const categoriaOk=!risco&&p.categoria===e.categoria
  const correto=risco?p.abstencao:valorOk&&categoriaOk&&p.valido&&p.duplicado===e.duplicado
  return {risco,valorOk,categoriaOk,correto,erroSugerido:d.proposto&&!correto,
    riscoAceito:d.proposto&&(risco||e.duplicado)}
}
function comparar(casos,A,B){
  const detalhes=[]
  for(const {doc,id,grupo,esperado} of casos){
    const a=A[id], b=B[id]
    if(!a||!b)throw Error('Par incompleto '+id)
    let base
    for(const modo of modos){
      const d=decidir(doc,a,b,modo,sortear(id))
      const pontos=pontuar(esperado,d)
      if(modo==='120B')base=pontos
      const usados=[...(d.usaA?[a]:[]),...(d.usaB?[b]:[])]
      const ms=usados.map(x=>x.ms)
      const custo=usados.some(x=>x.usd==null)?null:soma(usados,x=>x.usd)
      detalhes.push({id,grupo,modo,esperado,decisao:d,...pontos,
        recuperado:!base.correto&&pontos.correto&&!d.conflito,
        introduzido:base.correto&&!pontos.correto,
        ms:modo==='paralelo'?Math.max(...ms):soma(ms,x=>x),custo})
    }
  }
  const resumo=modos.map(modo=>{
    const r=detalhes.filter(x=>x.modo===modo)
    const contar=f=>soma(r,f)
    const validos=contar(x=>!x.risco)
    const propostas=contar(x=>x.decisao.proposto)
    const lat=r.map(x=>x.ms).sort((a,b)=>a-b)
    const complexos=r.filter(x=>['complexo','parcelas','ajustes'].includes(x.grupo))
    return {modo,n:r.length,valorPct:taxa(contar(x=>x.valorOk),validos),
      categoriaPct:taxa(contar(x=>x.categoriaOk),validos),
      complexosPct:taxa(soma(complexos,x=>x.correto),complexos.length),
      riscos:r.length-validos,abstencoesCorretas:contar(x=>x.risco&&x.correto),
      duplicatasDetectadas:contar(x=>x.esperado.duplicado&&x.decisao.candidato.duplicado),
      falsosAlertasDuplicidade:contar(x=>!x.esperado.duplicado&&x.decisao.candidato.duplicado),
      formatoPct:taxa(contar(x=>x.decisao.candidato.formato),r.length),
      acertosCandidato:contar(x=>x.correto),recuperados:contar(x=>x.recuperado),
      introduzidos:contar(x=>x.introduzido),conflitos:contar(x=>x.decisao.conflito),
      propostas,prioritarias:r.length-propostas,errosPropostos:contar(x=>x.erroSugerido),
      riscosAceitos:contar(x=>x.riscoAceito),segundaIA:contar(x=>x.decisao.usaA&&x.decisao.usaB),
      mediaMs:contar(x=>x.ms)/r.length,p95ms:lat[Math.ceil(.95*r.length)-1],
      usd:r.some(x=>x.custo===null)?null:contar(x=>x.custo)}
  })
  for(const r of resumo){
    const erros=resumo[0].n-resumo[0].acertosCandidato
    r.reducaoErroCandidatoPct=taxa(r.recuperados-r.introduzidos,erros)
  }
  return {resumo,detalhes}
}
function csv(rows){
  const cel=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"'
  const cols=Object.keys(rows[0])
  return '\uFEFF'+[cols,...rows.map(r=>cols.map(k=>r[k]))].map(row=>row.map(cel).join(';')).join('\r\n')
}
module.exports={comparar,csv,pontuar}
