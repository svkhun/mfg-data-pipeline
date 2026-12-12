"""Leave the bundled demonstration artifacts intact when retraining."""
import os
from pathlib import Path

BUNDLED = Path(__file__).parent / "models"


def training_dir():
    return Path(os.getenv("MFG_MODELS_DIR", BUNDLED / "trained"))


def active_models_dir():
    trained = training_dir()
    return trained if (trained / "model_metadata.json").is_file() else BUNDLED
