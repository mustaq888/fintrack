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
const getRoute = () => location.hash.slice(2) || 'report';

async function api(path, options) {
  const response = await fetch(base + '/api/' + path, options);
  if (!response.ok) throw Error(response.status === 400 ? 'Check the entry values and try again.' : 'The ledger could not be reached.');
  return response.json();
}

function App() {
  const [route,setRoute] = useState(getRoute);
  const [month,setMonth] = useState(isoDate().slice(0,7));
  const [page,setPage] = useState(0);
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);

  useEffect(() => {
    const change = () => {setRoute(getRoute());setPage(0);setError('');setData(null);};
    window.addEventListener('hashchange',change);
    return () => window.removeEventListener('hashchange',change);
  },[]);

  useEffect(() => {
    if (route !== 'report' && route !== 'ledger') return;
    const controller = new AbortController();
    const endpoint = route === 'report' ? 'reports' : 'entries';
    const query = new URLSearchParams({month,page});
    api(endpoint+'?'+query,{signal:controller.signal})
      .then(result => {if (!controller.signal.aborted) setData(result);})
      .catch(err => {if (!controller.signal.aborted) setError(err.message);});
    return () => controller.abort();
  },[route,month,page]);

  async function record(event) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError('');
    try {
      await api('entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
      setMonth(input.bookedOn.slice(0,7));
      location.hash = '/ledger';
    } catch (err) {setError(err.message);}
    finally {setSaving(false);}
  }

  return <>
    <header><a href="#/report" className="brand">FinTrack</a><nav aria-label="Finance">
      {Object.entries(tabs).map(([key,label])=><a key={key} href={'#/'+key} aria-current={key===route?'page':undefined}>{label}</a>)}
    </nav></header>
    <main>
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
      {route==='add'&&<form className="panel" onSubmit={record}>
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
