import json
import os
import re
import string
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.decomposition import LatentDirichletAllocation
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

try:
    import arxiv
except Exception:  # pragma: no cover
    arxiv = None

try:
    import nltk
    from nltk.corpus import stopwords
    from nltk.tokenize import word_tokenize
except Exception:  # pragma: no cover
    nltk = None
    stopwords = None
    word_tokenize = None

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data.json"
MODEL_OUTPUT_PATH = ROOT / "model_output.json"
SUMMARY_PATH = ROOT / "model_summary.json"


def ensure_nltk_resources():
    if nltk is None or stopwords is None or word_tokenize is None:
        return
    try:
        nltk.data.find("tokenizers/punkt")
    except LookupError:
        nltk.download("punkt", quiet=True)
    try:
        nltk.data.find("corpora/stopwords")
    except LookupError:
        nltk.download("stopwords", quiet=True)


def clean_text(text):
    if not isinstance(text, str):
        return ""
    text = text.lower()
    text = text.translate(str.maketrans("", "", string.punctuation))
    text = re.sub(r"\d+", "", text)
    if nltk is None or stopwords is None or word_tokenize is None:
        tokens = text.split()
    else:
        tokens = word_tokenize(text)
        stop_words = set(stopwords.words("english"))
        tokens = [word for word in tokens if word not in stop_words and len(word) > 2]
    return " ".join(tokens)


def fetch_arxiv_data(query="cat:cs.AI OR cat:cs.LG OR cat:cs.CV OR cat:cs.CL", max_results=200):
    if arxiv is None:
        raise RuntimeError("arxiv package is not available")

    client = arxiv.Client()
    search = arxiv.Search(query=query, max_results=max_results, sort_by=arxiv.SortCriterion.SubmittedDate)
    rows = []
    for result in client.results(search):
        rows.append({
            "title": result.title,
            "abstract": result.summary,
            "authors": ", ".join([author.name for author in result.authors]),
            "published_year": getattr(result.published, "year", None),
            "categories": ", ".join(result.categories),
        })
    return pd.DataFrame(rows)


def load_or_create_dataframe():
    if arxiv is not None:
        try:
            df = fetch_arxiv_data(max_results=220)
            if not df.empty:
                return df
        except Exception as exc:
            print(f"ArXiv fetch failed: {exc}")

    if DATA_PATH.exists():
        try:
            legacy = pd.read_json(DATA_PATH)
            if not legacy.empty:
                legacy = legacy.copy()
                legacy["abstract"] = legacy.get("abstract")
                if "abstract" not in legacy.columns:
                    legacy["abstract"] = ""
                legacy["summary"] = legacy.get("summary")
                legacy["authors"] = legacy.get("authors")
                if "authors" not in legacy.columns:
                    legacy["authors"] = legacy.get("author")
                if "published_year" not in legacy.columns:
                    legacy["published_year"] = legacy.get("year")
                if "categories" not in legacy.columns:
                    legacy["categories"] = legacy.get("category")
                legacy["title"] = legacy.get("title", "")
                legacy["abstract"] = legacy["abstract"].fillna("")
                legacy["abstract"] = legacy["abstract"].apply(lambda value: value if isinstance(value, str) and value.strip() else "")
                legacy.loc[legacy["abstract"].str.strip() == "", "abstract"] = legacy.loc[legacy["abstract"].str.strip() == "", :].apply(
                    lambda row: f"{row.get('title', '')} explores {row.get('category', '')} with focus on {', '.join(row.get('keywords', []) if isinstance(row.get('keywords'), list) else [])}", axis=1
                )
                legacy["authors"] = legacy["authors"].fillna("Unknown Author")
                legacy["published_year"] = pd.to_numeric(legacy["published_year"], errors="coerce").fillna(2024).astype(int)
                legacy["categories"] = legacy["categories"].fillna("cs.AI")
                return legacy
        except Exception:
            pass

    fallback_rows = []
    for index in range(80):
        fallback_rows.append({
            "title": f"Paper {index + 1} from fallback model",
            "abstract": "research trend prediction and topic analysis for ai paper intelligence", 
            "authors": "Fallback Author",
            "published_year": 2018 + (index % 7),
            "categories": "cs.AI",
        })
    return pd.DataFrame(fallback_rows)


