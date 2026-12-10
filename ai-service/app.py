"""
SmartCar Insure AI Service
Explainable fraud-risk analysis for insurance claims.
Endpoints:
  GET  /health
  POST /analyze
  GET  /model/performance
"""
import os
import json
import numpy as np
import pandas as pd
from typing import Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
import joblib

MODEL_DIR = "model"
MODEL_PATH = os.path.join(MODEL_DIR, "fraud_model.pkl")
METRICS_PATH = os.path.join(MODEL_DIR, "metrics.json")

app = FastAPI(title="SmartCar Insure AI Service", version="1.0.0")

_model = None
_metrics = None
_explainer = None


class ClaimFeatures(BaseModel):
    claim_id: str
    previous_claims_count: int = 0
    policy_age_months: int = 0
    estimated_damage_amount: float = 0.0
    vehicle_market_value: float = 0.0
    damage_ratio: float = 0.0
    document_count: int = 0
    has_police_report: bool = False
    has_third_party: bool = False
    assessment_count: int = 0
    vehicle_age: int = 0


class DamageDetectionRequest(BaseModel):
    claim_id: str
    description: str = Field(default="", description="Accident description text")
    estimated_damage_amount: float = 0.0
    vehicle_type: str = "sedan"
    accident_type: Optional[str] = Field(default=None, description="Optional: rear_end, side, frontal, rollover, theft, fire")


def load_model():
    """Try to load the trained model and metrics; fall back to rule-based scoring."""
    global _model, _metrics, _explainer
    if os.path.exists(MODEL_PATH):
        _model = joblib.load(MODEL_PATH)
        print("Trained model loaded.")
    else:
        print("No trained model found. Using rule-based scoring.")
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH) as f:
            _metrics = json.load(f)


FEATURE_LABELS = {
    "previous_claims_count": "Number of Previous Claims",
    "policy_age_months": "Time Since Policy Activation (months)",
    "estimated_damage_amount": "Reported Damage Amount",
    "vehicle_market_value": "Vehicle Market Value",
    "damage_ratio": "Damage-to-Vehicle-Value Ratio",
    "document_count": "Supporting Document Count",
    "has_police_report": "Police Report Available",
    "has_third_party": "Third Party Involved",
    "assessment_count": "Number of Assessments",
    "vehicle_age": "Vehicle Age (years)",
}

FEATURE_EXPLANATIONS = {
    "previous_claims_count": "How many claims the customer has filed before this one",
    "policy_age_months": "How long the policy has been active before the accident",
    "estimated_damage_amount": "The amount of damage the customer reported",
    "vehicle_market_value": "The estimated market value of the insured vehicle",
    "damage_ratio": "Reported damage as a percentage of the vehicle value",
    "document_count": "How many supporting documents were submitted with the claim",
    "has_police_report": "Whether an official police report was provided",
    "has_third_party": "Whether another party was involved in the accident",
    "assessment_count": "How many vehicle assessments have been completed",
    "vehicle_age": "How old the vehicle is in years",
}


def rule_based_score(f: ClaimFeatures) -> float:
    score = 0.05
    if f.previous_claims_count >= 3:
        score += 0.25
    if f.damage_ratio > 0.75:
        score += 0.20
    if f.document_count < 2:
        score += 0.15
    if not f.has_police_report:
        score += 0.10
    if f.policy_age_months < 2:
        score += 0.15
    return min(score, 1.0)


def rule_based_shap(f: ClaimFeatures):
    contribs = []
    if f.previous_claims_count >= 3:
        contribs.append(("previous_claims_count", +0.25))
    else:
        contribs.append(("previous_claims_count", -0.02))
    if f.damage_ratio > 0.75:
        contribs.append(("damage_ratio", +0.20))
    else:
        contribs.append(("damage_ratio", -0.05))
    if f.document_count < 2:
        contribs.append(("document_count", +0.15))
    else:
        contribs.append(("document_count", -0.05))
    if not f.has_police_report:
        contribs.append(("has_police_report", +0.10))
    else:
        contribs.append(("has_police_report", -0.03))
    if f.policy_age_months < 2:
        contribs.append(("policy_age_months", +0.15))
    else:
        contribs.append(("policy_age_months", -0.02))
    return contribs


