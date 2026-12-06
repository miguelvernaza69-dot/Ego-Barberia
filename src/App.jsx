import { useEffect, useMemo, useState } from "react";
import {
  Scissors, LayoutDashboard, ClipboardList, Wallet, Package,
  LogOut, Plus, Trash2, CalendarDays, Banknote, Smartphone,
  TrendingUp, Users, Crown, CircleDollarSign, LockKeyhole
} from "lucide-react";

const STAFF = {
  "01": { name: "Miguel", role: "barber", rate: 0.5 },
  "02": { name: "Carlos", role: "barber", rate: 0.5 },
  "03": { name: "Diego", role: "barber", rate: 0.5 },
  "EGO01": { name: "Frank", role: "admin", rate: 1 }
};
const SERVICES = {
  barber: [{ label: "Corte sencillo", price: 30000 }, { label: "Corte con barba", price: 40000 }],
  admin: [{ label: "Corte sencillo", price: 35000 }, { label: "Corte con barba", price: 50000 }]
};
const STORE_KEY = "ego-barberia-demo-v1";
const money = n => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(n || 0));
const today = () => new Date().toISOString().slice(0, 10);
const readData = () => {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { cuts: [], expenses: [] }; }
  catch { return { cuts: [], expenses: [] }; }
};

