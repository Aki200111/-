import { state } from "../state.js";
import { byId, formatNumber } from "../utils.js";

export function renderLandingStats() {
  const uniqueIntents = new Set();
  state.data.steps.forEach(step => {
    if (step.intentName) uniqueIntents.add(step.intentName);
  });
  state.data.eventTemplates.forEach(template => {
    if (template.intentName) uniqueIntents.add(template.intentName);
  });

  const totalUsers = state.data.sequences.reduce((sum, sequence) => sum + (sequence.users || 0), 0);
  const totalEvents = state.data.eventMetrics.reduce((sum, metric) => sum + (metric.users || 0), 0);
  const estimatedSize = Math.max(1, Math.round(totalEvents / 100));

  byId("landingSemanticCount").textContent = formatNumber(uniqueIntents.size || state.data.steps.length);
  byId("landingPatternCount").textContent = formatNumber(state.data.sequences.length);
  byId("landingSceneCount").textContent = formatNumber(state.data.scenes.length);
  byId("landingUserCount").textContent = formatNumber(totalUsers);
  byId("landingTotalRows").textContent = formatNumber(totalEvents);
  byId("landingTotalSize").textContent = formatNumber(estimatedSize);
}