@app.on_event("startup")
async def startup():
    load_model()


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": _model is not None,
        "model_name": _metrics["model_name"] if _metrics else "RuleBasedFallback",
        "model_version": _metrics["model_version"] if _metrics else "fallback-1.0",
    }


@app.post("/analyze")
def analyze_claim(f: ClaimFeatures):
    try:
        if _model is not None:
            X = pd.DataFrame([{
                "previous_claims_count": f.previous_claims_count,
                "policy_age_months": f.policy_age_months,
                "estimated_damage_amount": f.estimated_damage_amount,
                "vehicle_market_value": f.vehicle_market_value,
                "damage_ratio": f.damage_ratio,
                "document_count": f.document_count,
                "has_police_report": int(f.has_police_report),
                "has_third_party": int(f.has_third_party),
                "assessment_count": f.assessment_count,
                "vehicle_age": f.vehicle_age,
            }])
            proba = float(_model.predict_proba(X)[0][1])
            risk_score = round(proba, 4)
            model_name = _metrics["model_name"]
            model_version = _metrics["model_version"]
        else:
            risk_score = round(rule_based_score(f), 4)
            model_name = "RuleBasedFallback"
            model_version = "fallback-1.0"
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

    # Categorize risk
    if risk_score >= 0.75:
        category = "critical"
    elif risk_score >= 0.50:
        category = "high"
    elif risk_score >= 0.30:
        category = "medium"
    else:
        category = "low"

    # SHAP-style feature importance
    if _model is not None:
        try:
            import shap
            explainer = shap.TreeExplainer(_model)
            shap_values = explainer.shap_values(X)
            # Handle SHAP output shapes across versions:
            # - list of arrays (old API): [class0, class1]
            # - 3D array (new API): (n_samples, n_features, n_classes)
            # - 2D array: single-output model
            if isinstance(shap_values, list):
                vals = np.asarray(shap_values[1])[0]
            else:
                sv = np.asarray(shap_values)
                if sv.ndim == 3:
                    # positive-class SHAP values for the single sample
                    vals = sv[0, :, -1] if sv.shape[-1] >= 2 else sv[0, :, 0]
                else:
                    vals = sv[0]
            feature_importance = []
            for i, feat in enumerate(X.columns):
                sv_val = float(vals[i])
                feature_importance.append({
                    "feature": feat,
                    "featureLabel": FEATURE_LABELS.get(feat, feat),
                    "shapValue": round(sv_val, 5),
                    "impact": "increases_risk" if sv_val > 0.001 else ("decreases_risk" if sv_val < -0.001 else "neutral"),
                    "description": f"{FEATURE_EXPLANATIONS.get(feat, feat)}",
                })
            feature_importance.sort(key=lambda x: abs(x["shapValue"]), reverse=True)
        except Exception:
            feature_importance = build_rule_importance(f)
    else:
        feature_importance = build_rule_importance(f)

    # Flagged patterns
    patterns = []
    if f.previous_claims_count >= 3:
        patterns.append("Repeated claims: customer has filed 3 or more previous claims")
    if f.damage_ratio > 0.75:
        patterns.append("Unusual claim amount: reported damage exceeds 75% of vehicle value")
    if f.document_count < 2:
        patterns.append("Missing or inconsistent documents: fewer than 2 supporting documents")
    if not f.has_police_report:
        patterns.append("No police report for the reported accident")
    if f.policy_age_months < 2:
        patterns.append("Unusual claim timing: claim filed shortly after policy activation")
    if f.damage_ratio > 0 and f.estimated_damage_amount > f.vehicle_market_value:
        patterns.append("Inconsistent accident information: claimed damage exceeds vehicle value")

    # Recommendations
    recommendations = []
    if category in ("high", "critical"):
        recommendations.append("Request additional supporting documents from the customer")
        recommendations.append("Assign a senior investigator to verify accident details")
        recommendations.append("Cross-check vehicle repair history with authorized garages")
    elif category == "medium":
        recommendations.append("Verify accident location and time with available evidence")
        recommendations.append("Confirm all required documents have been submitted")
    else:
        recommendations.append("Proceed with standard claim review process")

    # Human-readable summary
    top = feature_importance[:3] if feature_importance else []
    top_desc = "; ".join(
        f"{t['featureLabel']} {'increases' if t['impact'] == 'increases_risk' else 'decreases'} risk" for t in top
    )
    summary = (
        f"This claim received a {category} fraud-risk score of {risk_score:.0%} "
        f"(model: {model_name} v{model_version}). "
        + (f"Key factors: {top_desc}. " if top_desc else "")
        + (f"Patterns flagged: {'; '.join(patterns)}. " if patterns else "No suspicious patterns detected. ")
        + "This is a decision-support indicator only; a human claims officer must make the final decision."
    )

    return {
        "claim_id": f.claim_id,
        "risk_score": risk_score,
        "risk_category": category,
        "model_name": model_name,
        "model_version": model_version,
        "predictions": {
            "probability": risk_score,
            "disclaimer": "AI risk indicator only — not a confirmed fraud finding",
        },
        "feature_importance": feature_importance,
        "explanation_summary": summary,
        "recommendations": recommendations,
        "flagged_patterns": patterns,
        "detected_patterns": patterns,
    }


