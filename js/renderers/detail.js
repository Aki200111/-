import {
  getActiveDetailIntent,
  getActiveSequence,
  getDetailSteps,
  getSceneName,
  getSceneSequences,
  getSequenceEventMetrics,
  getSequenceSteps,
  getTemplate
} from "../selectors.js";
import { setActiveSequence, state } from "../state.js";
import { byId, formatNumber, formatPercent, splitSequence } from "../utils.js";

export function renderDetailView() {
  const selected = getActiveSequence();
  const steps = getDetailSteps();
  if (!selected || !steps.length) return;
  if (!state.activeDetailIntentId || !steps.some(step => step.intentId === state.activeDetailIntentId)) {
    state.activeDetailIntentId = steps[0].intentId;
  }
  const activeIntent = getActiveDetailIntent();

  byId("detailSceneName").textContent = getSceneName(selected.sceneId);
  byId("detailSequence").innerHTML = steps.map((step, index) => `
    ${index ? `<span class="detail-arrow">→</span>` : ""}
    <button class="detail-intent-chip ${step.predicted ? "predicted" : "observed"} ${step.intentId === state.activeDetailIntentId ? "active" : ""}" data-intent="${step.intentId}">
      ${step.intentName}
    </button>
  `).join("");

  byId("detailIntentButtons").innerHTML = steps.map(step => `
    <button class="${step.intentId === state.activeDetailIntentId ? "active" : ""}" data-intent="${step.intentId}">
      ${step.intentName}
    </button>
  `).join("");

  document.querySelectorAll("[data-intent]").forEach(button => {
    button.addEventListener("click", () => {
      state.activeDetailIntentId = button.dataset.intent;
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

  byId("detailEventPaths").innerHTML = [...groups.values()].map(group => `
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

  byId("detailEventRows").innerHTML = metrics.map(metric => {
    const template = getTemplate(metric);
    return `
      <tr class="${metric.intentId === state.activeDetailIntentId ? "active" : ""}">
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
  if (!others.some(sequence => sequence.id === state.activeOtherPathId)) {
    state.activeOtherPathId = others[0]?.id || "";
  }
  byId("detailOtherPaths").innerHTML = others.map(sequence => `
    <button class="other-path-item ${sequence.id === state.activeOtherPathId ? "active" : ""}" data-sequence="${sequence.id}">
      <strong>${splitSequence(sequence.full).join(" → ")}</strong>
      <span>用户数量：${formatNumber(sequence.users)}　覆盖率：${formatPercent(sequence.coverage)}</span>
      <b>›</b>
    </button>
  `).join("") || `<div class="empty-board">暂无其他高频路径</div>`;

  document.querySelectorAll(".other-path-item").forEach(button => {
    button.addEventListener("click", () => {
      state.activeOtherPathId = button.dataset.sequence;
      document.querySelectorAll(".other-path-item").forEach(item => item.classList.toggle("active", item === button));
      setActiveSequence(button.dataset.sequence);
      state.activeDetailIntentId = "";
      renderDetailView();
    });
  });
}
