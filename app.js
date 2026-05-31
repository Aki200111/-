let dashboardData = {
  scenes: [],
  userInteractionFlows: [],
  sequences: [],
  steps: [],
  predictionCandidates: [],
  evaluations: [],
  eventTemplates: [],
  eventMetrics: []
};

const interactionKeys = ["语音交互", "触控交互", "按键交互", "混合交互"];
const objectiveMetricDefs = [
  ["F1分数", "f1"],
  ["准确率", "accuracy"],
  ["精确率", "precision"],
  ["召回率", "recall"]
];
const progressMetricDefs = [
  ["行为序列规律强度", "patternStrength"],
  ["行为序列区分度", "discrimination"],
  ["精准覆盖指数", "coverageIndex"],
  ["跨场景一致性指数", "consistency"]
];
const subjectiveMetricDefs = [
  ["准确性", "accuracy"],
  ["完整性", "completeness"],
  ["资源消耗量", "resource"],
  ["愉悦感", "pleasure"],
  ["流畅性", "fluency"],
  ["自然性", "naturalness"]
];

let activeScene = "city_commute";
let activeSequenceId = "city_seq_001";
let currentView = "home";
let activeDetailIntentId = "";

function formatNumber(value) {
  return new Intl.NumberFormat("zh-CN").format(value || 0);
}

function formatPercent(value) {
  if (value == null || Number.isNaN(value)) return "--";
  const percent = value > 1 ? value : value * 100;
  const rounded = Math.round(percent * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
}

function splitSequence(sequence) {
  return (sequence || "").split("→").map(part => part.trim()).filter(Boolean);
}

function getSceneSequences(sceneId) {
  return dashboardData.sequences
    .filter(sequence => sequence.sceneId === sceneId)
    .sort((a, b) => a.rank - b.rank);
}

function getActiveSequence() {
  return dashboardData.sequences.find(sequence => sequence.id === activeSequenceId)
    || getSceneSequences(activeScene)[0]
    || null;
}

function getSequenceSteps(sequence) {
  const steps = dashboardData.steps
    .filter(step => step.sequenceId === sequence.id)
    .sort((a, b) => a.order - b.order);
  if (steps.length) return steps;
  return splitSequence(sequence.full).map((intentName, index, list) => ({
    id: `${sequence.id}_${index}`,
    sequenceId: sequence.id,
    sceneId: sequence.sceneId,
    order: index + 1,
    intentName,
    observed: index < list.length - 1,
    predicted: index === list.length - 1
  }));
}

function getEvaluation(sequence) {
  return dashboardData.evaluations.find(evaluation => evaluation.sequenceId === sequence?.id) || null;
}

function getPredictionCandidates(sequence) {
  return dashboardData.predictionCandidates
    .filter(candidate => candidate.sequenceId === sequence?.id)
    .sort((a, b) => a.rank - b.rank);
}

function getSceneName(sceneId) {
  return dashboardData.scenes.find(scene => scene.id === sceneId)?.name || sceneId || "--";
}

function getTemplate(metric) {
  return dashboardData.eventTemplates.find(template =>
    template.intentId === metric.intentId && template.eventKey === metric.eventKey
  ) || {};
}

function getDetailSteps() {
  const selected = getActiveSequence();
  return selected ? getSequenceSteps(selected) : [];
}

function getActiveDetailIntent() {
  const steps = getDetailSteps();
  return steps.find(step => step.intentId === activeDetailIntentId) || steps[0] || null;
}

function getSequenceEventMetrics(sequence) {
  return dashboardData.eventMetrics.filter(metric => metric.sequenceId === sequence?.id);
}

function renderSceneTabs() {
  const tabs = document.getElementById("sceneTabs");
  tabs.innerHTML = dashboardData.scenes.map(scene => `
    <button class="${scene.id === activeScene ? "active" : ""}" data-scene="${scene.id}">${scene.name}</button>
  `).join("");
  tabs.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => {
      activeScene = button.dataset.scene;
      activeSequenceId = getSceneSequences(activeScene)[0]?.id || "";
      activeDetailIntentId = "";
      renderScene();
    });
  });
}

