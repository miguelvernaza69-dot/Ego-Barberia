


    
  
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

