import { objectiveMetricDefs, progressMetricDefs, subjectiveMetricDefs } from "../config.js";
import { getActiveSequence, getEvaluation } from "../selectors.js";
import { byId } from "../utils.js";

export function renderMetrics() {
  renderMetricSections({
    objectiveCardsId: "objectiveCards",
    progressListId: "progressList",
    subjectiveBarsId: "subjectiveBars",
    scoreValueId: "scoreValue"
  });
}

export function renderTestMetrics() {
  renderMetricSections({
    objectiveCardsId: "testObjectiveCards",
    progressListId: "testProgressList",
    subjectiveBarsId: "testSubjectiveBars",
    scoreValueId: "testScoreValue"
  });
}

function renderMetricSections(ids) {
  const evaluation = getEvaluation(getActiveSequence());
  const objective = evaluation?.objective || {};
  const progress = evaluation?.progress || {};
  const subjective = evaluation?.subjective || {};

  byId(ids.objectiveCardsId).innerHTML = objectiveMetricDefs.map(([name, key]) => `
    <div class="metric-card"><span>${name}</span><strong>${objective[key] == null ? "--" : objective[key].toFixed(3)}</strong></div>
  `).join("");

  byId(ids.progressListId).innerHTML = progressMetricDefs.map(([name, key]) => {
    const value = progress[key];
    return `
      <div class="progress-row">
        <header><span>${name}</span><span>${value == null ? "--" : value.toFixed(3)}</span></header>
        <div class="track"><i style="width:${value == null ? 0 : Math.round(value * 100)}%"></i></div>
      </div>
    `;
  }).join("");

  byId(ids.subjectiveBarsId).innerHTML = subjectiveMetricDefs.map(([name, key]) => {
    const value = subjective[key] || 0;
    return `
      <div class="bar-item">
        <strong>${value || "--"}</strong>
        <div class="bar" style="height:${Math.max(16, value * 11.5)}px"><i></i></div>
        <span>${name}</span>
      </div>
    `;
  }).join("");

  byId(ids.scoreValueId).textContent = evaluation
    ? Math.round(evaluation.comprehensiveScore)
    : "--";
}