function buildAudience(sceneId) {
  const flows = dashboardData.userInteractionFlows.filter(flow => flow.sceneId === sceneId);
  const grouped = new Map();
  flows.forEach(flow => {
    if (!grouped.has(flow.userType)) {
      grouped.set(flow.userType, {
        name: flow.userType,
        count: flow.userTypeCount,
        interactions: Object.fromEntries(interactionKeys.map(key => [key, 0]))
      });
    }
    grouped.get(flow.userType).interactions[flow.interactionType] = flow.interactionCount;
  });

  const audiences = [...grouped.values()];
  const total = audiences.reduce((sum, item) => sum + item.count, 0);
  return audiences.map(item => ({
    ...item,
    value: total ? item.count / total : 0
  }));
}

function renderAudience() {
  const audiences = buildAudience(activeScene);
  const totalUsers = audiences.reduce((sum, item) => sum + item.count, 0);
  const summary = document.getElementById("audienceSummary");
  const labels = document.getElementById("interactionLabels");

  if (!audiences.length) {
    summary.innerHTML = `<div class="empty-state">暂无桑基图数据</div>`;
    labels.innerHTML = interactionKeys.map(name => `<div>${name}<span>--</span></div>`).join("");
    document.getElementById("sankeyChart").innerHTML = "";
  } else {
    summary.innerHTML = audiences.map(item => `
      <div><span>${item.name}</span><strong>${formatPercent(item.value)}</strong></div>
    `).join("");

    const totals = interactionKeys.map(name => ({
      key: name,
      name,
      count: audiences.reduce((sum, item) => sum + item.interactions[name], 0)
    }));
    labels.innerHTML = totals.map(item => `
      <div>${item.name}<span>${formatPercent(totalUsers ? item.count / totalUsers : 0)}</span></div>
    `).join("");
    drawSankey(audiences, totals);
  }

  const pathLengths = getSceneSequences(activeScene).map(sequence => splitSequence(sequence.full).length);
  const average = pathLengths.length
    ? Math.round(pathLengths.reduce((sum, length) => sum + length, 0) / pathLengths.length * 10) / 10
    : "--";
  const max = pathLengths.length ? Math.max(...pathLengths) : "--";
  const min = pathLengths.length ? Math.min(...pathLengths) : "--";
  document.getElementById("pathStats").innerHTML = `
    <div><strong>${average}</strong><span>平均路径长度</span></div>
    <div><strong>${max}</strong><span>最长路径</span></div>
    <div><strong>${min}</strong><span>最短路径</span></div>
  `;
}

function drawSankey(audiences, totals) {
  const svg = document.getElementById("sankeyChart");
  const topY = 8;
  const bottomY = 352;
  const sourceCenters = [70, 210, 350];
  const targetCenters = [48, 156, 264, 372];
  const sourceWidth = 126;
  const targetWidth = 86;
  const totalCount = audiences.reduce((sum, item) => sum + item.count, 0);
  const scale = 0.42;
  const sourceOffsets = audiences.map(item => -Math.min(sourceWidth, item.count * scale) / 2);
  const targetOffsets = Object.fromEntries(totals.map(item => [
    item.key,
    -Math.min(targetWidth, item.count * scale) / 2
  ]));

  const ribbons = [];
  audiences.forEach((source, sourceIndex) => {
    interactionKeys.forEach(key => {
      const count = source.interactions[key] || 0;
      if (!count) return;
      const targetIndex = totals.findIndex(item => item.key === key);
      const target = totals[targetIndex];
      const width = Math.max(5, count * scale);
      const sx1 = sourceCenters[sourceIndex] + sourceOffsets[sourceIndex];
      const sx2 = sx1 + width;
      const tx1 = targetCenters[targetIndex] + targetOffsets[key];
      const tx2 = tx1 + width;
      const color = sourceIndex === 0
        ? "rgba(81,199,187,.3)"
        : sourceIndex === 1
          ? "rgba(81,199,187,.22)"
          : "rgba(81,199,187,.34)";

      sourceOffsets[sourceIndex] += width;
      targetOffsets[key] += width;

      ribbons.push(`
        <path
          d="M ${sx1.toFixed(1)} ${topY}
             C ${(sx1 - 18).toFixed(1)} 116, ${(tx1 - 38).toFixed(1)} 226, ${tx1.toFixed(1)} ${bottomY}
             L ${tx2.toFixed(1)} ${bottomY}
             C ${(tx2 + 38).toFixed(1)} 226, ${(sx2 + 18).toFixed(1)} 116, ${sx2.toFixed(1)} ${topY}
             Z"
          fill="${color}"
          stroke="rgba(81,199,187,.06)"
          stroke-width="1"
          data-flow="${source.name}-${target.name}"
          data-count="${count}"
          data-ratio="${formatPercent(totalCount ? count / totalCount : 0)}" />
      `);
    });
  });

  svg.innerHTML = `
    <defs>
      <filter id="sankeyGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.6" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
    <g filter="url(#sankeyGlow)">${ribbons.join("")}</g>
  `;
}