export default function App() {
  const [user, setUser] = useState(null);
  const [code, setCode] = useState("");
  const [data, setData] = useState(readData);
  const [tab, setTab] = useState("home");
  const [service, setService] = useState("Corte sencillo");
  const [payment, setPayment] = useState("Efectivo");
  const [date, setDate] = useState(today());
  const [expenseName, setExpenseName] = useState("");
  const [expenseValue, setExpenseValue] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }, [data]);
  const isAdmin = user?.role === "admin";
  const visibleCuts = useMemo(() => isAdmin ? data.cuts : data.cuts.filter(c => c.staffCode === user?.code), [data.cuts, isAdmin, user]);
  const totalSales = visibleCuts.reduce((s, c) => s + c.price, 0);
  const totalEarned = visibleCuts.reduce((s, c) => s + c.staffShare, 0);
  const shopShare = visibleCuts.reduce((s, c) => s + c.shopShare, 0);
  const expensesTotal = isAdmin ? data.expenses.reduce((s, e) => s + e.amount, 0) : 0;
  const services = SERVICES[user?.role || "barber"];

  function login(e) {
    e.preventDefault();
    const normalized = code.trim().toUpperCase();
    const person = STAFF[normalized];
    if (!person) { setNotice("Código no reconocido. Revisa e inténtalo otra vez."); return; }
    setUser({ ...person, code: normalized });
    setCode("");
    setNotice("");
    setTab("home");
  }
  function addCut(e) {
    e.preventDefault();
    const chosen = services.find(s => s.label === service);
    if (!chosen) return;
    const staffShare = Math.round(chosen.price * user.rate);
    const shopShareForCut = chosen.price - staffShare;
    const cut = {
      id: crypto.randomUUID(), staffCode: user.code, staffName: user.name,
      service: chosen.label, price: chosen.price, staffShare,
      shopShare: shopShareForCut, payment, date, createdAt: new Date().toISOString()
    };
    setData(d => ({ ...d, cuts: [cut, ...d.cuts] }));
    setNotice(`Corte guardado. ${user.name}: ${money(staffShare)}.`);
    setTab("history");
  }
  function addExpense(e) {
    e.preventDefault();
    const amount = Number(expenseValue);
    if (!expenseName.trim() || !amount || amount <= 0) return;
    setData(d => ({ ...d, expenses: [{ id: crypto.randomUUID(), label: expenseName.trim(), amount, date }, ...d.expenses] }));
    setExpenseName(""); setExpenseValue(""); setNotice("Gasto registrado correctamente.");
  }
  function removeCut(id) {
    if (!window.confirm("¿Eliminar este corte?")) return;
    setData(d => ({ ...d, cuts: d.cuts.filter(c => c.id !== id) }));
  }
  function removeExpense(id) {
    if (!window.confirm("¿Eliminar este gasto?")) return;
    setData(d => ({ ...d, expenses: d.expenses.filter(x => x.id !== id) }));
  }
  function exportCsv() {
    const rows = [["Fecha","Barbero","Servicio","Total","Pago","Barbero recibe","Barbería recibe"], ...data.cuts.map(c => [c.date,c.staffName,c.service,c.price,c.payment,c.staffShare,c.shopShare])];
    const csv = rows.map(r => r.map(v => `"${String(v).replaceAll('"','""')}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff"+csv], {type:"text/csv;charset=utf-8"})); a.download = "ego-cortes.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  if (!user) return <main className="login-wrap">
    <section className="login-card">
      <img className="logo" src="/ego-logo.webp" alt="EGO Barbería - Peluquería" />
      <div className="eyebrow">SISTEMA DE CONTROL Y CONTABILIDAD</div>
      <h1>Bienvenido</h1><p className="muted">Ingresa tu código personal para continuar</p>
      <form onSubmit={login} className="stack">
        <label htmlFor="code">Código de acceso</label>
        <input id="code" value={code} onChange={e=>setCode(e.target.value)} placeholder="Ej. 01 o EGO01" autoComplete="off" />
        <button className="gold-button full"><LockKeyhole size={17}/> Entrar al sistema</button>
      </form>
      {notice && <p className="error">{notice}</p>}
      <p className="demo-note">Versión inicial de prueba · Los códigos son demostrativos.</p>
    </section>
  </main>;

  return <div className="app-shell">
    <aside className="sidebar">
      <img className="side-logo" src="/ego-logo.webp" alt="EGO" />
      <div className="side-caption">BARBERÍA · PELUQUERÍA</div>
      <div className="user-chip"><span className="avatar">{user.name[0]}</span><div><b>{user.name}</b><small>{isAdmin ? "Administrador" : "Barbero · 50%"}</small></div></div>
      <nav>
        <button className={tab==="home"?"active":""} onClick={()=>setTab("home")}><LayoutDashboard/>Resumen</button>
        <button className={tab==="new"?"active":""} onClick={()=>setTab("new")}><Plus/>Registrar corte</button>
        <button className={tab==="history"?"active":""} onClick={()=>setTab("history")}><ClipboardList/>Historial</button>
        {isAdmin && <button className={tab==="expenses"?"active":""} onClick={()=>setTab("expenses")}><Package/>Insumos y gastos</button>}
      </nav>
      <button className="logout" onClick={()=>{setUser(null);setTab("home");setNotice("");}}><LogOut/>Cerrar sesión</button>
    </aside>

    <main className="main-content">
      <header className="topbar"><div><div className="eyebrow">EGO / CONTROL INTERNO</div><h1>{tab==="home"?"Panel principal":tab==="new"?"Registrar servicio":tab==="history"?"Historial de cortes":"Insumos y gastos"}</h1></div><span className="today"><CalendarDays size={16}/>{new Date().toLocaleDateString("es-CO",{day:"2-digit",month:"short",year:"numeric"})}</span></header>
      {notice && <div className="notice">{notice}<button onClick={()=>setNotice("")}>×</button></div>}

      {tab==="home" && <>
        <section className="welcome-panel"><div><span className="eyebrow gold-text">BIENVENIDO, {user.name.toUpperCase()}</span><h2>{isAdmin?"Control total de tu barbería":"Tu trabajo, tus números."}</h2><p>{isAdmin?"Consulta el movimiento de todo el equipo y administra los gastos.":"Registra tus servicios y consulta cuánto has generado."}</p></div><Scissors className="welcome-icon"/></section>
        <section className="stats-grid">
          <Stat icon={<CircleDollarSign/>} label="Ventas registradas" value={money(totalSales)}/>
          <Stat icon={<Wallet/>} label={isAdmin?"Tu participación":"Tu comisión" } value={money(totalEarned)}/>
          <Stat icon={<TrendingUp/>} label="Parte de la barbería" value={money(shopShare)}/>
          {isAdmin && <Stat icon={<Package/>} label="Gastos registrados" value={money(expensesTotal)}/>}
        </section>
        {isAdmin && <section className="panel"><div className="panel-heading"><h3>Resumen por barbero</h3><Users size={19}/></div><div className="staff-grid">{["Miguel","Carlos","Diego","Frank"].map(name=>{const rows=data.cuts.filter(c=>c.staffName===name);return <div className="staff-card" key={name}><span>{name==="Frank"?<Crown size={17}/>:<Scissors size={17}/>} {name}</span><b>{money(rows.reduce((s,c)=>s+c.staffShare,0))}</b><small>{rows.length} servicios registrados</small></div>})}</div></section>}
        <section className="panel"><div className="panel-heading"><h3>Movimientos recientes</h3><button className="text-button" onClick={()=>setTab("history")}>Ver historial →</button></div><CutTable cuts={visibleCuts.slice(0,6)} onDelete={removeCut} admin={isAdmin}/></section>
      </>}

      {tab==="new" && <section className="panel form-panel"><div className="panel-heading"><h3>Nuevo servicio</h3><Scissors size={20}/></div><p className="muted">El valor y la distribución se calculan automáticamente según tu perfil.</p><form className="stack" onSubmit={addCut}>
        <label>Barbero</label><input value={user.name} disabled/>
        <label>Servicio</label><select value={service} onChange={e=>setService(e.target.value)}>{services.map(s=><option key={s.label}>{s.label}</option>)}</select>
        <div className="price-preview"><span>Valor del servicio</span><strong>{money(services.find(s=>s.label===service)?.price)}</strong></div>
        <div className="split-preview"><div><small>{isAdmin?"Frank recibe (100%)":"Tú recibes (50%)"}</small><b>{money(Math.round((services.find(s=>s.label===service)?.price||0)*user.rate))}</b></div><div><small>Barbería recibe</small><b>{money((services.find(s=>s.label===service)?.price||0)-Math.round((services.find(s=>s.label===service)?.price||0)*user.rate))}</b></div></div>
        <label>Forma de pago</label><div className="choice-row"><button type="button" className={payment==="Efectivo"?"choice selected":"choice"} onClick={()=>setPayment("Efectivo")}><Banknote/> Efectivo</button><button type="button" className={payment==="Nequi"?"choice selected":"choice"} onClick={()=>setPayment("Nequi")}><Smartphone/> Nequi</button></div>
        <label>Fecha del servicio</label><input type="date" value={date} onChange={e=>setDate(e.target.value)} required/>
        <button className="gold-button"><Plus size={18}/> Guardar corte</button>
      </form></section>}

      {tab==="history" && <section className="panel"><div className="panel-heading"><h3>Servicios registrados</h3><button className="gold-outline" onClick={exportCsv}>Exportar CSV</button></div><CutTable cuts={visibleCuts} onDelete={removeCut} admin={isAdmin}/></section>}

      {tab==="expenses" && isAdmin && <section className="panel form-panel"><div className="panel-heading"><h3>Registrar insumo o gasto</h3><Package/></div><form className="stack" onSubmit={addExpense}><label>Concepto</label><input value={expenseName} onChange={e=>setExpenseName(e.target.value)} placeholder="Ej. Compra de cuchillas" required/><label>Valor (COP)</label><input type="number" min="1" value={expenseValue} onChange={e=>setExpenseValue(e.target.value)} placeholder="Ej. 25000" required/><label>Fecha</label><input type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className="gold-button"><Plus size={18}/> Guardar gasto</button></form><div className="divider"/><h3>Gastos registrados · {money(expensesTotal)}</h3><div className="table-wrap"><table><thead><tr><th>Fecha</th><th>Concepto</th><th>Valor</th><th></th></tr></thead><tbody>{data.expenses.map(x=><tr key={x.id}><td>{x.date}</td><td>{x.label}</td><td>{money(x.amount)}</td><td><button className="icon-button" onClick={()=>removeExpense(x.id)}><Trash2 size={16}/></button></td></tr>)}</tbody></table></div></section>}
      <footer> EGO BARBERÍA · Sistema administrativo <span>Negro piano / Oro</span></footer>
    </main>
  </div>;
}
function Stat({icon,label,value}) { return <article className="stat-card"><span className="stat-icon">{icon}</span><small>{label}</small><strong>{value}</strong></article>; }
function CutTable({cuts,onDelete,admin}) { return <div className="table-wrap"><table><thead><tr><th>Fecha</th>{admin&&<th>Barbero</th>}<th>Servicio</th><th>Pago</th><th>Valor</th><th>Comisión</th>{admin&&<th></th>}</tr></thead><tbody>{cuts.length===0?<tr><td colSpan={admin?7:5} className="empty">Todavía no hay cortes registrados.</td></tr>:cuts.map(c=><tr key={c.id}><td>{c.date}</td>{admin&&<td>{c.staffName}</td>}<td>{c.service}</td><td><span className="payment-tag">{c.payment}</span></td><td>{money(c.price)}</td><td className="gold-text">{money(c.staffShare)}</td>{admin&&<td><button className="icon-button" onClick={()=>onDelete(c.id)} title="Eliminar"><Trash2 size={16}/></button></td>}</tr>)}</tbody></table></div>; }