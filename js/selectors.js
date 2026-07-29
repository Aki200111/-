import { interactionKeys } from "./config.js";
import { state } from "./state.js";
import { splitSequence } from "./utils.js";

export function getSceneSequences(sceneId = state.activeScene) {
  return state.data.sequences
    .filter(sequence => sequence.sceneId === sceneId)
    .sort((a, b) => a.rank - b.rank);
}

export function getActiveSequence() {
  return state.data.sequences.find(sequence => sequence.id === state.activeSequenceId)
    || getSceneSequences(state.activeScene)[0]
    || null;
}

export function getSequenceSteps(sequence) {
  if (!sequence) return [];
  const steps = state.data.steps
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

export function getEvaluation(sequence) {
  return state.data.evaluations.find(evaluation => evaluation.sequenceId === sequence?.id) || null;
}

export function getPredictionCandidates(sequence) {
  return state.data.predictionCandidates
    .filter(candidate => candidate.sequenceId === sequence?.id)
    .sort((a, b) => a.rank - b.rank);
}

export function getSceneName(sceneId) {
  return state.data.scenes.find(scene => scene.id === sceneId)?.name || sceneId || "--";
}

export function getTemplate(metric) {
  return state.data.eventTemplates.find(template =>
    template.intentId === metric.intentId && template.eventKey === metric.eventKey
  ) || {};
}

export function getDetailSteps() {
  const selected = getActiveSequence();
  return selected ? getSequenceSteps(selected) : [];
}

export function getActiveDetailIntent() {
  const steps = getDetailSteps();
  return steps.find(step => step.intentId === state.activeDetailIntentId) || steps[0] || null;
}

export function getSequenceEventMetrics(sequence) {
  return state.data.eventMetrics.filter(metric => metric.sequenceId === sequence?.id);
}

export function getSceneIntentStats(sceneId) {
  return state.data.sceneIntentStats
    .filter(item => item.sceneId === sceneId)
    .sort((a, b) => b.segmentCount - a.segmentCount);
}

export function getSceneTopInteractions(sceneId) {
  const flows = state.data.userInteractionFlows.filter(flow => flow.sceneId === sceneId);
  const totals = new Map();
  flows.forEach(flow => {
    totals.set(flow.interactionType, (totals.get(flow.interactionType) || 0) + flow.interactionCount);
  });
  const totalCount = [...totals.values()].reduce((sum, count) => sum + count, 0);
  return [...totals.entries()]
    .map(([name, count]) => ({ name, count, ratio: totalCount ? count / totalCount : 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 2);
}

export function getSceneUserCount(sceneId) {
  const byUserType = new Map();
  state.data.userInteractionFlows
    .filter(flow => flow.sceneId === sceneId)
    .forEach(flow => byUserType.set(flow.userType, flow.userTypeCount));
  const flowUsers = [...byUserType.values()].reduce((sum, count) => sum + count, 0);
  if (flowUsers) return flowUsers;
  return getSceneSequences(sceneId).reduce((sum, sequence) => sum + (sequence.users || 0), 0);
}

export function buildAudience(sceneId) {
  const flows = state.data.userInteractionFlows.filter(flow => flow.sceneId === sceneId);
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
