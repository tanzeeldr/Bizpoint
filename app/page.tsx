'use client';

import { useCallback, useEffect, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../lib/supabase/client';
import {
  LayoutDashboard, Building2, Wallet, ChartNoAxesCombined, Scale, CalendarRange,
  FileChartColumnIncreasing, Settings, Search, Bell, Menu, X, Package,
  SlidersHorizontal, Plus, ArrowUpRight, ChevronDown, LockKeyhole, LogOut, Pencil, Archive, UserRound
} from 'lucide-react';

type Module = 'Overview' | 'Business profile' | 'Products & services' | 'Transactions' | 'CVP analysis' | 'Break-even analysis' | 'Budget & forecast' | 'Reports' | 'Workspace settings' | 'Settings';
type Workspace = { workspace_id: string; workspace_name: string; member_role: string };
type Profile = { id: string; name: string; industry: string | null; legal_structure: string | null; stage: string | null; size_band: string | null; country_code: string | null; financial_year_start_month: number | null; base_currency: string; is_primary: boolean };
type Product = { id: string; name: string; item_type: 'product'|'service'; sku: string|null; description: string|null; unit_name: string; currency: string; selling_price: number; default_variable_cost: number; status: 'active'|'archived' };
type Category = {id:string;name:string;category_type:'income'|'expense'};
type Transaction = {id:string;transaction_type:'income'|'expense';transaction_date:string;amount:number;currency:string;description:string|null;status:string;category_id:string|null};
type Scenario = {id:string;name:string;fixed_costs:number;target_profit:number;currency:string;period_type:string;status:string;created_at:string};
type ScenarioItem = {id:string;label:string;selling_price:number;variable_cost_per_unit:number;expected_units:number;product_service_id:string|null};
type Budget = {id:string;name:string;fiscal_period_start:string;fiscal_period_end:string;currency:string;status:string};
type SavedReport = {id:string;name:string;report_type:string;generated_at:string;snapshot:any};
type Notification = {id:string;notification_type:string;payload:Record<string,any>;read_at:string|null;created_at:string};
const nav = [
  {label:'Overview' as Module,icon:LayoutDashboard,group:'WORKSPACE'},
  {label:'Business profile' as Module,icon:Building2,group:'WORKSPACE'},
  {label:'Workspace settings' as Module,icon:SlidersHorizontal,group:'WORKSPACE'},
  {label:'Products & services' as Module,icon:Package,group:'WORKSPACE'},
  {label:'Transactions' as Module,icon:Wallet,group:'FINANCIALS'},
  {label:'CVP analysis' as Module,icon:ChartNoAxesCombined,group:'FINANCIALS'},
  {label:'Break-even analysis' as Module,icon:Scale,group:'FINANCIALS'},
  {label:'Budget & forecast' as Module,icon:CalendarRange,group:'FINANCIALS'},
  {label:'Reports' as Module,icon:FileChartColumnIncreasing,group:'INSIGHTS'},
  {label:'Settings' as Module,icon:Settings,group:'GENERAL'},
];
const descriptions: Record<Module,{eyebrow:string;title:string;desc:string}> = {
  'Overview':{eyebrow:'WORKSPACE',title:'Business overview',desc:'A consolidated view of your business performance.'},
  'Business profile':{eyebrow:'WORKSPACE',title:'Business profile',desc:'Manage your business identity and operating details.'},
  'Products & services':{eyebrow:'WORKSPACE',title:'Products & services',desc:'Manage your catalogue, pricing and unit economics.'},
  'Transactions':{eyebrow:'FINANCIALS',title:'Transactions',desc:'Record and review income and expenses.'},
  'CVP analysis':{eyebrow:'FINANCIAL ANALYSIS',title:'Cost-volume-profit analysis',desc:'Understand how price, volume and costs affect operating profit.'},
  'Break-even analysis':{eyebrow:'FINANCIAL ANALYSIS',title:'Break-even analysis',desc:'Find the sales volume and revenue needed to cover your costs.'},
  'Budget & forecast':{eyebrow:'PLANNING',title:'Budget & forecast',desc:'Plan revenue, costs and financial targets.'},
  'Reports':{eyebrow:'INSIGHTS',title:'Reports',desc:'Generate and review reports from your business data.'},
  'Workspace settings':{eyebrow:'CONFIGURATION',title:'Workspace settings',desc:'Configure financial defaults and workspace preferences.'},
  'Settings':{eyebrow:'GENERAL',title:'Settings',desc:'Manage your account and application preferences.'},
};
const currencies=['PKR','USD','AED','SAR','GBP','EUR','INR'];
const industries=['Retail & distribution','Manufacturing','Professional services','Technology / SaaS','E-commerce','Construction & real estate','Food & hospitality','Healthcare & pharmaceuticals','Education','Other'];
const monthOptions=[{v:1,l:'January'},{v:4,l:'April'},{v:7,l:'July'},{v:10,l:'October'}];
const money=(n:number,c:string)=>new Intl.NumberFormat(undefined,{style:'currency',currency:c,maximumFractionDigits:2}).format(Number(n)||0);

export default function Home() {
  const router=useRouter();
  const [active,setActive]=useState<Module>('Overview');
  const [mobileOpen,setMobileOpen]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [userEmail,setUserEmail]=useState('');
  const [workspace,setWorkspace]=useState<Workspace|null>(null);
  const [profile,setProfile]=useState<Profile|null>(null);
  const [businessName,setBusinessName]=useState('');
  const [industry,setIndustry]=useState('');
  const [countryCode,setCountryCode]=useState('PK');
  const [currency,setCurrency]=useState('PKR');
  const [fyMonth,setFyMonth]=useState(1);
  const [timezone,setTimezone]=useState('Asia/Karachi');
  const [dateFormat,setDateFormat]=useState('YYYY-MM-DD');
  const [numberFormat,setNumberFormat]=useState('1,234.56');
  const [taxPreference,setTaxPreference]=useState('exclusive');
  const [period,setPeriod]=useState('month');
  const [workspaceSettingsSection,setWorkspaceSettingsSection]=useState<'business'|'financial'|'costs'|'catalogue'|'access'>('financial');
  const [products,setProducts]=useState<Product[]>([]);
  const [editing,setEditing]=useState<string|null>(null);
  const [pName,setPName]=useState('');
  const [pType,setPType]=useState<'product'|'service'>('product');
  const [sku,setSku]=useState('');
  const [unit,setUnit]=useState('unit');
  const [price,setPrice]=useState('');
  const [variableCost,setVariableCost]=useState('');
  const [pDescription,setPDescription]=useState('');
  const [categories,setCategories]=useState<Category[]>([]);
  const [transactions,setTransactions]=useState<Transaction[]>([]);
  const [txType,setTxType]=useState<'income'|'expense'>('income');
  const [txDate,setTxDate]=useState(new Date().toISOString().slice(0,10));
  const [txAmount,setTxAmount]=useState('');
  const [txCategory,setTxCategory]=useState('');
  const [txDescription,setTxDescription]=useState('');
  const [scenarios,setScenarios]=useState<Scenario[]>([]);
  const [scenarioName,setScenarioName]=useState('');
  const [fixedCosts,setFixedCosts]=useState('');
  const [targetProfit,setTargetProfit]=useState('0');
  const [scenarioProduct,setScenarioProduct]=useState('');
  const [expectedUnits,setExpectedUnits]=useState('100');
  const [scenarioItem,setScenarioItem]=useState<ScenarioItem|null>(null);
  const [scenarioResults,setScenarioResults]=useState<any>(null);
  const [selectedScenario,setSelectedScenario]=useState('');
  const [budgets,setBudgets]=useState<Budget[]>([]);
  const [budgetName,setBudgetName]=useState('');
  const [budgetStart,setBudgetStart]=useState(new Date(new Date().getFullYear(),0,1).toISOString().slice(0,10));
  const [budgetEnd,setBudgetEnd]=useState(new Date(new Date().getFullYear(),11,31).toISOString().slice(0,10));
  const [budgetCategory,setBudgetCategory]=useState('');
  const [budgetAmount,setBudgetAmount]=useState('');
  const [budgetLines,setBudgetLines]=useState([{category_id:'',amount:'',notes:''}]);
  const [forecastRuns,setForecastRuns]=useState<any[]>([]);
  const [reports,setReports]=useState<SavedReport[]>([]);
  const [categoryName,setCategoryName]=useState('');
  const [categoryType,setCategoryType]=useState<'income'|'expense'>('expense');
  const [selectedReport,setSelectedReport]=useState<SavedReport|null>(null);
  const [notifications,setNotifications]=useState<Notification[]>([]);
  const [notificationsOpen,setNotificationsOpen]=useState(false);
  const [accountMenuOpen,setAccountMenuOpen]=useState(false);

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try{
      const supabase=createClient();
      const {data:{user},error:userError}=await supabase.auth.getUser();
      if(userError||!user){router.replace('/auth');return;}
      setUserEmail(user.email||'');
      const {data:workspaces,error:wsError}=await supabase.rpc('get_my_workspaces');
      if(wsError)throw wsError;
      const list=(workspaces||[]) as Workspace[];
      if(!list.length){router.replace('/onboarding');return;}
      const ws=list[0];setWorkspace(ws);
      const [bp,settings,items]=await Promise.all([
        supabase.from('business_profiles').select('*').eq('workspace_id',ws.workspace_id).eq('is_primary',true).maybeSingle(),
        supabase.from('workspace_settings').select('*').eq('workspace_id',ws.workspace_id).maybeSingle(),
        supabase.from('products_services').select('*').eq('workspace_id',ws.workspace_id).order('created_at',{ascending:false})
      ]);
      if(bp.error)throw bp.error;if(settings.error)throw settings.error;if(items.error)throw items.error;
      if(bp.data){const p=bp.data as Profile;setProfile(p);setBusinessName(p.name);setIndustry(p.industry||'');setCountryCode(p.country_code||'PK');setCurrency(p.base_currency||'PKR');setFyMonth(p.financial_year_start_month||1);}
      if(settings.data){setCurrency(settings.data.reporting_currency||currency);setTimezone(settings.data.timezone||'Asia/Karachi');setDateFormat(settings.data.date_format||'YYYY-MM-DD');setNumberFormat(settings.data.number_format||'1,234.56');setTaxPreference(settings.data.tax_display_preference||'exclusive');setPeriod(settings.data.default_reporting_period||'month');}
      setProducts((items.data||[]) as Product[]);
      const extra=await Promise.all([
        supabase.from('financial_categories').select('id,name,category_type').eq('workspace_id',ws.workspace_id).eq('is_active',true).order('name'),
        supabase.from('financial_transactions').select('*').eq('workspace_id',ws.workspace_id).order('transaction_date',{ascending:false}).limit(100),
        supabase.from('cvp_scenarios').select('*').eq('workspace_id',ws.workspace_id).order('created_at',{ascending:false})
      ]);
      for(const q of extra)if(q.error)throw q.error;
      setCategories((extra[0].data||[]) as Category[]);setTransactions((extra[1].data||[]) as Transaction[]);setScenarios((extra[2].data||[]) as Scenario[]);
      const [budgetData,reportData,notificationData,forecastData]=await Promise.all([
        supabase.from('budgets').select('*').eq('workspace_id',ws.workspace_id).order('created_at',{ascending:false}),
        supabase.from('saved_reports').select('*').eq('workspace_id',ws.workspace_id).order('generated_at',{ascending:false}),
        supabase.from('notifications').select('id,notification_type,payload,read_at,created_at').eq('workspace_id',ws.workspace_id).order('created_at',{ascending:false}).limit(20),
        supabase.from('forecast_runs').select('id,name,method,run_at,assumptions').eq('workspace_id',ws.workspace_id).order('run_at',{ascending:false}).limit(10)
      ]);
      if(budgetData.error)throw budgetData.error;if(reportData.error)throw reportData.error;if(notificationData.error)throw notificationData.error;if(forecastData.error)throw forecastData.error;
      setBudgets((budgetData.data||[]) as Budget[]);setReports((reportData.data||[]) as SavedReport[]);setNotifications((notificationData.data||[]) as Notification[]);setForecastRuns(forecastData.data||[]);
    }catch(e){setError(e instanceof Error?e.message:'Unable to load workspace data.');}
    finally{setLoading(false);}
  },[router]);
  useEffect(()=>{void load();},[load]);

  const choose=(m:Module)=>{setActive(m);setMobileOpen(false);setError('');setNotice('');};
  const saveBusiness=async(e:FormEvent)=>{
    e.preventDefault();if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{
      const supabase=createClient();
      const payload={workspace_id:workspace.workspace_id,name:businessName.trim(),industry:industry||null,country_code:countryCode||null,base_currency:currency,financial_year_start_month:fyMonth,is_primary:true};
      if(!payload.name)throw new Error('Enter your business name.');
      const result=profile
        ? await supabase.from('business_profiles').update(payload).eq('id',profile.id).select('*').single()
        : await supabase.from('business_profiles').insert(payload).select('*').single();
      if(result.error)throw result.error;setProfile(result.data as Profile);
      const settings=await supabase.from('workspace_settings').update({reporting_currency:currency}).eq('workspace_id',workspace.workspace_id);
      if(settings.error)throw settings.error;
      setNotice('Business profile saved successfully.');
    }catch(e){setError(e instanceof Error?e.message:'Could not save business profile.');}
    finally{setSaving(false);}
  };
  const saveSettings=async(e:FormEvent)=>{
    e.preventDefault();if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{
      const supabase=createClient();
      const {error}=await supabase.from('workspace_settings').update({reporting_currency:currency,timezone,date_format:dateFormat,number_format:numberFormat,tax_display_preference:taxPreference,default_reporting_period:period}).eq('workspace_id',workspace.workspace_id);
      if(error)throw error;setNotice('Workspace settings saved.');
    }catch(e){setError(e instanceof Error?e.message:'Could not save workspace settings.');}
    finally{setSaving(false);}
  };
  const resetProduct=()=>{setEditing(null);setPName('');setPType('product');setSku('');setUnit('unit');setPrice('');setVariableCost('');setPDescription('');};
  const editProduct=(p:Product)=>{setEditing(p.id);setPName(p.name);setPType(p.item_type);setSku(p.sku||'');setUnit(p.unit_name);setPrice(String(p.selling_price));setVariableCost(String(p.default_variable_cost));setPDescription(p.description||'');};
  const saveProduct=async(e:FormEvent)=>{
    e.preventDefault();if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{
      const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Your session expired. Please sign in again.');
      const payload={workspace_id:workspace.workspace_id,business_profile_id:profile?.id||null,name:pName.trim(),item_type:pType,sku:sku.trim()||null,unit_name:unit.trim()||'unit',currency,selling_price:Number(price),default_variable_cost:Number(variableCost),description:pDescription.trim()||null,created_by:user.id};
      if(!payload.name)throw new Error('Enter a product or service name.');
      if(!Number.isFinite(payload.selling_price)||payload.selling_price<0||!Number.isFinite(payload.default_variable_cost)||payload.default_variable_cost<0)throw new Error('Enter valid non-negative price and variable cost values.');
      const result=editing
        ? await supabase.from('products_services').update(payload).eq('id',editing).eq('workspace_id',workspace.workspace_id).select('*').single()
        : await supabase.from('products_services').insert(payload).select('*').single();
      if(result.error)throw result.error;
      setProducts(old=>editing?old.map(x=>x.id===editing?result.data as Product:x):[result.data as Product,...old]);resetProduct();setNotice('Catalogue item saved.');
    }catch(e){setError(e instanceof Error?e.message:'Could not save catalogue item.');}
    finally{setSaving(false);}
  };
  const archiveProduct=async(p:Product)=>{
    if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{const {error}=await createClient().from('products_services').update({status:p.status==='active'?'archived':'active',archived_at:p.status==='active'?new Date().toISOString():null}).eq('id',p.id).eq('workspace_id',workspace.workspace_id);if(error)throw error;setProducts(old=>old.map(x=>x.id===p.id?{...x,status:p.status==='active'?'archived':'active'}:x));setNotice(p.status==='active'?'Item archived.':'Item restored.');}
    catch(e){setError(e instanceof Error?e.message:'Could not update item.');}finally{setSaving(false);}
  };

  const saveTransaction=async(e:FormEvent)=>{
    e.preventDefault();if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Please sign in again.');
      const amount=Number(txAmount);if(!Number.isFinite(amount)||amount<0)throw new Error('Enter a valid non-negative amount.');
      const payload={workspace_id:workspace.workspace_id,business_profile_id:profile?.id||null,category_id:txCategory||null,transaction_type:txType,transaction_date:txDate,amount,currency,description:txDescription.trim()||null,status:'recorded',created_by:user.id};
      const {data,error}=await supabase.from('financial_transactions').insert(payload).select('*').single();if(error)throw error;
      setTransactions(old=>[data as Transaction,...old]);setTxAmount('');setTxDescription('');setNotice('Transaction saved.');
    }catch(e){setError(e instanceof Error?e.message:'Could not save transaction.');}finally{setSaving(false);}
  };
  const saveScenario=async(e:FormEvent)=>{
    e.preventDefault();if(!workspace)return;setSaving(true);setError('');setNotice('');setScenarioResults(null);
    try{
      const supabase=createClient();
      const {data:{user}}=await supabase.auth.getUser();
      if(!user)throw new Error('Please sign in again.');
      const product=products.find(p=>p.id===scenarioProduct);
      if(!product)throw new Error('Add/select an active catalogue item first.');
      const sellingPrice=Number(product.selling_price);
      const variableCost=Number(product.default_variable_cost);
      const fixed=Number(fixedCosts),units=Number(expectedUnits),target=Number(targetProfit);
      if(!scenarioName.trim())throw new Error('Enter a scenario name.');
      if(!Number.isFinite(sellingPrice)||sellingPrice<=0)throw new Error('The selected item must have a selling price greater than zero.');
      if(!Number.isFinite(variableCost)||variableCost<0)throw new Error('The selected item must have a valid non-negative variable cost.');
      if(variableCost>=sellingPrice)throw new Error('Variable cost must be lower than selling price. Contribution must be positive for standard break-even analysis.');
      if(!Number.isFinite(fixed)||fixed<0||!Number.isFinite(target)||target<0)throw new Error('Fixed costs and target profit must be valid non-negative amounts.');
      if(!Number.isInteger(units)||units<=0)throw new Error('Expected sales volume must be a whole number greater than zero.');
      const contribution=sellingPrice-variableCost;
      const contributionMarginRatio=contribution/sellingPrice;
      const breakEvenUnits=fixed/contribution;
      const breakEvenRevenue=fixed/contributionMarginRatio;
      const targetUnits=(fixed+target)/contribution;
      const totalRevenue=sellingPrice*units;
      const totalVariableCost=variableCost*units;
      const totalContribution=contribution*units;
      const operatingProfit=totalContribution-fixed;
      const marginOfSafetyUnits=units-breakEvenUnits;
      const marginOfSafetyRevenue=totalRevenue-breakEvenRevenue;
      const marginOfSafetyRatio=totalRevenue>0?marginOfSafetyRevenue/totalRevenue:0;
      const output={
        currency:product.currency,
        selling_price_per_unit:sellingPrice,
        variable_cost_per_unit:variableCost,
        contribution_per_unit:contribution,
        contribution_margin_ratio:contributionMarginRatio,
        contribution_margin_percent:contributionMarginRatio*100,
        variable_cost_ratio:variableCost/sellingPrice,
        fixed_costs:fixed,
        expected_sales_units:units,
        total_revenue:totalRevenue,
        total_variable_cost:totalVariableCost,
        total_contribution:totalContribution,
        operating_profit:operatingProfit,
        break_even_units:breakEvenUnits,
        break_even_units_required:Math.ceil(breakEvenUnits),
        break_even_revenue:breakEvenRevenue,
        target_profit:target,
        target_units:targetUnits,
        target_units_required:Math.ceil(targetUnits),
        margin_of_safety_units:marginOfSafetyUnits,
        margin_of_safety_revenue:marginOfSafetyRevenue,
        margin_of_safety_ratio:marginOfSafetyRatio,
        margin_of_safety_percent:marginOfSafetyRatio*100
      };
      const {data:scenario,error:scenarioError}=await supabase.from('cvp_scenarios').insert({workspace_id:workspace.workspace_id,business_profile_id:profile?.id||null,name:scenarioName.trim(),currency:product.currency,fixed_costs:fixed,target_profit:target,period_type:period,created_by:user.id}).select('*').single();
      if(scenarioError)throw scenarioError;
      const {data:itemData,error:itemError}=await supabase.from('cvp_scenario_items').insert({workspace_id:workspace.workspace_id,scenario_id:scenario.id,product_service_id:product.id,label:product.name,selling_price:sellingPrice,variable_cost_per_unit:variableCost,expected_units:units,sales_mix_weight:1}).select('*').single();
      if(itemError)throw itemError;
      const {error:runError}=await supabase.from('cvp_scenario_runs').insert({workspace_id:workspace.workspace_id,scenario_id:scenario.id,scenario_version:scenario.version_number,calculation_version:'bizpoint-cvp-1.1',inputs_snapshot:{fixed_costs:fixed,target_profit:target,product_id:product.id,product_name:product.name,selling_price_per_unit:sellingPrice,variable_cost_per_unit:variableCost,expected_units:units,period_type:period},outputs:output,run_by:user.id});
      if(runError)throw runError;
      setScenarios(old=>[scenario as Scenario,...old]);setSelectedScenario(scenario.id);setScenarioItem(itemData as ScenarioItem);setScenarioResults(output);setScenarioName('');setNotice('Scenario saved. Results use contribution-based management accounting calculations.');
    }catch(e){setError(e instanceof Error?e.message:'Could not save the scenario.');}
    finally{setSaving(false);}
  };

  const saveBudget=async(e:FormEvent)=>{
    e.preventDefault();if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Please sign in again.');
      const validLines=budgetLines.map(line=>({...line,amount:Number(line.amount)})).filter(line=>line.amount>0);
      if(!budgetName.trim()||!validLines.length||validLines.some(line=>!Number.isFinite(line.amount)||line.amount<0)||budgetStart>budgetEnd)throw new Error('Enter a budget name, valid dates and at least one positive budget line.');
      const {data:budget,error}=await supabase.from('budgets').insert({workspace_id:workspace.workspace_id,business_profile_id:profile?.id||null,name:budgetName.trim(),fiscal_period_start:budgetStart,fiscal_period_end:budgetEnd,currency,status:'draft',created_by:user.id}).select('*').single();if(error)throw error;
      const lineRows=validLines.map(line=>({workspace_id:workspace.workspace_id,budget_id:budget.id,category_id:line.category_id||null,period_start:budgetStart,amount:line.amount,notes:line.notes.trim()||null}));
      const {error:lineError}=await supabase.from('budget_line_items').insert(lineRows);if(lineError)throw lineError;
      setBudgets(old=>[budget as Budget,...old]);setBudgetName('');setBudgetAmount('');setBudgetLines([{category_id:'',amount:'',notes:''}]);setNotice('Budget and '+lineRows.length+' line item(s) saved.');
    }catch(e){setError(e instanceof Error?e.message:'Could not save budget.');}finally{setSaving(false);}
  };
  const generateReport=async()=>{
    if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Please sign in again.');
      const byCurrency=transactions.filter(t=>t.status==='recorded').reduce((acc,t)=>{const c=t.currency||'UNK';if(!acc[c])acc[c]={income:0,expenses:0,count:0};acc[c].count++;if(t.transaction_type==='income')acc[c].income+=Number(t.amount);else acc[c].expenses+=Number(t.amount);return acc;},{} as Record<string,{income:number;expenses:number;count:number}>);
      const snapshot={generated_at:new Date().toISOString(),transaction_count:transactions.length,totals_by_currency:Object.fromEntries(Object.entries(byCurrency).map(([c,v])=>[c,{...v,net_cash_movement:v.income-v.expenses}])),scenario_count:scenarios.length,budget_count:budgets.length,period_note:'Latest 100 loaded transactions; each currency is reported separately. No FX conversion is applied.'};
      const {data,error}=await supabase.from('saved_reports').insert({workspace_id:workspace.workspace_id,report_type:'workspace_snapshot',name:'Workspace financial snapshot',filters:{transaction_limit:100},snapshot,generated_by:user.id}).select('*').single();if(error)throw error;
      setReports(old=>[data as SavedReport,...old]);setNotice('Financial snapshot report generated and saved.');
    }catch(e){setError(e instanceof Error?e.message:'Could not generate report.');}finally{setSaving(false);}
  };
  const generateForecast=async()=>{
    if(!workspace)return;setSaving(true);setError('');setNotice('');
    try{
      const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Please sign in again.');
      const since=new Date();since.setMonth(since.getMonth()-3);since.setDate(1);since.setHours(0,0,0,0);
      const {data:actuals,error:actualError}=await supabase.from('financial_transactions').select('transaction_type,transaction_date,amount,currency').eq('workspace_id',workspace.workspace_id).eq('status','recorded').gte('transaction_date',since.toISOString().slice(0,10)).order('transaction_date',{ascending:true});
      if(actualError)throw actualError;
      const rows=actuals||[];const currencySet=Array.from(new Set(rows.map(r=>r.currency||'UNK')));
      if(!rows.length)throw new Error('There are no recorded transactions in the last three months. Add actual transactions before generating a forecast.');
      if(currencySet.length!==1)throw new Error('Forecasting requires one currency per run. Your selected period contains multiple currencies: '+currencySet.join(', ')+'.');
      const forecastCurrency=currencySet[0];const monthly=new Map<string,{income:number;expenses:number}>();
      for(const r of rows){const key=String(r.transaction_date).slice(0,7);const current=monthly.get(key)||{income:0,expenses:0};if(r.transaction_type==='income')current.income+=Number(r.amount);else current.expenses+=Number(r.amount);monthly.set(key,current);}
      const months=Array.from(monthly.entries()).sort((a,b)=>a[0].localeCompare(b[0]));
      const incomeAvg=months.reduce((n,[,v])=>n+v.income,0)/3;const expenseAvg=months.reduce((n,[,v])=>n+v.expenses,0)/3;
      const assumptions={historical_months:3,actual_months_with_data:months.length,source_start_date:since.toISOString().slice(0,10),source_transaction_count:rows.length,methodology:'Simple run-rate: total recorded income and expenses in the trailing three-month window divided by three; held constant for each projected month. No FX conversion.'};
      const {data:run,error:runError}=await supabase.from('forecast_runs').insert({workspace_id:workspace.workspace_id,name:'3-month run-rate forecast',method:'trailing_3_month_run_rate',assumptions,calculation_version:'bizpoint-forecast-1.0',created_by:user.id}).select('*').single();if(runError)throw runError;
      const values=[];const next=new Date();next.setDate(1);next.setHours(0,0,0,0);next.setMonth(next.getMonth()+1);
      for(let i=0;i<3;i++){const d=new Date(next);d.setMonth(next.getMonth()+i);const date=d.toISOString().slice(0,10);values.push({workspace_id:workspace.workspace_id,forecast_run_id:run.id,period_start:date,metric_key:'projected_income',amount:incomeAvg,currency:forecastCurrency},{workspace_id:workspace.workspace_id,forecast_run_id:run.id,period_start:date,metric_key:'projected_expenses',amount:expenseAvg,currency:forecastCurrency},{workspace_id:workspace.workspace_id,forecast_run_id:run.id,period_start:date,metric_key:'projected_net',amount:incomeAvg-expenseAvg,currency:forecastCurrency});}
      const {error:valueError}=await supabase.from('forecast_values').insert(values);if(valueError)throw valueError;
      setForecastRuns(old=>[run,...old]);setNotice('Forecast generated from recorded transactions and saved.');
    }catch(e){setError(e instanceof Error?e.message:'Could not generate forecast.');}finally{setSaving(false);}
  };
  const markNotificationRead=async(id:string)=>{try{const {error}=await createClient().from('notifications').update({read_at:new Date().toISOString()}).eq('id',id);if(error)throw error;setNotifications(old=>old.map(n=>n.id===id?{...n,read_at:new Date().toISOString()}:n));}catch(e){setError(e instanceof Error?e.message:'Could not update notification.');}};
  const saveCategory=async(e:FormEvent)=>{e.preventDefault();if(!workspace)return;setSaving(true);setError('');setNotice('');try{const {data,error}=await createClient().from('financial_categories').insert({workspace_id:workspace.workspace_id,name:categoryName.trim(),category_type:categoryType}).select('id,name,category_type').single();if(error)throw error;setCategories(old=>[...old,data as Category].sort((a,b)=>a.name.localeCompare(b.name)));setCategoryName('');setNotice('Financial category created.');}catch(e){setError(e instanceof Error?e.message:'Could not create category.');}finally{setSaving(false);}};
  const signOut=async()=>{await createClient().auth.signOut();router.replace('/auth');router.refresh();};
  const dashRows=transactions.filter(t=>t.status==='recorded');
  const dashIncome=dashRows.filter(t=>t.transaction_type==='income').reduce((s,t)=>s+Number(t.amount),0);
  const dashExpenses=dashRows.filter(t=>t.transaction_type==='expense').reduce((s,t)=>s+Number(t.amount),0);
  const dashCurrency=dashRows[0]?.currency||currency;
  const dashIncomeCats=categories.filter(c=>c.category_type==='income').map(c=>({...c,total:dashRows.filter(t=>t.category_id===c.id&&t.transaction_type==='income').reduce((s,t)=>s+Number(t.amount),0)})).filter(c=>c.total>0).sort((a,b)=>b.total-a.total);
  const dashExpenseCats=categories.filter(c=>c.category_type==='expense').map(c=>({...c,total:dashRows.filter(t=>t.category_id===c.id&&t.transaction_type==='expense').reduce((s,t)=>s+Number(t.amount),0)})).filter(c=>c.total>0).sort((a,b)=>b.total-a.total);
  const dashMonths=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-5+i);const k=d.toISOString().slice(0,7);const a=dashRows.filter(t=>t.transaction_date.slice(0,7)===k);return {key:k,label:d.toLocaleDateString(undefined,{month:'short'}),income:a.filter(t=>t.transaction_type==='income').reduce((s,t)=>s+Number(t.amount),0),expenses:a.filter(t=>t.transaction_type==='expense').reduce((s,t)=>s+Number(t.amount),0)};});
  const dashMax=Math.max(1,...dashMonths.flatMap(m=>[m.income,m.expenses]));
  const item=descriptions[active];
  const field=(label:string,child:React.ReactNode,full=false)=><label className={'form-field'+(full?' full':'')}><span>{label}</span>{child}</label>;
  const pageHead=<div className="section-title"><div><div className="eyebrow">{item.eyebrow}</div><h1>{item.title}</h1><p>{item.desc}</p></div></div>;
  let content:React.ReactNode;
  if(loading)content=<div className="panel empty-state-panel"><h2>Loading your workspace…</h2><p>Connecting your saved business data.</p></div>;
  else if(active==='Business profile')content=<>{pageHead}<form className="panel form-panel" onSubmit={saveBusiness}><h3>Business information</h3><p className="panel-sub">These details are saved to your authenticated workspace.</p><div className="form-grid">{field('Business name',<input required maxLength={180} value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Enter business name"/>)}{field('Industry',<select value={industry} onChange={e=>setIndustry(e.target.value)}><option value="">Select industry</option>{industries.map(x=><option key={x}>{x}</option>)}</select>)}{field('Country code',<select value={countryCode} onChange={e=>setCountryCode(e.target.value)}>{[['PK','Pakistan'],['AE','United Arab Emirates'],['SA','Saudi Arabia'],['GB','United Kingdom'],['US','United States'],['IN','India'],['OT','Other']].map(x=><option key={x[0]} value={x[0]}>{x[1]}</option>)}</select>)}{field('Base currency',<select value={currency} onChange={e=>setCurrency(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select>)}{field('Financial year starts',<select value={fyMonth} onChange={e=>setFyMonth(Number(e.target.value))}>{monthOptions.map(x=><option key={x.v} value={x.v}>{x.l}</option>)}</select>)}</div><div className="settings-note">Your financial year start month determines the periods used in planning and reporting.</div><button className="primary-btn" disabled={saving}><Plus size={15}/>{saving?'Saving…':'Save business profile'}</button></form></>;
  else if(active==='Workspace settings')content=<>{pageHead}
    <div className="workspace-settings-layout">
      <nav className="workspace-settings-nav" aria-label="Workspace settings sections">
        <button type="button" className={workspaceSettingsSection==='business'?'active':''} onClick={()=>setWorkspaceSettingsSection('business')}><Building2 size={16}/><span><b>Business profile</b><small>Identity and financial year</small></span><ArrowUpRight size={14}/></button>
        <button type="button" className={workspaceSettingsSection==='financial'?'active':''} onClick={()=>setWorkspaceSettingsSection('financial')}><Wallet size={16}/><span><b>Financial settings</b><small>Currency and regional defaults</small></span><ArrowUpRight size={14}/></button>
        <button type="button" className={workspaceSettingsSection==='costs'?'active':''} onClick={()=>setWorkspaceSettingsSection('costs')}><ChartNoAxesCombined size={16}/><span><b>Cost structure</b><small>Cost categories and assumptions</small></span><ArrowUpRight size={14}/></button>
        <button type="button" className={workspaceSettingsSection==='catalogue'?'active':''} onClick={()=>setWorkspaceSettingsSection('catalogue')}><Package size={16}/><span><b>Products & services</b><small>Catalogue and pricing setup</small></span><ArrowUpRight size={14}/></button>
        <button type="button" className={workspaceSettingsSection==='access'?'active':''} onClick={()=>setWorkspaceSettingsSection('access')}><LockKeyhole size={16}/><span><b>Users & permissions</b><small>Workspace access and role</small></span><ArrowUpRight size={14}/></button>
      </nav>
      <div className="workspace-settings-content">
        {workspaceSettingsSection==='business'&&<section className="panel form-panel workspace-settings-card"><div className="settings-section-heading"><div><span className="dashboard-kicker">WORKSPACE IDENTITY</span><h3>Business profile</h3><p className="panel-sub">Your legal and operating identity is managed in the Business Profile module.</p></div><span className="settings-icon"><Building2 size={19}/></span></div><div className="settings-summary-grid"><div><small>Business name</small><b>{businessName||'Not configured'}</b></div><div><small>Industry</small><b>{industry||'Not specified'}</b></div><div><small>Country</small><b>{countryCode}</b></div><div><small>Financial year starts</small><b>{monthOptions.find(m=>m.v===fyMonth)?.l||'January'}</b></div></div><button type="button" className="primary-btn" onClick={()=>choose('Business profile')}>Manage business profile <ArrowUpRight size={14}/></button></section>}
        {workspaceSettingsSection==='financial'&&<form className="panel form-panel workspace-settings-card" onSubmit={saveSettings}><div className="settings-section-heading"><div><span className="dashboard-kicker">REPORTING PREFERENCES</span><h3>Financial and regional defaults</h3><p className="panel-sub">These settings apply to reporting across this workspace.</p></div><span className="settings-icon"><Wallet size={19}/></span></div><div className="form-grid">{field('Reporting currency',<select value={currency} onChange={e=>setCurrency(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select>)}{field('Timezone',<input value={timezone} onChange={e=>setTimezone(e.target.value)} placeholder="Asia/Karachi"/>)}{field('Date format',<select value={dateFormat} onChange={e=>setDateFormat(e.target.value)}>{['YYYY-MM-DD','DD/MM/YYYY','MM/DD/YYYY'].map(x=><option key={x}>{x}</option>)}</select>)}{field('Number format',<select value={numberFormat} onChange={e=>setNumberFormat(e.target.value)}>{['1,234.56','1.234,56','1 234,56'].map(x=><option key={x}>{x}</option>)}</select>)}{field('Tax display',<select value={taxPreference} onChange={e=>setTaxPreference(e.target.value)}><option value="exclusive">Tax exclusive</option><option value="inclusive">Tax inclusive</option></select>)}{field('Default reporting period',<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="month">Monthly</option><option value="quarter">Quarterly</option><option value="year">Yearly</option></select>)}</div><div className="settings-form-footer"><span>Changes affect future reporting views and presentation preferences.</span><button className="primary-btn" disabled={saving}>{saving?'Saving…':'Save financial settings'}</button></div></form>}
        {workspaceSettingsSection==='costs'&&<section className="panel form-panel workspace-settings-card"><div className="settings-section-heading"><div><span className="dashboard-kicker">FINANCIAL MODEL</span><h3>Cost structure & assumptions</h3><p className="panel-sub">Review the expense categories and saved CVP assumptions used in financial analysis.</p></div><span className="settings-icon"><ChartNoAxesCombined size={19}/></span></div><div className="settings-summary-grid"><div><small>Expense categories</small><b>{categories.filter(x=>x.category_type==='expense').length}</b></div><div><small>Saved CVP scenarios</small><b>{scenarios.length}</b></div><div><small>Reporting currency</small><b>{currency}</b></div><div><small>Default period</small><b>{period==='month'?'Monthly':period==='quarter'?'Quarterly':'Yearly'}</b></div></div><div className="settings-category-list">{categories.filter(x=>x.category_type==='expense').slice(0,12).map(x=><span key={x.id}>{x.name}</span>)}</div><div className="settings-form-footer"><span>Fixed-cost assumptions are maintained within each CVP scenario. Recorded expenses remain in Transactions.</span><button type="button" className="primary-btn" onClick={()=>choose('CVP analysis')}>Open cost analysis <ArrowUpRight size={14}/></button></div></section>}
        {workspaceSettingsSection==='catalogue'&&<section className="panel form-panel workspace-settings-card"><div className="settings-section-heading"><div><span className="dashboard-kicker">CATALOGUE CONFIGURATION</span><h3>Products & services setup</h3><p className="panel-sub">Catalogue prices and default variable costs power contribution and break-even calculations.</p></div><span className="settings-icon"><Package size={19}/></span></div><div className="settings-summary-grid"><div><small>Total catalogue items</small><b>{products.length}</b></div><div><small>Active items</small><b>{products.filter(x=>x.status==='active').length}</b></div><div><small>Archived items</small><b>{products.filter(x=>x.status==='archived').length}</b></div><div><small>Default currency</small><b>{currency}</b></div></div><div className="settings-product-list">{products.filter(x=>x.status==='active').slice(0,5).map(p=><div key={p.id}><span><b>{p.name}</b><small>{p.item_type} · {p.unit_name}</small></span><strong>{money(p.selling_price,p.currency)}</strong></div>)}</div><div className="settings-form-footer"><span>Manage item details, selling prices and variable costs in the catalogue.</span><button type="button" className="primary-btn" onClick={()=>choose('Products & services')}>Manage catalogue <ArrowUpRight size={14}/></button></div></section>}
        {workspaceSettingsSection==='access'&&<section className="panel form-panel workspace-settings-card"><div className="settings-section-heading"><div><span className="dashboard-kicker">WORKSPACE ACCESS</span><h3>Users & permissions</h3><p className="panel-sub">Your current membership and access level for this workspace.</p></div><span className="settings-icon"><LockKeyhole size={19}/></span></div><div className="settings-summary-grid"><div><small>Signed-in account</small><b>{userEmail||'Current user'}</b></div><div><small>Your workspace role</small><b className="role-value">{workspace?.member_role||'—'}</b></div><div><small>Workspace</small><b>{workspace?.workspace_name||businessName}</b></div><div><small>Access status</small><b>Active session</b></div></div><div className="settings-access-note"><LockKeyhole size={17}/><span><b>Role-based access</b><small>Workspace access is currently managed through membership roles. Member invitations and granular permission editing are not available in this settings screen yet.</small></span></div></section>}
      </div>
    </div>
  </>;
  else if(active==='Products & services')content=<>{pageHead}<div className="module-intro catalogue-intro"><div><span className="dashboard-kicker">BUSINESS OPERATIONS / CATALOGUE</span><h2>Manage your offering</h2><p>Maintain products, services and the unit economics behind your pricing.</p></div><div className="module-intro-stat"><b>{products.filter(p=>p.status==='active').length}</b><span>ACTIVE ITEMS</span></div></div><form className="panel form-panel catalogue-editor" onSubmit={saveProduct}><div className="panel-head"><div><h3>{editing?'Edit catalogue item':'Add a product or service'}</h3><p className="panel-sub">Maintain selling prices and variable costs for analysis.</p></div>{editing&&<button type="button" className="outline-btn" onClick={resetProduct}>Cancel edit</button>}</div><div className="form-grid compact">{field('Name',<input required value={pName} onChange={e=>setPName(e.target.value)} placeholder="e.g. Consulting package"/>)}{field('Type',<select value={pType} onChange={e=>setPType(e.target.value as 'product'|'service')}><option value="product">Product</option><option value="service">Service</option></select>)}{field('SKU (optional)',<input value={sku} onChange={e=>setSku(e.target.value)} placeholder="SKU"/>)}{field('Unit',<input value={unit} onChange={e=>setUnit(e.target.value)} placeholder="unit"/>)}{field('Currency',<select value={currency} onChange={e=>setCurrency(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select>)}{field('Selling price',<input type="number" min="0" step="0.0001" required value={price} onChange={e=>setPrice(e.target.value)} placeholder="0.00"/>)}{field('Variable cost per unit',<input type="number" min="0" step="0.0001" required value={variableCost} onChange={e=>setVariableCost(e.target.value)} placeholder="0.00"/>)}{field('Description',<input value={pDescription} onChange={e=>setPDescription(e.target.value)} placeholder="Optional description"/>,true)}</div><button className="primary-btn" disabled={saving}><Plus size={15}/>{saving?'Saving…':editing?'Update item':'Save item'}</button></form><div className="panel table-panel"><div className="panel-head"><div><h3>Catalogue</h3><p className="panel-sub">{products.filter(p=>p.status==='active').length} active · {products.length} total</p></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>ITEM</th><th>TYPE</th><th>SELLING PRICE</th><th>VARIABLE COST</th><th>UNIT CONTRIBUTION</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td><div className="product-cell"><span className="product-symbol">{p.item_type==='product'?'P':'S'}</span><div><b>{p.name}</b><small>{p.sku||p.description||'—'}</small></div></div></td><td>{p.item_type}</td><td>{money(p.selling_price,p.currency)}</td><td>{money(p.default_variable_cost,p.currency)}</td><td className="contribution">{money(Number(p.selling_price)-Number(p.default_variable_cost),p.currency)}</td><td><span className={'status-tag '+(p.status==='archived'?'draft-tag':'')}>{p.status}</span></td><td><button className="icon-btn" title="Edit" onClick={()=>editProduct(p)}><Pencil size={14}/></button><button className="icon-btn" title={p.status==='active'?'Archive':'Restore'} onClick={()=>archiveProduct(p)}><Archive size={14}/></button></td></tr>)}</tbody></table>{products.length===0&&<div className="empty-state-panel"><h2>Your catalogue is empty</h2><p>Add your first product or service above. No sample data is shown.</p></div>}</div></div></>;

  else if(active==='CVP analysis'||active==='Break-even analysis')content=<>{pageHead}<div className="module-intro modelling-intro"><div><span className="dashboard-kicker">FINANCIAL ANALYSIS / SCENARIO MODELLING</span><h2>{active==='CVP analysis'?'Model your profitability':'Find your break-even point'}</h2><p>{active==='CVP analysis'?'Test how price, costs and sales volume influence operating profit.':'Understand the sales volume and revenue required to cover your costs.'}</p></div><div className="module-intro-stat"><b>{scenarios.length}</b><span>SAVED SCENARIOS</span></div></div><form className="panel form-panel scenario-builder" onSubmit={saveScenario}><h3>{active==='CVP analysis'?'Build a CVP scenario':'Calculate your break-even point'}</h3><p className="panel-sub">Uses catalogue selling price and variable cost, plus fixed costs and sales volume for the selected {period} period. This version models one product or service per scenario.</p><div className="form-grid">{field('Scenario name',<input required value={scenarioName} onChange={e=>setScenarioName(e.target.value)} placeholder="e.g. Monthly base case"/>)}{field('Catalogue item',<select required value={scenarioProduct} onChange={e=>setScenarioProduct(e.target.value)}><option value="">Select product/service</option>{products.filter(p=>p.status==='active').map(p=><option key={p.id} value={p.id}>{p.name} · {money(p.selling_price,p.currency)}</option>)}</select>)}{field('Total fixed costs ('+period+')',<input type="number" min="0" step="0.01" required value={fixedCosts} onChange={e=>setFixedCosts(e.target.value)} placeholder="0.00"/>)}{field('Expected units',<input type="number" min="0" step="1" required value={expectedUnits} onChange={e=>setExpectedUnits(e.target.value)}/>)}{field('Target profit',<input type="number" min="0" step="0.01" value={targetProfit} onChange={e=>setTargetProfit(e.target.value)}/>)}</div><button className="primary-btn" disabled={saving||products.filter(p=>p.status==='active').length===0}>{saving?'Calculating…':'Save scenario & calculate'}</button></form>{scenarioResults&&<div className="panel form-panel cvp-results-panel"><div className="panel-head"><div><h3>{active==='CVP analysis'?'CVP scenario results':'Break-even results'}</h3><p className="panel-sub">Single-product model · {scenarioResults.expected_sales_units} expected units · {scenarioResults.currency}</p></div></div><div className="stat-grid"><div className="stat-card"><div className="stat-top">CONTRIBUTION / UNIT</div><div className="stat-value">{money(scenarioResults.contribution_per_unit,scenarioResults.currency)}</div></div><div className="stat-card"><div className="stat-top">CONTRIBUTION MARGIN</div><div className="stat-value">{Number(scenarioResults.contribution_margin_percent).toFixed(2)}%</div></div><div className="stat-card"><div className="stat-top">BREAK-EVEN UNITS</div><div className="stat-value">{scenarioResults.break_even_units_required.toLocaleString()}</div><small>{Number(scenarioResults.break_even_units).toFixed(2)} exact units</small></div><div className="stat-card"><div className="stat-top">BREAK-EVEN SALES</div><div className="stat-value">{money(scenarioResults.break_even_revenue,scenarioResults.currency)}</div></div><div className="stat-card"><div className="stat-top">TOTAL CONTRIBUTION</div><div className="stat-value">{money(scenarioResults.total_contribution,scenarioResults.currency)}</div></div><div className="stat-card"><div className="stat-top">PROJECTED OPERATING {scenarioResults.operating_profit>=0?'PROFIT':'LOSS'}</div><div className="stat-value">{money(scenarioResults.operating_profit,scenarioResults.currency)}</div></div><div className="stat-card"><div className="stat-top">UNITS FOR TARGET PROFIT</div><div className="stat-value">{scenarioResults.target_units_required.toLocaleString()}</div><small>{money(scenarioResults.target_profit,scenarioResults.currency)} target</small></div><div className="stat-card"><div className="stat-top">MARGIN OF SAFETY</div><div className="stat-value">{Number(scenarioResults.margin_of_safety_percent).toFixed(2)}%</div><small>{Number(scenarioResults.margin_of_safety_units).toFixed(2)} units vs break-even</small></div></div><div className="cvp-reconciliation"><b>Calculation reconciliation</b><span>Sales revenue: {money(scenarioResults.total_revenue,scenarioResults.currency)}</span><span>Less variable costs: {money(scenarioResults.total_variable_cost,scenarioResults.currency)}</span><span>Contribution: {money(scenarioResults.total_contribution,scenarioResults.currency)}</span><span>Less fixed costs: {money(scenarioResults.fixed_costs,scenarioResults.currency)}</span><strong>Projected operating {scenarioResults.operating_profit>=0?'profit':'loss'}: {money(scenarioResults.operating_profit,scenarioResults.currency)}</strong></div></div>}}<div className="panel table-panel"><div className="panel-head"><div><h3>Saved scenarios</h3><p className="panel-sub">{scenarios.length} saved scenarios</p></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>SCENARIO</th><th>FIXED COSTS</th><th>TARGET PROFIT</th><th>CURRENCY</th><th>STATUS</th></tr></thead><tbody>{scenarios.map(sc=><tr key={sc.id}><td>{sc.name}</td><td>{money(sc.fixed_costs,sc.currency)}</td><td>{money(sc.target_profit,sc.currency)}</td><td>{sc.currency}</td><td>{sc.status}</td></tr>)}</tbody></table>{scenarios.length===0&&<div className="empty-state-panel"><h2>No saved scenarios</h2><p>Create a scenario to save assumptions and calculation history.</p></div>}</div></div></>;

  else if(active==='Budget & forecast')content=<>{pageHead}<div className="module-intro planning-intro"><div><span className="dashboard-kicker">FINANCIAL PLANNING</span><h2>Plan with confidence</h2><p>Set spending targets, compare actual activity and project future performance.</p></div><div className="planning-summary-pills"><span><b>{budgets.length}</b> budgets</span><span><b>{forecastRuns.length}</b> forecasts</span></div></div><form className="panel form-panel budget-builder" onSubmit={saveBudget}><h3>Create a budget</h3><p className="panel-sub">Create a budget period and add an initial line item. You can add more lines as the budget workflow expands.</p><div className="form-grid">{field('Budget name',<input required value={budgetName} onChange={e=>setBudgetName(e.target.value)} placeholder="e.g. FY2027 operating budget"/>)}{field('Currency',<select value={currency} onChange={e=>setCurrency(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select>)}{field('Period start',<input type="date" required value={budgetStart} onChange={e=>setBudgetStart(e.target.value)}/>)}{field('Period end',<input type="date" required value={budgetEnd} onChange={e=>setBudgetEnd(e.target.value)}/>)}{field('Budget lines',<div className="budget-lines">{budgetLines.map((line,index)=><div className="budget-line" key={index}><select aria-label="Budget line category" value={line.category_id} onChange={e=>setBudgetLines(old=>old.map((x,i)=>i===index?{...x,category_id:e.target.value}:x))}><option value="">Uncategorized</option>{categories.map(c=><option key={c.id} value={c.id}>{c.category_type}: {c.name}</option>)}</select><input aria-label="Budget line amount" type="number" min="0" step="0.01" value={line.amount} onChange={e=>setBudgetLines(old=>old.map((x,i)=>i===index?{...x,amount:e.target.value}:x))} placeholder="Amount"/><input aria-label="Budget line note" value={line.notes} onChange={e=>setBudgetLines(old=>old.map((x,i)=>i===index?{...x,notes:e.target.value}:x))} placeholder="Line note (optional)"/><button type="button" className="icon-btn" aria-label="Remove budget line" disabled={budgetLines.length===1} onClick={()=>setBudgetLines(old=>old.filter((_,i)=>i!==index))}>×</button></div>)}<button type="button" className="outline-btn" onClick={()=>setBudgetLines(old=>[...old,{category_id:'',amount:'',notes:''}])}>Add another line</button></div>,true)}</div><button className="primary-btn" disabled={saving}>{saving?'Saving…':'Save budget'}</button></form><div className="panel table-panel"><h3>Saved budgets</h3><div className="table-scroll"><table className="data-table"><thead><tr><th>NAME</th><th>PERIOD</th><th>CURRENCY</th><th>STATUS</th></tr></thead><tbody>{budgets.map(b=><tr key={b.id}><td>{b.name}</td><td>{b.fiscal_period_start} – {b.fiscal_period_end}</td><td>{b.currency}</td><td>{b.status}</td></tr>)}</tbody></table>{budgets.length===0&&<div className="empty-state-panel"><h2>No budgets saved</h2><p>Create a budget to start planning against actual transactions.</p></div>}</div></div><div className="panel form-panel"><div className="panel-head"><div><h3>Forecasts</h3><p className="panel-sub">A transparent run-rate projection based only on recorded transactions in the trailing three months. No FX conversion is applied.</p></div><button className="primary-btn" disabled={saving} onClick={generateForecast}>{saving?'Generating…':'Generate 3-month forecast'}</button></div><p className="panel-sub">Method: total income and expenses in the trailing 3-month window ÷ 3, held constant for each of the next 3 months. A run is blocked if there are no actuals or multiple currencies.</p><div className="table-scroll"><table className="data-table"><thead><tr><th>FORECAST RUN</th><th>METHOD</th><th>GENERATED</th></tr></thead><tbody>{forecastRuns.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.method}</td><td>{new Date(r.run_at).toLocaleString()}</td></tr>)}</tbody></table>{forecastRuns.length===0&&<p className="panel-sub">No forecasts generated yet.</p>}</div></div></>;
  else if(active==='Reports')content=<>{pageHead}<div className="module-intro reports-intro"><div><span className="dashboard-kicker">INSIGHTS / REPORTING CENTRE</span><h2>Business reporting</h2><p>Generate, review and revisit financial snapshots from your workspace data.</p></div><div className="module-intro-stat"><b>{reports.length}</b><span>SAVED REPORTS</span></div></div><div className="panel form-panel report-generator"><h3>Workspace financial snapshot</h3><p className="panel-sub">Generates a saved summary from the latest 100 recorded transactions, saved scenarios and budgets. Different transaction currencies are not combined through implicit conversion.</p><button className="primary-btn" disabled={saving} onClick={generateReport}>{saving?'Generating…':'Generate and save report'}</button></div><div className="panel table-panel"><h3>Saved reports</h3><div className="table-scroll"><table className="data-table"><thead><tr><th>REPORT</th><th>TYPE</th><th>GENERATED</th><th>NET MOVEMENT</th></tr></thead><tbody>{reports.map(r=><tr key={r.id}><td><button className="text-link" onClick={()=>setSelectedReport(r)}>{r.name}</button></td><td>{r.report_type}</td><td>{new Date(r.generated_at).toLocaleString()}</td><td>{r.snapshot?.totals_by_currency?Object.keys(r.snapshot.totals_by_currency).join(', '):'—'}</td></tr>)}</tbody></table>{reports.length===0&&<div className="empty-state-panel"><h2>No reports saved</h2><p>Generate a snapshot to save a report from your workspace records.</p></div>}</div></div>{selectedReport&&<div className="panel form-panel"><div className="panel-head"><div><h3>{selectedReport.name}</h3><p className="panel-sub">Generated {new Date(selectedReport.generated_at).toLocaleString()}</p></div><button className="outline-btn" onClick={()=>setSelectedReport(null)}>Close</button></div><pre>{JSON.stringify(selectedReport.snapshot,null,2)}</pre></div>}</>;

  else if(active==='Transactions')content=<>{pageHead}<div className="module-intro ledger-intro"><div><span className="dashboard-kicker">BUSINESS OPERATIONS / FINANCIAL LEDGER</span><h2>Transaction ledger</h2><p>Capture and review money moving into and out of your business.</p></div><div className="ledger-total"><span>RECORDED ENTRIES</span><b>{transactions.filter(t=>t.status==='recorded').length}</b></div></div><form className="panel form-panel ledger-entry" onSubmit={saveTransaction}><h3>Record a transaction</h3><div className="form-grid">{field('Type',<select value={txType} onChange={e=>setTxType(e.target.value as 'income'|'expense')}><option value="income">Income</option><option value="expense">Expense</option></select>)}{field('Date',<input type="date" required value={txDate} onChange={e=>setTxDate(e.target.value)}/>)}{field('Amount',<input type="number" min="0" step="0.01" required value={txAmount} onChange={e=>setTxAmount(e.target.value)}/>)}{field('Category',<select value={txCategory} onChange={e=>setTxCategory(e.target.value)}><option value="">Uncategorized</option>{categories.filter(c=>c.category_type===txType).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>)}{field('Description',<input value={txDescription} onChange={e=>setTxDescription(e.target.value)} placeholder="Optional details"/>,true)}</div><button className="primary-btn" disabled={saving}>{saving?'Saving…':'Save transaction'}</button></form><form className="panel form-panel ledger-categories" onSubmit={saveCategory}><h3>Manage financial categories</h3><div className="form-grid">{field('Category name',<input required value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="e.g. Payroll, Sales"/>)}{field('Category type',<select value={categoryType} onChange={e=>setCategoryType(e.target.value as 'income'|'expense')}><option value="income">Income</option><option value="expense">Expense</option></select>)}</div><button className="outline-btn" disabled={saving}>Add category</button><p className="panel-sub">{categories.length} active categories configured.</p></form><div className="panel table-panel ledger-table"><div className="module-table-heading"><div><span className="dashboard-kicker">LEDGER</span><h3>Recent transactions</h3><p className="panel-sub">A chronological record of workspace income and expenses.</p></div><span className="table-count">{transactions.length} loaded</span></div><table className="data-table"><thead><tr><th>DATE</th><th>TYPE</th><th>DESCRIPTION</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>{transactions.map(t=><tr key={t.id}><td>{t.transaction_date}</td><td>{t.transaction_type}</td><td>{t.description||'—'}</td><td>{money(t.amount,t.currency)}</td><td>{t.status}</td></tr>)}</tbody></table></div></>;
  else if(active==='Settings')content=<>{pageHead}<div className="panel form-panel"><h3>Signed-in account</h3><p className="panel-sub">{userEmail||'Authenticated user'}</p><div className="access-row"><div className="avatar">BP</div><div><b>{workspace?.workspace_name}</b><small>Role: {workspace?.member_role}</small></div><span className="status-tag">Connected</span></div><button className="outline-btn" onClick={signOut}><LogOut size={15}/> Sign out</button></div></>;
  else if(active==='Overview')content=<>{pageHead}
    <div className="dashboard-toolbar"><span><i className="dashboard-live-dot"/> Live workspace data · Recorded transactions</span><b>{dashCurrency}</b></div>
    <div className="stat-grid dashboard-kpi-grid">
      <div className="stat-card dashboard-kpi"><div className="stat-top">TOTAL REVENUE</div><div className="stat-value">{money(dashIncome,dashCurrency)}</div><div className="stat-bottom">Recorded income</div></div>
      <div className="stat-card dashboard-kpi"><div className="stat-top">TOTAL EXPENSES</div><div className="stat-value">{money(dashExpenses,dashCurrency)}</div><div className="stat-bottom">Recorded expenses</div></div>
      <div className="stat-card dashboard-kpi"><div className="stat-top">NET MOVEMENT</div><div className="stat-value">{money(dashIncome-dashExpenses,dashCurrency)}</div><div className="stat-bottom">Income less expenses</div></div>
      <div className="stat-card dashboard-kpi"><div className="stat-top">TRANSACTIONS</div><div className="stat-value">{dashRows.length}</div><div className="stat-bottom">Loaded recorded entries</div></div>
    </div>
    <div className="dashboard-grid">
      <section className="panel dashboard-panel dashboard-trend"><div className="dashboard-panel-head"><div><span className="dashboard-kicker">PERFORMANCE</span><h3>Revenue & expense trends</h3><p className="panel-sub">Monthly totals across the last six months.</p></div><span className="dashboard-chip">6 MONTHS</span></div>
        <div className="trend-legend"><span><i className="legend-blue"/>Revenue</span><span><i className="legend-orange"/>Expenses</span></div>
        <div className="dashboard-chart">{dashMonths.map(m=><div className="trend-month" key={m.key}><div className="trend-bars"><i className="trend-income-bar" style={{height:Math.max(3,m.income/dashMax*100)+'%'}}/><i className="trend-expense-bar" style={{height:Math.max(3,m.expenses/dashMax*100)+'%'}}/></div><small>{m.label}</small></div>)}</div>
      </section>
      <section className="panel dashboard-panel"><div className="dashboard-panel-head"><div><span className="dashboard-kicker">REVENUE MIX</span><h3>Income by category</h3></div></div>{dashIncomeCats.length?dashIncomeCats.slice(0,5).map(c=><div className="category-line" key={c.id}><div className="category-line-top"><span>{c.name}</span><b>{money(c.total,dashCurrency)}</b></div><div className="category-track"><i style={{width:c.total/Math.max(1,dashIncome)*100+'%'}}/></div></div>):<p className="panel-sub">No categorized income found.</p>}</section>
      <section className="panel dashboard-panel"><div className="dashboard-panel-head"><div><span className="dashboard-kicker">COST STRUCTURE</span><h3>Expense analysis</h3></div></div>{dashExpenseCats.length?dashExpenseCats.slice(0,6).map(c=><div className="category-line" key={c.id}><div className="category-line-top"><span>{c.name}</span><b>{money(c.total,dashCurrency)}</b></div><div className="category-track expense-track"><i style={{width:c.total/Math.max(1,dashExpenses)*100+'%'}}/></div></div>):<p className="panel-sub">No categorized expenses found.</p>}</section>
      <section className="panel dashboard-panel"><div className="dashboard-panel-head"><div><span className="dashboard-kicker">UNIT ECONOMICS</span><h3>Product contribution</h3><p className="panel-sub">Catalogue contribution per unit, not realized profit.</p></div><button className="quiet-btn" onClick={()=>choose('Products & services')}>View catalogue ↗</button></div>{products.filter(p=>p.status==='active').map(p=>{const margin=(Number(p.selling_price)-Number(p.default_variable_cost))/Math.max(1,Number(p.selling_price));return <div className="category-line" key={p.id}><div className="category-line-top"><span>{p.name}</span><b>{money(Number(p.selling_price)-Number(p.default_variable_cost),p.currency)}</b></div><div className="category-track"><i style={{width:Math.max(0,Math.min(100,margin*100))+'%'}}/></div></div>;})}</section>
      <section className="panel dashboard-panel"><div className="dashboard-panel-head"><div><span className="dashboard-kicker">PLANNING</span><h3>Budget & forecast</h3><p className="panel-sub">Saved planning records.</p></div><button className="quiet-btn" onClick={()=>choose('Budget & forecast')}>Open planning ↗</button></div><div className="planning-metrics"><div><b>{budgets.length}</b><span>Budgets</span></div><div><b>{forecastRuns.length}</b><span>Forecast runs</span></div></div>{forecastRuns[0]?<p className="panel-sub">Latest: {forecastRuns[0].name}</p>:<p className="panel-sub">No forecast saved yet.</p>}</section>
      <section className="panel dashboard-panel"><div className="dashboard-panel-head"><div><span className="dashboard-kicker">PROFITABILITY</span><h3>CVP & break-even</h3><p className="panel-sub">Saved scenario assumptions.</p></div><button className="quiet-btn" onClick={()=>choose('CVP analysis')}>View scenarios ↗</button></div><div className="planning-metrics"><div><b>{scenarios.length}</b><span>Scenarios</span></div><div><b>{scenarios.length?money(Math.max(...scenarios.map(s=>Number(s.target_profit))),dashCurrency):'—'}</b><span>Highest target profit</span></div></div></section>
    </div>
    <section className="panel dashboard-panel dashboard-activity"><div className="dashboard-panel-head"><div><span className="dashboard-kicker">ACTIVITY</span><h3>Recent financial activity</h3></div><button className="quiet-btn" onClick={()=>choose('Transactions')}>View all ↗</button></div><div className="table-scroll"><table className="data-table"><thead><tr><th>DATE</th><th>DESCRIPTION</th><th>TYPE</th><th>STATUS</th><th>AMOUNT</th></tr></thead><tbody>{transactions.slice(0,6).map(t=><tr key={t.id}><td>{t.transaction_date}</td><td>{t.description||'—'}</td><td>{t.transaction_type}</td><td>{t.status}</td><td>{money(t.amount,t.currency)}</td></tr>)}</tbody></table></div></section>
    <section className="dashboard-setup-strip"><div><span className="dashboard-kicker">WORKSPACE READINESS</span><b>{businessName}</b><small>{industry||'Industry not specified'} · {products.filter(p=>p.status==='active').length} active catalogue items · {categories.length} categories</small></div><div className="setup-checks"><span>{profile?'Profile configured':'Profile missing'}</span><span>{budgets.length} budgets</span><span>{reports.length} reports</span></div><button className="quiet-btn" onClick={()=>choose('Reports')}>Open reports ↗</button></section>
  </>;
  else content=<>{pageHead}<div className="panel empty-state-panel"><h2>{active==='CVP analysis'?'CVP module integration next':active==='Break-even analysis'?'Break-even module integration next':active==='Budget & forecast'?'Budget and forecast integration next': 'Reports will use saved workspace data'}</h2><p>This module is being connected to the approved workspace database. Your saved data remains workspace-scoped and no sample financial results are displayed.</p></div></>;
  const header=<header className="main-header"><div className="mobile-brand"><button className="icon-btn mobile-menu" onClick={()=>setMobileOpen(!mobileOpen)} aria-label="Toggle menu">{mobileOpen?<X/>:<Menu/>}</button><span className="brand-word">Biz<span>Point</span><i className="brand-dot">.</i></span></div><div className="breadcrumb">Workspace <span>/</span> <b>{active}</b></div><div className="header-actions"><div className="searchbox"><Search size={15}/><input placeholder="Search anything..." disabled aria-label="Search unavailable"/></div><div className="notification-wrap"><button className="icon-btn notification-button" aria-label="Notifications" onClick={()=>setNotificationsOpen(v=>!v)}><Bell size={18}/>{notifications.some(n=>!n.read_at)&&<i className="notification-dot"/>}</button>{notificationsOpen&&<div className="notification-popover"><div className="notification-heading">Notifications <span>{notifications.filter(n=>!n.read_at).length} unread</span></div>{notifications.length===0?<p className="panel-sub">No notifications yet.</p>:notifications.map(n=><button key={n.id} className={'notification-item '+(!n.read_at?'unread':'')} onClick={()=>!n.read_at&&markNotificationRead(n.id)}><b>{String(n.payload?.title||n.notification_type).replaceAll('_',' ')}</b><small>{String(n.payload?.message||'Workspace notification')}</small><small>{new Date(n.created_at).toLocaleString()} · {n.read_at?'Read':'Mark as read'}</small></button>)}</div>}</div><div className="account-menu-wrap"><button className="account-avatar-button" aria-label="Open signed-in account menu" aria-expanded={accountMenuOpen} onClick={()=>{setAccountMenuOpen(v=>!v);setNotificationsOpen(false);}}><UserRound size={19}/></button>{accountMenuOpen&&<div className="account-popover"><div className="account-popover-user"><div className="account-popover-icon"><UserRound size={18}/></div><div><b>Signed in as</b><span>{userEmail||"Account"}</span></div></div><div className="account-popover-workspace">{workspace?.workspace_name||"Workspace"} · {workspace?.member_role||"Member"}</div><button className="account-popover-action" onClick={()=>{setAccountMenuOpen(false);choose("Settings");}}>Account settings</button><button className="account-popover-action signout" onClick={signOut}><LogOut size={15}/> Sign out</button></div>}</div></div></header>;
  const sidebar=<aside className={'sidebar '+(mobileOpen?'sidebar-open':'')}><div className="brand-lockup"><span className="brand-word">Biz<span>Point</span><i className="brand-dot">.</i></span></div><div className="workspace-switch"><div className="workspace-logo">B</div><div><b>{workspace?.workspace_name||'Workspace'}</b><small>{workspace?.member_role||'Member'}</small></div><ChevronDown size={15}/></div>{['WORKSPACE','FINANCIALS','INSIGHTS','GENERAL'].map(group=><div className="nav-group" key={group}><div className="nav-label">{group}</div>{nav.filter(n=>n.group===group).map(n=><button key={n.label} className={'nav-link '+(active===n.label?'active':'')} onClick={()=>choose(n.label)}><n.icon size={17}/><span>{n.label}</span></button>)}</div>)}<div className="nav-group"><div className="nav-label">TOOLS</div><a className="nav-link" href="/accounting"><ChartNoAxesCombined size={17}/><span>Accounting workbench</span></a></div><div className="sidebar-bottom"><div className="help-card"><div className="help-icon">?</div><b>Need a hand?</b><p>Workspace data is protected by role-based access.</p></div><div className="profile-row"><div className="avatar">BP</div><div><b>{userEmail||'Account'}</b><small>{workspace?.member_role||'Signed in'}</small></div><LockKeyhole size={17}/></div></div></aside>;
  return <div className="app-shell">{sidebar}<div className="main-area">{header}<main className="page-content">{error&&<div className="auth-alert error">{error}</div>}{notice&&<div className="auth-alert success">{notice}</div>}{content}<footer className="page-footer"><span>© 2026 BizPoint. Business clarity, built around your numbers.</span><span>{workspace?.workspace_name||'Workspace'} · Live data</span></footer></main></div></div>;
}
