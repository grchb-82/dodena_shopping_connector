const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(require.resolve('../extension/cart.js'),'utf8'),ctx);
test('legacy Kaufland item validation still accepts old payload',()=>assert.equal(JSON.stringify(ctx.validateItems([{id:'12345',amount:2}])), '[{"id":"12345","amount":2}]'));
test('legacy Kaufland duplicate and invalid quantity rejected',()=>{assert.throws(()=>ctx.validateItems([{id:'123',amount:1},{id:'123',amount:2}]));assert.throws(()=>ctx.validateItems([{id:'123',amount:0}]));});
