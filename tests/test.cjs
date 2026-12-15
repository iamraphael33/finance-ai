const assert=require('node:assert/strict')
const demo=require('../workflows/Demo.json'),adv=require('../workflows/Finance.json')
let a=[]
for(const n of demo.nodes.slice(1))a=new Function('$input',n.parameters.jsCode)({all:()=>a})
assert.equal(a[0].json.total,5140)
assert.equal(a[0].json.itens.length,3)
const validate=new Function('$','$input',adv.nodes[4].parameters.jsCode)
function check(texto,output='{"valor":"42,90","categoria":"alimentacao"}'){
return validate(()=>({first:()=>({json:{texto}})}),{first:()=>({json:{output}})})[0].json.resultado.centavos
}
assert.equal(check('TOTAL 42,90'),4290)
for(const t of ['42,90 e 8,00','41,90','-42,90','1.042,90',''])assert.equal(check(t),undefined)
assert.equal(check('42,90','bad'),undefined)
for(const w of [adv,demo])for(const e of Object.values(w.connections))for(const g of Object.values(e))for(const x of g.flat())assert(w.nodes.some(n=>n.name===x.node))
console.log('OK')
