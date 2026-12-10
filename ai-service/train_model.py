"""
Train a fraud-risk detection model on simulated insurance claim data.
Run once: python train_model.py
Saves model and metadata to ./model/
"""
import os
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, confusion_matrix
)
import joblib

os.makedirs("model", exist_ok=True)
np.random.seed(42)
N = 2000

# Simulate realistic insurance claim features
previous_claims = np.random.poisson(0.8, N).clip(0, 10)
policy_age_months = np.random.exponential(18, N).clip(0, 60).astype(int)
vehicle_market_value = np.random.uniform(200000, 3000000, N)
estimated_damage_amount = np.random.uniform(5000, 500000, N)
damage_ratio = (estimated_damage_amount / vehicle_market_value).clip(0, 1)
document_count = np.random.randint(0, 8, N)
has_police_report = np.random.binomial(1, 0.75, N)
has_third_party = np.random.binomial(1, 0.4, N)
assessment_count = np.random.randint(0, 3, N)
vehicle_age = np.random.randint(0, 20, N)

# Synthetic fraud label (ground truth — simulated, not AI-generated)
fraud_score = (
    0.30 * (previous_claims >= 3).astype(float)
    + 0.25 * (damage_ratio > 0.75).astype(float)
    + 0.20 * (document_count < 2).astype(float)
    + 0.15 * (1 - has_police_report)
    + 0.10 * (policy_age_months < 2).astype(float)
)
noise = np.random.normal(0, 0.05, N)
is_suspicious = ((fraud_score + noise) > 0.4).astype(int)

X = pd.DataFrame({
    "previous_claims_count": previous_claims,
    "policy_age_months": policy_age_months,
    "estimated_damage_amount": estimated_damage_amount,
    "vehicle_market_value": vehicle_market_value,
    "damage_ratio": damage_ratio,
    "document_count": document_count,
    "has_police_report": has_police_report,
    "has_third_party": has_third_party,
    "assessment_count": assessment_count,
    "vehicle_age": vehicle_age,
})
y = is_suspicious

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

model = RandomForestClassifier(n_estimators=100, max_depth=8, random_state=42, class_weight="balanced")
model.fit(X_train, y_train)

y_pred = model.predict(X_test)
y_prob = model.predict_proba(X_test)[:, 1]

metrics = {
    "model_name": "RandomForestClassifier",
    "model_version": "1.0.0",
    "features": list(X.columns),
    "train_samples": int(len(X_train)),
    "test_samples": int(len(X_test)),
    "accuracy": float(accuracy_score(y_test, y_pred)),
    "precision": float(precision_score(y_test, y_pred)),
    "recall": float(recall_score(y_test, y_pred)),
    "f1_score": float(f1_score(y_test, y_pred)),
    "roc_auc": float(roc_auc_score(y_test, y_prob)),
    "confusion_matrix": confusion_matrix(y_test, y_pred).tolist(),
    "note": "Trained on simulated data for academic prototype. Results are not evidence of real-world fraud detection performance."
}

joblib.dump(model, "model/fraud_model.pkl")
joblib.dump(X_train, "model/X_train_sample.pkl")

with open("model/metrics.json", "w") as f:
    json.dump(metrics, f, indent=2)

print("Model training complete.")
for k, v in metrics.items():
    if k not in ("confusion_matrix", "features", "note"):
        print(f"  {k}: {v}")
print(f"  Confusion matrix: {metrics['confusion_matrix']}")
print("Files saved: model/fraud_model.pkl, model/metrics.json")
