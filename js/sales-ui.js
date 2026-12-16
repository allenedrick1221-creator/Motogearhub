function salesRange(key = ui.dateRange) {
  return MotoSales.resolve(key, ui.customRange) || MotoSales.resolve("all");
}

function rangeControl() {
  const range = salesRange();
  return `<div class="sales-range-control"><select class="select" id="date-range" aria-label="Sales date range">
    ${MotoSales.options.map(([key, label]) => `<option value="${key}" ${range.key === key ? "selected" : ""}>${label}</option>`).join("")}
    </select><small class="muted">${esc(MotoSales.rangeLabel(range))}
    ${range.key==="custom"?'<button type="button" class="nav-link tiny orange" data-edit-sales-range>Edit dates</button>':""}</small></div>`;
}

function openSalesCalendar(view) {
  const current = salesRange();
  const today = MotoSales.day();
  const dialog = document.createElement("dialog");
  dialog.className = "sales-calendar";
  dialog.setAttribute("aria-labelledby", "sales-calendar-title");
  let year = Number((current.start || today).slice(0, 4));
  const oldest = adminOrders.flatMap(order => [MotoSales.day(order.created_at), MotoSales.verifiedDay(order)])
    .filter(Boolean).sort()[0];
  const minYear = Math.max(1900, Math.min(Number(today.slice(0,4)) - 100, Number((oldest || today).slice(0,4))));
  const maxYear = Math.max(year, Number(today.slice(0, 4)) + 1);
  let mode = view === "calendar" ? "day" : "range";
  let start = current.start;
  let end = current.start ? current.end : null;
  let anchor = null;
  let reset = false;

  function draw(focusSelector) {
    const years = Array.from({length: maxYear - minYear + 1}, (_, index) => maxYear - index);
    const display = start ? (end && end !== start ? MotoSales.fullDate(start) + " – " +
      MotoSales.fullDate(end) : MotoSales.fullDate(start)) : "All Time";
    dialog.innerHTML = `<div class="sales-calendar-head"><h2 id="sales-calendar-title">Sales calendar</h2>
      <div class="sales-calendar-controls">
        <button type="button" class="outline-btn" data-cal="prev" aria-label="Previous year" ${year <= minYear ? "disabled" : ""}>‹</button>
        <select class="select" data-cal="year" aria-label="Calendar year">${years.map(value =>
          `<option ${value === year ? "selected" : ""}>${value}</option>`).join("")}</select>
        <button type="button" class="outline-btn" data-cal="next" aria-label="Next year" ${year >= maxYear ? "disabled" : ""}>›</button>
        <select class="select" data-cal="mode" aria-label="Selection mode">${[
          ["day", "Date"], ["month", "Month"], ["year", "Year"], ["range", "Date range"]
        ].map(([value, name]) => `<option value="${value}" ${value === mode ? "selected" : ""}>${name}</option>`).join("")}</select>
        ${mode === "year" ? `<button class="outline-btn" type="button" data-cal="select-year" ${String(year) + "-01-01" > today ? "disabled" : ""}>Select ${year}</button>` : ""}
      </div><p class="tiny muted" role="status">${esc(display)}${anchor ? " · Choose an end date" : ""} · Asia/Manila</p>
      </div><div class="sales-calendar-months">${Array.from({length: 12}, (_, month) => {
        const first = year + "-" + String(month + 1).padStart(2, "0") + "-01";
        const limit = MotoSales.monthStart(first, 1);
        const weekday = new Date(first).getUTCDay();
        const name = MotoSales.label(first, {month:"long"});
        let days = "";
        for (let date = first; date < limit; date = MotoSales.addDays(date, 1)) {
          const selected = start && date >= start && date <= (end || start);
          days += `<button type="button" data-day="${date}" aria-label="${esc(MotoSales.fullDate(date))}"
            aria-pressed="${Boolean(selected)}" ${date === today ? 'aria-current="date"' : ""} ${date > today || mode === "year" || mode === "month" ? "disabled" : ""}
            class="${selected ? "selected" : ""}">${Number(date.slice(-2))}</button>`;
        }
        return `<section class="sales-month"><h3 style="--month-color:${["#e26721","#bc4557","#377b73","#8a5aa7","#b46523","#347493","#b44d36","#42784a","#536aa2","#a25078","#937023","#86534e"][month]}">
          ${mode === "month" ? `<button type="button" data-month="${first}" ${first > today ? "disabled" : ""}>${name}</button>` : name}</h3>
          <div class="sales-month-grid">${["Su","Mo","Tu","We","Th","Fr","Sa"].map(name => `<b>${name}</b>`).join("")}
          ${"<span></span>".repeat(weekday)}${days}</div></section>`;
      }).join("")}</div><div class="sales-calendar-actions">
        <button type="button" class="outline-btn" data-cal="reset">Reset</button>
        <button type="button" class="outline-btn" data-cal="cancel">Cancel</button>
        <button type="button" class="pill-btn" data-cal="apply" ${!reset && (!start || !end) ? "disabled" : ""}>Apply</button>
      </div>`;
    if (focusSelector) dialog.querySelector(focusSelector)?.focus({preventScroll:true});
  }

  dialog.addEventListener("change", event => {
    const action = event.target.dataset.cal;
    if (action === "year") year = Number(event.target.value);
    if (action === "mode") {
      mode = event.target.value;
      if (anchor) end = start;
      anchor = null;
    }
    draw(`[data-cal="${action}"]`);
  });
  dialog.addEventListener("click", event => {
    const target = event.target.closest("button");
    if (!target) return;
    const {cal, month, day} = target.dataset;
    if (cal === "cancel") return closeCalendar();
    if (cal === "apply") {
      const selected = reset ? null : MotoSales.resolve("custom", {start, end});
      if (!reset && !selected) return;
      ui.dateRange = reset ? "all" : "custom";
      ui.customRange = selected ? {start, end} : null;
      return closeCalendar();
    }
    if (cal === "reset") { start = end = anchor = null; reset = true; }
    if (cal === "prev") year--;
    if (cal === "next") year++;
    if (month || cal === "select-year") {
      start = month || year + "-01-01";
      end = MotoSales.addDays(MotoSales.monthStart(start, month ? 1 : 12), -1);
      if (end > today) end = today;
      reset = false;
    }
    if (day) {
      reset = false;
      if (mode === "range") {
        if (anchor) {
          [start, end] = [anchor, day].sort();
          anchor = null;
        } else { anchor = start = day; end = null; }
      } else { start = end = day; }
    }
    draw(day ? `[data-day="${day}"]` : month ? `[data-month="${month}"]` : `[data-cal="${cal}"]`);
  });
  function closeCalendar() {
    if (!dialog.isConnected) return;
    if (dialog.open) dialog.close();
    dialog.remove();
    render();
    document.querySelector("#date-range")?.focus({preventScroll:true});
  }
  dialog.addEventListener("close", closeCalendar, {once:true});
  draw();
  document.body.append(dialog);
  dialog.showModal();
}

