import {
  getActiveSequence,
  getSceneIntentStats,
  getSceneSequences,
  getSceneTopInteractions,
  getSceneUserCount,
  getSequenceEventMetrics,
  getSequenceSteps,
  getTemplate
} from "../selectors.js";
import { setActiveSequence, setScene, state } from "../state.js";
import { byId, formatNumber, formatPercent, splitSequence } from "../utils.js";
import { renderTestMetrics } from "./metrics.js";

export function renderTestView() {
  const selected = getActiveSequence();
  const sceneStats = getSceneIntentStats(state.activeScene);
  const segmentTotal = sceneStats.reduce((sum, item) => sum + item.segmentCount, 0);
  const topInteractions = getSceneTopInteractions(state.activeScene);

  renderTestSceneTabs();
  byId("testSceneUsers").textContent = formatNumber(getSceneUserCount(state.activeScene));
  byId("testSegmentTotal").textContent = formatNumber(segmentTotal);
  byId("testModalTop").innerHTML = topInteractions.map(item => `
    <span>${item.name}</span><span>${formatPercent(item.ratio)}</span>
  `).join("");
  byId("testIntentStats").innerHTML = sceneStats.slice(0, 6).map(item => `
    <div><span>${item.intentName}</span><strong>${formatNumber(item.segmentCount)}</strong></div>
  `).join("") || `<div><span>暂无意图统计</span><strong>--</strong></div>`;

  renderTestPathList();
  renderTestEventTable(selected);
  renderTestMetrics();
}

function renderTestSceneTabs() {
  const tabs = byId("testSceneTabs");
  tabs.innerHTML = state.data.scenes.map(scene => `
    <button class="${scene.id === state.activeScene ? "active" : ""}" data-scene="${scene.id}">${scene.name}</button>
  `).join("");
  tabs.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => {
      setScene(button.dataset.scene);
      renderTestView();
    });
  });
}

function renderTestPathList() {
  const sequences = getSceneSequences(state.activeScene).slice(0, 5);
  byId("testPathList").innerHTML = sequences.map(sequence => {
    const isActive = sequence.id === state.activeSequenceId;
    return `
      <button class="test-path-row ${isActive ? "active" : ""}" data-sequence="${sequence.id}">
        <span class="test-rank">${sequence.rank}</span>
        <strong>${splitSequence(sequence.full).join("<i>→</i>")}</strong>
        <em>用户数量：${formatNumber(sequence.users)}</em>
        <em>覆盖率：${formatPercent(sequence.coverage)}</em>
      </button>
    `;
  }).join("") || `<div class="empty-board">暂无高频路径</div>`;

  document.querySelectorAll(".test-path-row").forEach(button => {
    button.addEventListener("click", () => {
      setActiveSequence(button.dataset.sequence);
      renderTestView();
    });
  });
}

function renderTestEventTable(sequence) {
  const metrics = getSequenceEventMetrics(sequence);
  const steps = sequence ? getSequenceSteps(sequence) : [];
  const intentNames = Object.fromEntries(steps.map(step => [step.intentId, step.intentName]));
  const totalUsers = metrics.reduce((sum, metric) => sum + (metric.users || 0), 0);

  byId("testEventRows").innerHTML = metrics.map(metric => {
    const template = getTemplate(metric);
    return `
      <tr>
        <td>${metric.eventKey}</td>
        <td>${template.entryType || template.pathGroupName || metric.pathGroupId || "--"}</td>
        <td>${intentNames[metric.intentId] || template.intentName || metric.intentId}</td>
        <td>${metric.relationScore?.toFixed ? metric.relationScore.toFixed(3) : metric.relationScore}</td>
        <td>${formatNumber(metric.users)}</td>
        <td>${formatPercent(totalUsers ? metric.users / totalUsers : 0)}</td>
      </tr>
    `;
  }).join("") || `<tr><td colspan="6">暂无当前路径埋点数据</td></tr>`;
}
