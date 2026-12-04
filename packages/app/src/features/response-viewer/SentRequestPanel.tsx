import type { SentHeader, SentRequest } from '@reqster/shared';
import { Terminal } from 'lucide-react';
import { useMemo } from 'react';
import { CodeEditor } from '../../components/LazyCodeEditor';
import { copyText } from '../../lib/clipboard';
import { languageFromContentType, sniffLanguage } from '../../lib/formatters';
import { t as translate, useT } from '../../lib/i18n';
import { iconProps } from '../../lib/icons';
import { sentRequestToCurl } from '../../lib/sentCurl';
import { useAppStore } from '../../stores/appStore';

/** Kaynak sütununun metni ve açıklaması; history kaydında kaynak yoktur, sütun boş kalır */
function sourceCell(header: SentHeader, t: typeof translate): { label: string; title?: string } {
  switch (header.source) {
    case 'request':
      return { label: t('response.request.source.request') };
    case 'collection':
      return {
        label: header.sourceName ?? t('response.request.source.collection'),
        title: t('response.request.source.collection.title', { name: header.sourceName ?? '' }),
      };
    case 'folder':
      return {
        label: header.sourceName ?? t('response.request.source.folder'),
        title: t('response.request.source.folder.title', { name: header.sourceName ?? '' }),
      };
    case 'auth':
      return { label: t('response.request.source.auth') };
    case 'script':
      return { label: t('response.request.source.script') };
    case 'auto':
      return { label: t('response.request.source.auto'), title: t('response.request.source.auto.title') };
    default:
      return { label: '' };
  }
}

async function copyAsCurl(sent: SentRequest) {
  const { showNotice } = useAppStore.getState();
  showNotice((await copyText(sentRequestToCurl(sent))) ? translate('response.request.curl.copied') : translate('curl.copy.failed'));
}

/** Yanıt panelinin Request sekmesi: script'ler, devralma ve değişken çözümünden sonra gerçekten gönderilen istek */
export function SentRequestPanel({ sent }: { sent: SentRequest | undefined }) {
  const t = useT();

  const language = useMemo(() => {
    if (sent?.body == null) return 'text' as const;
    const contentType = sent.headers.find((h) => h.name.toLowerCase() === 'content-type')?.value;
    const fromHeader = languageFromContentType(contentType);
    return fromHeader !== 'text' ? fromHeader : sniffLanguage(sent.body);
  }, [sent]);

  if (!sent) {
    return (
      <div className="response-scroll">
        <p className="hint">{t('response.request.notSent')}</p>
      </div>
    );
  }

  const curlBlocked = sent.bodyHasFiles
    ? t('response.request.curl.blockedFiles')
    : sent.bodyTruncated
      ? t('response.request.curl.blockedTruncated')
      : null;

  return (
    <div className="response-scroll sent-request">
      <div className="sent-request-line">
        <span className={`sent-request-method method-${sent.method}`}>{sent.method}</span>
        <span className="sent-request-url">{sent.url}</span>
        <button
          className="ghost-btn sent-request-curl"
          onClick={() => void copyAsCurl(sent)}
          disabled={curlBlocked != null}
          title={curlBlocked ?? t('response.request.curl.title')}
        >
          <Terminal {...iconProps} /> {t('response.request.curl')}
        </button>
      </div>

      <h4 className="sent-request-heading">
        {t('response.request.headers')} {sent.headers.length > 0 && `(${sent.headers.length})`}
      </h4>
      {sent.headers.length === 0 ? (
        <p className="hint">{t('response.request.noHeaders')}</p>
      ) : (
        <table className="headers-table">
          <tbody>
            {sent.headers.map((header, i) => {
              const source = sourceCell(header, t);
              return (
                <tr key={i}>
                  <td className="header-key">{header.name}</td>
                  <td>{header.value}</td>
                  <td className="sent-header-source" title={source.title}>
                    {source.label}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <h4 className="sent-request-heading">{t('response.request.body')}</h4>
      {sent.body == null ? (
        <p className="hint">{t('response.request.noBody')}</p>
      ) : (
        <>
          {sent.bodyTruncated && <p className="hint warn">{t('response.request.bodyTruncated')}</p>}
          {sent.bodyHasFiles && <p className="hint">{t('response.request.bodyHasFiles')}</p>}
          <CodeEditor className="sent-request-body" value={sent.body} language={language} readOnly minHeightPx={160} />
        </>
      )}
    </div>
  );
}
