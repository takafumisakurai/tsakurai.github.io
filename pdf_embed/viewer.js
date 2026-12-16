(() => {
    'use strict';

    const byId = id => document.getElementById(id);
    const sample = byId('open-pdf');
    const form = byId('pdf-form');
    const status = byId('pdf-status');
    const container = byId('adobe-dc-view');
    const log = byId('log');
    const messages = {
        loading: ['Loading Adobe viewer…', 'Adobe のビューアーを読み込んでいます…'],
        opening: ['Opening PDF…', 'PDFを開いています…'],
        ready: ['PDF opened.', 'PDFを開きました。'],
        client: ['Enter a client ID for this domain.', 'このドメイン用に登録したクライアント ID を入力してください。'],
        url: ['Enter an HTTP or HTTPS URL for the PDF.', 'PDF の URL は http:// または https:// で始めてください。'],
        sdk: ['Adobe viewer unavailable. Check your connection and reload the page.', 'Adobe のビューアーを読み込めません。通信環境を確認してページを再読み込みしてください。'],
        preview: ['Could not open the PDF. Check the document permissions and client ID.', 'PDFを開けません。ファイルのアクセス権とクライアント IDを確認してください。']
    };
    let state;

    function updateStatus(next) {
        state = next;
        const [en, ja] = messages[state];
        status.textContent = window.LabUI ? window.LabUI.text(en, ja) : en;
    }
    document.addEventListener('lab:language', () => {
        if (state) updateStatus(state);
    });

    function writeLog(text) {
        if (!log) return;
        log.append('[' + new Date().toLocaleTimeString() + '] ' + text + '\n');
        while (log.childNodes.length > 100) log.firstChild.remove();
        log.scrollTop = log.scrollHeight;
    }

    // Read only the existing consent-filtered fields. The SDK listener stays in pdf-measurement.js.
    if (log) {
        const seen = new WeakSet();
        document.addEventListener('ts:measurement-status', () => {
            for (const event of window.adobeDataLayer || []) {
                if (!event || event.event !== 'pdf_interaction' || !event.data || seen.has(event)) continue;
                seen.add(event);
                const page = event.data['ts.pdf_page'];
                writeLog(event.data['ts.pdf_event'] + (page ? ' · p. ' + page : ''));
            }
        });
    }

    async function openPDF(clientId, url, fileName, config, documentId) {
        if (sample.disabled) return;
        sample.disabled = true;
        if (form) byId('render-btn').disabled = true;
        updateStatus('loading');
        try {
            await window.tsPDF.load();
            updateStatus('opening');
            container.hidden = config.embedMode === 'LIGHT_BOX';
            container.dataset.mode = config.embedMode;
            const view = new AdobeDC.View({
                clientId,
                divId: 'adobe-dc-view',
                ...(form && { locale: document.documentElement.lang === 'ja' ? 'ja-JP' : 'en-US' }),
                sendAutoPDFAnalytics: false
            });
            window.tsPDF.listen(view, documentId);
            writeLog('previewFile · ' + config.embedMode + ' · ' + config.defaultViewMode);
            await view.previewFile({
                content: { location: { url } },
                metaData: { fileName }
            }, config);
            updateStatus('ready');
            writeLog('previewFile · ready');
        } catch {
            container.hidden = true;
            updateStatus(state === 'loading' ? 'sdk' : 'preview');
            writeLog(state === 'sdk' ? 'viewer · unavailable' : 'previewFile · error');
        } finally {
            sample.disabled = false;
            if (form) byId('render-btn').disabled = false;
        }
    }

    // The one-click sample never uses query parameters or editable settings.
    sample.addEventListener('click', () => {
        if (form) byId('options').open = false;
        openPDF(
            'fec3f02aaf1c480e9efae98d74f8540c',
            'https://acrobatservices.adobe.com/view-sdk-demo/PDFs/Bodea%20Brochure.pdf',
            'Bodea-Brochure.pdf',
            { embedMode: 'SIZED_CONTAINER', defaultViewMode: 'FIT_PAGE', showDownloadPDF: true, showPrintPDF: true },
            'bodea-brochure'
        );
    });

    if (!form) return;
    const client = byId('client-id');
    const source = byId('pdf-url');
    const params = new URLSearchParams(location.search);
    if (params.get('client_id')) client.value = params.get('client_id');
    if (params.get('pdf')) source.value = params.get('pdf');
    if (params.get('client_id') || params.get('pdf')) byId('options').open = true;
    byId('sample-urls').addEventListener('click', () => { source.value = source.defaultValue; });

    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!client.value.trim()) {
            updateStatus('client');
            client.focus();
            return;
        }
        let url;
        try {
            url = new URL(source.value.trim());
            if (!/^https?:$/.test(url.protocol)) throw new Error();
        } catch {
            updateStatus('url');
            source.focus();
            return;
        }
        let fileName = 'document.pdf';
        try { fileName = decodeURIComponent(url.pathname.split('/').pop()) || fileName; } catch {}
        openPDF(client.value.trim(), url.href, fileName, {
            embedMode: byId('embed-mode').value,
            defaultViewMode: byId('view-mode').value,
            showLeftHandPanel: byId('show-left').checked,
            dockPageControls: byId('dock-controls').checked,
            showDownloadPDF: byId('allow-download').checked,
            showPrintPDF: byId('allow-print').checked
        }, 'playground-document');
    });
})();
