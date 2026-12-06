import React, { useEffect, useMemo, useState } from "react";
import {
  Scissors, LayoutDashboard, ClipboardList, Wallet, Package,
  LogOut, Plus, Trash2, CalendarDays, Banknote, Smartphone,
  TrendingUp, Users, Crown, CircleDollarSign, LockKeyhole
} from "lucide-react";
import { supabase } from "./supabase";

const FALLBACK_STAFF = {
  "01": { code: "01", name: "Miguel", role: "barber", rate: 0.5 },
  "02": { code: "02", name: "Carlos", role: "barber", rate: 0.5 },
  "03": { code: "03", name: "Diego", role: "barber", rate: 0.5 },
  "EGO01": { code: "EGO01", name: "Frank", role: "admin", rate: 1 }
};

const FALLBACK_SERVICES = {
  barber: [
    { label: "Corte sencillo", price: 30000 },
    { label: "Corte con barba", price: 40000 }
  ],
  admin: [
    { label: "Corte sencillo", price: 35000 },
    { label: "Corte con barba", price: 50000 }
  ]
};

const money = (n) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(Number(n || 0));

const today = () => new Date().toISOString().slice(0, 10);

function normalizeStaffMap(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return FALLBACK_STAFF;
  const map = {};
  for (const r of rows) {
    const rawCode = String(r.code ?? r.codigo ?? r.pin ?? "").trim().toUpperCase();
    if (!rawCode) continue;
    const rawName = String(r.name ?? r.nombre ?? "").trim() || rawCode;
    const rawRole = String(r.role ?? r.rol ?? "barber").toLowerCase().includes("admin")
      ? "admin"
      : "barber";
    const parsedRate = Number(r.rate ?? r.comision ?? r.porcentaje);
    const rate = Number.isFinite(parsedRate) && parsedRate > 0
      ? (parsedRate > 1 ? parsedRate / 100 : parsedRate)
      : (rawRole === "admin" ? 1 : 0.5);
    map[rawCode] = { code: rawCode, name: rawName, role: rawRole, rate };
  }
  return Object.keys(map).length > 0 ? map : FALLBACK_STAFF;
}

function normalizeServicesMap(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return FALLBACK_SERVICES;
  const grouped = { barber: [], admin: [] };
  for (const r of rows) {
    const label = String(r.label ?? r.name ?? r.nombre ?? r.servicio ?? "").trim();
    const price = Number(r.price ?? r.precio ?? r.valor ?? 0);
    if (!label || !price) continue;
    const roleField = String(r.role ?? r.rol ?? r.perfil ?? "").toLowerCase();
    const item = { label, price };
    if (roleField.includes("admin")) {
      grouped.admin.push(item);
    } else if (roleField.includes("barber")) {
      grouped.barber.push(item);
    } else {
      grouped.barber.push(item);
      grouped.admin.push(item);
    }
  }
  return {
    barber: grouped.barber.length > 0 ? grouped.barber : FALLBACK_SERVICES.barber,
    admin: grouped.admin.length > 0 ? grouped.admin : FALLBACK_SERVICES.admin
  };
}

function normalizeCutRow(r) {
  return {
    id: r.id,
    staffCode: String(r.staff_code ?? r.staffCode ?? r.codigo_barbero ?? "").toUpperCase(),
    staffName: r.staff_name ?? r.staffName ?? r.barbero ?? "",
    service: r.service ?? r.servicio ?? "",
    price: Number(r.price ?? r.precio ?? r.total ?? 0),
    staffShare: Number(r.staff_share ?? r.staffShare ?? r.comision ?? 0),
    shopShare: Number(r.shop_share ?? r.shopShare ?? r.barberia ?? 0),
    payment: r.payment ?? r.pago ?? r.metodo_pago ?? "Efectivo",
    date: String(r.date ?? r.fecha ?? today()).slice(0, 10),
    createdAt: r.created_at ?? r.createdAt ?? new Date().toISOString()
  };
}

