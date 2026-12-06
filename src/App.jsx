import React, { useEffect, useMemo, useState } from "react";
import {
  Scissors, LayoutDashboard, ClipboardList, Wallet, Package,
  LogOut, Plus, Trash2, CalendarDays, Banknote, Smartphone,
  TrendingUp, Users, Crown, CircleDollarSign, LockKeyhole
} from "lucide-react";
import { supabase } from "./supabase";

const FALLBACK_STAFF = {
  "01": { id: null, code: "01", name: "Miguel", role: "barber", rate: 0.5 },
  "02": { id: null, code: "02", name: "Carlos", role: "barber", rate: 0.5 },
  "03": { id: null, code: "03", name: "Diego", role: "barber", rate: 0.5 },
  "EGO01": { id: null, code: "EGO01", name: "Frank", role: "admin", rate: 1 }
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
    const rawCode = String(r.code ?? r.codigo ?? r.pin ?? r.staff_code ?? "").trim().toUpperCase();
    if (!rawCode) continue;
    const rawName = String(r.name ?? r.nombre ?? r.full_name ?? "").trim() || rawCode;
    const rawRole = String(r.role ?? r.rol ?? "barber").toLowerCase().includes("admin")
      ? "admin"
      : "barber";
    const parsedRate = Number(r.rate ?? r.commission_rate ?? r.comision ?? r.porcentaje);
    const rate = Number.isFinite(parsedRate) && parsedRate > 0
      ? (parsedRate > 1 ? parsedRate / 100 : parsedRate)
      : (rawRole === "admin" ? 1 : 0.5);
    map[rawCode] = { id: r.id ?? null, code: rawCode, name: rawName, role: rawRole, rate };
  }
  return Object.keys(map).length > 0 ? map : FALLBACK_STAFF;
}