def build_rule_importance(f: ClaimFeatures):
    contribs = rule_based_shap(f)
    result = []
    for feat, val in contribs:
        result.append({
            "feature": feat,
            "featureLabel": FEATURE_LABELS.get(feat, feat),
            "shapValue": val,
            "impact": "increases_risk" if val > 0.01 else ("decreases_risk" if val < -0.01 else "neutral"),
            "description": f"{FEATURE_EXPLANATIONS.get(feat, feat)}",
        })
    result.sort(key=lambda x: abs(x["shapValue"]), reverse=True)
    return result


@app.get("/model/performance")
def model_performance():
    if _metrics:
        return {"available": True, **_metrics}
    return {
        "available": False,
        "model_name": "RuleBasedFallback",
        "model_version": "fallback-1.0",
        "note": "No trained model available. Rule-based scoring in use.",
    }


# ---------------------------------------------------------------------------
# Vehicle damage identification (FR-051..FR-056, SRS section 7.4)
# Prototype: keyword/heuristic-based component detection. In a production
# system this endpoint would run an image-classification or YOLO model over
# uploaded accident photographs. All AI findings must be verified by a
# qualified assessor.
# ---------------------------------------------------------------------------
COMPONENT_KEYWORDS = {
    "front_bumper": ["rear-ended", "rear ended", "front bumper", "hit from behind", "front collision", "frontal"],
    "rear_bumper": ["rear bumper", "rear-ended another", "back", "tailgate"],
    "hood": ["hood", "bonnet", "engine bay", "frontal"],
    "grille": ["grille", "grill", "front collision", "frontal"],
    "headlight": ["headlight", "head lamp", "frontal", "night"],
    "taillight": ["taillight", "tail lamp", "rear", "back"],
    "front_door": ["front door", "driver door", "passenger door", "side collision", "changed lanes", "door"],
    "rear_door": ["rear door", "back door", "side collision"],
    "fender": ["fender", "wheel arch", "side collision", "changed lanes"],
    "quarter_panel": ["quarter panel", "rear side", "side collision"],
    "windshield": ["windshield", "windscreen", "wind shield", "glass", "cracked"],
    "side_mirror": ["mirror", "side mirror", "wing mirror"],
    "roof": ["roof", "rollover", "rolled", "overturned"],
    "wheel": ["wheel", "tire", "tyre", "rim", "alloy", "puncture", "curb"],
    "suspension": ["suspension", "alignment", "pothole", "curb", "axle"],
    "radiator": ["radiator", "overheat", "leak", "coolant"],
    "engine": ["engine", "mechanical", "stall", "smoke", "fire"],
    "trunk": ["trunk", "boot", "rear", "back"],
    "exhaust": ["exhaust", "pipe", "silencer"],
    "airbag": ["airbag", "air bag", "deployed", "steering wheel"],
    "seatbelt": ["seatbelt", "seat belt", "restraint"],
}