def build_model_output(df):
    ensure_nltk_resources()
    frame = df.copy()
    frame["abstract"] = frame.get("abstract", "")
    if not isinstance(frame["abstract"], pd.Series):
        frame["abstract"] = ""
    frame["abstract"] = frame["abstract"].fillna("")
    frame["authors"] = frame.get("authors", frame.get("author", "Unknown Author"))
    if not isinstance(frame["authors"], pd.Series):
        frame["authors"] = "Unknown Author"
    frame["authors"] = frame["authors"].fillna("Unknown Author")
    frame["published_year"] = pd.to_numeric(frame.get("published_year", frame.get("year", 2024)), errors="coerce").fillna(2024).astype(int)
    frame["categories"] = frame.get("categories", frame.get("category", "cs.AI"))
    frame["categories"] = frame["categories"].fillna("cs.AI")
    frame["cleaned_abstract"] = frame["abstract"].apply(clean_text)
    valid = frame[frame["cleaned_abstract"].str.strip() != ""].copy()

    if valid.empty:
        return {"papers": []}

    tfidf_vectorizer = TfidfVectorizer(max_features=3000, min_df=2, max_df=0.9)
    tfidf_matrix = tfidf_vectorizer.fit_transform(valid["cleaned_abstract"])
    similarity_matrix = cosine_similarity(tfidf_matrix)

    count_vectorizer = CountVectorizer(max_features=2500, min_df=2, max_df=0.9)
    count_matrix = count_vectorizer.fit_transform(valid["cleaned_abstract"])
    n_topics = min(6, max(3, len(valid) // 30))
    lda_model = LatentDirichletAllocation(n_components=n_topics, random_state=42, max_iter=12)
    lda_output = lda_model.fit_transform(count_matrix)

    feature_names = count_vectorizer.get_feature_names_out()
    topic_keywords = []
    for topic_idx, topic in enumerate(lda_model.components_):
        words = [feature_names[i] for i in topic.argsort()[:-6 - 1:-1]]
        topic_keywords.append(words)

    valid["dominant_topic"] = lda_output.argmax(axis=1)
    valid["topic_keywords"] = [
        ", ".join(topic_keywords[int(topic)]) for topic in valid["dominant_topic"]
    ]

    papers_output = []
    for idx, row in valid.reset_index().iterrows():
        paper_index = int(row["index"])
        similarity_scores = similarity_matrix[idx]
        top_indices = similarity_scores.argsort()[-6:-1][::-1]
        recommendations = []
        for rec_idx in top_indices:
            rec_row = valid.iloc[rec_idx]
            if rec_idx == idx:
                continue
            recommendations.append({
                "title": str(rec_row.get("title", "")),
                "score": round(float(similarity_scores[rec_idx]), 4),
            })

        category = str(row.get("categories", "cs.AI") or "cs.AI")
        title = str(row.get("title", ""))
        author = str(row.get("authors", "Unknown Author") or "Unknown Author")
        year = int(row.get("published_year") or 2024)
        keywords = []
        for alt in [category, row.get("topic_keywords", "")]:
            if alt:
                keywords.extend([chunk.strip() for chunk in str(alt).split(",") if chunk.strip()])
        keywords = list(dict.fromkeys(keywords))[:6]

        papers_output.append({
            "id": int(idx + 1),
            "title": title,
            "author": author,
            "year": year,
            "category": category,
            "keywords": keywords,
            "summary": str(row.get("abstract", ""))[:280],
            "topic": f"Topic {int(row['dominant_topic']) + 1}",
            "recommendations": recommendations,
            "trend_signal": round(float(np.mean(similarity_scores[1:])) if len(similarity_scores) > 1 else 0.0, 4),
        })

    papers_output.sort(key=lambda item: item["year"], reverse=True)
    year_counts = valid["published_year"].dropna().astype(int).value_counts().sort_index()
    years = list(year_counts.index.astype(int))
    counts = [int(value) for value in year_counts.values]
    growth = round((counts[-1] - counts[0]) / max(counts[0], 1) * 100, 1) if len(counts) > 1 else 0.0

    summary = {
        "source": "arxiv" if arxiv is not None else "fallback",
        "papers_count": len(papers_output),
        "topics": topic_keywords,
        "trend_history": {str(year): int(count) for year, count in zip(years, counts)},
        "growth_estimate": growth,
    }

    return {"papers": papers_output, "summary": summary}


def save_outputs(payload):
    with MODEL_OUTPUT_PATH.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)
    with SUMMARY_PATH.open("w", encoding="utf-8") as handle:
        json.dump(payload.get("summary", {}), handle, indent=2)

    papers_only = payload.get("papers", [])
    with DATA_PATH.open("w", encoding="utf-8") as handle:
        json.dump(papers_only, handle, indent=2)


if __name__ == "__main__":
    df = load_or_create_dataframe()
    payload = build_model_output(df)
    save_outputs(payload)
    print(f"Saved {len(payload.get('papers', []))} papers to {MODEL_OUTPUT_PATH}")
