import { interactionKeys } from "../config.js";
import { buildAudience, getActiveSequence, getEvaluation, getPredictionCandidates, getSceneSequences } from "../selectors.js";
import { getFirstSequenceId, setActiveSequence, setScene, state } from "../state.js";
import { byId, formatNumber, formatPercent, splitSequence } from "../utils.js";
import { renderMetrics } from "./metrics.js";

export function renderHomeView(renderApp) {
  renderSceneTabs(renderApp);
  renderAudience();
  renderPathBoard(renderApp);
  renderSelected();
  renderMetrics();
}

function renderSceneTabs(renderApp) {
  const tabs = byId("sceneTabs");
  tabs.innerHTML = state.data.scenes.map(scene => `
    <button class="${scene.id === state.activeScene ? "active" : ""}" data-scene="${scene.id}">${scene.name}</button>
  `).join("");
  tabs.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => {
      setScene(button.dataset.scene);
      renderApp();
    });
  });
}

function renderAudience() {
  const audiences = buildAudience(state.activeScene);
  const totalUsers = audiences.reduce((sum, item) => sum + item.count, 0);
  const summary = byId("audienceSummary");
  const labels = byId("interactionLabels");

  if (!audiences.length) {
    summary.innerHTML = `<div class="empty-state">暂无桑基图数据</div>`;
    labels.innerHTML = interactionKeys.map(name => `<div>${name}<span>--</span></div>`).join("");
    byId("sankeyChart").innerHTML = "";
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

  const pathLengths = getSceneSequences(state.activeScene).map(sequence => splitSequence(sequence.full).length);
  const average = pathLengths.length
    ? Math.round(pathLengths.reduce((sum, length) => sum + length, 0) / pathLengths.length * 10) / 10
    : "--";
  const max = pathLengths.length ? Math.max(...pathLengths) : "--";
  const min = pathLengths.length ? Math.min(...pathLengths) : "--";
  byId("pathStats").innerHTML = `
    <div><strong>${average}</strong><span>平均路径长度</span></div>
    <div><strong>${max}</strong><span>最长路径</span></div>
    <div><strong>${min}</strong><span>最短路径</span></div>
  `;
}

function drawSankey(audiences, totals) {
  const svg = byId("sankeyChart");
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

function renderPathBoard(renderApp) {
  const board = byId("pathBoard");
  const sequences = getSceneSequences(state.activeScene);
  if (!sequences.length) {
    board.innerHTML = `<div class="empty-board">暂无高频意图序列数据</div>`;
    return;
  }

  board.innerHTML = sequences.slice(0, 5).map((sequence, rowIndex) => {
    const steps = state.data.steps
      .filter(step => step.sequenceId === sequence.id)
      .sort((a, b) => a.order - b.order);
    const pathSteps = steps.length ? steps : splitSequence(sequence.full).map((intentName, index, list) => ({
      intentName,
      observed: index < list.length - 1,
      predicted: index === list.length - 1
    }));
    const top = 18 + rowIndex * 67;
    const rowWidth = pathSteps.length * 121 + (pathSteps.length - 1) * 52;
    const start = Math.max(18, Math.round((880 - rowWidth) / 2));
    const isActiveSequence = sequence.id === state.activeSequenceId;
    const links = pathSteps.slice(0, -1).map((_, index) => {
      const left = start + 121 + index * 173;
      return `<i class="path-link ${isActiveSequence ? "active" : ""}" style="left:${left}px;top:${top + 22}px;width:52px"></i>`;
    }).join("");
    const cards = pathSteps.map((step, index) => {
      const left = start + index * 173;
      const isPredicted = step.predicted || (!step.observed && index === pathSteps.length - 1);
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
      setActiveSequence(button.dataset.sequence);
      state.activeDetailIntentId = "";
      renderApp();
    });
  });
}

function renderSelected() {
  const selected = getActiveSequence();
  if (!selected) {
    byId("selectedPathName").textContent = "--";
    byId("selectedUsers").textContent = "--";
    byId("selectedCoverage").textContent = "--";
    byId("selectedFrequency").textContent = "--";
    byId("intentRows").innerHTML = "";
    return;
  }

  const evaluation = getEvaluation(selected);
  const candidates = getPredictionCandidates(selected);
  byId("selectedPathName").textContent = selected.full;
  byId("selectedUsers").textContent = formatNumber(selected.users);
  byId("selectedCoverage").textContent = formatPercent(selected.coverage);
  byId("selectedFrequency").textContent = formatNumber(selected.frequency);

  const fallbackCandidates = [{
    intentName: selected.predicted,
    users: selected.users,
    coverage: selected.coverage,
    probability: evaluation?.objective?.precision || null,
    rank: 1
  }];
  const rows = candidates.length ? candidates : fallbackCandidates;
  byId("intentRows").innerHTML = rows.map(candidate => {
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
