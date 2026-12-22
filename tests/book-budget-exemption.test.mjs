import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fitJevRecall,jevEntryKey} from '../jevRecall.mjs';

function registerTests(test, assert, source, fitJevRecall, jevEntryKey) {
    function production(name, context) {
        const match = source.match(new RegExp('^(?:async )?function '+name+'\\([^]*?^}', 'm'));
        assert.ok(match, name);
        return new Function(...Object.keys(context), match[0]+'\nreturn '+name)(...Object.values(context));
    }
    const mk = (world, uid, tokens, more={}) => ({world,uid,order:100,content:world+uid,tokens,...more});
    function harness(settings, supported=true, jev=null, speaker=null, globalProtect=true) {
        const state={currentSpeakingCharacter:speaker,scanWorldSettings:new Map()};
        const errors=[];
        let onScan;
        const scope={EXTENSION_STATE:state,EXTENSION_NAME:'sloth_lo',PRIORITY_LEVELS:{DEFAULT:3},
            HAS_WORLDINFO_SCAN_DONE:supported,jevGeneration:jev,getProtectAlwaysOn:()=>globalProtect,
            isCurrentJev:()=>true,getJevWorlds:()=>jev?.selection?.worlds??new Set(),
            getLorebookSettings:async world=>settings.get(world),getCachedLorebook:world=>({sloth_lo:settings.get(world)}),
            DEBUG_STLO:false,stloDebug(){},console:{warn(...args){errors.push(args.map(String))},error(...args){errors.push(args.map(String))}},
            getMaxContextSize:()=>120000,calculateTotalWIBudget:()=>10000,jevEntryKey,
            countBudgetEntry:async entry=>entry.tokens,eventSource:{on(_event,fn){onScan=fn}},
            event_types:{WORLDINFO_SCAN_DONE:'done'},eventListeners:[],stageScanMetrics(){},recordJevActivated(){},
        };
        const order=production('applyPriorityOrdering',scope);
        scope.calculateLorebookBudget=production('calculateLorebookBudget',scope);
        production('registerPerLoopBudgetTrimmer',scope)();
        async function prepare(entries){
            const data={globalLore:entries.slice(),characterLore:[],chatLore:[],personaLore:[]};
            assert.equal(await order(data),true);
            return [...data.globalLore,...data.characterLore,...data.chatLore,...data.personaLore];
        }
        async function scan(sorted,activated,next=0,total=10000,expectedErrors=0){
            const map=new Map(activated.map(e=>[jevEntryKey(e),e]));
            await onScan({sortedEntries:sorted,activated:{entries:map},state:{next},budget:{current:total}});
            assert.equal(errors.length,expectedErrors,JSON.stringify(errors));
            return [...map.values()];
        }
        return {prepare,scan};
    }
    const settings=new Map([['Memory',{budgetMode:'fixed',budget:5000}],
        ['World',{budgetMode:'fixed',budget:5000}],['Weave',{budgetMode:'ignore_budget',priority:5}]]);
    // The native host accumulates text before checking its shared ceiling.
    // Ordinary candidates after an overflow are skipped entirely.
    function nativeAdmit(entries,total){
        let used=0,overflow=false;
        return entries.filter(entry=>{
            if(entry.disable || (overflow&&!entry.ignoreBudget))return false;
            used+=entry.tokens;
            if(!entry.ignoreBudget&&used>=total){overflow=true;return false;}
            return true;
        });
    }
    test('ordinary capped books are accounted for before the shared native cutoff',async()=>{
        const settings=new Map([['A',{budgetMode:'fixed',budget:3000,priority:4}],
            ['B',{budgetMode:'fixed',budget:6000,priority:2}]]);
        const h=harness(settings,true,null,null,false);
        const original=[mk('A',1,3000,{order:400}),mk('A',2,17000,{order:100}),
            mk('B',1,6000),mk('B',2,1,{disable:true}),mk('B',3,1,{key:['no match']})];
        const sorted=await h.prepare(original);
        const candidates=sorted.filter(e=>e.uid!==3);
        const retained=await h.scan(sorted,nativeAdmit(candidates,22000),0,22000);
        assert.deepEqual(retained.map(e=>e.world+e.uid),['A1','B1']);
        assert.ok(retained.every(e=>!e.ignoreBudget&&!e.__stloReservedBudgetScan));
        assert.ok(original.every(e=>e.ignoreBudget===undefined&&!e.__stloReservedBudgetScan));
    });
    test('after per-book selection, shared overflow still keeps the higher priority book',async()=>{
        const h=harness(new Map([['A',{budgetMode:'fixed',budget:8000,priority:2}],
            ['B',{budgetMode:'fixed',budget:8000,priority:5}]]),true,null,null,false);
        const sorted=await h.prepare([mk('A',1,8000),mk('B',1,8000),mk('B',2,100)]);
        const retained=await h.scan(sorted,nativeAdmit(sorted,10000));
        assert.deepEqual(retained.map(e=>e.world+e.uid),['B1']);
    });
    test('later recursive match can claim the room released by per-book trimming',async()=>{
        const h=harness(new Map([['A',{budgetMode:'fixed',budget:3000,priority:2}],
            ['B',{budgetMode:'fixed',budget:6000,priority:5}]]),true,null,null,false);
        const sorted=await h.prepare([mk('A',1,3000,{order:400}),mk('A',2,22000,{order:100}),mk('B',1,6000)]);
        const first=await h.scan(sorted,nativeAdmit(sorted.filter(e=>e.world==='A'),22000),1,22000);
        assert.deepEqual(first.map(e=>e.world+e.uid),['A1']);
        const later=nativeAdmit(sorted.filter(e=>e.world==='B'),22000);
        const retained=await h.scan(sorted,[...first,...later],0,22000);
        assert.deepEqual(retained.map(e=>e.world+e.uid),['A1','B1']);
        assert.ok(retained.every(e=>!e.ignoreBudget));
    });
    test('no reservation for absent or disabled capped lore, or a group override exempting it',async()=>{
        for(const settings of [
            new Map([['A',{budgetMode:'fixed',budget:3}],['B',{budgetMode:'default'}]]),
            new Map([['A',{budgetMode:'default',characterOverrides:{speaker:{budgetMode:'default'}}}],['B',{budgetMode:'default'}]])
        ]){
            const h=harness(settings,true,null,'speaker',false);
            const sorted=await h.prepare([mk('A',1,100,{disable:true}),mk('B',1,2)]);
            assert.ok(sorted.every(e=>!e.__stloReservedBudgetScan&&!e.ignoreBudget));
        }
        const h=harness(new Map([['A',{budgetMode:'fixed',budget:3,characterOverrides:{speaker:{budgetMode:'ignore_budget'}}}],['B',{budgetMode:'default'}]]),true,null,'speaker',false);
        const sorted=await h.prepare([mk('A',1,100),mk('B',1,2)]);
        assert.equal(sorted[0].__stloBookBudgetExempt,true);
        assert.equal(sorted[1].__stloReservedBudgetScan,true);
    });
    test('a reconciliation error cannot leak temporarily deferred entries into the prompt',async()=>{
        const h=harness(new Map([['A',{budgetMode:'fixed',budget:100}],['B',{budgetMode:'default'}]]),true,null,null,false);
        const sorted=await h.prepare([mk('A',1,50),mk('B',1,50),mk('B',2,50,{ignoreBudget:true})]);
        Object.defineProperty(sorted[0],'tokens',{get(){throw Error('fixture tokenizer error');}});
        const got=await h.scan(sorted,sorted,1,100,1);
        assert.deepEqual(got.map(e=>e.world+e.uid),['B2']);
        assert.equal(got[0].ignoreBudget,true);
    });
    test('exempt text does not displace either 5000-token book; nonmatching and disabled lore do not activate',async()=>{
        const original=[mk('Weave',1,800,{constant:true,ignoreBudget:false}),mk('Memory',1,5000),
            mk('World',1,5000),mk('World',2,20),mk('Weave',2,300,{key:['OOC']}),mk('Weave',3,999,{disable:true})];
        const h=harness(settings);
        const sorted=await h.prepare(original);
        assert.equal(sorted.find(e=>e.world==='Weave'&&e.uid===1).ignoreBudget,true);
        assert.equal(sorted.find(e=>e.world==='Memory').__stloReservedBudgetScan,true);
        assert.equal(sorted.find(e=>e.world==='Weave'&&e.uid===3).ignoreBudget,undefined);
        assert.deepEqual(sorted.find(e=>e.world==='Weave'&&e.uid===2).key,['OOC']);
        let used=0;
        const active=[];
        for(const entry of sorted.filter(e=>!e.disable&&!(e.world==='Weave'&&e.uid===2))){
            used+=entry.tokens;
            if(entry.ignoreBudget||used<10000) active.push(entry);
        }
        const retained=await h.scan(sorted,active);
        assert.deepEqual(retained.map(e=>[e.world,e.uid]),[['Weave',1],['Memory',1],['World',1]]);
        assert.equal(retained.find(e=>e.world==='Memory').ignoreBudget,false);
        assert.equal(retained.find(e=>e.world==='Weave').ignoreBudget,true);
        assert.equal(original[0].ignoreBudget,false);
        assert.equal(original[3].disable,undefined);
    });
    test('original per-entry ignore flag and old hosts remain unchanged; disabling mode restores native behavior',async()=>{
        const entries=[mk('Weave',1,800,{ignoreBudget:false}),mk('Memory',1,50,{ignoreBudget:true})];
        const old=harness(settings,false);
        const a=await old.prepare(entries);
        assert.equal(a.find(e=>e.world==='Weave').ignoreBudget,false);
        const off=harness(new Map([['Weave',{budgetMode:'default'}],['Memory',{budgetMode:'default'}]]));
        const b=await off.prepare(entries);
        assert.equal(b[0].ignoreBudget,false);
        assert.equal(b[1].ignoreBudget,true);
        assert.equal(b[0].__stloReservedBudgetScan,undefined);
    });
    test('shared budget still trims uncapped books with exempt book present; a subsequent scan pass retains the exemption',async()=>{
        const h=harness(new Map([['Weave',{budgetMode:'ignore_budget'}],['World',{budgetMode:'default'}]]));
        const sorted=await h.prepare([mk('Weave',1,700),mk('World',1,6000),mk('World',2,4500)]);
        const first=await h.scan(sorted,sorted.slice(0,2),1);
        assert.equal(first.length,2);
        const last=await h.scan(sorted,[...first,sorted[2]]);
        assert.deepEqual(last.map(e=>[e.world,e.uid]),[['Weave',1],['World',1]]);
        assert.equal(last[1].ignoreBudget,false);
    });
    test('Jev preselection charges temporary reservations but not true book exemptions',async()=>{
        const h=harness(new Map([['Weave',{budgetMode:'ignore_budget'}],['Memory',{budgetMode:'default'}]]));
        const sorted=await h.prepare([mk('Weave',1,800,{constant:true}),mk('Memory',1,5000,{constant:true}),mk('Memory',2,5000),mk('Memory',3,1)]);
        const accepted=await fitJevRecall(sorted,new Set(['Memory']),[jevEntryKey(sorted[2]),jevEntryKey(sorted[3])],{
            budget:10000,worldInfoBudget:10000,bookBudgets:new Map(),countTokens:async()=>1,countEntryTokens:async e=>e.tokens});
        assert.deepEqual([...accepted.keys()],[jevEntryKey(sorted[2])]);
        const managed=await fitJevRecall(sorted,new Set(['Weave','Memory']),[jevEntryKey(sorted[2]),jevEntryKey(sorted[3])],{
            budget:10000,worldInfoBudget:10000,bookBudgets:new Map(),countTokens:async()=>1,countEntryTokens:async e=>e.tokens});
        assert.deepEqual([...managed.keys()],[jevEntryKey(sorted[3])]);
    });
    test('book exemption still respects independent Jev total in final scan',async()=>{
        const selection={worlds:new Set(['Weave','Memory']),accepted:new Map(),budget:1000};
        const h=harness(settings,true,{selection,metrics:{trims:new Map(),limits:new Map()}});
        const sorted=await h.prepare([mk('Weave',1,800,{constant:true}),mk('Memory',1,500,{constant:true}),mk('World',1,5000)]);
        const retained=await h.scan(sorted,sorted);
        assert.equal(retained.some(e=>e.world==='Weave'),true);
        assert.equal(retained.some(e=>e.world==='Memory'),false);
        assert.equal(retained.some(e=>e.world==='World'),true);
    });
    test('group override wins over the book default without editing the source book',async()=>{
        const h=harness(new Map([['Weave',{budgetMode:'ignore_budget',characterOverrides:{speaker:{budgetMode:'fixed',budget:100}}}],['World',{budgetMode:'default'}]]),true,null,'speaker');
        const sorted=await h.prepare([mk('Weave',1,200),mk('World',1,100)]);
        assert.equal(sorted[0].__stloBookBudgetExempt,undefined);
        const retained=await h.scan(sorted,sorted);
        assert.deepEqual(retained.map(e=>e.world),['World']);
    });
    test('always-on policy distinguishes protection, guarantee and exemption within fixed book cap',async()=>{
        for(const [policy,expected] of [['inherit',[2,3]],['protect',[1]],['guarantee',[1,2]],['exempt',[1,2,3]]]){
            const settings=new Map([['A',{budgetMode:'fixed',budget:5000,alwaysOnPolicy:policy}]]);
            const h=harness(settings,true,null,null,false);
            const entries=[mk('A',1,4000,{constant:true,order:100}),mk('A',2,2000,{constant:true,order:90}),mk('A',3,3000,{order:500})];
            const sorted=await h.prepare(entries);
            const got=await h.scan(sorted,sorted);
            assert.deepEqual(got.map(e=>e.uid).sort((a,b)=>a-b),expected,policy);
            assert.equal(entries[0].ignoreBudget,undefined);
        }
    });
    test('guaranteed constants consume shared budget even beyond cap; exempt constants do not',async()=>{
        for(const policy of ['guarantee','exempt']){
            const h=harness(new Map([['A',{budgetMode:'fixed',budget:5000,alwaysOnPolicy:policy}],['B',{budgetMode:'fixed',budget:5000}]]),true,null,null,false);
            const sorted=await h.prepare([mk('A',1,11000,{constant:true}),mk('A',2,5000),mk('B',1,5000)]);
            const got=await h.scan(sorted,sorted);
            assert.deepEqual(got.map(e=>e.world+e.uid),policy==='guarantee'?['A1']:['A1','A2','B1']);
        }
    });
    test('whole-book exemption wins over guarantee; original per-entry ignore remains respected',async()=>{
        const h=harness(new Map([['A',{budgetMode:'ignore_budget',alwaysOnPolicy:'guarantee'}],['B',{budgetMode:'fixed',budget:5}]]),true,null,null,false);
        const sorted=await h.prepare([mk('A',1,20000,{constant:true}),mk('A',2,1000),mk('B',1,800,{ignoreBudget:true}),mk('B',2,5)]);
        assert.equal((await h.scan(sorted,sorted)).length,4);
    });
    test('Jev still caps guaranteed and exempt constants; preselection charges guaranteed overflow',async()=>{
        for(const policy of ['guarantee','exempt']){
            const h=harness(new Map([['A',{budgetMode:'fixed',budget:5000,alwaysOnPolicy:policy}],['B',{budgetMode:'default'}]]),true,null,null,false);
            const sorted=await h.prepare([mk('A',1,7000,{constant:true}),mk('A',2,5000),mk('B',1,4000)]);
            const accepted=await fitJevRecall(sorted,new Set(['A','B']),sorted.slice(1).map(jevEntryKey),{
                budget:20000,worldInfoBudget:10000,bookBudgets:new Map([['A',5000],['B',null]]),countTokens:async()=>1,countEntryTokens:async e=>e.tokens});
            assert.deepEqual([...accepted.keys()],policy==='guarantee'?[]:sorted.slice(1).map(jevEntryKey));
            const selection={worlds:new Set(['A','B']),accepted:new Map(),budget:6000};
            const h2=harness(new Map([['A',{budgetMode:'fixed',budget:5000,alwaysOnPolicy:policy}],['B',{budgetMode:'default'}]]),true,{selection,metrics:{trims:new Map(),limits:new Map()}},null,false);
            const s2=await h2.prepare([mk('A',1,7000,{constant:true}),mk('B',1,100)]);
            assert.equal((await h2.scan(s2,s2)).some(e=>e.world==='A'),false);
        }
    });

}

registerTests(test,assert,readFileSync(new URL('../index.js',import.meta.url),'utf8'),fitJevRecall,jevEntryKey);