function normalizeServicesMap(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return FALLBACK_SERVICES;
  const grouped = { barber: [], admin: [] };
  for (const r of rows) {
    const label = String(r.label ?? r.name ?? r.service_name ?? r.nombre ?? r.servicio ?? "").trim();
    const price = Number(r.price ?? r.total_amount ?? r.precio ?? r.valor ?? 0);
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

function normalizeCutRow(r, staffById = {}) {
  const matchedStaff = r.staff_id && staffById[r.staff_id] ? staffById[r.staff_id] : null;
  const price = Number(r.total_amount ?? r.price ?? r.precio ?? r.total ?? 0);
  const explicitStaffShare = r.staff_share ?? r.comision ?? null;
  const explicitShopShare = r.shop_share ?? r.barberia ?? null;
  const rate = matchedStaff?.rate ?? (String(r.service_code ?? "").toUpperCase() === "EGO01" ? 1 : 0.5);
  const staffShare = explicitStaffShare !== null ? Number(explicitStaffShare) : Math.round(price * rate);
  const shopShare = explicitShopShare !== null ? Number(explicitShopShare) : (price - staffShare);

  return {
    id: r.id,
    staffCode: String(r.service_code ?? r.staff_code ?? r.staffCode ?? matchedStaff?.code ?? "").toUpperCase(),
    staffName: r.staff_name ?? r.staffName ?? r.barbero ?? matchedStaff?.name ?? "Barbero",
    service: r.service_name ?? r.service ?? r.servicio ?? "Servicio",
    price,
    staffShare,
    shopShare,
    payment: r.payment_method ?? r.payment ?? r.pago ?? "Efectivo",
    date: String(r.service_date ?? r.date ?? r.fecha ?? today()).slice(0, 10),
    createdAt: r.created_at ?? r.createdAt ?? new Date().toISOString()
  };
}

function normalizeExpenseRow(r) {
  return {
    id: r.id,
    label: r.label ?? r.concepto ?? r.name ?? r.description ?? r.descripcion ?? "",
    amount: Number(r.amount ?? r.total_amount ?? r.valor ?? r.monto ?? 0),
    date: String(r.expense_date ?? r.date ?? r.fecha ?? today()).slice(0, 10)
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
        supabase.from("services").select("*"),
        supabase.from("cuts").select("*"),
        supabase.from("expenses").select("*")
      ]);

      const normalizedStaff = !staffRes.error && staffRes.data
        ? normalizeStaffMap(staffRes.data)
        : FALLBACK_STAFF;
      setStaffMap(normalizedStaff);

      const staffById = {};
      for (const person of Object.values(normalizedStaff)) {
        if (person.id) staffById[person.id] = person;
      }

      if (!srvRes.error && srvRes.data) {
        setServicesMap(normalizeServicesMap(srvRes.data));
      }
      if (cutsRes.error) {
        setNotice(`Error cargando cuts: ${cutsRes.error.message}`);
      } else {
        setCuts((cutsRes.data || []).map((row) => normalizeCutRow(row, staffById)));
      }
      if (expRes.error) {
        setNotice((prev) => prev || `Error cargando expenses: ${expRes.error.message}`);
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
      .on("postgres_changes", { event: "*", schema: "public", table: "cuts" }, () => {
        loadAllData();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "expenses" }, () => {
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
    () => (isAdmin ? cuts : cuts.filter((c) => c.staffCode === user?.code || c.staffName === user?.name)),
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

    const basePayload = {
      service_code: user.code,
      service_name: chosen.label,
      service_date: date,
      payment_method: payment,
      total_amount: chosen.price,
      ...(user.id ? { staff_id: user.id } : {})
    };

    setSaving(true);
    let { data: inserted, error } = await supabase
      .from("cuts")
      .insert([basePayload])
      .select()
      .single();

    if (error && /column|schema cache/i.test(error.message || "")) {
      const altPayload = {
        staff_code: user.code,
        staff_name: user.name,
        service: chosen.label,
        price: chosen.price,
        staff_share: staffShare,
        shop_share: shopShareForCut,
        payment,
        date
      };
      const retry = await supabase.from("cuts").insert([altPayload]).select().single();
      inserted = retry.data;
      error = retry.error;
    }
    setSaving(false);

    if (error) {
      setNotice(`No se pudo guardar el corte: ${error.message}`);
      return;
    }

    const newRow = inserted
      ? normalizeCutRow(inserted, { ...(user.id ? { [user.id]: user } : {}) })
      : {
          id: crypto.randomUUID(),
          staffCode: user.code,
          staffName: user.name,
          service: chosen.label,
          price: chosen.price,
          staffShare,
          shopShare: shopShareForCut,
          payment,
          date,
          createdAt: new Date().toISOString()
        };

    setCuts((prev) => [newRow, ...prev]);
    setNotice(`Corte guardado en Supabase. ${user.name}: ${money(staffShare)}.`);
    setTab("history");
  }

  async function addExpense(e) {
    e.preventDefault();
    if (!supabase || saving) return;
    const amount = Number(expenseValue);
    if (!expenseName.trim() || !amount || amount <= 0) return;

    setSaving(true);
    let { data: inserted, error } = await supabase
      .from("expenses")
      .insert([{ label: expenseName.trim(), amount, date }])
      .select()
      .single();

    if (error && /column|schema cache/i.test(error.message || "")) {
      const retry = await supabase
        .from("expenses")
        .insert([{ concepto: expenseName.trim(), valor: amount, fecha: date }])
        .select()
        .single();
      inserted = retry.data;
      error = retry.error;
    }
    setSaving(false);

    if (error) {
      setNotice(`No se pudo guardar el gasto: ${error.message}`);
      return;
    }

    const newExp = inserted
      ? normalizeExpenseRow(inserted)
      : { id: crypto.randomUUID(), label: expenseName.trim(), amount, date };
    setExpenses((prev) => [newExp, ...prev]);
    setExpenseName("");
    setExpenseValue("");
    setNotice("Gasto registrado correctamente en Supabase.");
  }

  async function removeCut(id) {
    if (!supabase || !window.confirm("¿Eliminar este corte?")) return;
    const { error } = await supabase.from("cuts").delete().eq("id", id);
    if (error) {
      setNotice(`No se pudo eliminar el corte: ${error.message}`);
      return;
    }
    setCuts((prev) => prev.filter((c) => c.id !== id));
  }

  async function removeExpense(id) {
    if (!supabase || !window.confirm("¿Eliminar este gasto?")) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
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
