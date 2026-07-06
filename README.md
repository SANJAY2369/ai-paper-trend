# AI Trend Papers

Run the training script to generate a model-driven paper dataset and refresh the dashboard data:

```bash
python train_model.py
```

The script will:
- collect or fall back to paper metadata
- preprocess text
- build TF-IDF + cosine similarity outputs
- generate topic-based keywords
- write a refreshed data.json for the app
