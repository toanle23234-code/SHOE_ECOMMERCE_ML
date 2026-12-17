import json
import math
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

import joblib
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


FEATURES = (
    "page_views",
    "product_views",
    "searches",
    "favorites",
)
MODEL_VERSION = "store-session-intent-v3"
MIN_TRAINING_SESSIONS = 20
MIN_POSITIVE_SESSIONS = 3
MIN_NEGATIVE_SESSIONS = 10


def _read_features(row):
    features = []
    for name in FEATURES:
        value = row.get(name, 0)
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError(f"{name} must be a non-negative number")
        if not math.isfinite(value) or value < 0:
            raise ValueError(f"{name} must be a finite non-negative number")
        features.append(float(value))
    return features


def _read_active_sessions(active_sessions):
    if not isinstance(active_sessions, list):
        raise ValueError("activeSessions must be an array")

    active_rows = []
    for row in active_sessions:
        if not isinstance(row, dict):
            raise ValueError("Each active session must be an object")
        session_id = row.get("sessionId")
        if not isinstance(session_id, str) or not session_id or len(session_id) > 128:
            raise ValueError("Each active session must have a valid sessionId")
        active_rows.append((session_id, _read_features(row)))
    return active_rows


def _read_training_sessions(training_sessions):
    if not isinstance(training_sessions, list):
        raise ValueError("trainingSessions must be an array")

    features = []
    labels = []
    for row in training_sessions:
        if not isinstance(row, dict):
            raise ValueError("Each training session must be an object")
        label = row.get("label")
        if isinstance(label, bool) or not isinstance(label, int) or label not in (0, 1):
            raise ValueError("Each training session must have a binary label")
        features.append(_read_features(row))
        labels.append(label)
    return features, labels


def _predict(model, active_rows):
    if not active_rows:
        return []
    probabilities = model.predict_proba([row[1] for row in active_rows])[:, 1]
    return [
        {"sessionId": row[0], "score": round(float(probability), 4)}
        for row, probability in zip(active_rows, probabilities)
    ]


def _save_model_artifact(model, metadata, model_path):
    destination = Path(model_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = destination.with_name(
        f".{destination.name}.{uuid.uuid4().hex}.tmp"
    )
    try:
        joblib.dump({"model": model, "metadata": metadata}, temporary_path)
        os.replace(temporary_path, destination)
    finally:
        temporary_path.unlink(missing_ok=True)


def load_model_artifact(model_path):
    path = Path(model_path)
    if not path.exists():
        return None

    artifact = joblib.load(path)
    if (
        not isinstance(artifact, dict)
        or "model" not in artifact
        or not isinstance(artifact.get("metadata"), dict)
    ):
        raise ValueError("The saved purchase-intent model artifact is invalid")
    return artifact


def score_saved_model(payload, artifact):
    active_sessions = payload.get("activeSessions")
    active_rows = _read_active_sessions(active_sessions)
    metadata = artifact["metadata"]
    predictions = _predict(artifact["model"], active_rows)
    warning = metadata.get("warning")
    return {
        "status": "trained",
        "algorithm": "Logistic Regression",
        "modelVersion": metadata["modelVersion"],
        "trainedAt": metadata["trainedAt"],
        "trainingSessions": metadata["trainingSessions"],
        "positiveSessions": metadata["positiveSessions"],
        "negativeSessions": metadata["negativeSessions"],
        "scoredSessions": len(predictions),
        "predictions": predictions,
        "warning": warning,
        "message": (
            "Nhãn tích cực là phiên có thêm giỏ, checkout hoặc tạo đơn COD; "
            "điều này không xác nhận thanh toán. "
            "Điểm ML chưa được hiệu chỉnh và không phải xác suất mua hàng."
        ),
    }


def train_and_score(payload, model_path=None):
    training_sessions = payload.get("trainingSessions")
    active_sessions = payload.get("activeSessions")
    features, labels = _read_training_sessions(training_sessions)
    active_rows = _read_active_sessions(active_sessions)

    positive_count = sum(labels)
    negative_count = len(labels) - positive_count
    base_result = {
        "trainingSessions": len(labels),
        "positiveSessions": positive_count,
        "negativeSessions": negative_count,
        "scoredSessions": 0,
        "predictions": [],
        "modelVersion": MODEL_VERSION,
    }

    if (
        len(labels) < MIN_TRAINING_SESSIONS
        or positive_count < MIN_POSITIVE_SESSIONS
        or negative_count < MIN_NEGATIVE_SESSIONS
    ):
        return {
            **base_result,
            "status": "insufficient_data",
            "trainedAt": None,
            "message": (
                "Chưa đủ phiên đã kết thúc để huấn luyện. "
                f"Cần tối thiểu {MIN_TRAINING_SESSIONS} phiên, "
                f"{MIN_POSITIVE_SESSIONS} phiên có tín hiệu mua và "
                f"{MIN_NEGATIVE_SESSIONS} phiên không có tín hiệu."
            ),
            "warning": None,
        }

    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(
            class_weight="balanced",
            max_iter=1000,
            random_state=42,
        ),
    )
    model.fit(features, labels)

    warning = None
    if len(labels) < 100 or positive_count < 10:
        warning = (
            "Dữ liệu huấn luyện còn ít; điểm ML chỉ mang tính thử nghiệm, "
            "chưa thể xem là xác suất mua hàng đáng tin cậy."
        )
    trained_at = datetime.now(timezone.utc).isoformat()
    metadata = {
        "trainingSessions": len(labels),
        "positiveSessions": positive_count,
        "negativeSessions": negative_count,
        "modelVersion": MODEL_VERSION,
        "trainedAt": trained_at,
        "warning": warning,
    }
    if model_path is not None:
        _save_model_artifact(model, metadata, model_path)

    predictions = _predict(model, active_rows)
    return {
        **base_result,
        "status": "trained",
        "scoredSessions": len(predictions),
        "predictions": predictions,
        "algorithm": "Logistic Regression",
        "trainedAt": trained_at,
        "warning": warning,
        "message": (
            "Nhãn tích cực là phiên có thêm giỏ, checkout hoặc tạo đơn COD; "
            "điều này không xác nhận thanh toán. "
            "Điểm ML chưa được hiệu chỉnh và không phải xác suất mua hàng."
        ),
    }


def main():
    payload = json.load(sys.stdin)
    result = train_and_score(payload)
    json.dump(result, sys.stdout, ensure_ascii=True, allow_nan=False)


if __name__ == "__main__":
    main()
