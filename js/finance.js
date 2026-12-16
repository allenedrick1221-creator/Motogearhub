let finance = null;
let financeError = "";

function financialValue(value) {
  return value == null ? "N/A" : money(value);
}

function salesProfit(paid, range) {
  const blank = {cogs:null,grossProfit:null,operatingExpenses:null,netProfit:null,profitMargin:null,
    expenseEntries:[],missingCosts:null};
  if (!isAdminOnly() || !finance || financeError) return blank;
  const entries = finance.expenses.filter(expense => MotoSales.inRange(expense.expense_date,range));
  const total = (rows, amount) => rows.reduce((sum,row) => sum + Math.round(amount(row)*100),0) / 100;
  const lines = paid.flatMap(order => order.order_items || []);
  const missingCosts = lines.filter(line => !finance.snapshots.has(line.id)).length +
    paid.filter(order => !order.order_items?.length).length;
  const operatingExpenses = total(entries, row => Number(row.amount));
  const cogs = missingCosts ? null : total(lines, line => finance.snapshots.get(line.id) * Number(line.qty));
  const revenue = total(paid, order => Number(order.total));
  const grossProfit = cogs === null ? null : revenue - cogs;
  const netProfit = grossProfit === null ? null : grossProfit - operatingExpenses;
  return {cogs,grossProfit,operatingExpenses,netProfit,
    profitMargin:revenue && netProfit !== null ? 100*netProfit/revenue : null,
    expenseEntries:entries,missingCosts};
}

async function fetchFinance() {
  if (!isAdminOnly() || !sb) return;
  const userId = session.id;
  try {
    const [costs,snapshots,expenses] = await Promise.all([
      fetchRows(() => sb.from("verified_product_costs").select("product_id,unit_cost").order("product_id")),
      fetchRows(() => sb.from("order_item_cost_snapshots").select("order_item_id,unit_cost").order("order_item_id")),
      fetchRows(() => sb.from("operating_expenses").select("id,expense_date,category,description,amount")
        .order("expense_date",{ascending:false}).order("id",{ascending:false}))
    ]);
    if (session?.id !== userId || !isAdminOnly()) return;
    finance = {costs:new Map(costs.map(row=>[Number(row.product_id),Number(row.unit_cost)])),
      snapshots:new Map(snapshots.map(row=>[row.order_item_id,Number(row.unit_cost)])),expenses};
    financeError = "";
  } catch {
    if (session?.id === userId) financeError = "Financial records could not be loaded.";
  }
}

function financePanel(st) {
  if(financeError) return `<div class="panel" role="alert">${esc(financeError)}</div>`;
  if(!finance) return '<p class="muted">Loading verified financial records…</p>';
  return `${metrics([["Recognized Revenue",money(st.totalRevenue),"Includes charged delivery"],
    ["COGS",financialValue(st.cogs),"Verified cost snapshots"],
    ["Gross Profit",financialValue(st.grossProfit),"Revenue less COGS"],
    ["Operating Expenses",financialValue(st.operatingExpenses),"Includes recorded shipping costs"],
    ["Net Profit",financialValue(st.netProfit),"Gross profit less expenses"],
    ["Profit Margin",st.profitMargin===null?"N/A":st.profitMargin.toFixed(2)+"%","Net profit ÷ revenue"]])}
    ${st.missingCosts?`<p class="status orange">${st.missingCosts} historical cost entries are missing in this period.</p>`:""}
    <div class="dash-grid"><div class="panel"><h3>Verified Product Costs</h3>
    <form id="verified-cost-form" class="form-grid">
      <label class="field">Product<select required class="select" name="product_id"><option value="">Select a product</option>
      ${products.map(p=>`<option value="${p.id}">${esc(p.sku)} · ${esc(p.name)}${finance.costs.has(p.id)?" · "+money(finance.costs.get(p.id)):""}</option>`).join("")}</select></label>
      <label class="field">Verified unit cost<input name="unit_cost" type="number" min="0" max="9999999999.99" step=".01" required></label>
      <button class="pill-btn">Save verified cost</button>
    </form></div><div class="panel"><h3>Record Operating Expense</h3>
    <form id="operating-expense-form" class="form-grid">
      <label class="field">Category<input name="category" maxlength="80" required></label>
      <label class="field">Description<input name="description" maxlength="300" required></label>
      <label class="field">Amount<input name="amount" type="number" min=".01" max="9999999999.99" step=".01" required></label>
      <label class="field">Date<input name="expense_date" type="date" required max="${MotoSales.day()}" value="${MotoSales.day()}"></label>
      <button class="pill-btn">Record expense</button>
    </form></div></div>${reportPreview("Expense Report")}`;
}

function bindFinanceForms() {
  if(!isAdminOnly() || !sb) return;
  const forms = [
    ["#verified-cost-form", values => finance.costs.has(Number(values.product_id))
      ? sb.from("verified_product_costs").update({unit_cost:values.unit_cost}).eq("product_id",values.product_id)
      : sb.from("verified_product_costs").insert(values)],
    ["#operating-expense-form",values => sb.from("operating_expenses").insert(values)]
  ];
  for (const [selector, save] of forms) {
    const form = document.querySelector(selector);
    if (!form) continue;
    form.onsubmit = async event => {
      event.preventDefault();
      event.stopPropagation();
      const submit = form.querySelector("button");
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        const {error} = await save(Object.fromEntries(new FormData(form)));
        if(error) { toast(error.message); return; }
        await fetchFinance();
        toast("Financial record saved");
        render();
      } finally { submit.disabled = false; }
    };
  }
}
