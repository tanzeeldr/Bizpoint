'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calculator, Boxes, Factory, BriefcaseBusiness, Tags } from 'lucide-react';

type Action='cvp'|'inventory'|'manufacturing'|'service_project'|'classify_cost';
const initialProducts=[{name:'Product A',sellingPrice:100,variableCost:60,expectedUnits:100,salesMixWeight:70},{name:'Product B',sellingPrice:150,variableCost:90,expectedUnits:50,salesMixWeight:30}];
const initialMovements=[
  {id:'purchase-1',date:'2026-12-01',type:'receipt',quantity:100,unitCost:10},
  {id:'sale-1',date:'2026-12-03',type:'issue',quantity:40},
  {id:'purchase-2',date:'2026-12-05',type:'receipt',quantity:60,unitCost:12},
  {id:'sale-2',date:'2026-12-07',type:'issue',quantity:50}
];
const inputClass='w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900';
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="flex flex-col gap-1.5 text-sm text-slate-600"><span>{label}</span>{children}</label>}
function NumberField({label,value,onChange,step='0.01'}:{label:string;value:number;onChange:(n:number)=>void;step?:string}){return <Field label={label}><input className={inputClass} type="number" min="0" step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></Field>}
export default function AccountingWorkbench(){
 const [action,setAction]=useState<Action>('cvp');
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [result,setResult]=useState<any>(null);const [savedRunId,setSavedRunId]=useState<string|null>(null);
 const [fixed,setFixed]=useState(5000);const [target,setTarget]=useState(3000);const [products,setProducts]=useState(initialProducts);
 const [method,setMethod]=useState<'fifo'|'moving_weighted_average'>('fifo');const [movements,setMovements]=useState(initialMovements);
 const [manufacturing,setManufacturing]=useState({outputQuantity:100,materials:12000,directLabour:5000,variableOverhead:1800,fixedOverhead:2200});
 const [service,setService]=useState({revenue:25000,labourHours:80,hourlyLabourCost:100,subcontractors:1500,otherDirectCosts:500,allocatedOverheads:2000});
 const [description,setDescription]=useState('Electricity bill');const [amount,setAmount]=useState(12000);const [observations]=useState<{activity:number;cost:number}[]>([]);
 const tabs:[Action,string,string,any][]=[
  ['cvp','Multi-product CVP','Weighted sales mix',Calculator],
  ['inventory','Inventory valuation','FIFO or moving average',Boxes],
  ['manufacturing','Manufacturing cost','Unit production cost',Factory],
  ['service_project','Service profitability','Project cost and margin',BriefcaseBusiness],
  ['classify_cost','Cost classification','Assisted, reviewable suggestion',Tags]
 ];
 const updateProduct=(i:number,k:keyof typeof initialProducts[number],v:string|number)=>setProducts(old=>old.map((p,j)=>i===j?{...p,[k]:v}:p));
 const run=async()=>{
  setBusy(true);setError('');setResult(null);setSavedRunId(null);
  let input:any;
  if(action==='cvp')input={fixedCosts:fixed,targetProfit:target,products};
  if(action==='inventory')input={method,movements};
  if(action==='manufacturing')input=manufacturing;
  if(action==='service_project')input=service;
  if(action==='classify_cost')input={description,transactionType:'expense',amount,previousObservations:observations};
  try{
   const response=await fetch('/api/accounting/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,input})});
   const payload=await response.json();if(!response.ok)throw new Error(payload.error||'Calculation failed.');
   setResult(payload.result);setSavedRunId(payload.savedRunId||null);
  }catch(e){setError(e instanceof Error?e.message:'Unable to calculate.');}
  finally{setBusy(false);}
 };
 const money=(v:number)=>new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(v);
 return <main className="accounting-workbench min-h-screen bg-slate-50 px-4 py-8 text-slate-900 md:px-8">
  <div className="mx-auto max-w-6xl">
   <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft size={16}/> Back to BizPoint</Link>
   <div className="mb-7"><div className="text-xs font-semibold tracking-[.18em] text-blue-700">BIZPOINT / FINANCIAL INTELLIGENCE</div><h1 className="mt-2 text-3xl font-semibold tracking-tight">Accounting & costing workbench</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">Run core management-accounting calculations using operational inputs. Results are calculated on the server and saved to your workspace analysis history. They are not posted to the accounting ledger.</p></div>
   <div className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{tabs.map(([key,label,sub,Icon])=><button key={key} onClick={()=>{setAction(key);setResult(null);setSavedRunId(null);setError('')}} className={'rounded-xl border p-3 text-left transition '+(action===key?'border-blue-600 bg-blue-50 ring-1 ring-blue-100':'border-slate-200 bg-white hover:border-slate-300')}><Icon size={18} className={action===key?'text-blue-700':'text-slate-500'}/><b className="mt-2 block text-sm">{label}</b><span className="mt-1 block text-xs text-slate-500">{sub}</span></button>)}</div>
   <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
     {action==='cvp'&&<><h2 className="text-lg font-semibold">Multi-product CVP analysis</h2><p className="mb-5 mt-1 text-sm text-slate-500">Enter selling price, variable cost and expected sales mix for each product.</p><div className="mb-4 grid gap-4 sm:grid-cols-2"><NumberField label="Period fixed costs" value={fixed} onChange={setFixed}/><NumberField label="Target operating profit" value={target} onChange={setTarget}/></div>{products.map((p,i)=><div key={i} className="mb-4 rounded-xl border border-slate-200 p-4"><div className="mb-3 flex items-center justify-between"><b className="text-sm">Product {i+1}</b>{products.length>1&&<button className="text-xs text-red-600" onClick={()=>setProducts(old=>old.filter((_,j)=>j!==i))}>Remove</button>}</div><div className="grid gap-3 sm:grid-cols-2"><Field label="Product name"><input className={inputClass} value={p.name} onChange={e=>updateProduct(i,'name',e.target.value)}/></Field><NumberField label="Selling price / unit" value={p.sellingPrice} onChange={v=>updateProduct(i,'sellingPrice',v)}/><NumberField label="Variable cost / unit" value={p.variableCost} onChange={v=>updateProduct(i,'variableCost',v)}/><NumberField label="Expected units" step="1" value={p.expectedUnits} onChange={v=>updateProduct(i,'expectedUnits',v)}/><NumberField label="Sales mix weight" value={p.salesMixWeight} onChange={v=>updateProduct(i,'salesMixWeight',v)}/></div></div>)}<button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={()=>setProducts(old=>[...old,{name:'New product',sellingPrice:100,variableCost:50,expectedUnits:0,salesMixWeight:1}])}>+ Add product</button></>}
     {action==='inventory'&&<><h2 className="text-lg font-semibold">Inventory valuation</h2><p className="mb-5 mt-1 text-sm text-slate-500">Process dated receipts and issues in sequence. Negative stock is blocked.</p><Field label="Valuation method"><select className={inputClass} value={method} onChange={e=>setMethod(e.target.value as any)}><option value="fifo">FIFO</option><option value="moving_weighted_average">Perpetual moving weighted average</option></select></Field><div className="mt-4 space-y-3">{movements.map((m,i)=><div key={m.id} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-5"><Field label="Date"><input className={inputClass} type="date" value={m.date} onChange={e=>setMovements(old=>old.map((x,j)=>j===i?{...x,date:e.target.value}:x))}/></Field><Field label="Movement"><select className={inputClass} value={m.type} onChange={e=>setMovements(old=>old.map((x,j)=>j===i?{...x,type:e.target.value as any}:x))}><option value="receipt">Receipt</option><option value="issue">Issue / sale</option><option value="return_in">Return in</option><option value="adjustment_in">Adjustment in</option><option value="adjustment_out">Adjustment out</option></select></Field><NumberField label="Quantity" step="0.001" value={m.quantity} onChange={v=>setMovements(old=>old.map((x,j)=>j===i?{...x,quantity:v}:x))}/><NumberField label="Unit cost (inbound)" value={m.unitCost||0} onChange={v=>setMovements(old=>old.map((x,j)=>j===i?{...x,unitCost:v}:x))}/><button className="self-end pb-2 text-xs text-red-600" onClick={()=>setMovements(old=>old.filter((_,j)=>j!==i))}>Remove</button></div>)}</div><button className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={()=>setMovements(old=>[...old,{id:'movement-'+Date.now(),date:new Date().toISOString().slice(0,10),type:'receipt',quantity:1,unitCost:0}])}>+ Add movement</button></>}
     {action==='manufacturing'&&<><h2 className="text-lg font-semibold">Manufacturing unit cost</h2><p className="mb-5 mt-1 text-sm text-slate-500">Calculate total manufacturing cost and cost per completed unit.</p><div className="grid gap-4 sm:grid-cols-2">{(Object.keys(manufacturing) as (keyof typeof manufacturing)[]).map(k=><NumberField key={k} label={k.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase())} value={manufacturing[k]} onChange={v=>setManufacturing(old=>({...old,[k]:v}))}/>)}</div></>}
     {action==='service_project'&&<><h2 className="text-lg font-semibold">Service project profitability</h2><p className="mb-5 mt-1 text-sm text-slate-500">Measure direct delivery cost, allocated overhead and project margin.</p><div className="grid gap-4 sm:grid-cols-2">{(Object.keys(service) as (keyof typeof service)[]).map(k=><NumberField key={k} label={k.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase())} value={service[k]} onChange={v=>setService(old=>({...old,[k]:v}))}/>)}</div></>}
     {action==='classify_cost'&&<><h2 className="text-lg font-semibold">Assisted cost classification</h2><p className="mb-5 mt-1 text-sm text-slate-500">The engine suggests a classification. It does not silently decide accounting treatment.</p><div className="grid gap-4"><Field label="Expense description"><input className={inputClass} value={description} onChange={e=>setDescription(e.target.value)}/></Field><NumberField label="Recorded amount" value={amount} onChange={setAmount}/><div className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Historical activity and cost observations can improve the suggestion. The result still requires review by someone who understands the underlying contract and cost driver.</div></div></>}
     {error&&<div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
     <button disabled={busy} onClick={run} className="mt-6 w-full rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50">{busy?'Calculating…':'Run calculation'}</button>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-semibold">Calculation output</h2><p className="mb-4 mt-1 text-sm text-slate-500">Results appear here after you run a calculation.</p>{savedRunId&&<div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">Saved to your workspace calculation history. Reference: {savedRunId}. This analysis has not been posted to the accounting ledger.</div>}{!result?<div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-sm text-slate-400">Replace the illustrative starter figures with your own business data, then run the engine.</div>:<div className="space-y-3">{Object.entries(result).map(([key,value])=><div key={key} className="rounded-lg border border-slate-100 p-3"><div className="text-xs font-medium uppercase tracking-wide text-slate-500">{key.replace(/([A-Z])/g,' $1').replaceAll('_',' ')}</div>{Array.isArray(value)?<pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-slate-700">{JSON.stringify(value,null,2)}</pre>:typeof value==='object'&&value!==null?<pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-slate-700">{JSON.stringify(value,null,2)}</pre>:<div className="mt-1 break-words text-sm font-semibold text-slate-900">{typeof value==='number'?money(value):String(value)}</div>}</div>)}</div>}</section>
   </div>
   <p className="mb-3 rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-900">The form values are illustrative starter assumptions, not your saved business records. Replace them before relying on the result. Each successful calculation is saved to your workspace history; it does not create a journal entry.</p><p className="mt-6 text-xs leading-5 text-slate-400">Important: These tools provide management-accounting estimates from the assumptions entered. They do not replace posted accounting records, tax calculations, inventory sub-ledgers or professional review. Currency consistency and reporting period must be verified before using results for decisions.</p>
  </div>
 </main>;
}
