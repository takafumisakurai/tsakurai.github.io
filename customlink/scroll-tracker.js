document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    const steps = document.querySelectorAll('.steps a');
    const checkpoints = Array.from(document.querySelectorAll('.scroll-trigger'), (section, i) => ({
        section,
        step: steps[i],
        firstDepth: null,
        request: null
    }));
    const value = document.getElementById('depth-value');
    const progress = document.getElementById('scroll-progress');
    const count = document.getElementById('reached-count');
    let previousDepth;
    let reached = 0;

    function renderResult(point) {
        const text = window.LabUI ? window.LabUI.text : (en) => en;
        const labels = {
            queued: text('Queued', 'キューに追加'),
            'sdk-called': text('SDK called', 'SDK呼び出し済み'),
            'sdk-error': text('SDK error', 'SDKエラー'),
            'duplicate-blocked': text('Duplicate blocked', '重複を抑止'),
            'consent-blocked': text('Local only', '画面表示のみ')
        };
        const request = point.request;
        let result = text('Local only', '画面表示のみ');
        if (request && request.state !== 'consent-blocked') {
            result = (labels[request.state] || request.state) + ' · eVar156 = ' + request.depth;
        }
        point.section.querySelector('.sdk-result').textContent = result;
    }

    function check() {
        if (document.visibilityState === 'hidden') return;
        const viewport = window.innerHeight;
        const range = document.documentElement.scrollHeight - viewport;
        const depth = range > 0 ? Math.max(0, Math.min(100, Math.round(window.scrollY / range * 100))) : 0;
        if (depth !== previousDepth) {
            value.textContent = String(depth);
            progress.style.width = depth + '%';
            previousDepth = depth;
        }

        // Keep the original overlap rule, independent of the page depth reading.
        const visible = checkpoints.filter(point => {
            if (point.request) return false;
            const rect = point.section.getBoundingClientRect();
            const overlap = Math.min(rect.bottom, viewport * 0.82) - Math.max(rect.top, 0);
            return overlap >= Math.min(rect.height, viewport) * 0.42;
        });
        visible.forEach(point => {
            const first = point.firstDepth === null;
            if (first) {
                point.firstDepth = depth;
                point.step.dataset.reached = 'true';
                point.step.querySelector('.first-view').textContent = depth + '%';
                point.section.querySelector('.local-depth').textContent = depth + '%';
                count.textContent = ++reached + ' / ' + checkpoints.length;
            }

            // A consent change can trigger a fresh reading of a currently visible
            // section. Never replay the demo's earlier value or an offscreen view.
            const measurement = window.tsMeasurement;
            if (measurement && measurement.allowed() && !point.request) {
                const section = point.section.dataset.section;
                const state = measurement.track('lab_scroll_checkpoint',
                    {section, depth: String(depth)}, {once: 'checkpoint:' + section});
                point.request = {state, depth};
            }
            if (first || point.request) renderResult(point);
        });
    }

    window.addEventListener('scroll', check, {passive: true});
    window.addEventListener('resize', check);
    document.addEventListener('ts:consent-changed', check);
    document.addEventListener('visibilitychange', check);
    document.addEventListener('lab:language', () => {
        checkpoints.filter(point => point.firstDepth !== null).forEach(renderResult);
        check();
    });
    // The diagnostic panel can load or expand after DOMContentLoaded.
    if (window.ResizeObserver) new window.ResizeObserver(check).observe(document.body);
    check();
});
