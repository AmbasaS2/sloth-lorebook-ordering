const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../index.js'),'utf8');
test('scope and explicit defaults are protected, failures can retry, marked books never repeat',async()=>{
    const books={N:{sloth_lo:{budget:0}},M:{},other:{}},roles={memory:'M',nexus:'N'};
    let calls=0,enabled=true;
    const ctx={STMBSlothBudget:{enabled:()=>enabled},stloSettingsDialog:null,getCachedLorebook:n=>books[n],
        EXTENSION_NAME:'sloth_lo',readSlothBudgetRoles:()=>roles,getManagerBookContext:()=>({}),getMaxContextSize:()=>8192,
        getCurrentChatId:()=>1,calculateTotalWIBudget:()=>4096,world_names:["M","N"],
        makeRecommendedPlan:()=>({chatId:1,books:[{role:'memory',name:'M',budget:32,priority:2},{role:'nexus',name:'N',budget:64,priority:4}]}),
        setLorebookSettings:async(name,value,_,guard)=>{assert.ok(guard());if(++calls===1)return false;books[name].sloth_lo=value;return books[name]}};
    vm.runInNewContext(source.slice(source.indexOf('function unassignedBudget'),source.indexOf('async function setLorebookSettings')),ctx);
    for(const item of [{budget:null},{budgetMode:'default'},{memoryBudgetApplied:true},null])assert.ok(!ctx.unassignedBudget(item));
    const run=ctx.applyMemoryBookBudgets;
    await run({...roles,memory:'other'});assert.equal(calls,0);
    assert.equal((await run(roles)).length,0);assert.equal((await run(roles)).length,1);assert.equal(books.M.sloth_lo.priority,2);
    books.M.sloth_lo={memoryBudgetApplied:true};await run(roles);assert.equal(calls,2);
    assert.equal(books.N.sloth_lo.budget,0);enabled=false;books.M={};await run(roles);assert.equal(calls,2);
});
