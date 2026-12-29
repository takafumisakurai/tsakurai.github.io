"""Dates of substantive edits, shared by the sitemap and Article metadata.

Move each changed canonical path to its new date when editing its content or
navigation. Track translations separately. Checkout times and shared footer
changes do not indicate a revision of the page itself.
"""
from datetime import date


# The December 17 bilingual edit revised the main content of every public page.
# On December 29 the guide and four project descriptions were expanded.
_REVISIONS = {
    '2026-12-17': (
        '/', '/ja/',
        '/advanced.html', '/ja/advanced.html',
        '/architecture.html', '/cases.html', '/changelog.html',
        '/glossary.html', '/health.html', '/reference.html', '/traffic.html',
        '/insights.html', '/ja/insights.html',
        '/insights/ab-test-reversal.html', '/ja/insights/ab-test-reversal.html',
        '/insights/analytics-cja-visits.html', '/ja/insights/analytics-cja-visits.html',
        '/insights/analytics-revenue-gap.html', '/ja/insights/analytics-revenue-gap.html',
        '/insights/classification-history.html', '/ja/insights/classification-history.html',
        '/insights/segment-containers.html', '/ja/insights/segment-containers.html',
        '/insights/web-sdk-purchase.html', '/ja/insights/web-sdk-purchase.html',
        '/lab/analyzer.html', '/lab/assistant.html',
        '/lab/attribution.html', '/ja/lab/attribution.html',
        '/lab/case-study.html', '/lab/challenges.html',
        '/lab/classification.html', '/ja/lab/classification.html',
        '/lab/compare.html', '/ja/lab/compare.html',
        '/lab/data-view.html', '/ja/lab/data-view.html',
        '/lab/evaluator.html',
        '/lab/evar.html', '/ja/lab/evar.html',
        '/lab/flow.html', '/ja/lab/flow.html',
        '/lab/har.html', '/lab/identity.html',
        '/lab/incident.html', '/ja/lab/incident.html',
        '/lab/migration.html', '/ja/lab/migration.html',
        '/lab/profile.html', '/ja/lab/profile.html',
        '/lab/qa.html',
        '/lab/reconcile.html', '/ja/lab/reconcile.html',
        '/lab/segments.html', '/ja/lab/segments.html',
        '/lab/tags.html', '/ja/lab/tags.html',
        '/lab/troubleshoot.html',
    ),
    '2026-12-29': (
        '/start.html',
        '/projects/event-inspector.html', '/projects/signal-studio.html',
        '/projects/target-feed-validator.html', '/projects/trace-classifier.html',
    ),
}

LAST_MODIFIED = {}
for day, paths in _REVISIONS.items():
    for path in paths:
        if path in LAST_MODIFIED:
            raise ValueError(f'Duplicate content date for {path}')
        LAST_MODIFIED[path] = date.fromisoformat(day)