function renderPathBoard() {
  const board = document.getElementById("pathBoard");
  const sequences = getSceneSequences(activeScene);
  if (!sequences.length) {
    board.innerHTML = `<div class="empty-board">暂无高频意图序列数据</div>`;
    return;
  }

  board.innerHTML = sequences.slice(0, 5).map((sequence, rowIndex) => {
    const steps = getSequenceSteps(sequence);
    const top = 18 + rowIndex * 67;
    const rowWidth = steps.length * 121 + (steps.length - 1) * 52;
    const start = Math.max(18, Math.round((880 - rowWidth) / 2));
    const isActiveSequence = sequence.id === activeSequenceId;
    const links = steps.slice(0, -1).map((_, index) => {
      const left = start + 121 + index * 173;
      return `<i class="path-link ${isActiveSequence ? "active" : ""}" style="left:${left}px;top:${top + 22}px;width:52px"></i>`;
    }).join("");
    const cards = steps.map((step, index) => {
      const left = start + index * 173;
      const isPredicted = step.predicted || (!step.observed && index === steps.length - 1);
      const roleClass = isPredicted ? "predicted" : "observed";
      const stateClass = isActiveSequence ? "active" : "";
      return `
        <button
          class="path-card ${roleClass} ${stateClass}"
          style="left:${left}px;top:${top}px"
          data-sequence="${sequence.id}">
          ${step.intentName}
        </button>
      `;
    }).join("");
    return `${links}${cards}`;
  }).join("");

  board.querySelectorAll(".path-card").forEach(button => {
    button.addEventListener("click", () => {
      activeSequenceId = button.dataset.sequence;
      activeDetailIntentId = "";
      renderScene();
    });
  });
}

function renderSelected() {
  const selected = getActiveSequence();
  if (!selected) {
    document.getElementById("selectedPathName").textContent = "--";
    document.getElementById("selectedUsers").textContent = "--";
    document.getElementById("selectedCoverage").textContent = "--";
    document.getElementById("selectedFrequency").textContent = "--";
    document.getElementById("intentRows").innerHTML = "";
    return;
  }

  const evaluation = getEvaluation(selected);
  const candidates = getPredictionCandidates(selected);
  document.getElementById("selectedPathName").textContent = selected.full;
  document.getElementById("selectedUsers").textContent = formatNumber(selected.users);
  document.getElementById("selectedCoverage").textContent = formatPercent(selected.coverage);
  document.getElementById("selectedFrequency").textContent = formatNumber(selected.frequency);

  const fallbackCandidates = [{
    intentName: selected.predicted,
    users: selected.users,
    coverage: selected.coverage,
    probability: evaluation?.objective?.precision || null,
    rank: 1
  }];
  const rows = candidates.length ? candidates : fallbackCandidates;
  document.getElementById("intentRows").innerHTML = rows.map(candidate => {
    const isActive = candidate.intentName === selected.predicted || candidate.rank === 1;
    return `
    <tr class="${isActive ? "candidate-row active" : "candidate-row"}">
      <td><span class="dot ${isActive ? "predicted-dot" : ""}"></span>${candidate.intentName}</td>
      <td>${formatNumber(candidate.users)}</td>
      <td>${formatPercent(candidate.coverage)}</td>
      <td>${formatPercent(candidate.probability)}</td>
    </tr>
  `;
  }).join("");
}