function normalizeExpenseRow(r) {
  return {
    id: r.id,
    label: r.label ?? r.concepto ?? r.name ?? r.descripcion ?? "",
    amount: Number(r.amount ?? r.valor ?? r.monto ?? 0),
    date: String(r.date ?? r.fecha ?? today()).slice(0, 10)
  };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [code, setCode] = useState("");
  const [staffMap, setStaffMap] = useState(FALLBACK_STAFF);
  const [servicesMap, setServicesMap] = useState(FALLBACK_SERVICES);
  const [cuts, setCuts] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("home");
  const [service, setService] = useState("Corte sencillo");
  const [payment, setPayment] = useState("Efectivo");
  const [date, setDate] = useState(today());
  const [expenseName, setExpenseName] = useState("");
  const [expenseValue, setExpenseValue] = useState("");
  const [notice, setNotice] = useState("");

  async function loadAllData() {
    if (!supabase) {
      setNotice("Revisa .env y src/supabase.js: no se inicializó el cliente de Supabase.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [staffRes, srvRes, cutsRes, expRes] = await Promise.all([
        supabase.from("staff_members").select("*"),
        supabase.from("Servicios").select("*"),
        supabase.from("Recortes").select("*").order("created_at", { ascending: false }),
        supabase.from("Gastos").select("*").order("date", { ascending: false })
      ]);

      if (!staffRes.error && staffRes.data) {
        setStaffMap(normalizeStaffMap(staffRes.data));
      }
      if (!srvRes.error && srvRes.data) {
        setServicesMap(normalizeServicesMap(srvRes.data));
      }
      if (cutsRes.error) {
        setNotice(`Error cargando Recortes: ${cutsRes.error.message}`);
      } else {
        setCuts((cutsRes.data || []).map(normalizeCutRow));
      }
      if (expRes.error) {
        setNotice((prev) => prev || `Error cargando Gastos: ${expRes.error.message}`);
      } else {
        setExpenses((expRes.data || []).map(normalizeExpenseRow));
      }
    } catch (err) {
      setNotice(`Error de conexión con Supabase: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllData();
    if (!supabase) return;

    const channel = supabase
      .channel("ego-barberia-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "Recortes" }, () => {
        loadAllData();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "Gastos" }, () => {
        loadAllData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const isAdmin = user?.role === "admin";
  const services = servicesMap[user?.role || "barber"] || FALLBACK_SERVICES.barber;

  useEffect(() => {
    if (services.length > 0 && !services.some((s) => s.label === service)) {
      setService(services[0].label);
    }
  }, [services, service]);

  const visibleCuts = useMemo(
    () => (isAdmin ? cuts : cuts.filter((c) => c.staffCode === user?.code)),
    [cuts, isAdmin, user]
  );

  const totalSales = visibleCuts.reduce((s, c) => s + c.price, 0);
  const totalEarned = visibleCuts.reduce((s, c) => s + c.staffShare, 0);
  const shopShare = visibleCuts.reduce((s, c) => s + c.shopShare, 0);
  const expensesTotal = isAdmin ? expenses.reduce((s, e) => s + e.amount, 0) : 0;

  function login(e) {
    e.preventDefault();
    const normalized = code.trim().toUpperCase();
    const person = staffMap[normalized];
    if (!person) {
      setNotice("Código no reconocido. Revisa e inténtalo otra vez.");
      return;
    }
    setUser({ ...person, code: normalized });
    setCode("");
    setNotice("");
    setTab("home");
  }

  async function addCut(e) {
    e.preventDefault();
    if (!supabase || !user || saving) return;
    const chosen = services.find((s) => s.label === service) || services[0];
    if (!chosen) return;

    const staffShare = Math.round(chosen.price * user.rate);
    const shopShareForCut = chosen.price - staffShare;

    const payload = {
      staff_code: user.code,
      staff_name: user.name,
      service: chosen.label,
      price: chosen.price,
      staff_share: staffShare,
      shop_share: shopShareForCut,
      payment,
      date
    };

    setSaving(true);
    const { data: inserted, error } = await supabase
      .from("Recortes")
      .insert([payload])
      .select()
      .single();
    setSaving(false);

    if (error) {
      setNotice(`No se pudo guardar el corte: ${error.message}`);
      return;
    }

    const newRow = inserted ? normalizeCutRow(inserted) : { ...payload, id: crypto.randomUUID(), staffCode: payload.staff_code, staffName: payload.staff_name, staffShare, shopShare: shopShareForCut };
    setCuts((prev) => [newRow, ...prev]);
    setNotice(`Corte guardado en Supabase. ${user.name}: ${money(staffShare)}.`);
    setTab("history");
  }

  async function addExpense(e) {
    e.preventDefault();
    if (!supabase || saving) return;
    const amount = Number(expenseValue);
    if (!expenseName.trim() || !amount || amount <= 0) return;

    const payload = {
      label: expenseName.trim(),
      amount,
      date
    };

    setSaving(true);
    const { data: inserted, error } = await supabase
      .from("Gastos")
      .insert([payload])
      .select()
      .single();
    setSaving(false);

    if (error) {
      setNotice(`No se pudo guardar el gasto: ${error.message}`);
      return;
    }

    const newExp = inserted ? normalizeExpenseRow(inserted) : { ...payload, id: crypto.randomUUID() };
    setExpenses((prev) => [newExp, ...prev]);
    setExpenseName("");
    setExpenseValue("");
    setNotice("Gasto registrado correctamente en Supabase.");
  }

  async function removeCut(id) {
    if (!supabase || !window.confirm("¿Eliminar este corte?")) return;
    const { error } = await supabase.from("Recortes").delete().eq("id", id);
    if (error) {
      setNotice(`No se pudo eliminar el corte: ${error.message}`);
      return;
    }
    setCuts((prev) => prev.filter((c) => c.id !== id));
  }

  async function removeExpense(id) {
    if (!supabase || !window.confirm("¿Eliminar este gasto?")) return;
    const { error } = await supabase.from("Gastos").delete().eq("id", id);
    if (error) {
      setNotice(`No se pudo eliminar el gasto: ${error.message}`);
      return;
    }
    setExpenses((prev) => prev.filter((x) => x.id !== id));
  }

  function exportCsv() {
    const rows = [
      ["Fecha", "Barbero", "Servicio", "Total", "Pago", "Barbero recibe", "Barbería recibe"],
      ...visibleCuts.map((c) => [c.date, c.staffName, c.service, c.price, c.payment, c.staffShare, c.shopShare])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "ego-cortes.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!user) {
    return (
      <main className="login-wrap">
        <section className="login-card">
          <img className="logo" src="/ego-logo.webp" alt="EGO Barbería - Peluquería" />
          <div className="eyebrow">SISTEMA DE CONTROL Y CONTABILIDAD</div>
          <h1>Bienvenido</h1>
          <p className="muted">Ingresa tu código personal para continuar</p>
          <form onSubmit={login} className="stack">
            <label htmlFor="code">Código de acceso</label>
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ej. 01 o EGO01"
              autoComplete="off"
            />
            <button className="gold-button full" disabled={loading}>
              <LockKeyhole size={17} /> {loading ? "Conectando..." : "Entrar al sistema"}
            </button>
          </form>
          {notice && <p className="error">{notice}</p>}
          <p className="demo-note">Conectado a Supabase · Sincronización en tiempo real</p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <img className="side-logo" src="/ego-logo.webp" alt="EGO" />
        <div className="side-caption">BARBERÍA · PELUQUERÍA</div>
        <div className="user-chip">
          <span className="avatar">{user.name[0]}</span>
          <div>
            <b>{user.name}</b>
            <small>{isAdmin ? "Administrador" : `Barbero · ${Math.round(user.rate * 100)}%`}</small>
          </div>
        </div>
        <nav>
          <button className={tab === "home" ? "active" : ""} onClick={() => setTab("home")}>
            <LayoutDashboard />Resumen
          </button>
          <button className={tab === "new" ? "active" : ""} onClick={() => setTab("new")}>
            <Plus />Registrar corte
          </button>
          <button className={tab === "history" ? "active" : ""} onClick={() => setTab("history")}>
            <ClipboardList />Historial
          </button>
          {isAdmin && (
            <button className={tab === "expenses" ? "active" : ""} onClick={() => setTab("expenses")}>
              <Package />Insumos y gastos
            </button>
          )}
        </nav>
        <button className="logout" onClick={() => { setUser(null); setTab("home"); setNotice(""); }}>
          <LogOut />Cerrar sesión
        </button>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="eyebrow">EGO / CONTROL INTERNO</div>
            <h1>
              {tab === "home"
                ? "Panel principal"
                : tab === "new"
                ? "Registrar servicio"
                : tab === "history"
                ? "Historial de cortes"
                : "Insumos y gastos"}
            </h1>
          </div>
          <span className="today">
            <CalendarDays size={16} />
            {new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
          </span>
        </header>

        {notice && (
          <div className="notice">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}

        {tab === "home" && (
          <>
            <section className="welcome-panel">
              <div>
                <span className="eyebrow gold-text">BIENVENIDO, {user.name.toUpperCase()}</span>
                <h2>{isAdmin ? "Control total de tu barbería" : "Tu trabajo, tus números."}</h2>
                <p>
                  {isAdmin
                    ? "Consulta el movimiento de todo el equipo y administra los gastos."
                    : "Registra tus servicios y consulta cuánto has generado."}
                </p>
              </div>
              <Scissors className="welcome-icon" />
            </section>

            <section className="stats-grid">
              <Stat icon={<CircleDollarSign />} label="Ventas registradas" value={money(totalSales)} />
              <Stat icon={<Wallet />} label={isAdmin ? "Tu participación" : "Tu comisión"} value={money(totalEarned)} />
              <Stat icon={<TrendingUp />} label="Parte de la barbería" value={money(shopShare)} />
              {isAdmin && <Stat icon={<Package />} label="Gastos registrados" value={money(expensesTotal)} />}
            </section>

            {isAdmin && (
              <section className="panel">
                <div className="panel-heading">
                  <h3>Resumen por barbero</h3>
                  <Users size={19} />
                </div>
                <div className="staff-grid">
                  {Object.values(staffMap).map((person) => {
                    const rows = cuts.filter((c) => c.staffCode === person.code || c.staffName === person.name);
                    return (
                      <div className="staff-card" key={person.code}>
                        <span>
                          {person.role === "admin" ? <Crown size={17} /> : <Scissors size={17} />} {person.name}
                        </span>
                        <b>{money(rows.reduce((s, c) => s + c.staffShare, 0))}</b>
                        <small>{rows.length} servicios registrados</small>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="panel">
              <div className="panel-heading">
                <h3>Movimientos recientes</h3>
                <button className="text-button" onClick={() => setTab("history")}>
                  Ver historial →
                </button>
              </div>
              <CutTable cuts={visibleCuts.slice(0, 6)} onDelete={removeCut} admin={isAdmin} />
            </section>
          </>
        )}

        {tab === "new" && (
          <section className="panel form-panel">
            <div className="panel-heading">
              <h3>Nuevo servicio</h3>
              <Scissors size={20} />
            </div>
            <p className="muted">El valor y la distribución se calculan automáticamente según tu perfil.</p>
            <form className="stack" onSubmit={addCut}>
              <label>Barbero</label>
              <input value={user.name} disabled />
              <label>Servicio</label>
              <select value={service} onChange={(e) => setService(e.target.value)}>
                {services.map((s) => (
                  <option key={s.label}>{s.label}</option>
                ))}
              </select>
              <div className="price-preview">
                <span>Valor del servicio</span>
                <strong>{money(services.find((s) => s.label === service)?.price)}</strong>
              </div>
              <div className="split-preview">
                <div>
                  <small>{isAdmin ? "Frank recibe (100%)" : `Tú recibes (${Math.round(user.rate * 100)}%)`}</small>
                  <b>{money(Math.round((services.find((s) => s.label === service)?.price || 0) * user.rate))}</b>
                </div>
                <div>
                  <small>Barbería recibe</small>
                  <b>
                    {money(
                      (services.find((s) => s.label === service)?.price || 0) -
                        Math.round((services.find((s) => s.label === service)?.price || 0) * user.rate)
                    )}
                  </b>
                </div>
              </div>
              <label>Forma de pago</label>
              <div className="choice-row">
                <button
                  type="button"
                  className={payment === "Efectivo" ? "choice selected" : "choice"}
                  onClick={() => setPayment("Efectivo")}
                >
                  <Banknote /> Efectivo
                </button>
                <button
                  type="button"
                  className={payment === "Nequi" ? "choice selected" : "choice"}
                  onClick={() => setPayment("Nequi")}
                >
                  <Smartphone /> Nequi
                </button>
              </div>
              <label>Fecha del servicio</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              <button className="gold-button" disabled={saving}>
                <Plus size={18} /> {saving ? "Guardando..." : "Guardar corte"}
              </button>
            </form>
          </section>
        )}

        {tab === "history" && (
          <section className="panel">
            <div className="panel-heading">
              <h3>Servicios registrados</h3>
              <button className="gold-outline" onClick={exportCsv}>
                Exportar CSV
              </button>
            </div>
            <CutTable cuts={visibleCuts} onDelete={removeCut} admin={isAdmin} />
          </section>
        )}

        {tab === "expenses" && isAdmin && (
          <section className="panel form-panel">
            <div className="panel-heading">
              <h3>Registrar insumo o gasto</h3>
              <Package />
            </div>
            <form className="stack" onSubmit={addExpense}>
              <label>Concepto</label>
              <input
                value={expenseName}
                onChange={(e) => setExpenseName(e.target.value)}
                placeholder="Ej. Compra de cuchillas"
                required
              />
              <label>Valor (COP)</label>
              <input
                type="number"
                min="1"
                value={expenseValue}
                onChange={(e) => setExpenseValue(e.target.value)}
                placeholder="Ej. 25000"
                required
              />
              <label>Fecha</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <button className="gold-button" disabled={saving}>
                <Plus size={18} /> {saving ? "Guardando..." : "Guardar gasto"}
              </button>
            </form>
            <div className="divider" />
            <h3>Gastos registrados · {money(expensesTotal)}</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Concepto</th>
                    <th>Valor</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((x) => (
                    <tr key={x.id}>
                      <td>{x.date}</td>
                      <td>{x.label}</td>
                      <td>{money(x.amount)}</td>
                      <td>
                        <button className="icon-button" onClick={() => removeExpense(x.id)}>
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <footer>
          EGO BARBERÍA · Sistema administrativo <span>Negro piano / Oro</span>
        </footer>
      </main>
    </div>
  );
}

function Stat({ icon, label, value }) {
  return (
    <article className="stat-card">
      <span className="stat-icon">{icon}</span>
      <small>{label}</small>
      <strong>{value}</strong>
    </article>
  );
}

function CutTable({ cuts, onDelete, admin }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            {admin && <th>Barbero</th>}
            <th>Servicio</th>
            <th>Pago</th>
            <th>Valor</th>
            <th>Comisión</th>
            {admin && <th></th>}
          </tr>
        </thead>
        <tbody>
          {cuts.length === 0 ? (
            <tr>
              <td colSpan={admin ? 7 : 5} className="empty">
                Todavía no hay cortes registrados.
              </td>
            </tr>
          ) : (
            cuts.map((c) => (
              <tr key={c.id}>
                <td>{c.date}</td>
                {admin && <td>{c.staffName}</td>}
                <td>{c.service}</td>
                <td>
                  <span className="payment-tag">{c.payment}</span>
                </td>
                <td>{money(c.price)}</td>
                <td className="gold-text">{money(c.staffShare)}</td>
                {admin && (
                  <td>
                    <button className="icon-button" onClick={() => onDelete(c.id)} title="Eliminar">
                      <Trash2 size={16} />
                    </button>
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
