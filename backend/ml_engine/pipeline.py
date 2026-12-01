"""
End-to-end Scikit-Learn Training & Evaluation Pipeline for CPMS ML Capstone.
Trains:
  1. Category & Department Multi-Class Classifier (Benchmarked across 4 NLP models)
  2. Priority / Urgency Predictor (TF-IDF + Scaled UrgencySignalExtractor FeatureUnion)
  3. Resolution Time (Hours) Regression Model (GradientBoosting / RandomForest / Ridge)
  4. Unsupervised K-Means Hotspot Topic Clustering
"""
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer
from sklearn.decomposition import TruncatedSVD
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    root_mean_squared_error,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import LinearSVC

from .data.campus_corpus import CURATED_COMPLAINTS
from .features import UrgencySignalExtractor

ARTIFACTS_DIR = Path(__file__).resolve().parent / 'artifacts'
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

CATEGORY_MODEL_PATH = ARTIFACTS_DIR / 'category_model.joblib'
PRIORITY_MODEL_PATH = ARTIFACTS_DIR / 'priority_model.joblib'
REGRESSOR_MODEL_PATH = ARTIFACTS_DIR / 'regressor_model.joblib'
METADATA_PATH = ARTIFACTS_DIR / 'ml_metadata.json'


def _load_combined_dataframe() -> tuple[pd.DataFrame, int, int]:
    """Combine curated baseline corpus with real complaints from the Django DB."""
    rows = [
        {
            'text': f"{title}. {desc}",
            'title': title,
            'description': desc,
            'target_label': f"{dept} :: {cat}",
            'category': cat,
            'department': dept,
            'priority': prio,
            'resolution_hours': float(hours),
            'escalated': int(esc),
            'source': 'curated_corpus',
        }
        for (title, desc, cat, dept, prio, hours, esc) in CURATED_COMPLAINTS
    ]
    curated_count = len(rows)
    db_count = 0

    try:
        from complaints.models import Complaint
        qs = Complaint.objects.select_related('category', 'category__department', 'assigned_department').all()
        for c in qs:
            dept_name = (
                c.assigned_department.name
                if c.assigned_department
                else (c.category.department.name if c.category and c.category.department else None)
            )
            cat_name = c.category.name if c.category else None
            if not dept_name or not cat_name:
                continue
            target_label = f"{dept_name} :: {cat_name}"
            if c.resolved_at and c.created_at:
                res_hours = max(1.0, (c.resolved_at - c.created_at).total_seconds() / 3600.0)
            else:
                default_hours = {'critical': 8.0, 'high': 20.0, 'medium': 40.0, 'low': 64.0}.get(c.priority, 36.0)
                res_hours = default_hours
            rows.append({
                'text': f"{c.title}. {c.description}",
                'title': c.title,
                'description': c.description,
                'target_label': target_label,
                'category': cat_name,
                'department': dept_name,
                'priority': c.priority,
                'resolution_hours': float(round(res_hours, 2)),
                'escalated': 1 if c.status == 'escalated' else 0,
                'source': 'live_database',
            })
            db_count += 1
    except Exception:
        pass

    df = pd.DataFrame(rows)
    counts = df['target_label'].value_counts()
    valid_labels = counts[counts >= 5].index
    df = df[df['target_label'].isin(valid_labels)].reset_index(drop=True)
    return df, curated_count, db_count


def _extract_top_keywords_per_class(pipeline: Pipeline, max_terms: int = 6) -> dict:
    """Extract top predictive TF-IDF n-grams per class for XAI dashboard."""
    tfidf: TfidfVectorizer = pipeline.named_steps['tfidf']
    clf = pipeline.named_steps['clf']
    feature_names = np.array(tfidf.get_feature_names_out())

    coefs = None
    classes = getattr(clf, 'classes_', [])
    if hasattr(clf, 'coef_'):
        coefs = clf.coef_
    elif hasattr(clf, 'calibrated_classifiers_'):
        fold_coefs = [
            cc.estimator.coef_
            for cc in clf.calibrated_classifiers_
            if hasattr(cc.estimator, 'coef_')
        ]
        if fold_coefs:
            coefs = np.mean(fold_coefs, axis=0)

    if coefs is None or len(classes) == 0:
        return {}

    top_features = {}
    for idx, label in enumerate(classes):
        row = coefs[idx] if coefs.shape[0] > 1 else coefs[0]
        top_idx = np.argsort(row)[-max_terms:][::-1]
        top_features[str(label)] = [
            {'term': str(feature_names[i]), 'weight': round(float(row[i]), 3)}
            for i in top_idx
            if row[i] > 0
        ]
    return top_features