function renderMetrics() {
  const evaluation = getEvaluation(getActiveSequence());
  const objective = evaluation?.objective || {};
  const progress = evaluation?.progress || {};
  const subjective = evaluation?.subjective || {};

  document.getElementById("objectiveCards").innerHTML = objectiveMetricDefs.map(([name, key]) => `
    <div class="metric-card"><span>${name}</span><strong>${objective[key] == null ? "--" : objective[key].toFixed(3)}</strong></div>
  `).join("");

  document.getElementById("progressList").innerHTML = progressMetricDefs.map(([name, key]) => {
    const value = progress[key];
    return `
      <div class="progress-row">
        <header><span>${name}</span><span>${value == null ? "--" : value.toFixed(3)}</span></header>
        <div class="track"><i style="width:${value == null ? 0 : Math.round(value * 100)}%"></i></div>
      </div>
    `;
  }).join("");

  document.getElementById("subjectiveBars").innerHTML = subjectiveMetricDefs.map(([name, key]) => {
    const value = subjective[key] || 0;
    return `
      <div class="bar-item">
        <strong>${value || "--"}</strong>
        <div class="bar" style="height:${Math.max(16, value * 11.5)}px"><i></i></div>
        <span>${name}</span>
      </div>
    `;
  }).join("");

  document.getElementById("scoreValue").textContent = evaluation
    ? Math.round(evaluation.comprehensiveScore)
    : "--";
}

function renderScene() {
  document.getElementById("homeHeader").classList.toggle("hidden", currentView !== "home");
  document.getElementById("homeView").classList.toggle("hidden", currentView !== "home");
  document.getElementById("detailView").classList.toggle("hidden", currentView !== "detail");

  if (currentView === "detail") {
    renderDetailView();
    return;
  }

  renderSceneTabs();
  renderAudience();
  renderPathBoard();
  renderSelected();
  renderMetrics();
}

function renderDetailView() {
  const selected = getActiveSequence();
  const steps = getDetailSteps();
  if (!selected || !steps.length) return;
  if (!activeDetailIntentId || !steps.some(step => step.intentId === activeDetailIntentId)) {
    activeDetailIntentId = steps[0].intentId;
  }
  const activeIntent = getActiveDetailIntent();

  document.getElementById("detailSceneName").textContent = getSceneName(selected.sceneId);
  document.getElementById("detailSequence").innerHTML = steps.map((step, index) => `
    ${index ? `<span class="detail-arrow">→</span>` : ""}
    <button class="detail-intent-chip ${step.predicted ? "predicted" : "observed"} ${step.intentId === activeDetailIntentId ? "active" : ""}" data-intent="${step.intentId}">
      ${step.intentName}
    </button>
  `).join("");

  document.getElementById("detailIntentButtons").innerHTML = steps.map(step => `
    <button class="${step.intentId === activeDetailIntentId ? "active" : ""}" data-intent="${step.intentId}">
      ${step.intentName}
    </button>
  `).join("");

  document.querySelectorAll("[data-intent]").forEach(button => {
    button.addEventListener("click", () => {
      activeDetailIntentId = button.dataset.intent;
      renderDetailView();
    });
  });

  renderDetailEventPaths(selected, activeIntent);
  renderDetailEventTable(selected);
  renderOtherPaths(selected);
}

