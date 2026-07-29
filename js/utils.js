export function formatNumber(value) {
  return new Intl.NumberFormat("zh-CN").format(value || 0);
}

export function formatPercent(value) {
  if (value == null || Number.isNaN(value)) return "--";
  const percent = value > 1 ? value : value * 100;
  const rounded = Math.round(percent * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
}

export function splitSequence(sequence) {
  return (sequence || "").split("→").map(part => part.trim()).filter(Boolean);
}

export function byId(id) {
  return document.getElementById(id);
}

export async function fetchDashboardData() {
  const endpoints = ["/api/dashboard-data", "./data/dashboard-data.json"];
  let lastError = null;

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`数据接口返回 ${response.status}`);
      }
      return response.json();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}
