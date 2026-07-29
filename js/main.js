import { interactionKeys } from "./config.js";
import { renderDetailView } from "./renderers/detail.js";
import { renderHomeView } from "./renderers/home.js";
import { renderLandingStats } from "./renderers/landing.js";
import { renderMetrics } from "./renderers/metrics.js";
import { renderTestView } from "./renderers/test.js";
import { getFirstSequenceId, setDashboardData, setView, state } from "./state.js";
import { byId, fetchDashboardData } from "./utils.js";

function renderApp() {
  byId("landingView").classList.toggle("hidden", state.currentView !== "landing");
  byId("productDashboard").classList.toggle("hidden", state.currentView === "landing");
  byId("productDashboard").classList.toggle("test-dashboard", state.currentView === "test");
  if (state.currentView === "landing") {
    renderLandingStats();
    return;
  }

  byId("homeHeader").classList.toggle("hidden", state.currentView !== "home");
  byId("homeView").classList.toggle("hidden", state.currentView !== "home");
  byId("detailView").classList.toggle("hidden", state.currentView !== "detail");
  byId("testView").classList.toggle("hidden", state.currentView !== "test");

  if (state.currentView === "detail") {
    renderDetailView();
    return;
  }
  if (state.currentView === "test") {
    renderTestView();
    return;
  }

  renderHomeView(renderApp);
}

function goToLanding() {
  setView("landing");
  renderApp();
}

function bindNavigation() {
  if (state.navigationBound) return;

  document.addEventListener("click", event => {
    if (event.target.closest(".brand-mark")) {
      goToLanding();
    }
  });
  document.addEventListener("dblclick", event => {
    if (event.target.closest(".brand-mark")) {
      goToLanding();
    }
  });

  byId("enterProductButton").addEventListener("click", () => {
    setView("home");
    renderApp();
  });
  byId("enterTestButton").addEventListener("click", () => {
    setView("test");
    state.activeSequenceId = getFirstSequenceId(state.activeScene);
    renderApp();
  });
  byId("openDetailButton").addEventListener("click", () => {
    setView("detail");
    state.activeDetailIntentId = "";
    renderApp();
  });
  byId("backHomeButton").addEventListener("click", () => {
    setView("home");
    renderApp();
  });
  state.navigationBound = true;
}

function renderLoadError(error) {
  byId("sceneTabs").innerHTML = "";
  byId("audienceSummary").innerHTML = `<div class="empty-state">无法读取本地数据：${error.message}</div>`;
  byId("sankeyChart").innerHTML = "";
  byId("interactionLabels").innerHTML = interactionKeys.map(name => `<div>${name}<span>--</span></div>`).join("");
  byId("pathStats").innerHTML = "";
  byId("pathBoard").innerHTML = `<div class="empty-board">请通过 server.py 启动本地服务后访问页面</div>`;
  byId("intentRows").innerHTML = "";
  renderMetrics();
  renderApp();
}

async function init() {
  bindNavigation();
  try {
    setDashboardData(await fetchDashboardData());
    renderApp();
  } catch (error) {
    renderLoadError(error);
  }
}

init();
