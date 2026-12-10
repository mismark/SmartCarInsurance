"""
Production startup script for SmartCar Insure AI Service.
Automatically trains the model if no saved model is found (cold start on Render).
Then starts uvicorn.
"""
import os
import sys
import subprocess

MODEL_PATH = os.path.join("model", "fraud_model.pkl")

def ensure_model():
    if not os.path.exists(MODEL_PATH):
        print("[startup] No trained model found — training now (cold start)...")
        result = subprocess.run([sys.executable, "train_model.py"], capture_output=True, text=True)
        print(result.stdout)
        if result.returncode != 0:
            print("[startup] WARNING: Model training failed:", result.stderr)
            print("[startup] Rule-based fallback will be used instead.")
    else:
        print(f"[startup] Found existing model at {MODEL_PATH}")

if __name__ == "__main__":
    os.makedirs("model", exist_ok=True)
    ensure_model()
    port = int(os.environ.get("PORT", 8000))
    print(f"[startup] Starting uvicorn on 0.0.0.0:{port}")
    os.execvp("uvicorn", ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", str(port)])
