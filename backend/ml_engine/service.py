"""
Thread-safe ML Inference, Similarity Retrieval, and Insights Service.
"""
import json
import threading
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity

from .features import compute_sentiment_and_urgency
from .pipeline import (
    CATEGORY_MODEL_PATH,
    METADATA_PATH,
    PRIORITY_MODEL_PATH,
    REGRESSOR_MODEL_PATH,
    train_all_models,
)

_LOCK = threading.Lock()
_CACHE: dict = {
    'cat_model': None,
    'prio_model': None,
    'reg_model': None,
    'metadata': None,
}


def ensure_models_loaded(force_reload: bool = False) -> dict:
    """Load persisted scikit-learn artifacts, training automatically if absent."""
    with _LOCK:
        artifacts_missing = not (
            CATEGORY_MODEL_PATH.exists()
            and PRIORITY_MODEL_PATH.exists()
            and REGRESSOR_MODEL_PATH.exists()
            and METADATA_PATH.exists()
        )
        if artifacts_missing:
            metadata = train_all_models()
            _CACHE['metadata'] = metadata
            force_reload = True

        if force_reload or _CACHE['cat_model'] is None:
            _CACHE['cat_model'] = joblib.load(CATEGORY_MODEL_PATH)
            _CACHE['prio_model'] = joblib.load(PRIORITY_MODEL_PATH)
            _CACHE['reg_model'] = joblib.load(REGRESSOR_MODEL_PATH)
            _CACHE['metadata'] = json.loads(METADATA_PATH.read_text(encoding='utf-8'))

        return _CACHE


def retrain_models() -> dict:
    """Retrain all ML models incorporating the latest database complaints."""
    from django.core.cache import cache as django_cache
    with _LOCK:
        metadata = train_all_models()
        _CACHE['cat_model'] = joblib.load(CATEGORY_MODEL_PATH)
        _CACHE['prio_model'] = joblib.load(PRIORITY_MODEL_PATH)
        _CACHE['reg_model'] = joblib.load(REGRESSOR_MODEL_PATH)
        _CACHE['metadata'] = metadata
        django_cache.delete('ml:public_summary:v1')
        return metadata


def _resolve_db_category_map() -> dict:
    """Map 'Department :: Category' -> (category_id, category_name, department_name, sla_days)."""
    mapping = {}
    try:
        from complaints.models import Category
        for cat in Category.objects.select_related('department').filter(active=True):
            key = f"{cat.department.name} :: {cat.name}"
            mapping[key] = {
                'category_id': cat.id,
                'category_name': cat.name,
                'department_name': cat.department.name,
                'sla_days': cat.department.SLA_days,
            }
    except Exception:
        pass
    return mapping


def _extract_local_xai_terms(cat_model, text: str, predicted_label: str, signals: dict) -> list[dict]:
    """Explain which words/n-grams in this specific text drove the ML prediction."""
    xai = []
    seen = set()

    try:
        tfidf = cat_model.named_steps['tfidf']
        clf = cat_model.named_steps['clf']
        vec = tfidf.transform([text])
        feature_names = tfidf.get_feature_names_out()
        classes = list(getattr(clf, 'classes_', []))

        if predicted_label in classes:
            c_idx = classes.index(predicted_label)
            coefs = None
            if hasattr(clf, 'coef_'):
                coefs = clf.coef_[c_idx]
            elif hasattr(clf, 'calibrated_classifiers_'):
                fold_coefs = [
                    cc.estimator.coef_[c_idx]
                    for cc in clf.calibrated_classifiers_
                    if hasattr(cc.estimator, 'coef_')
                ]
                if fold_coefs:
                    coefs = np.mean(fold_coefs, axis=0)

            if coefs is not None:
                indices = vec.nonzero()[1]
                scored = []
                for idx in indices:
                    term = str(feature_names[idx])
                    impact = float(vec[0, idx] * coefs[idx])
                    if impact > 0:
                        scored.append((term, impact))
                scored.sort(key=lambda x: x[1], reverse=True)
                for term, impact in scored[:5]:
                    seen.add(term.lower())
                    xai.append({
                        'term': term,
                        'impact': round(impact, 3),
                        'reason': 'Topic keyword',
                    })
    except Exception:
        pass

    for term in signals.get('matched_urgency_terms', []):
        if term.lower() not in seen and len(xai) < 8:
            seen.add(term.lower())
            xai.append({
                'term': term,
                'impact': 0.5,
                'reason': 'Urgency signal',
            })

    return xai[:6]


