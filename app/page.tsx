'use client';

import { useState } from 'react';
import {
  LayoutDashboard, Building2, Wallet, ChartNoAxesCombined, Scale, CalendarRange,
  FileChartColumnIncreasing, Settings, Search, Bell, CircleHelp, Menu, X,
  Package, SlidersHorizontal, Plus, ArrowUpRight, ChevronDown, Users, LockKeyhole
} from 'lucide-react';

type Module = 'Overview' | 'Business profile' | 'Products & services' | 'CVP analysis' | 'Break-even analysis' | 'Budget & forecast' | 'Reports' | 'Workspace settings' | 'Settings';

const nav: { label: Module; icon: any; group: string }[] = [
  { label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { label: 'Business profile', icon: Building2, group: 'WORKSPACE' },
  { label: 'Workspace settings', icon: SlidersHorizontal, group: 'WORKSPACE' },
  { label: 'Products & services', icon: Package, group: 'WORKSPACE' },
  { label: 'CVP analysis', icon: ChartNoAxesCombined, group: 'FINANCIALS' },
  { label: 'Break-even analysis', icon: Scale, group: 'FINANCIALS' },
  { label: 'Budget & forecast', icon: CalendarRange, group: 'FINANCIALS' },
  { label: 'Reports', icon: FileChartColumnIncreasing, group: 'INSIGHTS' },
  { label: 'Settings', icon: Settings, group: 'GENERAL' },
];

const descriptions: Record<Module, { eyebrow: string; title: string; desc: string; emptyTitle: string; emptyDesc: string; action?: string; icon: any }> = {
  'Overview': { eyebrow: 'WORKSPACE', title: 'Business overview', desc: 'A consolidated view of your business performance.', emptyTitle: 'Your business overview will appear here', emptyDesc: 'Add your business details and financial information to start seeing performance indicators, trends and insights.', action: 'Set up your business', icon: LayoutDashboard },
  'Business profile': { eyebrow: 'WORKSPACE', title: 'Business profile', desc: 'Manage your business identity and operating details.', emptyTitle: 'Set up your business profile', emptyDesc: 'Add your company information, industry, location and reporting preferences to configure your workspace.', action: 'Add business details', icon: Building2 },
  'Products & services': { eyebrow: 'WORKSPACE', title: 'Products & services', desc: 'Manage your catalogue, pricing and unit economics.', emptyTitle: 'No products or services yet', emptyDesc: 'Add your first product or service to begin managing prices, costs and contribution margins.', action: 'Add your first product', icon: Package },
  'CVP analysis': { eyebrow: 'FINANCIAL ANALYSIS', title: 'Cost-volume-profit analysis', desc: 'Understand how price, volume and costs affect operating profit.', emptyTitle: 'No CVP scenarios created', emptyDesc: 'Create a scenario and enter fixed costs, selling price, variable cost and expected sales volume to calculate profitability.', action: 'Create CVP scenario', icon: ChartNoAxesCombined },
  'Break-even analysis': { eyebrow: 'FINANCIAL ANALYSIS', title: 'Break-even analysis', desc: 'Find the sales volume and revenue needed to cover your costs.', emptyTitle: 'No break-even analysis yet', emptyDesc: 'Create an analysis using your cost and pricing assumptions to calculate the break-even point.', action: 'Create analysis', icon: Scale },
  'Budget & forecast': { eyebrow: 'PLANNING', title: 'Budget & forecast', desc: 'Plan revenue, costs and financial targets.', emptyTitle: 'No budgets or forecasts yet', emptyDesc: 'Create a budget period and add planned revenue and expenses to compare targets with actual performance.', action: 'Create budget', icon: CalendarRange },
  'Reports': { eyebrow: 'INSIGHTS', title: 'Reports', desc: 'Generate and review reports from your business data.', emptyTitle: 'No reports available', emptyDesc: 'Once you add business information and create analyses, you can generate reports and review your results here.', icon: FileChartColumnIncreasing },
  'Workspace settings': { eyebrow: 'CONFIGURATION', title: 'Workspace settings', desc: 'Configure business identity, financial defaults and workspace access.', emptyTitle: 'Configure your workspace', emptyDesc: 'Your workspace preferences and team access settings will be available here after setup.', action: 'Set up workspace', icon: SlidersHorizontal },
  'Settings': { eyebrow: 'GENERAL', title: 'Settings', desc: 'Manage your account and application preferences.', emptyTitle: 'Settings will be available here', emptyDesc: 'Account preferences, security and notification controls will appear here when account services are connected.', icon: Settings },
};

function EmptyState({ item, onAction }: { item: typeof descriptions[Module]; onAction?: () => void }) {
  const Icon = item.icon;
  return <div className="panel empty-state-panel">
    <div className="empty-state-icon"><Icon size={25} /></div>
    <h2>{item.emptyTitle}</h2>
    <p>{item.emptyDesc}</p>
    {item.action && <button className="primary-btn" onClick={onAction}><Plus size={16} /> {item.action}</button>}
  </div>;
}

export default function Home() {
  const [active, setActive] = useState<Module>('Overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('');
  const [country, setCountry] = useState('');
  const [currency, setCurrency] = useState('PKR');
  const [financialYear, setFinancialYear] = useState('');

  const choose = (module: Module) => { setActive(module); setMobileOpen(false); };
  const item = descriptions[active];
  const header = <header className="main-header">
    <div className="mobile-brand"><button className="icon-btn mobile-menu" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle menu">{mobileOpen ? <X /> : <Menu />}</button><span className="brand-word">Biz<span>Point</span><i className="brand-dot">.</i></span></div>
    <div className="breadcrumb">Workspace <span>/</span> <b>{active}</b></div>
    <div className="header-actions"><div className="searchbox"><Search size={15} /><input placeholder="Search anything..." disabled aria-label="Search (coming soon)" /></div><button className="icon-btn" aria-label="Help"><CircleHelp size={18} /></button><button className="icon-btn" aria-label="Notifications"><Bell size={18} /></button><div className="avatar">BP</div></div>
  </header>;

  const sidebar = <aside className={'sidebar ' + (mobileOpen ? 'sidebar-open' : '')}>
    <div className="brand-lockup"><span className="brand-word">Biz<span>Point</span><i className="brand-dot">.</i></span></div>
    <div className="workspace-switch"><div className="workspace-logo">B</div><div><b>{businessName || 'New workspace'}</b><small>Workspace setup</small></div><ChevronDown size={15} /></div>
    {['WORKSPACE', 'FINANCIALS', 'INSIGHTS', 'GENERAL'].map(group => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{nav.filter(n => n.group === group).map(n => <button key={n.label} className={'nav-link ' + (active === n.label ? 'active' : '')} onClick={() => choose(n.label)}><n.icon size={17} /><span>{n.label}</span></button>)}</div>)}
    <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={17} /></div><b>Need a hand?</b><p>Guides and support will be available here.</p><button onClick={() => choose('Settings')}>Help & support <ArrowUpRight size={13} /></button></div><div className="profile-row"><div className="avatar">BP</div><div><b>Account setup</b><small>Authentication not connected</small></div><LockKeyhole size={17} /></div></div>
  </aside>;

  const saveBusinessDetails = () => setActive('Overview');
  let content: any;
  if (active === 'Business profile') {
    content = <>
      <div className="section-title"><div><div className="eyebrow">{item.eyebrow}</div><h1>{item.title}</h1><p>{item.desc}</p></div></div>
      <div className="panel form-panel"><h3>Business information</h3><p className="panel-sub">These details will be saved to your workspace once database services are connected.</p>
        <div className="form-grid">
          <label className="form-field"><span>Business name</span><input value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="Enter your business name" /></label>
          <label className="form-field"><span>Industry</span><select value={industry} onChange={e => setIndustry(e.target.value)}><option value="">Select industry</option>{['Retail & distribution','Manufacturing','Professional services','Technology / SaaS','E-commerce','Construction & real estate','Food & hospitality','Healthcare & pharmaceuticals','Education','Other'].map(v => <option key={v}>{v}</option>)}</select></label>
          <label className="form-field"><span>Country</span><select value={country} onChange={e => setCountry(e.target.value)}><option value="">Select country</option>{['Pakistan','United Arab Emirates','Saudi Arabia','United Kingdom','United States','Other'].map(v => <option key={v}>{v}</option>)}</select></label>
          <label className="form-field"><span>Reporting currency</span><select value={currency} onChange={e => setCurrency(e.target.value)}>{['PKR','USD','AED','SAR','GBP','EUR','INR'].map(v => <option key={v}>{v}</option>)}</select></label>
          <label className="form-field"><span>Financial year</span><select value={financialYear} onChange={e => setFinancialYear(e.target.value)}><option value="">Select financial year</option>{['January – December','July – June','April – March','October – September'].map(v => <option key={v}>{v}</option>)}</select></label>
        </div>
        <div className="settings-note">This form is a frontend preview. Information is not persisted until authentication and database integration are completed.</div>
        <button className="primary-btn" onClick={saveBusinessDetails}><Plus size={16} /> Continue to overview</button>
      </div>
    </>;
  } else {
    content = <><div className="section-title"><div><div className="eyebrow">{item.eyebrow}</div><h1>{item.title}</h1><p>{item.desc}</p></div></div><EmptyState item={item} onAction={() => choose(active === 'Overview' || active === 'Workspace settings' ? 'Business profile' : active)} /></>;
  }

  return <div className="app-shell">{sidebar}<div className="main-area">{header}<main className="page-content">{content}<footer className="page-footer"><span>© 2026 BizPoint. Business clarity, built around your numbers.</span><span>Workspace setup · No sample data</span></footer></main></div></div>;
}