SEVERITY_BY_COST = [
    (50000, "minor"),
    (200000, "moderate"),
    (600000, "severe"),
]

ACCIDENT_TYPES = {
    "rear_end": ["front_bumper", "hood", "grille", "headlight", "radiator", "airbag"],
    "rear_ended_by": ["rear_bumper", "taillight", "trunk", "rear_door", "quarter_panel"],
    "side": ["front_door", "rear_door", "fender", "quarter_panel", "side_mirror", "wheel"],
    "frontal": ["front_bumper", "hood", "grille", "headlight", "windshield", "radiator", "engine", "airbag", "suspension"],
    "rollover": ["roof", "windshield", "front_door", "rear_door", "wheel", "suspension"],
    "theft": [],
    "fire": ["engine", "hood", "front_bumper", "wiring"],
    "vandalism": ["windshield", "side_mirror", "front_door", "rear_door", "hood"],
}


@app.post("/detect-damage")
def detect_damage(req: DamageDetectionRequest):
    text = (req.description or "").lower()
    detected: dict[str, float] = {}

    # Keyword matching over the description
    for component, keywords in COMPONENT_KEYWORDS.items():
        score = sum(0.35 for kw in keywords if kw in text)
        if score > 0:
            detected[component] = min(score, 0.95)

    # Infer from accident type when provided or guessable
    accident_type = (req.accident_type or "").lower()
    if not accident_type:
        if any(k in text for k in ["rear-ended", "hit from behind", "from behind"]):
            accident_type = "rear_ended_by"
        elif any(k in text for k in ["frontal", "head-on", "head on", "front collision"]):
            accident_type = "frontal"
        elif any(k in text for k in ["side", "lane", "door", "fender"]):
            accident_type = "side"
        elif any(k in text for k in ["roll", "overturn"]):
            accident_type = "rollover"
        elif "fire" in text or "burnt" in text:
            accident_type = "fire"
    for comp in ACCIDENT_TYPES.get(accident_type, []):
        detected[comp] = max(detected.get(comp, 0), 0.7)

    # Nothing recognized — return a generic front-end estimate for low info
    if not detected and req.estimated_damage_amount > 0:
        detected = {"front_bumper": 0.4, "hood": 0.3, "headlight": 0.3}

    # Distribute the estimated repair cost across components by confidence
    total_conf = sum(detected.values()) or 1
    amount = req.estimated_damage_amount or 0
    components = []
    for comp, conf in sorted(detected.items(), key=lambda x: -x[1]):
        share = (conf / total_conf) * amount
        severity = next((s for threshold, s in SEVERITY_BY_COST if share < threshold), "total_loss")
        label = comp.replace("_", " ").title()
        components.append({
            "component": label,
            "confidence": round(conf, 2),
            "estimated_repair_cost": round(share, 0),
            "severity": severity,
            "aiDetected": True,
        })

    return {
        "claim_id": req.claim_id,
        "accident_type": accident_type or "unknown",
        "damage_detected": len(components) > 0,
        "components": components,
        "note": (
            "AI-generated damage findings. These are prototype heuristic detections "
            "and must be verified, corrected, or rejected by a qualified vehicle assessor."
        ),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