def _find_similar_complaints(
    text: str,
    cat_model,
    user=None,
    exclude_complaint_id: Optional[int] = None,
    limit: int = 3,
) -> list[dict]:
    """Find top similar complaints within the user's authorized scope."""
    if not user or not getattr(user, 'is_authenticated', False):
        return []

    try:
        from complaints.views import get_complaint_queryset
        qs = get_complaint_queryset(user)
        if exclude_complaint_id:
            qs = qs.exclude(pk=exclude_complaint_id)

        candidates = list(qs.order_by('-created_at')[:150])
        if not candidates:
            return []

        tfidf = cat_model.named_steps['tfidf']
        cand_texts = [f"{c.title}. {c.description}" for c in candidates]
        query_vec = tfidf.transform([text])
        cand_vecs = tfidf.transform(cand_texts)
        sims = cosine_similarity(query_vec, cand_vecs).flatten()

        top_indices = np.argsort(sims)[::-1]
        results = []
        for idx in top_indices:
            score = float(sims[idx])
            if score < 0.18:
                continue
            c = candidates[int(idx)]
            results.append({
                'id': c.id,
                'complaint_id': c.complaint_id,
                'title': c.title,
                'status': c.status,
                'priority': c.priority,
                'category_name': c.category.name if c.category else '',
                'department_name': c.assigned_department.name if c.assigned_department else '',
                'similarity': round(score, 3),
            })
            if len(results) >= limit:
                break
        return results
    except Exception:
        return []


def predict_complaint(
    title: str,
    description: str,
    category_id: Optional[int] = None,
    priority: Optional[str] = None,
    user=None,
    exclude_complaint_id: Optional[int] = None,
) -> dict:
    """Run full ML inference pipeline on complaint text."""
    cache = ensure_models_loaded()
    cat_model = cache['cat_model']
    prio_model = cache['prio_model']
    reg_model = cache['reg_model']

    text = f"{(title or '').strip()}. {(description or '').strip()}".strip('. ')
    if not text:
        return {}

    signals = compute_sentiment_and_urgency(text)
    db_cat_map = _resolve_db_category_map()

    # 1. Category & Department prediction
    cat_probs = cat_model.predict_proba([text])[0]
    cat_classes = list(cat_model.classes_)
    top_cat_idx = np.argsort(cat_probs)[::-1][:3]

    top_categories = []
    for i in top_cat_idx:
        lbl = str(cat_classes[i])
        dept_part, cat_part = lbl.split(' :: ', 1) if ' :: ' in lbl else ('General Administration', lbl)
        db_info = db_cat_map.get(lbl, {})
        top_categories.append({
            'label': lbl,
            'category_id': db_info.get('category_id'),
            'category_name': db_info.get('category_name', cat_part),
            'department_name': db_info.get('department_name', dept_part),
            'sla_days': db_info.get('sla_days', 5),
            'confidence': round(float(cat_probs[i]), 4),
        })

    best_cat = top_categories[0]

    # 2. Priority prediction
    prio_probs_raw = prio_model.predict_proba([text])[0]
    prio_classes = [str(c) for c in prio_model.classes_]
    prio_prob_map = {cls: round(float(p), 4) for cls, p in zip(prio_classes, prio_probs_raw)}
    best_prio_idx = int(np.argmax(prio_probs_raw))
    pred_priority = prio_classes[best_prio_idx]
    prio_confidence = round(float(prio_probs_raw[best_prio_idx]), 4)

    # Override/boost check if extreme critical keywords are present
    effective_dept = best_cat['department_name']
    effective_cat = best_cat['category_name']
    effective_sla_days = best_cat['sla_days']

    if category_id:
        try:
            from complaints.models import Category
            cat_obj = Category.objects.select_related('department').filter(pk=category_id).first()
            if cat_obj:
                effective_cat = cat_obj.name
                effective_dept = cat_obj.department.name
                effective_sla_days = cat_obj.department.SLA_days
        except Exception:
            pass

    effective_priority = priority or pred_priority

    # 3. Resolution time regression
    reg_input = pd.DataFrame([{
        'text': text,
        'department': effective_dept,
        'category': effective_cat,
        'priority': effective_priority,
    }])
    est_hours = float(np.clip(reg_model.predict(reg_input)[0], 2.0, 240.0))
    sla_hours = float(effective_sla_days * 24)
    sla_ratio = est_hours / max(sla_hours, 1.0)
    if sla_ratio >= 0.85 or (pred_priority == 'critical' and est_hours > 24):
        sla_breach_risk = 'high'
    elif sla_ratio >= 0.55:
        sla_breach_risk = 'medium'
    else:
        sla_breach_risk = 'low'

    # 4. Escalation risk score [0, 1]
    crit_prob = prio_prob_map.get('critical', 0.0)
    high_prob = prio_prob_map.get('high', 0.0)
    negativity = max(0.0, -signals['sentiment_score'])
    esc_score = float(np.clip(
        0.55 * crit_prob + 0.25 * high_prob + 0.20 * negativity + 0.08 * min(signals['critical_hits'], 3),
        0.05,
        0.98,
    ))

    # 5. XAI keywords
    xai_keywords = _extract_local_xai_terms(cat_model, text, best_cat['label'], signals)

    # 6. Similar complaints (auth-scoped)
    similar = _find_similar_complaints(
        text,
        cat_model,
        user=user,
        exclude_complaint_id=exclude_complaint_id,
    )

    return {
        'predicted_category_id': best_cat['category_id'],
        'predicted_category_name': best_cat['category_name'],
        'predicted_department_name': best_cat['department_name'],
        'category_confidence': best_cat['confidence'],
        'top_categories': top_categories,
        'predicted_priority': pred_priority,
        'priority_confidence': prio_confidence,
        'priority_probabilities': prio_prob_map,
        'estimated_resolution_hours': round(est_hours, 1),
        'sla_days': effective_sla_days,
        'sla_breach_risk': sla_breach_risk,
        'sentiment_score': signals['sentiment_score'],
        'sentiment_label': signals['sentiment_label'],
        'escalation_risk': round(esc_score, 3),
        'xai_keywords': xai_keywords,
        'similar_complaints': similar,
    }


