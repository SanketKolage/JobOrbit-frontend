const test = require("node:test");
const assert = require("node:assert/strict");
const {transformSync} = require("esbuild");
const {readFileSync} = require("node:fs");
const source = transformSync(readFileSync("src/pages/Billing.jsx","utf8"),{loader:"jsx",format:"cjs",jsx:"automatic"}).code;
for(const months of [0,1,2]) for (const plan of ["premium","pro"]) {
  test(plan+" duration "+months+" submits once and only its own button shows progress",async()=>{
    const state=[],effects=[],calls=[];
    let index=0;
    const hooks={
      useRef(value){return state[index++] ??= {current:value}},
      useEffect(fn){effects.push(fn)},
      useState(value){const i=index++;if(!(i in state)) state[i]=value;return [state[i],v=>{state[i]=v}]}
    };
    const api={
      getPlans:async()=>({data:{mode:"test",plans:["premium","pro"].map((id,i)=>({id,name:id,price:i?249:149,checkoutAvailable:true})),policyVersion:"test"}}),
      getSubscription:async()=>({data:{subscription:{plan:"free",status:"inactive"}}}),
      createSubscriptionCheckout:body=>{calls.push(body);return new Promise(()=>{})}
    };
    const module={};
    const window={Razorpay:class{},addEventListener(){}};
    const runtime=require("react/jsx-runtime");
    new Function("require","module","window",source)(key=>key==="react"?hooks:key==="react/jsx-runtime"?runtime:api,module,window);
    function render(){
      index=0;
      const elements=[];
      function walk(node){
        if(Array.isArray(node))return node.forEach(walk);
        if(!node?.props)return;
        elements.push(node);walk(node.props.children);
      }
      walk(module.exports.default());
      return elements;
    }
    render();effects.forEach(fn=>fn());await new Promise(r=>setImmediate(r));
    render().filter(e=>e.props.type==="radio")[[1,2,0].indexOf(months)].props.onChange();
    render().find(e=>e.props.type==="checkbox").props.onChange({target:{checked:true}});
    const buttons=()=>render().filter(e=>e.type==="button" && e.props.className==="btn btn-primary");
    const i=plan==="premium"?0:1;
    const btn=buttons();
    assert.ok(!btn[i].props.disabled);
    if(months)assert.match(btn[i].props.children,new RegExp("₹"+(i?249:149)*months+" once"));
    btn[i].props.onClick();btn[1-i].props.onClick();
    await new Promise(r=>setImmediate(r));
    assert.deepEqual(calls,[{plan,months,acceptedTerms:true,policyVersion:"test"}]);
    const pending=buttons();
    assert.match(pending[i].props.children,/Opening/);
    assert.doesNotMatch(pending[1-i].props.children,/Opening/);
    assert.ok(pending.every(b=>b.props.disabled));
  });
}

test("Live plans cannot show purchase controls even with stale availability flags",async()=>{
  const state=[],effects=[];
  let index=0;
  const hooks={
    useRef(value){return state[index++] ??= {current:value}},
    useEffect(fn){effects.push(fn)},
    useState(value){const i=index++;if(!(i in state)) state[i]=value;return [state[i],v=>{state[i]=v}]}
  };
  const api={
    getPlans:async()=>({data:{mode:"live",plans:[{id:"pro",checkoutAvailable:true}]}}),
    getSubscription:async()=>({data:{subscription:{plan:"pro",providerSubscriptionId:"sub_mock",status:"active",paidThrough:new Date(Date.now()+86400000)}}})
  };
  const mod={};
  new Function("require","module","window",source)(key=>key==="react"?hooks:key==="react/jsx-runtime"?require(key):api,mod,{addEventListener(){}});
  mod.exports.default();effects.forEach(fn=>fn());await new Promise(r=>setImmediate(r));
  index=0;
  const html=require("react-dom/server").renderToStaticMarkup(mod.exports.default());
  assert.match(html,/New purchases are paused/);
  assert.match(html,/Cancel future renewals/);
  assert.doesNotMatch(html,/Resume checkout|Subscribe|Pay ₹|<input|Available after expiry/);
});
