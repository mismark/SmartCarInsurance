# SmartCar Insure AI Service

Fraud-risk analysis microservice using FastAPI + scikit-learn + SHAP.

## Setup

```bash
pip install -r requirements.txt

# Optional: train the model on simulated data first
python train_model.py

# Start the service
python app.py
# or
uvicorn app:app --host 0.0.0.0 --port 8000 --reload
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /health | Service health check |
| POST | /analyze | Analyze a claim for fraud risk |
| GET | /model/performance | Model evaluation metrics |
| GET | /docs | Interactive Swagger UI |

## Notes

- If no trained model is found, a rule-based fallback scorer is used automatically.
- Trained on **simulated data** — results are for academic demonstration only.
- SHAP explanations provided when scikit-learn model is loaded.
- AI risk scores are decision-support indicators only. Human officers make all final decisions.
