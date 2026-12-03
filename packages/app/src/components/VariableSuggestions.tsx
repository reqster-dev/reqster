import type { ResolvedVariable } from '@reqster/shared';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useT, type MessageKey } from '../lib/i18n';

/** İmleçten önceki metinde kapanmamış `{{` (ve yazılmakta olan ad) */
const OPEN_TRIGGER = /\{\{\s*([\w.-]*)$/;
/** Seçimde imlecin ardındaki yarım ad + `}}` yutulur ki `}}` iki kez yazılmasın */
const CLOSE_TAIL = /^[\w.-]*\s*\}\}/;
const SECRET_MASK = '••••••';
const VALUE_MAX = 80;
const LIST_MAX_HEIGHT = 240;
const LIST_WIDTH = 340;
const EDGE = 4;

export const SCOPE_LABELS: Record<string, MessageKey> = {
  environment: 'varTip.scope.environment',
  collection: 'varTip.scope.collection',
  global: 'varTip.scope.global',
};

export interface SuggestTrigger {
  /** `{{`'nin değer içindeki başlangıcı */
  start: number;
  /** İmleç konumu */
  caret: number;
  query: string;
}

export function findTrigger(value: string, caret: number | null): SuggestTrigger | null {
  if (caret === null) return null;
  const match = OPEN_TRIGGER.exec(value.slice(0, caret));
  if (!match) return null;
  return { start: match.index, caret, query: match[1]! };
}

/** Önce adı sorguyla başlayanlar, sonra içinde geçenler (büyük/küçük harf duyarsız) */
export function filterVariables(resolved: Map<string, ResolvedVariable>, query: string): ResolvedVariable[] {
  const q = query.toLowerCase();
  const prefix: ResolvedVariable[] = [];
  const contains: ResolvedVariable[] = [];
  for (const v of resolved.values()) {
    const key = v.key.toLowerCase();
    if (key.startsWith(q)) prefix.push(v);
    else if (key.includes(q)) contains.push(v);
  }
  const byKey = (a: ResolvedVariable, b: ResolvedVariable) => a.key.localeCompare(b.key);
  return [...prefix.sort(byKey), ...contains.sort(byKey)];
}

/** Seçilen adı yerleştirir; yeni değer ve imlecin gideceği konum döner */
export function applySuggestion(value: string, trigger: SuggestTrigger, key: string) {
  const before = value.slice(0, trigger.start);
  const after = value.slice(trigger.caret);
  const tail = CLOSE_TAIL.exec(after);
  const rest = tail ? after.slice(tail[0].length) : after;
  const inserted = `{{${key}}}`;
  return { value: before + inserted + rest, caret: before.length + inserted.length };
}

/**
 * Overlay aynı metni çizdiği (ve input ile aynı kaydırmayı taşıdığı) için `index`'teki karakterin
 * ekrandaki sol kenarı oradan ölçülür.
 */
export function measureCharLeft(overlay: HTMLElement, index: number): number | null {
  const walker = document.createTreeWalker(overlay, NodeFilter.SHOW_TEXT);
  let offset = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (index < offset + length) {
      const range = document.createRange();
      range.setStart(node, index - offset);
      range.setEnd(node, index - offset + 1);
      return range.getBoundingClientRect().left;
    }
    offset += length;
  }
  return null;
}

export interface ListPosition {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

/** Input'un altına (yer yoksa üstüne), yatayda `anchorLeft`'e yakın; görünüm alanına sığdırılır */
export function computeListPosition(inputRect: DOMRect, anchorLeft: number | null): ListPosition {
  const width = Math.min(LIST_WIDTH, window.innerWidth - 2 * EDGE);
  const anchor = Math.min(Math.max(anchorLeft ?? inputRect.left, inputRect.left), inputRect.right);
  const left = Math.max(EDGE, Math.min(anchor, window.innerWidth - width - EDGE));
  const below = window.innerHeight - inputRect.bottom - 2 * EDGE;
  const above = inputRect.top - 2 * EDGE;
  if (below >= Math.min(LIST_MAX_HEIGHT, 160) || below >= above) {
    return { left, top: inputRect.bottom + EDGE, maxHeight: Math.max(0, Math.min(LIST_MAX_HEIGHT, below)) };
  }
  return {
    left,
    bottom: window.innerHeight - inputRect.top + EDGE,
    maxHeight: Math.min(LIST_MAX_HEIGHT, above),
  };
}

export function optionId(listId: string, index: number) {
  return `${listId}-opt-${index}`;
}

export function VariableSuggestList({
  id,
  items,
  activeIndex,
  position,
  onHover,
  onPick,
}: {
  id: string;
  items: ResolvedVariable[];
  activeIndex: number;
  position: ListPosition;
  onHover: (index: number) => void;
  onPick: (item: ResolvedVariable) => void;
}) {
  const t = useT();
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  return createPortal(
    <ul
      ref={listRef}
      id={id}
      className="var-suggest"
      role="listbox"
      aria-label={t('varSuggest.label')}
      style={{
        left: position.left,
        top: position.top,
        bottom: position.bottom,
        maxHeight: position.maxHeight,
        width: Math.min(LIST_WIDTH, window.innerWidth - 2 * EDGE),
      }}
      // Odak input'ta kalsın (seçim tıklamada yapılır)
      onMouseDown={(e) => e.preventDefault()}
    >
      {items.map((item, i) => {
        const scopeKey = SCOPE_LABELS[item.scope];
        const value = item.isSecret
          ? SECRET_MASK
          : item.value.length > VALUE_MAX
            ? `${item.value.slice(0, VALUE_MAX)}…`
            : item.value;
        return (
          <li
            key={item.key}
            id={optionId(id, i)}
            data-index={i}
            className={`var-suggest-item ${i === activeIndex ? 'active' : ''}`}
            role="option"
            aria-selected={i === activeIndex}
            onMouseMove={() => {
              if (i !== activeIndex) onHover(i);
            }}
            onClick={() => onPick(item)}
          >
            <span className="var-suggest-key">{item.key}</span>
            <span className={`var-suggest-value ${item.isSecret ? 'secret' : ''}`}>{value}</span>
            <span className="var-scope">{scopeKey ? t(scopeKey) : item.scope}</span>
          </li>
        );
      })}
    </ul>,
    document.body,
  );
}
