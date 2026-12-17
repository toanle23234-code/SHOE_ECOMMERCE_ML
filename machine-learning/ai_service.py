import hmac
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel

from purchase_intent import load_model_artifact, score_saved_model, train_and_score


MODEL_PATH = Path(
    os.environ.get("PURCHASE_INTENT_MODEL_PATH")
    or Path(__file__).parent / "artifacts" / "purchase_intent.joblib"
)
app = FastAPI(title="Shoe Store AI Service", version="1.0.0")


class TrainingRequest(BaseModel):
    trainingSessions: List[Dict[str, Any]]
    activeSessions: List[Dict[str, Any]]

    class Config:
        extra = "forbid"


class PredictionRequest(BaseModel):
    activeSessions: List[Dict[str, Any]]

    class Config:
        extra = "forbid"


def _require_api_key(x_api_key: Optional[str] = Header(default=None, alias="X-API-Key")):
    expected_key = os.environ.get("AI_SERVICE_API_KEY", "")
    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="AI service API key is not configured",
        )
    if not x_api_key or not hmac.compare_digest(x_api_key, expected_key):
        raise HTTPException(status_code=401, detail="Invalid AI service API key")


@app.get("/health")
def health():
    artifact = load_model_artifact(MODEL_PATH)
    return {
        "status": "ok",
        "modelAvailable": artifact is not None,
        "modelVersion": (
            artifact["metadata"].get("modelVersion") if artifact else None
        ),
    }


@app.post("/v1/purchase-intent/train-and-score")
def train_and_score_endpoint(
    request: TrainingRequest,
    _authorized: None = Depends(_require_api_key),
):
    try:
        return train_and_score(request.model_dump(), model_path=MODEL_PATH)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except OSError as error:
        raise HTTPException(
            status_code=500,
            detail="Could not persist the trained AI model",
        ) from error


@app.post("/v1/purchase-intent/predict")
def predict_endpoint(
    request: PredictionRequest,
    _authorized: None = Depends(_require_api_key),
):
    try:
        artifact = load_model_artifact(MODEL_PATH)
    except (OSError, ValueError) as error:
        raise HTTPException(
            status_code=503,
            detail="Saved AI model is unavailable or invalid; retrain the model",
        ) from error
    if artifact is None:
        raise HTTPException(
            status_code=409,
            detail="No trained AI model is available yet",
        )
    try:
        return score_saved_model(request.model_dump(), artifact)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
