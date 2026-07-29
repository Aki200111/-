export const state = {
  data: {
    scenes: [],
    userInteractionFlows: [],
    sequences: [],
    steps: [],
    predictionCandidates: [],
    evaluations: [],
    eventTemplates: [],
    eventMetrics: [],
    sceneIntentStats: []
  },
  activeScene: "city_commute",
  activeSequenceId: "city_seq_001",
  currentView: "landing",
  activeDetailIntentId: "",
  activeOtherPathId: "",
  navigationBound: false
};

export function setDashboardData(data) {
  state.data = data;
  state.activeScene = data.scenes.find(scene => scene.id === "city_commute")?.id
    || data.scenes[0]?.id
    || "";
  state.activeSequenceId = getFirstSequenceId(state.activeScene);
}

export function getFirstSequenceId(sceneId) {
  return state.data.sequences
    .filter(sequence => sequence.sceneId === sceneId)
    .sort((a, b) => a.rank - b.rank)[0]?.id || "";
}

export function setScene(sceneId) {
  state.activeScene = sceneId;
  state.activeSequenceId = getFirstSequenceId(sceneId);
  state.activeDetailIntentId = "";
  state.activeOtherPathId = "";
}

export function setView(view) {
  state.currentView = view;
}

export function setActiveSequence(sequenceId) {
  state.activeSequenceId = sequenceId;
}

export function resetDetailIntent() {
  state.activeDetailIntentId = "";
}
