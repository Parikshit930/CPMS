"""
Custom Scikit-Learn feature extractors and domain sentiment/urgency scoring
for KRMU Campus Problem Management System.
"""
import re
import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin

URGENCY_CRITICAL_TERMS = {
    'urgent', 'urgently', 'immediately', 'emergency', 'critical', 'sparking',
    'sparks', 'fire', 'electrocution', 'bare', 'live', 'stuck', 'trapped',
    'flooding', 'flood', 'burst', 'contaminated', 'sick', 'fainted', 'medical',
    'injury', 'hazard', 'dangerous', 'unsafe', 'harassment', 'harassed', 'unauthorized',
    'rash', 'brakes', 'overheating', 'burning', 'tomorrow', 'withheld', 'deducted',
    'twice', 'double', '502', 'unusable', 'poisoning', 'rats', 'bedbugs', 'sewage',
    'clash', 'snapped', 'frayed', 'smoke', 'fumes', 'ragging', 'bullying',
}

URGENCY_HIGH_TERMS = {
    'broken', 'leaking', 'not working', 'failed', 'failing', 'error', 'delayed',
    'missing', 'pending', 'dirty', 'unhygienic', 'overcrowded', 'blocked', 'jammed',
    'disconnected', 'offline', 'expired', 'wrong', 'overflowing', 'suffocating',
    'late', 'stranded', 'cannot', 'unable', 'repeatedly', 'dead', 'unanswered',
    'stopped', 'slippery', 'spoiled', 'bounced', 'unpaid', 'withheld', 'rejected',
}

LOW_PRIORITY_TERMS = {
    'please', 'kindly', 'suggest', 'suggestion', 'requesting', 'request',
    'appreciate', 'clarify', 'clarification', 'slightly', 'minor', 'helpful',
    'extend', 'consider', 'add', 'additional', 'weekend', 'archive', 'update',
    'old', 'outdated', 'dusty', 'squeaking', 'typo', 'logo', 'guidance',
}

NEGATIVE_LEXICON = {
    'broken', 'bad', 'worst', 'horrible', 'unacceptable', 'dirty', 'foul',
    'stink', 'smell', 'mold', 'cockroach', 'insect', 'fly', 'contaminated',
    'muddy', 'sparking', 'fire', 'hazard', 'unsafe', 'dangerous', 'failed',
    'error', 'stuck', 'trapped', 'suffocating', 'hot', 'cold', 'late',
    'delayed', 'pending', 'rejected', 'wrong', 'damaged', 'torn', 'cracked',
    'leaking', 'flooding', 'overflowing', 'bounced', 'charged', 'deducted',
    'impossible', 'unbearable', 'strained', 'pain', 'fainted', 'sick', 'urgent',
    'emergency', 'dead', 'offline', 'disconnected', 'missing', 'outdated',
    'blurry', 'corrupted', 'noise', 'noisy', 'disturbed', 'rash', 'overspeeding',
}

POSITIVE_LEXICON = {
    'please', 'request', 'suggest', 'suggestion', 'kindly', 'improve',
    'improvement', 'helpful', 'appreciate', 'extend', 'better', 'good',
    'clarification', 'update', 'scheduled', 'available',
}


def compute_sentiment_and_urgency(text: str) -> dict:
    """Compute deterministic domain sentiment score [-1, 1] and urgency signals."""
    if not text:
        return {
            'sentiment_score': 0.0,
            'sentiment_label': 'Neutral',
            'critical_hits': 0,
            'high_hits': 0,
            'low_hits': 0,
            'exclamation_count': 0,
            'uppercase_ratio': 0.0,
            'word_count': 0,
            'matched_urgency_terms': [],
        }

    lowered = text.lower()
    tokens = re.findall(r"[a-z0-9']+", lowered)
    word_count = len(tokens)

    crit_matches = [t for t in URGENCY_CRITICAL_TERMS if t in lowered]
    high_matches = [t for t in URGENCY_HIGH_TERMS if t in lowered]
    low_matches = [t for t in LOW_PRIORITY_TERMS if t in lowered]
    neg_hits = sum(1 for t in tokens if t in NEGATIVE_LEXICON)
    pos_hits = sum(1 for t in tokens if t in POSITIVE_LEXICON)

    raw_sent = (pos_hits - 1.35 * neg_hits - 0.8 * len(crit_matches)) / max(word_count, 4)
    sentiment_score = float(np.clip(raw_sent * 2.5, -1.0, 1.0))

    if sentiment_score <= -0.45:
        sentiment_label = 'Distressed'
    elif sentiment_score <= -0.12:
        sentiment_label = 'Negative'
    elif sentiment_score >= 0.15:
        sentiment_label = 'Constructive'
    else:
        sentiment_label = 'Neutral'

    exclamations = text.count('!')
    alpha_chars = [c for c in text if c.isalpha()]
    upper_ratio = (
        sum(1 for c in alpha_chars if c.isupper()) / len(alpha_chars)
        if alpha_chars
        else 0.0
    )

    matched_terms = list(dict.fromkeys(crit_matches + high_matches))[:8]
    return {
        'sentiment_score': round(sentiment_score, 3),
        'sentiment_label': sentiment_label,
        'critical_hits': len(crit_matches),
        'high_hits': len(high_matches),
        'low_hits': len(low_matches),
        'exclamation_count': exclamations,
        'uppercase_ratio': round(float(upper_ratio), 3),
        'word_count': word_count,
        'matched_urgency_terms': matched_terms,
    }


class UrgencySignalExtractor(BaseEstimator, TransformerMixin):
    """Scikit-learn compatible transformer extracting numeric urgency & sentiment features."""

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        rows = []
        for text in X:
            s = compute_sentiment_and_urgency(str(text))
            rows.append([
                s['critical_hits'],
                s['high_hits'],
                s['low_hits'],
                s['sentiment_score'],
                min(s['exclamation_count'], 5),
                s['uppercase_ratio'],
                min(s['word_count'], 200) / 200.0,
            ])
        return np.asarray(rows, dtype=np.float64)