def train_all_models() -> dict:
    """Train, benchmark, evaluate, and persist all ML pipelines and metadata."""
    df, curated_count, db_count = _load_combined_dataframe()

    X_text = df['text'].values
    y_cat = df['target_label'].values
    y_prio = df['priority'].values

    X_train_t, X_test_t, y_cat_train, y_cat_test, y_prio_train, y_prio_test, idx_train, idx_test = train_test_split(
        X_text,
        y_cat,
        y_prio,
        np.arange(len(df)),
        test_size=0.2,
        random_state=42,
        stratify=y_cat,
    )

    # ------------------------------------------------------------------
    # 1. Category & Department Multi-Class Benchmark
    # ------------------------------------------------------------------
    def _build_cat_candidate(name: str) -> Pipeline:
        if name == 'LinearSVC (Calibrated)':
            return Pipeline([
                ('tfidf', TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words='english', min_df=1, max_features=8000)),
                ('clf', CalibratedClassifierCV(LinearSVC(C=1.5, class_weight='balanced', random_state=42), cv=3, method='sigmoid')),
            ])
        if name == 'Logistic Regression':
            return Pipeline([
                ('tfidf', TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words='english', min_df=1, max_features=8000)),
                ('clf', LogisticRegression(C=5.0, max_iter=1000, class_weight='balanced', random_state=42)),
            ])
        if name == 'Complement Naive Bayes':
            return Pipeline([
                ('tfidf', TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words='english', min_df=1, max_features=8000)),
                ('clf', ComplementNB(alpha=0.25)),
            ])
        return Pipeline([
            ('tfidf', TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words='english', min_df=1, max_features=3000)),
            ('clf', RandomForestClassifier(n_estimators=200, class_weight='balanced', random_state=42, n_jobs=1)),
        ])

    cat_model_names = [
        'LinearSVC (Calibrated)',
        'Logistic Regression',
        'Complement Naive Bayes',
        'Random Forest',
    ]

    cv = StratifiedKFold(n_splits=4, shuffle=True, random_state=42)
    cat_benchmarks = []
    best_cat_name = None
    best_cat_pipe = None
    best_cat_f1 = -1.0

    for name in cat_model_names:
        pipe = _build_cat_candidate(name)
        cv_scores = cross_val_score(pipe, X_train_t, y_cat_train, cv=cv, scoring='f1_macro')
        pipe.fit(X_train_t, y_cat_train)
        preds = pipe.predict(X_test_t)
        acc = float(accuracy_score(y_cat_test, preds))
        macro_f1 = float(f1_score(y_cat_test, preds, average='macro', zero_division=0))
        weighted_f1 = float(f1_score(y_cat_test, preds, average='weighted', zero_division=0))
        prec = float(precision_score(y_cat_test, preds, average='macro', zero_division=0))
        rec = float(recall_score(y_cat_test, preds, average='macro', zero_division=0))

        cat_benchmarks.append({
            'model': name,
            'cv_macro_f1': round(float(cv_scores.mean()), 4),
            'test_accuracy': round(acc, 4),
            'test_macro_f1': round(macro_f1, 4),
            'test_weighted_f1': round(weighted_f1, 4),
            'test_precision': round(prec, 4),
            'test_recall': round(rec, 4),
        })

        if macro_f1 > best_cat_f1:
            best_cat_f1 = macro_f1
            best_cat_name = name
            best_cat_pipe = pipe

    best_cat_preds = best_cat_pipe.predict(X_test_t)
    cat_labels = sorted(list(set(y_cat)))
    cat_cm = confusion_matrix(y_cat_test, best_cat_preds, labels=cat_labels).tolist()
    cat_report_raw = classification_report(y_cat_test, best_cat_preds, output_dict=True, zero_division=0)
    per_class_metrics = [
        {
            'label': lbl,
            'department': lbl.split(' :: ')[0],
            'category': lbl.split(' :: ')[1] if ' :: ' in lbl else lbl,
            'precision': round(float(cat_report_raw[lbl]['precision']), 3),
            'recall': round(float(cat_report_raw[lbl]['recall']), 3),
            'f1_score': round(float(cat_report_raw[lbl]['f1-score']), 3),
            'support': int(cat_report_raw[lbl]['support']),
        }
        for lbl in cat_labels
        if lbl in cat_report_raw
    ]
    top_keywords = _extract_top_keywords_per_class(best_cat_pipe, max_terms=6)

    prod_cat_pipe = _build_cat_candidate(best_cat_name)
    prod_cat_pipe.fit(X_text, y_cat)
    joblib.dump(prod_cat_pipe, CATEGORY_MODEL_PATH)

    # ------------------------------------------------------------------
    # 2. Priority / Urgency Classifier (TF-IDF + Scaled Signals)
    # ------------------------------------------------------------------
    def _make_prio_features():
        return FeatureUnion([
            ('tfidf', TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, stop_words='english', max_features=5000)),
            ('urgency_signals', Pipeline([
                ('extract', UrgencySignalExtractor()),
                ('scale', StandardScaler()),
            ])),
        ])

    def _build_prio_candidate(name: str) -> Pipeline:
        if name == 'Logistic Regression + Signals':
            return Pipeline([
                ('features', _make_prio_features()),
                ('clf', LogisticRegression(C=2.0, max_iter=1000, class_weight='balanced', random_state=42)),
            ])
        if name == 'LinearSVC (Calibrated) + Signals':
            return Pipeline([
                ('features', _make_prio_features()),
                ('clf', CalibratedClassifierCV(LinearSVC(C=1.0, class_weight='balanced', random_state=42), cv=3)),
            ])
        if name == 'Gradient Boosting + Signals':
            return Pipeline([
                ('features', _make_prio_features()),
                ('clf', GradientBoostingClassifier(n_estimators=140, max_depth=3, learning_rate=0.08, random_state=42)),
            ])
        return Pipeline([
            ('features', _make_prio_features()),
            ('clf', RandomForestClassifier(n_estimators=200, class_weight='balanced', random_state=42, n_jobs=1)),
        ])

    prio_model_names = [
        'Logistic Regression + Signals',
        'LinearSVC (Calibrated) + Signals',
        'Gradient Boosting + Signals',
        'Random Forest + Signals',
    ]

    prio_benchmarks = []
    best_prio_name = None
    best_prio_pipe = None
    best_prio_f1 = -1.0

    for name in prio_model_names:
        pipe = _build_prio_candidate(name)
        pipe.fit(X_train_t, y_prio_train)
        preds = pipe.predict(X_test_t)
        acc = float(accuracy_score(y_prio_test, preds))
        macro_f1 = float(f1_score(y_prio_test, preds, average='macro', zero_division=0))
        prio_benchmarks.append({
            'model': name,
            'test_accuracy': round(acc, 4),
            'test_macro_f1': round(macro_f1, 4),
        })
        if macro_f1 > best_prio_f1:
            best_prio_f1 = macro_f1
            best_prio_name = name
            best_prio_pipe = pipe

    best_prio_preds = best_prio_pipe.predict(X_test_t)
    prio_labels = ['low', 'medium', 'high', 'critical']
    prio_cm = confusion_matrix(y_prio_test, best_prio_preds, labels=prio_labels).tolist()

    prod_prio_pipe = _build_prio_candidate(best_prio_name)
    prod_prio_pipe.fit(X_text, y_prio)
    joblib.dump(prod_prio_pipe, PRIORITY_MODEL_PATH)

    # ------------------------------------------------------------------
    # 3. Resolution Time (SLA Hours) Regression Model
    # ------------------------------------------------------------------
    reg_df = df[['text', 'department', 'category', 'priority']]
    y_reg = df['resolution_hours'].values
    reg_train = reg_df.iloc[idx_train]
    reg_test = reg_df.iloc[idx_test]
    y_reg_train = y_reg[idx_train]
    y_reg_test = y_reg[idx_test]

    def _make_reg_preproc():
        return ColumnTransformer([
            ('text_svd', Pipeline([
                ('tfidf', TfidfVectorizer(ngram_range=(1, 2), stop_words='english', max_features=2500)),
                ('svd', TruncatedSVD(n_components=18, random_state=42)),
            ]), 'text'),
            ('signals', Pipeline([
                ('extract', UrgencySignalExtractor()),
                ('scale', StandardScaler()),
            ]), 'text'),
            ('cats', OneHotEncoder(handle_unknown='ignore'), ['department', 'category', 'priority']),
        ])

    def _build_reg_candidate(name: str) -> Pipeline:
        if name == 'Gradient Boosting Regressor':
            return Pipeline([
                ('pre', _make_reg_preproc()),
                ('reg', GradientBoostingRegressor(n_estimators=150, max_depth=3, learning_rate=0.07, random_state=42)),
            ])
        if name == 'Random Forest Regressor':
            return Pipeline([
                ('pre', _make_reg_preproc()),
                ('reg', RandomForestRegressor(n_estimators=180, random_state=42, n_jobs=1)),
            ])
        return Pipeline([
            ('pre', _make_reg_preproc()),
            ('reg', Ridge(alpha=2.0)),
        ])

    reg_model_names = [
        'Gradient Boosting Regressor',
        'Random Forest Regressor',
        'Ridge Regressor',
    ]

    reg_benchmarks = []
    best_reg_name = None
    best_reg_mae = float('inf')

    for name in reg_model_names:
        pipe = _build_reg_candidate(name)
        pipe.fit(reg_train, y_reg_train)
        preds = np.clip(pipe.predict(reg_test), 1.0, 240.0)
        mae = float(mean_absolute_error(y_reg_test, preds))
        rmse = float(root_mean_squared_error(y_reg_test, preds))
        r2 = float(r2_score(y_reg_test, preds))
        reg_benchmarks.append({
            'model': name,
            'mae_hours': round(mae, 2),
            'rmse_hours': round(rmse, 2),
            'r2_score': round(r2, 4),
        })
        if mae < best_reg_mae:
            best_reg_mae = mae
            best_reg_name = name

    prod_reg_pipe = _build_reg_candidate(best_reg_name)
    prod_reg_pipe.fit(reg_df, y_reg)
    joblib.dump(prod_reg_pipe, REGRESSOR_MODEL_PATH)

    # ------------------------------------------------------------------
    # 4. Unsupervised Topic Clustering (K-Means) on Campus Issues
    # ------------------------------------------------------------------
    cluster_vec = TfidfVectorizer(ngram_range=(1, 2), stop_words='english', max_features=2000)
    X_cluster = cluster_vec.fit_transform(X_text)
    n_clusters = min(6, max(2, len(df) // 25))
    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    cluster_ids = kmeans.fit_predict(X_cluster)
    terms = np.array(cluster_vec.get_feature_names_out())
    order_centroids = kmeans.cluster_centers_.argsort()[:, ::-1]

    topic_clusters = []
    for cid in range(n_clusters):
        mask = cluster_ids == cid
        top_terms = [str(terms[ind]) for ind in order_centroids[cid, :6]]
        top_depts = df.loc[mask, 'department'].value_counts().head(2).to_dict()
        esc_rate = float(df.loc[mask, 'escalated'].mean()) if mask.any() else 0.0
        topic_clusters.append({
            'cluster_id': cid + 1,
            'size': int(mask.sum()),
            'keywords': top_terms,
            'top_departments': [{'name': k, 'count': int(v)} for k, v in top_depts.items()],
            'escalation_rate': round(esc_rate, 3),
        })

    dept_labels = sorted(list(set(df['department'].values)))
    y_dept_test = [lbl.split(' :: ')[0] for lbl in y_cat_test]
    y_dept_pred = [lbl.split(' :: ')[0] for lbl in best_cat_preds]
    dept_cm = confusion_matrix(y_dept_test, y_dept_pred, labels=dept_labels).tolist()
    dept_acc = float(accuracy_score(y_dept_test, y_dept_pred))
    dept_f1 = float(f1_score(y_dept_test, y_dept_pred, average='macro', zero_division=0))

    best_cat_bench = next(b for b in cat_benchmarks if b['model'] == best_cat_name)
    best_prio_bench = next(b for b in prio_benchmarks if b['model'] == best_prio_name)
    best_reg_bench = next(b for b in reg_benchmarks if b['model'] == best_reg_name)

    metadata = {
        'trained_at': datetime.now(timezone.utc).isoformat(),
        'dataset': {
            'total_samples': int(len(df)),
            'curated_samples': int(curated_count),
            'live_db_samples': int(db_count),
            'train_samples': int(len(X_train_t)),
            'test_samples': int(len(X_test_t)),
            'num_categories': int(len(cat_labels)),
            'num_departments': int(len(dept_labels)),
        },
        'category_classifier': {
            'selected_model': best_cat_name,
            'metrics': best_cat_bench,
            'department_accuracy': round(dept_acc, 4),
            'department_macro_f1': round(dept_f1, 4),
            'benchmarks': cat_benchmarks,
            'per_class_metrics': per_class_metrics,
            'department_labels': dept_labels,
            'department_confusion_matrix': dept_cm,
            'category_labels': cat_labels,
            'category_confusion_matrix': cat_cm,
            'top_keywords_per_class': top_keywords,
        },
        'priority_classifier': {
            'selected_model': best_prio_name,
            'metrics': best_prio_bench,
            'benchmarks': prio_benchmarks,
            'labels': prio_labels,
            'confusion_matrix': prio_cm,
        },
        'resolution_regressor': {
            'selected_model': best_reg_name,
            'metrics': best_reg_bench,
            'benchmarks': reg_benchmarks,
        },
        'topic_clusters': topic_clusters,
    }

    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding='utf-8')
    return metadata