def get_public_summary() -> dict:
    """Safe non-PII model card metrics for Landing page & students."""
    cache = ensure_models_loaded()
    meta = cache['metadata']
    return {
        'trained_at': meta['trained_at'],
        'dataset': meta['dataset'],
        'category_model': meta['category_classifier']['selected_model'],
        'category_accuracy': meta['category_classifier']['metrics']['test_accuracy'],
        'category_macro_f1': meta['category_classifier']['metrics']['test_macro_f1'],
        'department_accuracy': meta['category_classifier']['department_accuracy'],
        'priority_model': meta['priority_classifier']['selected_model'],
        'priority_accuracy': meta['priority_classifier']['metrics']['test_accuracy'],
        'regressor_model': meta['resolution_regressor']['selected_model'],
        'regressor_mae_hours': meta['resolution_regressor']['metrics']['mae_hours'],
    }


def get_full_insights(user=None) -> dict:
    """Full ML Studio payload for authorized admins, including live DB agreement stats."""
    cache = ensure_models_loaded()
    meta = dict(cache['metadata'])

    live_stats = {
        'live_analyzed_count': 0,
        'category_agreement_rate': None,
        'priority_agreement_rate': None,
        'high_escalation_count': 0,
        'avg_estimated_hours': None,
        'avg_sentiment_score': None,
    }
    try:
        from complaints.views import get_complaint_queryset
        qs = get_complaint_queryset(user) if user else []
        analyzed = [c for c in qs if c.ml_category_confidence is not None]
        if analyzed:
            live_stats['live_analyzed_count'] = len(analyzed)
            cat_matches = sum(1 for c in analyzed if c.ml_predicted_category_id == c.category_id)
            prio_matches = sum(1 for c in analyzed if c.ml_predicted_priority == c.priority)
            live_stats['category_agreement_rate'] = round(cat_matches / len(analyzed), 3)
            live_stats['priority_agreement_rate'] = round(prio_matches / len(analyzed), 3)
            live_stats['high_escalation_count'] = sum(
                1 for c in analyzed if (c.ml_escalation_risk or 0) >= 0.65
            )
            hours = [c.ml_estimated_hours for c in analyzed if c.ml_estimated_hours is not None]
            sents = [c.ml_sentiment_score for c in analyzed if c.ml_sentiment_score is not None]
            live_stats['avg_estimated_hours'] = round(sum(hours) / len(hours), 1) if hours else None
            live_stats['avg_sentiment_score'] = round(sum(sents) / len(sents), 3) if sents else None
    except Exception:
        pass

    meta['live_production_stats'] = live_stats
    return meta
