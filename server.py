from __future__ import annotations

import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import openpyxl


ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "数据集" if (ROOT / "数据集").exists() else ROOT.parent / "数据集"
PORT = 4173

FILES = {
    "scenes": DATA_DIR / "scene_dict 场景.xlsx",
    "flows": DATA_DIR / "scene_user_interaction_flow桑基图.xlsx",
    "sequences": DATA_DIR / "top_intent_sequence 场景高频意图序列表.xlsx",
    "steps": DATA_DIR / "sequence_intent_step 序列意图步骤表.xlsx",
    "candidates": DATA_DIR / "sequence_prediction_candidate 预测备选意图表.xlsx",
    "evaluations": DATA_DIR / "sequence_evaluation序列评价.xlsx",
    "event_templates": DATA_DIR / "intent_event_template意图埋点表.xlsx",
    "event_metrics": DATA_DIR / "sequence_event_metric埋点序列指标.xlsx",
}


def num(value: Any, default: float = 0) -> float:
    if value is None or value == "":
        return default
    return float(value)


def text(value: Any) -> str:
    return "" if value is None else str(value)


def boolean(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    return text(value).strip().lower() in {"true", "1", "是", "yes", "y"}


def rows(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    workbook = openpyxl.load_workbook(path, data_only=True)
    sheet = workbook.active
    raw_rows = list(sheet.iter_rows(values_only=True))
    if not raw_rows:
        return []
    headers = [text(header).strip() for header in raw_rows[0]]
    result = []
    for raw in raw_rows[1:]:
        if not any(cell is not None for cell in raw):
            continue
        result.append({headers[index]: raw[index] if index < len(raw) else None for index in range(len(headers))})
    return result


def load_dashboard_data() -> dict[str, Any]:
    scene_rows = rows(FILES["scenes"])
    flow_rows = rows(FILES["flows"])
    sequence_rows = rows(FILES["sequences"])
    step_rows = rows(FILES["steps"])
    candidate_rows = rows(FILES["candidates"])
    evaluation_rows = rows(FILES["evaluations"])
    event_template_rows = rows(FILES["event_templates"])
    event_metric_rows = rows(FILES["event_metrics"])

    scenes = [
            {
                "id": text(row.get("scene_id")),
                "name": text(row.get("scene_name")),
            }
            for row in scene_rows
        ]
    if not scenes:
        scene_ids = []
        for row in sequence_rows:
            scene_id = text(row.get("scene_id"))
            if scene_id and scene_id not in scene_ids:
                scene_ids.append(scene_id)
        scenes = [{"id": scene_id, "name": scene_id} for scene_id in scene_ids]

    return {
        "scenes": scenes,
        "userInteractionFlows": [
            {
                "sceneId": text(row.get("scene_id")),
                "userType": text(row.get("user_type")),
                "userTypeCount": int(num(row.get("user_type_count"))),
                "interactionType": text(row.get("interaction_type")),
                "interactionCount": int(num(row.get("interaction_count"))),
            }
            for row in flow_rows
        ],
        "sequences": [
            {
                "id": text(row.get("sequence_id")),
                "sceneId": text(row.get("scene_id")),
                "rank": int(num(row.get("rank_no"))),
                "type": text(row.get("sequence_type")),
                "observed": text(row.get("observed_intent_sequence")),
                "predicted": text(row.get("predicted_intent")),
                "full": text(row.get("full_intent_sequence")),
                "users": int(num(row.get("user_count"))),
                "coverage": num(row.get("coverage_rate")),
                "frequency": int(num(row.get("frequency"))),
            }
            for row in sequence_rows
        ],
        "steps": [
            {
                "id": text(row.get("step_id")),
                "sequenceId": text(row.get("sequence_id")),
                "sceneId": text(row.get("scene_id")),
                "order": int(num(row.get("step_order"))),
                "intentId": text(row.get("intent_id")),
                "intentName": text(row.get("intent_name")),
                "observed": boolean(row.get("is_observed")),
                "predicted": boolean(row.get("is_predicted")),
            }
            for row in step_rows
        ],
        "predictionCandidates": [
            {
                "id": text(row.get("candidate_id")),
                "sequenceId": text(row.get("sequence_id")),
                "sceneId": text(row.get("scene_id")),
                "rank": int(num(row.get("candidate_rank"))),
                "observed": text(row.get("observed_intent_sequence")),
                "intentId": text(row.get("candidate_intent_id")),
                "intentName": text(row.get("candidate_intent_name")),
                "users": int(num(row.get("candidate_user_count"))),
                "coverage": num(row.get("candidate_coverage_rate")),
                "probability": num(row.get("candidate_probability")),
            }
            for row in candidate_rows
            if text(row.get("candidate_id"))
        ],
        "evaluations": [
            {
                "sequenceId": text(row.get("sequence_id")),
                "sceneId": text(row.get("scene_id")),
                "rank": int(num(row.get("rank_no"))),
                "objective": {
                    "f1": num(row.get("f1_score")),
                    "accuracy": num(row.get("accuracy")),
                    "precision": num(row.get("precision_score")),
                    "recall": num(row.get("recall_score")),
                },
                "progress": {
                    "patternStrength": num(row.get("pattern_strength")),
                    "discrimination": num(row.get("sequence_discrimination")),
                    "coverageIndex": num(row.get("coverage_index")),
                    "consistency": num(row.get("cross_scene_consistency")),
                },
                "objectiveScore": num(row.get("objective_score")),
                "subjective": {
                    "accuracy": num(row.get("subjective_accuracy")),
                    "completeness": num(row.get("subjective_completeness")),
                    "resource": num(row.get("subjective_resource")),
                    "pleasure": num(row.get("subjective_pleasure")),
                    "fluency": num(row.get("subjective_fluency")),
                    "naturalness": num(row.get("subjective_naturalness")),
                },
                "subjectiveScore": num(row.get("subjective_score")),
                "comprehensiveScore": num(row.get("comprehensive_score")),
            }
            for row in evaluation_rows
        ],
        "eventTemplates": [
            {
                "id": text(row.get("template_id")),
                "intentId": text(row.get("intent_id")),
                "intentName": text(row.get("intent_name")),
                "pathGroupId": text(row.get("path_group_id")),
                "pathGroupName": text(row.get("path_group_name")),
                "stepOrder": int(num(row.get("step_order"))),
                "eventKey": text(row.get("event_key")),
                "eventName": text(row.get("event_name_cn")),
                "entryType": text(row.get("entry_type")),
            }
            for row in event_template_rows
            if text(row.get("template_id"))
        ],
        "eventMetrics": [
            {
                "id": text(row.get("metric_id")),
                "sequenceId": text(row.get("sequence_id")),
                "sceneId": text(row.get("scene_id")),
                "intentId": text(row.get("intent_id")),
                "pathGroupId": text(row.get("path_group_id")),
                "eventKey": text(row.get("event_key")),
                "relationScore": num(row.get("intent_relation_score")),
                "users": int(num(row.get("user_count"))),
            }
            for row in event_metric_rows
            if text(row.get("metric_id"))
        ],
    }


class DashboardHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/dashboard-data":
            self.send_dashboard_data()
            return
        super().do_GET()

    def send_dashboard_data(self) -> None:
        try:
            body = json.dumps(load_dashboard_data(), ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except Exception as error:
            body = json.dumps({"error": str(error)}, ensure_ascii=False).encode("utf-8")
            self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), DashboardHandler)
    print(f"Serving dashboard at http://127.0.0.1:{PORT}")
    server.serve_forever()
