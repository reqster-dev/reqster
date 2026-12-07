import { syntaxTree } from '@codemirror/language';
import type { EditorState, Extension } from '@codemirror/state';
import { hoverTooltip } from '@codemirror/view';
import { copyText } from '../lib/clipboard';
import { t } from '../lib/i18n';

/** Tek başına kopyalanabilen değer düğümleri (lang-json düğüm adları); nesne ve dizi alanı da ham metniyle kopyalanır */
const VALUE_NODES = new Set(['String', 'Number', 'True', 'False', 'Null', 'Object', 'Array']);
const SCALAR_NODES = new Set(['String', 'Number', 'True', 'False', 'Null']);

interface CopyTarget {
  /** Alan adı; dizi öğesinde yok */
  key: string | null;
  from: number;
  to: number;
  text: string;
}

function unquote(raw: string): string {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'string') return parsed;
  } catch {
    // kırpılmış / bozuk dize: tırnakları elle at
  }
  return raw.replace(/^"/, '').replace(/"$/, '');
}

/**
 * İmlecin altındaki JSON alanını bulur: alan adının ya da değerinin üzerinde olmak yeter. Değeri nesne/dizi olan
 * alanda yalnızca ADIN üzerindeyken hedef olur (yoksa iç içe her satırda dıştaki nesne önerilirdi); dizi içindeki
 * skaler öğe de hedeftir.
 */
function findTarget(state: EditorState, pos: number, side: -1 | 1): CopyTarget | null {
  let node = syntaxTree(state).resolveInner(pos, side);
  // Dize/sayı gibi yaprakta ya da onun içindeki bir düğümdeyiz: en yakın Property ya da skaler dizi öğesine çık
  for (let depth = 0; depth < 3 && node; depth++) {
    const parent = node.parent;
    if (node.name === 'Property') {
      const name = node.getChild('PropertyName');
      const value = node.lastChild;
      if (!name || !value || value === name || !VALUE_NODES.has(value.name)) return null;
      const onName = pos >= name.from && pos <= name.to;
      if (!onName && !SCALAR_NODES.has(value.name)) return null;
      const raw = state.sliceDoc(value.from, value.to);
      return {
        key: unquote(state.sliceDoc(name.from, name.to)),
        from: value.from,
        to: value.to,
        text: value.name === 'String' ? unquote(raw) : raw,
      };
    }
    if (parent?.name === 'Array' && SCALAR_NODES.has(node.name)) {
      const raw = state.sliceDoc(node.from, node.to);
      return { key: null, from: node.from, to: node.to, text: node.name === 'String' ? unquote(raw) : raw };
    }
    if (!parent) return null;
    node = parent;
  }
  return null;
}

/**
 * Salt-okunur JSON görünümünde (yanıt gövdesi) bir alanın üzerine gelince değerini seçmeden kopyalatan düğme.
 * JSON dışı içerikte sözdizimi ağacında bu düğümler olmadığı için hiçbir şey göstermez.
 */
export function jsonValueCopy(): Extension {
  return hoverTooltip(
    (view, pos, side) => {
      const target = findTarget(view.state, pos, side);
      if (!target) return null;
      return {
        pos: target.from,
        end: target.to,
        above: true,
        create() {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'cm-copy-value';
          button.textContent = target.key === null ? t('response.copyValue') : t('response.copyField', { name: target.key });
          button.addEventListener('mousedown', (event) => event.preventDefault());
          button.addEventListener('click', () => {
            void copyText(target.text).then((ok) => {
              button.textContent = ok ? t('curl.copy.copied') : t('curl.copy.failed');
              button.classList.toggle('cm-copy-value-done', ok);
            });
          });
          return { dom: button };
        },
      };
    },
    { hoverTime: 200, hideOnChange: true },
  );
}