function productTip(product, range) {
  return [`#${product.rank}${product.tied ? " · Tied revenue" : ""}`, product.name,
    "SKU: " + (product.sku || "—"), "Category: " + product.category,
    "Total Sales: " + money(product.revenue), "Units Sold: " + product.units,
    "Available Stock: " + product.stock, "Period: " + MotoSales.rangeLabel(range)];
}

function chartTipData(lines) {
  return `data-sales-tip="${esc(JSON.stringify(lines))}" aria-label="${esc(lines.join(", "))}"`;
}

function rankedProductBars(products, range) {
  if (!products.length) return '<p class="empty muted">No products match the selected filters.</p>';
  const maximum = Math.max(1, ...products.map(product => product.revenue));
  return `<div class="product-rank-bars" style="--rank-count:${products.length}">
    ${products.map(product => `<button type="button" class="product-rank-bar" ${chartTipData(productTip(product, range))}>
      <span class="product-rank-plot"><span style="height:${100 * product.revenue / maximum}%"></span></span>
      <b>#${product.rank}</b></button>`).join("")}</div>`;
}

let activeSalesTip;
function hideSalesTip() {
  activeSalesTip?.removeAttribute("aria-describedby");
  activeSalesTip = null;
  document.querySelector("#sales-floating-tip")?.remove();
}

function showSalesTip(target) {
  hideSalesTip();
  const lines = JSON.parse(target.dataset.salesTip);
  const tip = document.createElement("div");
  tip.id = "sales-floating-tip";
  tip.className = "sales-floating-tip";
  tip.setAttribute("role", "tooltip");
  lines.forEach((line, index) => {
    const row = document.createElement(index === 0 ? "strong" : "div");
    row.textContent = line;
    tip.append(row);
  });
  document.body.append(tip);
  const bounds = target.getBoundingClientRect();
  const width = tip.offsetWidth;
  const height = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(innerWidth - width - 8, bounds.left + (bounds.width - width) / 2)) + "px";
  const top = bounds.top - height - 8 >= 8 ? bounds.top - height - 8 : bounds.bottom + 8;
  tip.style.top = Math.max(8, Math.min(innerHeight - height - 8, top)) + "px";
  target.setAttribute("aria-describedby", tip.id);
  activeSalesTip = target;
}

function bindSalesTips(root = document) {
  root.querySelectorAll("[data-sales-tip]").forEach(target => {
    target.onpointerenter = event => { if (event.pointerType === "mouse") showSalesTip(target); };
    target.onpointerleave = event => { if (event.pointerType === "mouse") hideSalesTip(); };
    target.onfocus = () => {
      if (target.matches(":focus-visible")) showSalesTip(target);
    };
    target.onblur = () => { if (activeSalesTip === target) hideSalesTip(); };
    target.onclick = () => showSalesTip(target);
    target.onkeydown = event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); showSalesTip(target); }
    };
  });
}
document.addEventListener("keydown", event => { if (event.key === "Escape") hideSalesTip(); });
document.addEventListener("pointerdown", event => {
  if (!(event.target instanceof Element) || !event.target.closest("[data-sales-tip]")) hideSalesTip();
});
window.addEventListener("resize", hideSalesTip);
window.addEventListener("scroll", hideSalesTip, true);
