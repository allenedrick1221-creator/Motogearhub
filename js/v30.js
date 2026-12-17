/* MotoGearHub V30 — Asia/Manila Calendar, Single-Source Analytics, Interactive Charts & Readiness */
(function (global) {
  "use strict";

  const TZ = "Asia/Manila";
  const DAY_MS = 86400000;
  const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const MONTH_COLORS = [
    "#4f46e5","#e11d48","#059669","#d97706",
    "#0284c7","#7c3aed","#0d9488","#ea580c",
    "#0891b2","#db2777","#65a30d","#334155"
  ];

  const DATE_RANGE_OPTIONS = [
    { key: "today", label: "Today" },
    { key: "yesterday", label: "Yesterday" },
    { key: "7d", label: "Last 7 Days" },
    { key: "30d", label: "Last 30 Days" },
    { key: "this_week", label: "This Week" },
    { key: "last_week", label: "Last Week" },
    { key: "this_month", label: "This Month" },
    { key: "last_month", label: "Last Month" },
    { key: "last_3m", label: "Last 3 Months" },
    { key: "last_6m", label: "Last 6 Months" },
    { key: "12m", label: "Last 12 Months" },
    { key: "year", label: "This Year" },
    { key: "last_year", label: "Last Year" },
    { key: "all", label: "All Time" },
    { key: "custom", label: "Custom Date Range", dividerBefore: true },
    { key: "calendar", label: "Calendar View" }
  ];

  function pad2(n) { return String(n).padStart(2, "0"); }

  function manilaParts(d = new Date()) {
    const dt = d instanceof Date ? d : new Date(d);
    if (Number.isNaN(dt.getTime())) return null;
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short"
    });
    const parts = {};
    fmt.formatToParts(dt).forEach(p => { if (p.type !== "literal") parts[p.type] = p.value; });
    const year = Number(parts.year);
    const month = Number(parts.month);
    const day = Number(parts.day);
    const wdMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const weekday = wdMap[parts.weekday] ?? new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    return { year, month, day, weekday, dateStr: `${year}-${pad2(month)}-${pad2(day)}` };
  }

  function manilaDateStr(d = new Date()) {
    const p = manilaParts(d);
    return p ? p.dateStr : "";
  }

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  }

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  function firstWeekdayOfMonth(y, m) {
    return new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  }

  function addDaysStr(dateStr, delta) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
  }

  function diffDaysStr(startStr, endStr) {
    const s = Date.parse(`${startStr}T00:00:00Z`);
    const e = Date.parse(`${endStr}T00:00:00Z`);
    return Math.round((e - s) / DAY_MS) + 1;
  }

  function manilaStartMs(dateStr) {
    return Date.parse(`${dateStr}T00:00:00+08:00`);
  }

  function manilaEndMs(dateStr) {
    return Date.parse(`${dateStr}T23:59:59.999+08:00`);
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return "";
    const [y, m, d] = dateStr.split("-").map(Number);
    return `${MONTH_SHORT[m - 1]} ${d}, ${y}`;
  }

  function formatDateLong(dateStr) {
    if (!dateStr) return "";
    const [y, m, d] = dateStr.split("-").map(Number);
    return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
  }

  function shiftMonthStart(year, month, deltaMonths) {
    const dt = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
    return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, dateStr: `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-01` };
  }

  function resolveDateRange(rangeKey, customStart = "", customEnd = "", now = new Date()) {
    const todayP = manilaParts(now);
    const todayStr = todayP.dateStr;
    let key = rangeKey || "all";
    let startStr = null;
    let endStr = null;
    let prevStartStr = null;
    let prevEndStr = null;
    let label = "All Time";
    let growthLabel = "Year-over-year";

    if (key === "today") {
      startStr = todayStr;
      endStr = todayStr;
      prevStartStr = addDaysStr(todayStr, -1);
      prevEndStr = prevStartStr;
      label = "Today";
      growthLabel = "vs yesterday";
    } else if (key === "yesterday") {
      startStr = addDaysStr(todayStr, -1);
      endStr = startStr;
      prevStartStr = addDaysStr(todayStr, -2);
      prevEndStr = prevStartStr;
      label = "Yesterday";
      growthLabel = "vs day prior";
    } else if (key === "7d") {
      endStr = todayStr;
      startStr = addDaysStr(todayStr, -6); // exactly 7 calendar dates including today
      prevEndStr = addDaysStr(startStr, -1);
      prevStartStr = addDaysStr(prevEndStr, -6);
      label = "Last 7 Days";
      growthLabel = "vs prior 7 days";
    } else if (key === "30d") {
      endStr = todayStr;
      startStr = addDaysStr(todayStr, -29); // exactly 30 calendar dates including today
      prevEndStr = addDaysStr(startStr, -1);
      prevStartStr = addDaysStr(prevEndStr, -29);
      label = "Last 30 Days";
      growthLabel = "vs prior 30 days";
    } else if (key === "this_week") {
      const mondayOffset = (todayP.weekday + 6) % 7; // Mon=0 .. Sun=6
      startStr = addDaysStr(todayStr, -mondayOffset);
      endStr = todayStr;
      prevStartStr = addDaysStr(startStr, -7);
      prevEndStr = addDaysStr(startStr, -1);
      label = "This Week";
      growthLabel = "vs last week";
    } else if (key === "last_week") {
      const mondayOffset = (todayP.weekday + 6) % 7;
      const thisMon = addDaysStr(todayStr, -mondayOffset);
      startStr = addDaysStr(thisMon, -7);
      endStr = addDaysStr(thisMon, -1);
      prevStartStr = addDaysStr(startStr, -7);
      prevEndStr = addDaysStr(startStr, -1);
      label = "Last Week";
      growthLabel = "vs prior week";
    } else if (key === "this_month") {
      startStr = `${todayP.year}-${pad2(todayP.month)}-01`;
      endStr = todayStr;
      const pm = shiftMonthStart(todayP.year, todayP.month, -1);
      prevStartStr = pm.dateStr;
      prevEndStr = `${pm.year}-${pad2(pm.month)}-${pad2(daysInMonth(pm.year, pm.month))}`;
      label = "This Month";
      growthLabel = "vs last month";
    } else if (key === "last_month") {
      const pm = shiftMonthStart(todayP.year, todayP.month, -1);
      const pm2 = shiftMonthStart(todayP.year, todayP.month, -2);
      startStr = pm.dateStr;
      endStr = `${pm.year}-${pad2(pm.month)}-${pad2(daysInMonth(pm.year, pm.month))}`;
      prevStartStr = pm2.dateStr;
      prevEndStr = `${pm2.year}-${pad2(pm2.month)}-${pad2(daysInMonth(pm2.year, pm2.month))}`;
      label = "Last Month";
      growthLabel = "vs prior month";
    } else if (key === "last_3m") {
      const m3 = shiftMonthStart(todayP.year, todayP.month, -2);
      const pmEnd = addDaysStr(m3.dateStr, -1);
      const pmStart = shiftMonthStart(m3.year, m3.month, -3);
      startStr = m3.dateStr;
      endStr = todayStr;
      prevStartStr = pmStart.dateStr;
      prevEndStr = pmEnd;
      label = "Last 3 Months";
      growthLabel = "vs prior 3 months";
    } else if (key === "last_6m") {
      const m6 = shiftMonthStart(todayP.year, todayP.month, -5);
      const pmEnd = addDaysStr(m6.dateStr, -1);
      const pmStart = shiftMonthStart(m6.year, m6.month, -6);
      startStr = m6.dateStr;
      endStr = todayStr;
      prevStartStr = pmStart.dateStr;
      prevEndStr = pmEnd;
      label = "Last 6 Months";
      growthLabel = "vs prior 6 months";
    } else if (key === "12m") {
      const m12 = shiftMonthStart(todayP.year, todayP.month, -11); // current + prev 11 months
      const pmEnd = addDaysStr(m12.dateStr, -1);
      const pmStart = shiftMonthStart(m12.year, m12.month, -12);
      startStr = m12.dateStr;
      endStr = todayStr;
      prevStartStr = pmStart.dateStr;
      prevEndStr = pmEnd;
      label = "Last 12 Months";
      growthLabel = "vs prior 12 months";
    } else if (key === "year") {
      startStr = `${todayP.year}-01-01`;
      endStr = todayStr;
      prevStartStr = `${todayP.year - 1}-01-01`;
      prevEndStr = `${todayP.year - 1}-12-31`;
      label = "This Year";
      growthLabel = `vs ${todayP.year - 1}`;
    } else if (key === "last_year") {
      startStr = `${todayP.year - 1}-01-01`;
      endStr = `${todayP.year - 1}-12-31`;
      prevStartStr = `${todayP.year - 2}-01-01`;
      prevEndStr = `${todayP.year - 2}-12-31`;
      label = "Last Year";
      growthLabel = `vs ${todayP.year - 2}`;
    } else if (key === "custom" && customStart) {
      let s = customStart;
      let e = customEnd || customStart;
      if (s > e) { const tmp = s; s = e; e = tmp; }
      if (e > todayStr) e = todayStr;
      if (s > todayStr) s = todayStr;
      startStr = s;
      endStr = e;
      const spanDays = diffDaysStr(s, e);
      prevEndStr = addDaysStr(s, -1);
      prevStartStr = addDaysStr(prevEndStr, -(spanDays - 1));
      label = s === e ? formatDateShort(s) : `${formatDateShort(s)} – ${formatDateShort(e)}`;
      growthLabel = `vs prior ${spanDays} day${spanDays === 1 ? "" : "s"}`;
    } else {
      key = "all";
      label = "All Time";
      growthLabel = "Year-over-year";
    }

    const dayCount = startStr && endStr ? diffDaysStr(startStr, endStr) : null;
    return {
      key,
      label,
      todayStr,
      startStr,
      endStr,
      startMs: startStr ? manilaStartMs(startStr) : null,
      endMs: endStr ? manilaEndMs(endStr) : null,
      prevStartStr,
      prevEndStr,
      prevStartMs: prevStartStr ? manilaStartMs(prevStartStr) : null,
      prevEndMs: prevEndStr ? manilaEndMs(prevEndStr) : null,
      dayCount,
      growthLabel
    };
  }

  function classifyOrder(o) {
    const status = String(o?.status || "");
    const ps = String(o?.payment_status || "");
    const pm = String(o?.payment_method || "");
    const isCancelled = status === "Cancelled" || ps === "Cancelled";
    const isRefunded = ps === "Refunded";
    const isRefundPending = ps === "Refund Pending";
    const isRejected = ps === "Rejected";
    const isCod = /^Cash on Delivery(\s|\(|$)/i.test(pm);
    const isPaid = !isCancelled && !isRefunded && !isRefundPending && (ps === "Paid" || (!ps && status === "Delivered"));
    const isPendingCod = !isCancelled && !isRefunded && !isRefundPending && !isRejected && isCod && !isPaid;
    const isPendingPrepaid = !isCancelled && !isRefunded && !isRefundPending && !isRejected && !isCod && !isPaid;
    const isRecognizedSale = isPaid || isPendingCod;
    return {
      isCancelled,
      isRefunded,
      isRefundPending,
      isRejected,
      isCod,
      isPaid,
      isPendingCod,
      isPendingPrepaid,
      isRecognizedSale
    };
  }

  function computeSalesStats({
    rawOrders = [],
    products = [],
    categories = [],
    customers = [],
    operatingExpenses = [],
    productCosts = [],
    rangeKey = "all",
    customStart = "",
    customEnd = "",
    now = new Date()
  }) {
    const rng = resolveDateRange(rangeKey, customStart, customEnd, now);
    const inWin = (dStr, sMs, eMs) => {
      if (!sMs || !eMs) return true;
      const t = Date.parse(dStr || "");
      return !Number.isNaN(t) && t >= sMs && t <= eMs;
    };

    const periodAllOrders = rng.startMs
      ? rawOrders.filter(o => inWin(o.created_at, rng.startMs, rng.endMs))
      : rawOrders.slice();
    const prevAllOrders = rng.prevStartMs
      ? rawOrders.filter(o => inWin(o.created_at, rng.prevStartMs, rng.prevEndMs))
      : [];

    const allOrders = [];
    const paidList = [];
    const pendingCodList = [];
    const pendingPrepaidList = [];
    const refundedList = [];
    const refundPendingList = [];
    const cancelledList = [];
    const rejectedList = [];

    periodAllOrders.forEach(o => {
      const c = classifyOrder(o);
      if (c.isCancelled) cancelledList.push(o);
      if (c.isRefunded) refundedList.push(o);
      if (c.isRefundPending) refundPendingList.push(o);
      if (c.isRejected) rejectedList.push(o);
      if (c.isPaid) paidList.push(o);
      if (c.isPendingCod) pendingCodList.push(o);
      if (c.isPendingPrepaid) pendingPrepaidList.push(o);
      if (c.isRecognizedSale) allOrders.push(o);
    });

    const prevRecognized = prevAllOrders.filter(o => classifyOrder(o).isRecognizedSale);

    const sumTotal = list => list.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalRevenue = sumTotal(allOrders);
    const paidRevenue = sumTotal(paidList);
    const unpaidRevenue = sumTotal(pendingCodList); // Pending COD ONLY (excludes refunded/cancelled/rejected/prepaid)
    const pendingPrepaidRevenue = sumTotal(pendingPrepaidList);
    const refundedRevenue = sumTotal(refundedList);
    const refundPendingRevenue = sumTotal(refundPendingList);

    const totalOrders = allOrders.length;
    const paidOrdersCount = paidList.length;
    const pendingCodCount = pendingCodList.length;
    const pendingPrepaidCount = pendingPrepaidList.length;
    const avgOrder = totalOrders ? totalRevenue / totalOrders : 0;

    // Product aggregation (excludes shipping; proportionally accounts for order discounts)
    const byProd = new Map();
    products.forEach(p => {
      byProd.set(p.id, {
        id: p.id,
        name: p.name,
        sku: p.sku || "",
        brand: p.brand || "Other",
        category: p.category || "Other",
        price: Number(p.price || 0),
        stock: Number(p.stock || 0),
        units: 0,
        revenue: 0
      });
    });

    const costMap = new Map();
    (productCosts || []).forEach(c => {
      const k = `${c.product_id}:${c.variant_id || 0}`;
      costMap.set(k, Number(c.cost_price));
    });

    let unitsSold = 0;
    let verifiedCogsSum = 0;
    let estimatedCogsSum = 0, estimatedItems = 0, excludedOrders = 0, excludedRevenue = 0;
    let incompleteCostItems = 0;
    let totalOrderItems = 0;

    allOrders.forEach(o => {
      const items = Array.isArray(o.order_items) ? o.order_items : [];
      if (!items.length) {
        excludedOrders++;
        excludedRevenue += Number(o.total || 0);
      }
      const rawItemSum = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 0), 0);
      const netMerch = o.subtotal != null ? Math.max(0, Number(o.subtotal)) : rawItemSum;
      const discountFactor = rawItemSum > 0 ? Math.min(1, netMerch / rawItemSum) : 1;

      items.forEach(it => {
        const pid = Number(it.product_id);
        let entry = byProd.get(pid);
        if (!entry) entry = [...byProd.values()].find(x => x.name === it.product_name);
        if (!entry) {
          entry = {
            id: pid || 0,
            name: it.product_name || "Product",
            sku: it.sku || "",
            brand: "Other",
            category: "Other",
            price: Number(it.price || 0),
            stock: 0,
            units: 0,
            revenue: 0
          };
          byProd.set(pid || it.product_name, entry);
        }
        const qty = Number(it.qty || 0);
        const lineRev = Number(it.price || 0) * qty * discountFactor;
        unitsSold += qty;
        entry.units += qty;
        entry.revenue += lineRev;

        totalOrderItems += 1;
        if (it.cost_price_at_sale !== null && it.cost_price_at_sale !== undefined && it.cost_price_at_sale !== "") {
          verifiedCogsSum += Number(it.cost_price_at_sale) * qty;
        } else {
          const relation = it.order_item_cost_snapshots;
          const snap = Array.isArray(relation) ? relation[0] : relation;
          if (snap?.cost_source === "estimated_base_cost" && snap.unit_cost != null && Number.isFinite(Number(snap.unit_cost))) {
            estimatedCogsSum += Number(snap.unit_cost) * qty;
            estimatedItems++;
          } else {
            incompleteCostItems++;
          }
        }
      });
    });

    const rankedProducts = [...byProd.values()].sort(
      (a, b) => (b.revenue - a.revenue) || (b.units - a.units) || String(a.sku).localeCompare(String(b.sku))
    );
    const lowestProducts = [...byProd.values()].sort(
      (a, b) => (a.revenue - b.revenue) || (a.units - b.units) || String(a.sku).localeCompare(String(b.sku))
    );

    const catMap = new Map(categories.map(c => [c.name, { name: c.name, revenue: 0, units: 0 }]));
    rankedProducts.forEach(p => {
      let c = catMap.get(p.category);
      if (!c) { c = { name: p.category || "Other", revenue: 0, units: 0 }; catMap.set(c.name, c); }
      c.revenue += p.revenue;
      c.units += p.units;
    });
    const totalItemRev = rankedProducts.reduce((s, p) => s + p.revenue, 0);
    const byCategory = [...catMap.values()]
      .map(c => ({ ...c, pct: totalItemRev ? Math.round((c.revenue * 100) / totalItemRev) : 0 }))
      .sort((a, b) => b.revenue - a.revenue);

    const brandMap = new Map();
    rankedProducts.forEach(p => {
      const cur = brandMap.get(p.brand) || { brand: p.brand, revenue: 0, units: 0 };
      cur.revenue += p.revenue;
      cur.units += p.units;
      brandMap.set(p.brand, cur);
    });
    const byBrand = [...brandMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 8);

    // Expenses & Profit (Manila expense_date within range)
    const filteredExpenses = (operatingExpenses || []).filter(ex => {
      const d = String(ex.expense_date || "").slice(0, 10);
      if (!d) return !rng.startStr;
      if (rng.startStr && d < rng.startStr) return false;
      if (rng.endStr && d > rng.endStr) return false;
      return true;
    });
    const totalExpenses = filteredExpenses.reduce((s, ex) => s + Number(ex.amount || 0), 0);
    const profitRevenue = totalRevenue - excludedRevenue;
    const hasVerifiedCosts = !estimatedItems && !incompleteCostItems && !excludedOrders;
    const cogs = incompleteCostItems || (totalOrders && totalOrders === excludedOrders) ? null : verifiedCogsSum + estimatedCogsSum;
    const grossProfit = cogs !== null ? profitRevenue - cogs : null;
    const netProfit = grossProfit !== null ? grossProfit - totalExpenses : null;
    const profitMargin = netProfit !== null && profitRevenue > 0 ? (netProfit / profitRevenue) * 100 : null;

    // Yearly & Monthly summaries in Asia/Manila
    const yearMap = new Map();
    const monthBucketMap = new Map();
    allOrders.forEach(o => {
      const p = manilaParts(o.created_at || now);
      if (!p) return;
      const tot = Number(o.total || 0);
      const yCur = yearMap.get(p.year) || { year: p.year, count: 0, revenue: 0 };
      yCur.count += 1;
      yCur.revenue += tot;
      yearMap.set(p.year, yCur);

      const ym = `${p.year}-${pad2(p.month)}`;
      const mCur = monthBucketMap.get(ym) || { ym, year: p.year, month: p.month, lbl: `${MONTH_SHORT[p.month - 1]} ${p.year}`, count: 0, revenue: 0 };
      mCur.count += 1;
      mCur.revenue += tot;
      monthBucketMap.set(ym, mCur);
    });
    const yearlyStats = [...yearMap.values()].sort((a, b) => a.year - b.year);

    // Growth calculation
    let growthPct = null;
    let growthLabel = rng.growthLabel;
    if (rng.key === "all") {
      if (yearlyStats.length >= 2) {
        const prev = yearlyStats[yearlyStats.length - 2].revenue;
        const cur = yearlyStats[yearlyStats.length - 1].revenue;
        if (prev > 0) {
          growthPct = ((cur - prev) / prev) * 100;
          growthLabel = `${yearlyStats[yearlyStats.length - 1].year} vs ${yearlyStats[yearlyStats.length - 2].year}`;
        } else {
          growthLabel = "No comparable baseline";
        }
      } else {
        growthLabel = "No comparable baseline";
      }
    } else {
      const prevRev = sumTotal(prevRecognized);
      if (prevRev > 0) growthPct = ((totalRevenue - prevRev) / prevRev) * 100;
      else growthLabel = "No comparable baseline";
    }

    // Graph series with dynamic granularity (daily <= 35d, monthly <= 400d, yearly > 400d / multi-year all)
    let granularity = "yearly";
    if (rng.dayCount && rng.dayCount <= 35) granularity = "daily";
    else if (rng.dayCount && rng.dayCount <= 400) granularity = "monthly";
    else if (rng.key === "all" && yearlyStats.length <= 1) granularity = "monthly";

    const seriesLabels = [];
    const seriesFullLabels = [];
    const seriesRevs = [];
    const seriesCnts = [];
    const seriesUnits = [];

    const orderUnits = o => (o.order_items || []).reduce((s, it) => s + Number(it.qty || 0), 0);

    if (granularity === "daily" && rng.startStr && rng.endStr) {
      const buckets = new Map();
      let cur = rng.startStr;
      while (cur <= rng.endStr) {
        buckets.set(cur, { lbl: formatDateShort(cur).replace(/, \d{4}$/, ""), full: formatDateLong(cur), rev: 0, cnt: 0, units: 0 });
        cur = addDaysStr(cur, 1);
      }
      allOrders.forEach(o => {
        const dStr = manilaDateStr(o.created_at);
        const b = buckets.get(dStr);
        if (b) {
          b.rev += Number(o.total || 0);
          b.cnt += 1;
          b.units += orderUnits(o);
        }
      });
      buckets.forEach(b => {
        seriesLabels.push(b.lbl);
        seriesFullLabels.push(b.full);
        seriesRevs.push(b.rev);
        seriesCnts.push(b.cnt);
        seriesUnits.push(b.units);
      });
    } else if (granularity === "monthly") {
      const buckets = new Map();
      if (rng.startStr && rng.endStr) {
        let [cy, cm] = rng.startStr.split("-").map(Number);
        const [ey, em] = rng.endStr.split("-").map(Number);
        while (cy < ey || (cy === ey && cm <= em)) {
          const ym = `${cy}-${pad2(cm)}`;
          buckets.set(ym, { lbl: `${MONTH_SHORT[cm - 1]} ${String(cy).slice(2)}`, full: `${MONTH_NAMES[cm - 1]} ${cy}`, rev: 0, cnt: 0, units: 0 });
          cm += 1;
          if (cm > 12) { cm = 1; cy += 1; }
        }
      } else {
        const nowP = manilaParts(now);
        for (let i = 11; i >= 0; i--) {
          const sh = shiftMonthStart(nowP.year, nowP.month, -i);
          const ym = `${sh.year}-${pad2(sh.month)}`;
          buckets.set(ym, { lbl: `${MONTH_SHORT[sh.month - 1]} ${String(sh.year).slice(2)}`, full: `${MONTH_NAMES[sh.month - 1]} ${sh.year}`, rev: 0, cnt: 0, units: 0 });
        }
      }
      allOrders.forEach(o => {
        const p = manilaParts(o.created_at);
        if (!p) return;
        const ym = `${p.year}-${pad2(p.month)}`;
        const b = buckets.get(ym);
        if (b) {
          b.rev += Number(o.total || 0);
          b.cnt += 1;
          b.units += orderUnits(o);
        }
      });
      buckets.forEach(b => {
        seriesLabels.push(b.lbl);
        seriesFullLabels.push(b.full);
        seriesRevs.push(b.rev);
        seriesCnts.push(b.cnt);
        seriesUnits.push(b.units);
      });
    } else {
      const yUnitsMap = new Map();
      allOrders.forEach(o => {
        const p = manilaParts(o.created_at);
        if (p) yUnitsMap.set(p.year, (yUnitsMap.get(p.year) || 0) + orderUnits(o));
      });
      yearlyStats.forEach(y => {
        seriesLabels.push(String(y.year));
        seriesFullLabels.push(`Year ${y.year}`);
        seriesRevs.push(y.revenue);
        seriesCnts.push(y.count);
        seriesUnits.push(yUnitsMap.get(y.year) || 0);
      });
    }

    // Monthly detail table (last 12 months or selected months)
    const nowP = manilaParts(now);
    const monthLabels = [];
    const monthTotals = [];
    const monthCounts = [];
    for (let i = 11; i >= 0; i--) {
      const sh = shiftMonthStart(nowP.year, nowP.month, -i);
      const ym = `${sh.year}-${pad2(sh.month)}`;
      const m = monthBucketMap.get(ym);
      monthLabels.push(`${MONTH_SHORT[sh.month - 1]} ${sh.year}`);
      monthTotals.push(m ? m.revenue : 0);
      monthCounts.push(m ? m.count : 0);
    }

    const totalCustomers = customers.length || new Set(rawOrders.map(o => o.user_id || o.customer_email).filter(Boolean)).size;
    const customersInPeriod = new Set(allOrders.map(o => o.user_id || o.customer_email).filter(Boolean)).size;
    const statusCounts = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"].map(s => ({
      status: s,
      count: periodAllOrders.filter(o => o.status === s).length
    }));

    return {
      range: rng,
      granularity,
      allOrders,
      periodAllOrders,
      paidList,
      pendingCodList,
      pendingPrepaidList,
      refundedList,
      refundPendingList,
      cancelledList,
      rejectedList,
      totalRevenue,
      totalOrders,
      allOrdersCount: periodAllOrders.length,
      paidOrdersCount,
      paidRevenue,
      unpaidRevenue,
      pendingCodCount,
      pendingPrepaidRevenue,
      pendingPrepaidCount,
      refundedRevenue,
      refundedCount: refundedList.length,
      refundPendingRevenue,
      refundPendingCount: refundPendingList.length,
      avgOrder,
      unitsSold,
      growthPct,
      growthLabel,
      totalCustomers,
      customersInPeriod,
      statusCounts,
      rankedProducts,
      lowestProducts,
      byCategory,
      byBrand,
      yearlyStats,
      monthLabels,
      monthTotals,
      monthCounts,
      seriesLabels,
      seriesFullLabels,
      seriesRevs,
      seriesCnts,
      seriesUnits,
      filteredExpenses,
      totalExpenses,
      hasVerifiedCosts,
      incompleteCostItems,
      totalOrderItems,
      verifiedCogsSum, estimatedCogsSum, estimatedItems, excludedOrders, excludedRevenue, profitRevenue,
      cogs,
      grossProfit,
      netProfit,
      profitMargin
    };
  }

  function evaluateProductReadiness(p, getVariantsFn) {
    const vars = typeof getVariantsFn === "function" ? getVariantsFn(p) : (Array.isArray(p?.variants) ? p.variants.filter(v => v.is_active !== false) : []);
    const cols = Array.isArray(p?.colors) ? p.colors : [];
    const warn = String(p?.catalog_warning || "").trim();
    if (warn) return { status: "Pending Review", cls: "orange", reason: warn, action: "Resolve & verify product" };
    if (!String(p?.image || "").trim()) return { status: "Pending Review", cls: "orange", reason: "Missing Product Image", action: "Upload product image" };
    if (!(Number(p?.price) > 0)) return { status: "Pending Review", cls: "orange", reason: "Invalid Selling Price", action: "Set valid price" };
    if (cols.length > 0 && vars.length === 0) return { status: "Pending Review", cls: "orange", reason: "Missing Variant Inventory", action: "Initialize Color Variants" };
    if (vars.length > 0) {
      const badVar = vars.find(v => !(Number(v.price) > 0) || !String(v.sku || "").trim() || !String(v.variant_label || "").trim());
      if (badVar) return { status: "Pending Review", cls: "orange", reason: "Invalid Variant Configuration", action: "Fix variant SKU/price" };
      const sumVar = vars.reduce((s, v) => s + Number(v.stock || 0), 0);
      if (sumVar !== Number(p.stock || 0)) return { status: "Pending Review", cls: "orange", reason: "Inventory Mismatch", action: "Sync variant stock" };
      if (sumVar <= 0) return { status: "Out of Stock", cls: "red", reason: "All variants out of stock", action: "Restock variants" };
      return { status: "Ready to Sell", cls: "green", reason: `${vars.length} active variants`, action: "" };
    }
    if (Number(p?.stock || 0) <= 0) return { status: "Out of Stock", cls: "red", reason: "Zero available stock", action: "Restock" };
    return { status: "Ready to Sell", cls: "green", reason: "Verified & in stock", action: "" };
  }

  function renderDateRangeDropdown(uiState, esc) {
    const rng = resolveDateRange(uiState.dateRange || "all", uiState.customStart, uiState.customEnd);
    const activeKey = uiState.dateRange || "all";
    const open = Boolean(uiState.dateMenuOpen);
    return `<div class="v30-date-wrap" id="v30-date-wrap">
      <button type="button" class="v30-date-btn" data-action="v30-date-toggle" aria-haspopup="listbox" aria-expanded="${open}">
        <span class="v30-date-ic" aria-hidden="true">📅</span>
        <span class="v30-date-lbl">${esc(rng.label)}</span>
        <span class="v30-date-caret" aria-hidden="true">▾</span>
      </button>
      ${open ? `<div class="v30-date-menu" role="listbox" aria-label="Select date range">
        ${DATE_RANGE_OPTIONS.map(opt => `${opt.dividerBefore ? '<div class="v30-date-sep"></div>' : ""}<button type="button" role="option" aria-selected="${activeKey === opt.key}" class="v30-date-opt ${activeKey === opt.key ? "active" : ""}" data-action="v30-date-pick" data-value="${opt.key}"><span>${esc(opt.label)}</span>${activeKey === opt.key ? "<span>✓</span>" : ""}</button>`).join("")}
      </div>` : ""}
    </div>`;
  }

  function renderCalendarModalHtml(calState, esc) {
    const todayStr = manilaDateStr(new Date());
    const todayYear = Number(todayStr.slice(0, 4));
    const year = Number(calState.year) || todayYear;
    const minYear = Math.min(2020, calState.minYear || todayYear - 3);
    const maxYear = calState.allowFuture ? todayYear + 2 : todayYear;
    const s = calState.draftStart || "";
    const e = calState.draftEnd || s;
    const rangeStart = s && e ? (s <= e ? s : e) : s;
    const rangeEnd = s && e ? (s <= e ? e : s) : s;
    const daysCount = rangeStart && rangeEnd ? diffDaysStr(rangeStart, rangeEnd) : 0;
    const selText = rangeStart
      ? (rangeStart === rangeEnd ? formatDateLong(rangeStart) : `${formatDateShort(rangeStart)} – ${formatDateShort(rangeEnd)} (${daysCount} days)`)
      : "Click any date, month header, or Select Full Year";

    const yearOpts = [];
    for (let y = minYear; y <= maxYear; y++) {
      yearOpts.push(`<option value="${y}" ${y === year ? "selected" : ""}>${y}</option>`);
    }

    const monthsHtml = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const dim = daysInMonth(year, m);
      const firstWd = firstWeekdayOfMonth(year, m);
      const mStr = `${year}-${pad2(m)}`;
      const mStart = `${mStr}-01`;
      const mEnd = `${mStr}-${pad2(dim)}`;
      const monthSelected = rangeStart === mStart && rangeEnd === mEnd;
      const cells = [];
      for (let i = 0; i < firstWd; i++) cells.push('<span class="v30-cal-empty"></span>');
      for (let d = 1; d <= dim; d++) {
        const dStr = `${mStr}-${pad2(d)}`;
        const wd = (firstWd + d - 1) % 7;
        const isWeekend = wd === 0 || wd === 6;
        const isToday = dStr === todayStr;
        const isFuture = !calState.allowFuture && dStr > todayStr;
        const isSel = dStr === rangeStart || dStr === rangeEnd;
        const isIn = rangeStart && rangeEnd && dStr > rangeStart && dStr < rangeEnd;
        const cls = [
          "v30-cal-day",
          isWeekend ? "weekend" : "",
          isToday ? "today" : "",
          isSel ? "selected" : "",
          isIn ? "in-range" : "",
          isFuture ? "disabled" : ""
        ].filter(Boolean).join(" ");
        cells.push(`<button type="button" class="${cls}" ${isFuture ? "disabled" : ""} data-action="v30-cal-day" data-value="${dStr}" title="${esc(formatDateLong(dStr))}">${d}</button>`);
      }
      return `<div class="v30-cal-card ${monthSelected ? "month-active" : ""}">
        <button type="button" class="v30-cal-head" style="background:${MONTH_COLORS[idx]}" data-action="v30-cal-month" data-value="${mStr}" title="Select entire ${MONTH_NAMES[idx]} ${year}">
          <span>${MONTH_NAMES[idx]}</span>
          <small>${year}</small>
        </button>
        <div class="v30-cal-wd">
          <span class="weekend">Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span class="weekend">Sa</span>
        </div>
        <div class="v30-cal-days">${cells.join("")}</div>
      </div>`;
    }).join("");

    return `<div class="modal-backdrop" id="modal">
      <div class="modal v30-cal-modal" role="dialog" aria-modal="true" aria-label="Interactive Calendar Date Filter">
        <div class="modal-head">
          <div>
            <h2 style="margin:0">Interactive Calendar (Asia/Manila)</h2>
            <div class="tiny muted">${esc(selText)}</div>
          </div>
          <button type="button" class="close" data-action="v30-cal-cancel" aria-label="Close">×</button>
        </div>
        <div class="modal-body">
          <div class="v30-cal-toolbar">
            <div class="v30-cal-nav">
              <button type="button" class="outline-btn v30-cal-nav-btn" data-action="v30-cal-prev-year" ${year <= minYear ? "disabled" : ""} aria-label="Previous year">‹ ${year - 1}</button>
              <select id="v30-cal-year-select" class="select" aria-label="Select year">${yearOpts.join("")}</select>
              <button type="button" class="outline-btn v30-cal-nav-btn" data-action="v30-cal-next-year" ${year >= maxYear ? "disabled" : ""} aria-label="Next year">${year + 1} ›</button>
            </div>
            <div class="v30-cal-quick">
              <button type="button" class="outline-btn" data-action="v30-cal-full-year" data-value="${year}">Select Full Year (${year})</button>
              <span class="v30-cal-legend"><span class="v30-dot-today"></span> Today <span class="v30-dot-wknd"></span> Weekend</span>
            </div>
          </div>
          <div class="v30-cal-grid">${monthsHtml}</div>
        </div>
        <div class="modal-foot">
          <button type="button" class="outline-btn" data-action="v30-cal-reset">Reset</button>
          <button type="button" class="outline-btn" data-action="v30-cal-cancel">Cancel</button>
          <button type="button" class="pill-btn" data-action="v30-cal-apply">Apply</button>
        </div>
      </div>
    </div>`;
  }

  global.MGH_V30 = {
    TZ,
    MONTH_NAMES,
    MONTH_SHORT,
    DATE_RANGE_OPTIONS,
    manilaParts,
    manilaDateStr,
    isLeapYear,
    daysInMonth,
    firstWeekdayOfMonth,
    addDaysStr,
    diffDaysStr,
    manilaStartMs,
    manilaEndMs,
    formatDateShort,
    formatDateLong,
    resolveDateRange,
    classifyOrder,
    computeSalesStats,
    evaluateProductReadiness,
    renderDateRangeDropdown,
    renderCalendarModalHtml
  };
})(typeof window !== "undefined" ? window : globalThis);
