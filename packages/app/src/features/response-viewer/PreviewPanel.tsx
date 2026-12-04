import type { ExecuteResult } from '@reqster/shared';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { useT } from '../../lib/i18n';
import { previewContentType, type PreviewKind } from '../../lib/preview';

/**
 * Yanıt HTML'i için CSP: dış kaynak (resim, stil, font, script) yüklenmez; UI hedefe asla doğrudan istek
 * atmaz. iframe ayrıca boş `sandbox` ile açılır (script yok, origin opak, form/popup yok).
 */
const HTML_PREVIEW_CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:";

/**
 * Önizlenecek belgeyi hazırlar. `DOMParser` belgesi etkisizdir (script çalışmaz, kaynak yüklenmez); üzerinde:
 * - CSP meta'sı `<head>`in ilk öğesi olur,
 * - bağlantıların adresi kaldırılır: sandbox'lı iframe kendi içinde gezinebildiği için tıklanan bir bağlantı
 *   WebView'ı hedef adrese doğrudan götürürdü (`target="_self"` ile denendi),
 * - `<base>` ve `<meta http-equiv="refresh">` atılır; kalan her gezinme yeni pencereye yönlenir (sandbox engeller).
 */
function buildPreviewDocument(body: string): string {
  const doc = new DOMParser().parseFromString(body, 'text/html');
  doc.querySelectorAll('base, meta[http-equiv="refresh" i]').forEach((el) => el.remove());
  doc.querySelectorAll('a, area').forEach((el) => {
    el.removeAttribute('href');
    el.removeAttribute('xlink:href');
  });
  const csp = doc.createElement('meta');
  csp.setAttribute('http-equiv', 'Content-Security-Policy');
  csp.setAttribute('content', HTML_PREVIEW_CSP);
  const base = doc.createElement('base');
  base.setAttribute('target', '_blank');
  doc.head.prepend(csp, base);
  return `<!doctype html>${doc.documentElement.outerHTML}`;
}

type BlobState = { key: string; url?: string; error?: string };

/** Tam gövdeyi sunucudaki geçici dosyadan alıp nesne URL'sine çevirir; anahtar değişince/unmount'ta bırakır */
function useResponseBlobUrl(fileId: string, type: string): BlobState | null {
  const key = `${fileId}|${type}`;
  const [state, setState] = useState<BlobState | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    api
      .getArrayBuffer(`/responses/${encodeURIComponent(fileId)}/file`, controller.signal)
      .then((buf) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(new Blob([buf], { type }));
        setState({ key, url });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ key, error: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [fileId, type, key]);
  // Önceki dosyanın sonucu yeni anahtar için "yükleniyor" sayılır
  return state?.key === key ? state : null;
}

function BlobPreview({
  kind,
  fileId,
  type,
  sizeLabel,
}: {
  kind: 'image' | 'pdf';
  fileId: string;
  type: string;
  sizeLabel: string;
}) {
  const t = useT();
  const blob = useResponseBlobUrl(fileId, type);
  const [natural, setNatural] = useState<{ src: string; w: number; h: number } | null>(null);

  if (!blob) return <p className="hint preview-status">{t('response.preview.loading')}</p>;
  if (blob.error || !blob.url) {
    return (
      <div className="preview-status">
        <p className="error-text">{blob.error || t('response.preview.failed')}</p>
        <p className="hint">{t('response.preview.failedHint')}</p>
      </div>
    );
  }

  if (kind === 'pdf') {
    return (
      <div className="preview-panel">
        <p className="hint preview-note">{t('response.preview.pdfHint')}</p>
        <iframe className="preview-frame" src={blob.url} title={t('response.preview.pdfTitle')} />
      </div>
    );
  }

  const size = natural?.src === blob.url ? natural : null;
  return (
    <div className="preview-panel">
      <div className="preview-image-area">
        <img
          className="preview-image"
          src={blob.url}
          alt={t('response.preview.imageAlt')}
          onLoad={(e) => {
            const img = e.currentTarget;
            setNatural({ src: img.src, w: img.naturalWidth, h: img.naturalHeight });
          }}
        />
      </div>
      <p className="hint preview-note">
        {size ? `${t('response.preview.dimensions', { width: size.w, height: size.h })} · ` : ''}
        {sizeLabel}
      </p>
    </div>
  );
}

function HtmlPreview({ body, truncated }: { body: string; truncated: boolean }) {
  const t = useT();
  const srcDoc = useMemo(() => buildPreviewDocument(body), [body]);
  return (
    <div className="preview-panel">
      <p className="hint preview-note">
        {t('response.preview.htmlHint')}
        {truncated && <span className="preview-warn"> {t('response.preview.htmlTruncated')}</span>}
      </p>
      {/* sandbox="" : script, same-origin, form ve popup kapalı; yanıt HTML'i uygulama origin'inde çalışmaz */}
      <iframe
        className="preview-frame preview-html"
        sandbox=""
        srcDoc={srcDoc}
        title={t('response.preview.htmlTitle')}
      />
    </div>
  );
}

/** Yanıt paneli Preview sekmesi: resim, PDF (tam gövde dosyadan) ve HTML (yalıtılmış iframe) */
export function PreviewPanel({ response, kind, sizeLabel }: { response: ExecuteResult; kind: PreviewKind; sizeLabel: string }) {
  if (kind === 'html') return <HtmlPreview body={response.body} truncated={response.truncated} />;
  if (!response.bodyFile) return null;
  return (
    <BlobPreview
      // Yeni dosyada boyut bilgisi ve yükleme durumu sıfırdan başlasın
      key={response.bodyFile.id}
      kind={kind}
      fileId={response.bodyFile.id}
      type={previewContentType(response)}
      sizeLabel={sizeLabel}
    />
  );
}
