import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';

const tabs = {report:'Overview', ledger:'Ledger', add:'Record entry'};
const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const isoDate = () => {
  const today = new Date();
  return new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0,10);
};
const demo = new URLSearchParams(location.search).get('demo') === '1';
const sampleMonth = isoDate().slice(0,7);
const sampleLedger = [
  {id: 3, booked_on: sampleMonth+'-03', kind:'EXPENSE', category:'Transport', memo:'Metro pass', amount:800},
  {id: 2, booked_on: sampleMonth+'-02', kind:'EXPENSE', category:'Learning', memo:'Java course', amount:1500},
  {id: 1, booked_on: sampleMonth+'-01', kind:'INCOME', category:'Freelance', memo:'Website project', amount:12000},
];
const getRoute = () => location.hash.slice(2) || 'report';

function demoData(route, month) {
  const entries = month === sampleMonth ? sampleLedger : [];
  if (route === 'ledger') return entries;
  const income = entries.filter(row=>row.kind==='INCOME').reduce((sum,row)=>sum+row.amount,0);
  const expense = entries.filter(row=>row.kind==='EXPENSE').reduce((sum,row)=>sum+row.amount,0);
  return {income,expense,balance:income-expense,categories:entries.map(row=>({
    kind:row.kind,category:row.category,total:row.amount
  }))};
}

class AuthorizationError extends Error {}

async function api(path, options, authorization = '') {
  const response = await fetch(base + '/api/' + path, {
    ...options,
    headers:{...options?.headers,...(authorization && {Authorization:authorization})}
  });
  if (response.status === 401) throw new AuthorizationError('Check the ledger password.');
  if (!response.ok) throw Error(response.status === 400 ? 'Check the entry values and try again.' : 'The ledger could not be reached.');
  return response.json();
}

function App() {
  const [route,setRoute] = useState(getRoute);
  const [month,setMonth] = useState(isoDate().slice(0,7));
  const [page,setPage] = useState(0);
  const [result,setData] = useState(null);
  const data = demo ? demoData(route, month) : result;
  const [authorization,setAuthorization] = useState('');
  const [ready,setReady] = useState(false);
  const [requiresLogin,setRequiresLogin] = useState(false);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);

  useEffect(() => {
    const change = () => {setRoute(getRoute());setPage(0);setError('');setData(null);};
    window.addEventListener('hashchange',change);
    return () => window.removeEventListener('hashchange',change);
  },[]);

  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    api('health',{signal:controller.signal})
      .then(()=>{if(!controller.signal.aborted)setReady(true);})
      .catch(err=>{
        if(controller.signal.aborted)return;
        if(err instanceof AuthorizationError)setRequiresLogin(true);
        else setError(err.message);
      });
    return ()=>controller.abort();
  },[]);

  useEffect(() => {
    if (demo || !ready) return;
    if (route !== 'report' && route !== 'ledger') return;
    const controller = new AbortController();
    const endpoint = route === 'report' ? 'reports' : 'entries';
    const query = new URLSearchParams({month,page});
    api(endpoint+'?'+query,{signal:controller.signal},authorization)
      .then(result => {if (!controller.signal.aborted) setData(result);})
      .catch(err => {if (!controller.signal.aborted) setError(err.message);});
    return () => controller.abort();
  },[route,month,page,ready,authorization]);

  async function signIn(event) {
    event.preventDefault();
    const password=String(new FormData(event.currentTarget).get('password'));
    const bytes=new TextEncoder().encode('operator:'+password);
    const auth='Basic '+btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join(''));
    setSaving(true);
    setError('');
    try {
      await api('health',{},auth);
      setAuthorization(auth);
      setReady(true);
      setRequiresLogin(false);
    } catch (err) {setError(err.message);}
    finally {setSaving(false);}
  }

  async function record(event) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError('');
    try {
      await api('entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)},authorization);
      setMonth(input.bookedOn.slice(0,7));
      location.hash = '/ledger';
    } catch (err) {setError(err.message);}
    finally {setSaving(false);}
  }

  if(requiresLogin) return <main>
    <h1>FinTrack ledger</h1>
    <form className="panel" onSubmit={signIn}>
      <label>Ledger password<input name="password" type="password" autoComplete="current-password" required /></label>
      <button disabled={saving}>{saving ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p><a href="?demo=1">Explore the public demo</a></p>
    {error && <p role="alert">{error}</p>}
  </main>;

  return <>
    <header><a href="#/report" className="brand">FinTrack</a><nav aria-label="Finance">
      {Object.entries(tabs).filter(([key])=>!demo||key!=='add').map(([key,label])=><a key={key} href={'#/'+key} aria-current={key===route?'page':undefined}>{label}</a>)}
    </nav>{demo&&<a href="./">Workspace sign-in</a>}</header>
    <main>
      {demo&&<p>Public demo · Read-only sample data</p>}
      <div className="title"><h1>{Object.hasOwn(tabs,route)?tabs[route]:'Page unavailable'}</h1>
        {(route==='report'||route==='ledger')&&<label>Reporting month<input type="month" value={month} onChange={e=>{
          if(e.target.value && e.target.value!==month){setData(null);setError('');setPage(0);setMonth(e.target.value);}
        }}/></label>}
      </div>
      {error&&<p role="alert">{error}</p>}
      {!data&&!error&&(route==='report'||route==='ledger')&&<p role="status">Loading…</p>}
      {route==='report'&&data?.categories&&<>
        <div className="totals">{[['Income',data.income],['Expenses',data.expense],['Net cash flow',data.balance]].map(([label,value])=><section key={label}><h2>{label}</h2><strong>{currency.format(value)}</strong></section>)}</div>
        <section className="panel"><h2>Category breakdown</h2>
          {data.categories.length ? <ul>{data.categories.map(row=><li key={row.kind+':'+row.category}><span>{row.category} · {row.kind==='INCOME'?'Income':'Expense'}</span><strong>{currency.format(row.total)}</strong></li>)}</ul> : <p>No entries for this month.</p>}
        </section>
      </>}
      {route==='ledger'&&Array.isArray(data)&&<section className="panel">
        {data.length ? <ul>{data.map(row=><li key={row.id}><div><strong>{row.memo}</strong><small>{row.booked_on} · {row.category}</small></div><strong>{row.kind==='EXPENSE'?'−':'+'}{currency.format(row.amount)}</strong></li>)}</ul> : <p>No entries on this page.</p>}
        <div className="pagination"><button disabled={!page} onClick={()=>{setError('');setData(null);setPage(page-1);}}>Previous</button><span>Page {page+1}</span>
          <button disabled={data.length!==25||page===10000} onClick={()=>{setError('');setData(null);setPage(page+1);}}>Next</button></div>
      </section>}
      {!demo&&ready&&route==='add'&&<form className="panel" onSubmit={record}>
        <label>Date<input name="bookedOn" type="date" defaultValue={isoDate()} required/></label>
        <label>Type<select name="kind"><option value="EXPENSE">Expense</option><option value="INCOME">Income</option></select></label>
        <label>Category<input name="category" maxLength="40" required/></label>
        <label>Description<input name="memo" maxLength="160" required/></label>
        <label>Amount (₹)<input name="amount" type="number" step="0.01" min="0.01" max="9999999999.99" required/></label>
        <button disabled={saving}>{saving?'Saving…':'Save entry'}</button>
      </form>}
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
