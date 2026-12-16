/* Shared Manila reporting dates and sales calculations. */
const MotoSales = (() => {
  const dayMs = 86400000;
  const manilaOffset = 8 * 3600000;
  const options = [
    ["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 Days"],
    ["30d", "Last 30 Days"], ["week", "This Week"], ["last-week", "Last Week"],
    ["month", "This Month"], ["last-month", "Last Month"], ["3m", "Last 3 Months"],
    ["6m", "Last 6 Months"], ["12m", "Last 12 Months"], ["year", "This Year"],
    ["last-year", "Last Year"], ["all", "All Time"], ["custom", "Custom Date Range"],
    ["calendar", "Calendar View"]
  ];
  const dayKey = ms => new Date(ms).toISOString().slice(0, 10);
  const day = (value = Date.now()) => {
    if (value == null || value === "") return null;
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? dayKey(ms + manilaOffset) : null;
  };
  const addDays = (key, days) => dayKey(Date.parse(key) + days * dayMs);
  const monthStart = (key, delta = 0) => {
    const [year, month] = key.split("-").map(Number);
    return dayKey(Date.UTC(year, month - 1 + delta, 1));
  };
  const validDay = key => /^\d{4}-\d{2}-\d{2}$/.test(key || "") &&
    Number.isFinite(Date.parse(key)) && dayKey(Date.parse(key)) === key;
  const label = (key, format) => new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC", ...format
  }).format(new Date(key));
  const fullDate = key => new Intl.DateTimeFormat("en-US", {timeZone:"UTC",month:"long",day:"numeric",year:"numeric"}).format(new Date(key));
  function resolve(key, custom, today = day()) {
    let start = today, end = today;
    const weekday = (new Date(today).getUTCDay() + 6) % 7;
    switch (key) {
      case "yesterday": start = end = addDays(today, -1); break;
      case "7d": start = addDays(today, -6); break;
      case "30d": start = addDays(today, -29); break;
      case "week": start = addDays(today, -weekday); break;
      case "last-week":
        start = addDays(today, -weekday - 7);
        end = addDays(today, -weekday - 1);
        break;
      case "month": start = monthStart(today); break;
      case "last-month":
        start = monthStart(today, -1);
        end = addDays(monthStart(today), -1);
        break;
      case "3m": start = monthStart(today, -2); break;
      case "6m": start = monthStart(today, -5); break;
      case "12m": start = monthStart(today, -11); break;
      case "year": start = today.slice(0, 4) + "-01-01"; break;
      case "last-year":
        start = (Number(today.slice(0, 4)) - 1) + "-01-01";
        end = addDays(today.slice(0, 4) + "-01-01", -1);
        break;
      case "custom":
        if (validDay(custom?.start) && validDay(custom?.end) &&
            custom.start <= custom.end && custom.end <= today) {
          ({start, end} = custom);
          break;
        }
        return null;
      case "today": break;
      default: key = "all"; start = null;
    }
    return { key, start, end };
  }
  const inRange = (key, range) => Boolean(key && (!range.start || key >= range.start) && key <= range.end);
  const rangeLabel = range => {
    const name = options.find(([key]) => key === range.key)?.[1];
    if (!range.start) return name;
    const dates = range.start === range.end ? fullDate(range.start) :
      fullDate(range.start) + " – " + fullDate(range.end);
    return name + " · " + dates;
  };
  const cents = value => Math.round(Number(value || 0) * 100);
  const verifiedDay = order => order.payment_status === "Paid" &&
    order.status !== "Cancelled" ? day(order.payment_verified_at) : null;
  function isActiveUnpaid(order) {
    return ["Pending", "Processing", "Shipped"].includes(order.status);
  }
  const isCod = method => /^Cash on Delivery(?:\s|\(|$)/i.test(method || "");
  const isPendingCod = order => isActiveUnpaid(order) &&
    isCod(order.payment_method) && order.payment_status === "Unpaid";
  const isPendingPrepaid = order => isActiveUnpaid(order) &&
    Boolean(order.payment_method) && !isCod(order.payment_method) &&
    ["Pending", "Unpaid"].includes(order.payment_status);

  // Allocate the stored, discounted merchandise subtotal in cents. A cumulative
  // allocation makes the line amounts add up exactly to the order subtotal.
  function lineTotals(order) {
    const items = (order.order_items || []).slice().sort((a, b) => Number(a.id) - Number(b.id));
    const weights = items.map(item => cents(item.price) * Number(item.qty));
    const gross = weights.reduce((sum, weight) => sum + weight, 0);
    const net = order.subtotal == null ? gross : cents(order.subtotal);
    let cumulative = 0;
    let allocated = 0;
    return items.map((item, index) => {
      cumulative += weights[index];
      const next = gross ? Math.round(net * cumulative / gross) : 0;
      const revenue = next - allocated;
      allocated = next;
      return { item, revenue };
    });
  }

  function buckets(orders, range, unit) {
    const first = range.start || orders.map(verifiedDay).sort()[0];
    if (!first) return [];
    const keyOf = date => unit === "day" ? date : date.slice(0, unit === "month" ? 7 : 4);
    const step = date => unit === "day" ? addDays(date, 1) :
      monthStart(date, unit === "month" ? 1 : 12);
    const start = unit === "day" ? first : unit === "month" ? monthStart(first) : first.slice(0, 4) + "-01-01";
    const result = new Map();
    for (let key = start; key <= range.end; key = step(key)) {
      const short = unit === "day" ? label(key, {month:"short",day:"numeric"}) :
        unit === "month" ? label(key, {month:"short",year:"2-digit"}) : key.slice(0, 4);
      const exact = unit === "day" ? fullDate(key) :
        unit === "month" ? label(key, {month:"long",year:"numeric"}) : short;
      result.set(keyOf(key), {label: short, exact, cents: 0, orders: 0, units: 0});
    }
    for (const order of orders) {
      const bucket = result.get(keyOf(verifiedDay(order)));
      bucket.cents += cents(order.total);
      bucket.orders++;
      bucket.units += (order.order_items || []).reduce((sum, item) => sum + Number(item.qty), 0);
    }
    return [...result.values()].map(({cents, ...bucket}) => ({...bucket, revenue: cents / 100}));
  }

  function summarize(rawOrders, catalogue, range) {
    const unique = [...new Map(rawOrders.map(order => [order.id, order])).values()];
    const allOrders = unique.filter(order => inRange(day(order.created_at), range));
    const paid = unique.filter(order => inRange(verifiedDay(order), range));
    const sum = orders => orders.reduce((total, order) => total + cents(order.total), 0) / 100;
    const totalRevenue = sum(paid);
    const pendingCod = allOrders.filter(isPendingCod);
    const pendingPrepaid = allOrders.filter(isPendingPrepaid);
    const products = new Map(catalogue.map(product =>
      [Number(product.id), {...product, revenue: 0, units: 0}]));
    const catalogueIds = new Set(products.keys());
    let unitsSold = 0;
    for (const order of paid) {
      for (const {item, revenue} of lineTotals(order)) {
        const id = item.product_id == null ? "historical:" + (item.sku || item.product_name) : Number(item.product_id);
        if (!products.has(id)) products.set(id, {id: null, name: item.product_name, sku: item.sku || "", category: "Other", brand: "Other", stock: 0, units: 0, revenue: 0});
        const product = products.get(id);
        product.revenue += revenue;
        product.units += Number(item.qty);
        unitsSold += Number(item.qty);
      }
    }
    const productTotals = [...products.values()].map(product => ({...product, revenue: product.revenue / 100}));
    const rankedProducts = rank(productTotals);
    const first = range.start || paid.map(verifiedDay).sort()[0];
    const span = first ? (Date.parse(range.end) - Date.parse(first)) / dayMs : 0;
    const graphRange = first ? {...range, start: first} : range;
    const monthly = buckets(paid, graphRange, "month");
    const yearly = buckets(paid, graphRange, "year");
    const series = span < 45 ? buckets(paid, graphRange, "day") : span < 366 ? monthly : yearly;
    const previousStart = range.start && addDays(range.start, -(span + 1));
    const previous = previousStart ? sum(unique.filter(order => inRange(verifiedDay(order), {
      start: previousStart, end: addDays(range.start, -1)
    }))) : 0;
    return {allOrders, paid, totalRevenue, paidRevenue: totalRevenue, pendingCod, pendingPrepaid,
      unpaidRevenue: sum(pendingCod), pendingPrepaidRevenue: sum(pendingPrepaid),
      refundPending: allOrders.filter(order => order.payment_status === "Refund Pending"),
      refunded: allOrders.filter(order => order.payment_status === "Refunded"),
      totalOrders: allOrders.length, paidOrdersCount: paid.length,
      avgOrder: paid.length ? totalRevenue / paid.length : 0, unitsSold, rankedProducts,
      catalogueProducts: productTotals.filter(product => catalogueIds.has(product.id)),
      monthly, yearly, series, growthPct: previous ? 100 * (totalRevenue - previous) / previous : null};
  }

  function rank(products, mode = "highest", query = "", category = "") {
    const search = query.trim().toLowerCase();
    const direction = mode === "lowest" ? 1 : -1;
    const ordered = products.filter(product =>
      (!category || product.category === category) &&
      [product.name, product.sku, product.category, product.brand].some(value =>
        String(value ?? "").toLowerCase().includes(search))
    ).sort((a, b) => direction * (a.revenue - b.revenue || a.units - b.units) ||
      (a.sku || "").localeCompare(b.sku || "") || (a.id ?? 0) - (b.id ?? 0));
    return ordered.map((product, index) => ({...product, rank: index + 1,
      tied: ordered[index - 1]?.revenue === product.revenue || ordered[index + 1]?.revenue === product.revenue}));
  }

  return { options, day, addDays, monthStart, validDay, label, fullDate, resolve, inRange,
    rangeLabel, summarize, rank, verifiedDay };
})();
if (typeof module !== "undefined") module.exports = MotoSales;