function renderDetailEventPaths(sequence, activeIntent) {
  const metrics = getSequenceEventMetrics(sequence).filter(metric => metric.intentId === activeIntent?.intentId);
  const groups = new Map();
  metrics.forEach(metric => {
    const template = getTemplate(metric);
    const groupId = metric.pathGroupId || template.pathGroupId || "default";
    if (!groups.has(groupId)) {
      groups.set(groupId, {
        name: template.pathGroupName || groupId,
        items: []
      });
    }
    groups.get(groupId).items.push({ ...metric, template });
  });

  document.getElementById("detailEventPaths").innerHTML = [...groups.values()].map(group => `
    <div class="event-path-group">
      <h3>${group.name}</h3>
      <div class="event-flow-row">
        ${group.items
          .sort((a, b) => (a.template.stepOrder || 99) - (b.template.stepOrder || 99))
          .map((item, index) => `
            ${index ? `<span class="event-arrow">→</span>` : ""}
            <span class="event-chip">${item.eventKey}</span>
          `).join("")}
      </div>
    </div>
  `).join("") || `<div class="empty-board">暂无该意图埋点路径</div>`;
}

function renderDetailEventTable(sequence) {
  const metrics = getSequenceEventMetrics(sequence);
  const steps = getSequenceSteps(sequence);
  const intentNames = Object.fromEntries(steps.map(step => [step.intentId, step.intentName]));

  document.getElementById("detailEventRows").innerHTML = metrics.map(metric => {
    const template = getTemplate(metric);
    return `
      <tr class="${metric.intentId === activeDetailIntentId ? "active" : ""}">
        <td>${metric.eventKey}</td>
        <td>${template.entryType || template.pathGroupName || metric.pathGroupId || "--"}</td>
        <td>${intentNames[metric.intentId] || template.intentName || metric.intentId}</td>
        <td>${metric.relationScore?.toFixed ? metric.relationScore.toFixed(3) : metric.relationScore}</td>
        <td>${formatNumber(metric.users)}</td>
      </tr>
    `;
  }).join("");
}

function renderOtherPaths(selected) {
  const others = getSceneSequences(selected.sceneId)
    .filter(sequence => sequence.id !== selected.id)
    .slice(0, 4);
  document.getElementById("detailOtherPaths").innerHTML = others.map(sequence => `
    <button class="other-path-item" data-sequence="${sequence.id}">
      <strong>${splitSequence(sequence.full).join(" → ")}</strong>
      <span>用户数量：${formatNumber(sequence.users)}　覆盖率：${formatPercent(sequence.coverage)}</span>
      <b>›</b>
    </button>
  `).join("") || `<div class="empty-board">暂无其他高频路径</div>`;

  document.querySelectorAll(".other-path-item").forEach(button => {
    button.addEventListener("click", () => {
      activeSequenceId = button.dataset.sequence;
      activeDetailIntentId = "";
      renderDetailView();
    });
  });
}

async function loadDashboardData() {
  try {
    const response = await fetch("/api/dashboard-data", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`数据接口返回 ${response.status}`);
    }
    dashboardData = await response.json();
    activeScene = dashboardData.scenes.find(scene => scene.id === "city_commute")?.id
      || dashboardData.scenes[0]?.id
      || "";
    activeSequenceId = getSceneSequences(activeScene)[0]?.id || "";
    document.getElementById("openDetailButton").addEventListener("click", () => {
      currentView = "detail";
      activeDetailIntentId = "";
      renderScene();
    });
    document.getElementById("backHomeButton").addEventListener("click", () => {
      currentView = "home";
      renderScene();
    });
    renderScene();
  } catch (error) {
    document.getElementById("sceneTabs").innerHTML = "";
    document.getElementById("audienceSummary").innerHTML = `<div class="empty-state">无法读取本地数据：${error.message}</div>`;
    document.getElementById("sankeyChart").innerHTML = "";
    document.getElementById("interactionLabels").innerHTML = interactionKeys.map(name => `<div>${name}<span>--</span></div>`).join("");
    document.getElementById("pathStats").innerHTML = "";
    document.getElementById("pathBoard").innerHTML = `<div class="empty-board">请通过 server.py 启动本地服务后访问页面</div>`;
    document.getElementById("intentRows").innerHTML = "";
    renderMetrics();
  }
}

loadDashboardData();
