import {
  type Completion,
  type CompletionContext,
  type CompletionResult,
  pickedCompletion,
  snippetCompletion,
} from '@codemirror/autocomplete';
import { javascriptLanguage } from '@codemirror/lang-javascript';
import { syntaxTree } from '@codemirror/language';
import type { Extension, StateField } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import {
  EXPECT_CHAIN,
  type ResolvedVariable,
  SCRIPT_API,
  type ScriptApiNode,
  type ScriptPhaseName,
  type VariableScope,
} from '@reqster/shared';
import { getLanguage, t, type MessageKey } from '../lib/i18n';

/**
 * Script editörü için `rq.*` / `pm.*` otomatik tamamlaması. Yalnızca `CodeEditor.tsx`'ten (lazy chunk)
 * içe alınır. Öneriler `@reqster/shared` `SCRIPT_API` / `EXPECT_CHAIN` tanımından gelir: tanımda
 * olmayan üye önerilmez. Kaynak `javascriptLanguage.data` ile eklenir, lang-javascript'in kendi
 * yerel ad / anahtar sözcük kaynakları yerinde kalır (onlar `.` sonrasında ve metin içinde susar).
 */

/** Değişken adı / API önerisi verilmeyecek düğümler (yorum, metin, tanım adları) */
const SKIP_NODES = new Set([
  'LineComment',
  'BlockComment',
  'String',
  'TemplateString',
  'RegExp',
  'VariableDefinition',
  'PropertyDefinition',
  'Label',
]);

const LOOKBEHIND = 500;
/** `rq.environment.get('to` → kök, kapsam API'si, yöntem, yazılan ad */
const VARIABLE_ARG_RE =
  /(?<![\w$.])(rq|pm)\.(environment|collectionVariables|globals|variables)\.(get|set|unset|has)\(\s*['"]([\w.-]*)$/;
/** `rq.expect(x).to.be.` → yazılan son parça; argümanda iç içe parantez yok */
const EXPECT_RE = /(?<![\w$.])(?:rq|pm)\.expect\([^()]*\)(?:\.\w+(?:\([^()]*\))?)*\.(\w*)$/;
/** `pm.response.to.` → kök, ara yol, yazılan son parça */
const PATH_RE = /(?<![\w$.])(rq|pm)((?:\.\w+)*)\.(\w*)$/;

const SCOPE_OF_API: Record<string, VariableScope | undefined> = {
  environment: 'environment',
  collectionVariables: 'collection',
  globals: 'global',
};

const SCOPE_LABEL: Record<VariableScope, MessageKey> = {
  environment: 'varTip.scope.environment',
  collection: 'varTip.scope.collection',
  global: 'varTip.scope.global',
};

function inPhase(node: ScriptApiNode, phase: ScriptPhaseName): boolean {
  return node.phase === undefined || node.phase === phase;
}

function findPath(names: string[], phase: ScriptPhaseName): ScriptApiNode | undefined {
  let nodes: ScriptApiNode[] | undefined = SCRIPT_API;
  let found: ScriptApiNode | undefined;
  for (const name of names) {
    found = nodes?.find((n) => n.name === name && inPhase(n, phase));
    if (!found) return undefined;
    nodes = found.children;
  }
  return found;
}

/** Yöntem seçilince `ad()` eklenir; imleç parametre varsa parantez içine, yoksa sonuna gider */
function applyMethod(name: string, hasParams: boolean) {
  return (view: EditorView, completion: Completion, from: number, to: number) => {
    const callFollows = view.state.sliceDoc(to, to + 1) === '(';
    const insert = callFollows ? name : `${name}()`;
    const cursor = from + name.length + (callFollows ? 0 : hasParams ? 1 : 2);
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: cursor },
      userEvent: 'input.complete',
      annotations: pickedCompletion.of(completion),
    });
  };
}

function toCompletion(node: ScriptApiNode): Completion {
  const doc = node.doc[getLanguage()];
  if (node.kind === 'method') {
    return {
      label: node.name,
      type: 'method',
      detail: node.signature,
      info: doc,
      apply: applyMethod(node.name, node.signature !== undefined && node.signature !== '()'),
    };
  }
  return { label: node.name, type: node.kind === 'object' ? 'namespace' : 'property', info: doc };
}

// Şablon alanı `${ad}` ya da `${sıra:ad}`; yalnızca rakamdan oluşan ad (`${200}`) alan numarası sayılır ve boş kalır
function snippets(phase: ScriptPhaseName): Completion[] {
  const detail = t('scriptCompletion.snippet');
  const all: { phase?: ScriptPhaseName; label: MessageKey; info: MessageKey; template: string }[] = [
    {
      phase: 'post-response',
      label: 'scriptCompletion.statusTest.label',
      info: 'scriptCompletion.statusTest.info',
      template: `rq.test('\${1:${t('scriptCompletion.statusTest.name')}}', () => {\n\trq.expect(rq.response.status).to.equal(\${2:200});\n});`,
    },
    {
      phase: 'post-response',
      label: 'scriptCompletion.jsonToVar.label',
      info: 'scriptCompletion.jsonToVar.info',
      template: `const \${data} = rq.response.json();\nrq.environment.set('\${token}', \${data}.\${token});`,
    },
    {
      phase: 'pre-request',
      label: 'scriptCompletion.header.label',
      info: 'scriptCompletion.header.info',
      template: `rq.request.headers.push({ key: '\${X-Header}', value: '\${value}', enabled: true });`,
    },
    {
      label: 'scriptCompletion.sendRequest.label',
      info: 'scriptCompletion.sendRequest.info',
      template:
        `rq.sendRequest({\n\turl: '\${https://}',\n\tmethod: '\${GET}',\n}, (err, res) => {\n` +
        `\tif (err) {\n\t\tconsole.error(err.message);\n\t\treturn;\n\t}\n\tconsole.log(res.code, res.text());\${}\n});`,
    },
  ];
  return all
    .filter((s) => s.phase === undefined || s.phase === phase)
    .map((s) => snippetCompletion(s.template, { label: t(s.label), detail, info: t(s.info), type: 'text' }));
}

function variableCompletions(
  api: string,
  variables: Map<string, ResolvedVariable>,
  from: number,
): CompletionResult | null {
  const scope = SCOPE_OF_API[api];
  const options: Completion[] = [];
  // Kapsama özel API'de (`collectionVariables`, `globals`) üst kapsamın gölgelediği kayıt da geçerlidir
  const candidates = [...variables.values()].flatMap((v) => (scope === undefined ? [v] : [v, ...(v.shadowed ?? [])]));
  for (const v of candidates) {
    if (scope !== undefined && v.scope !== scope) continue;
    options.push({
      label: v.key,
      type: 'variable',
      detail: t(SCOPE_LABEL[v.scope]),
      // secret değişkenin değeri hiçbir yerde gösterilmez
      info: v.isSecret ? t('scriptCompletion.secretHidden') : v.value || undefined,
    });
  }
  return options.length > 0 ? { from, options, validFor: /^[\w.-]*$/ } : null;
}

export function scriptCompletion(
  phase: ScriptPhaseName,
  variablesField: StateField<Map<string, ResolvedVariable>>,
): Extension {
  const source = (context: CompletionContext): CompletionResult | null => {
    const { state, pos } = context;
    const before = state.sliceDoc(Math.max(0, pos - LOOKBEHIND), pos);

    const varMatch = VARIABLE_ARG_RE.exec(before);
    if (varMatch) {
      const [, root, api, fn, typed] = varMatch;
      if (!findPath([root!, api!, fn!], phase)) return null;
      const variables = state.field(variablesField, false) ?? new Map<string, ResolvedVariable>();
      return variableCompletions(api!, variables, pos - typed!.length);
    }

    const node = syntaxTree(state).resolveInner(pos, -1);
    if (SKIP_NODES.has(node.name)) return null;

    const expectMatch = EXPECT_RE.exec(before);
    if (expectMatch) {
      const typed = expectMatch[1]!;
      return { from: pos - typed.length, options: EXPECT_CHAIN.map(toCompletion), validFor: /^\w*$/ };
    }

    const pathMatch = PATH_RE.exec(before);
    if (pathMatch) {
      const [, root, middle, typed] = pathMatch;
      const names = [root!, ...middle!.split('.').filter(Boolean)];
      const parent = findPath(names, phase);
      if (!parent?.children) return null;
      const options = parent.children.filter((c) => inPhase(c, phase)).map(toCompletion);
      return { from: pos - typed!.length, options, validFor: /^\w*$/ };
    }

    // Çıplak tanımlayıcı: kökler + parçacıklar (özellik erişimi `a.r` değil)
    const word = context.matchBefore(/[\w$]+/);
    if (!word && !context.explicit) return null;
    const from = word ? word.from : pos;
    if (from > 0 && state.sliceDoc(from - 1, from) === '.') return null;
    const roots = SCRIPT_API.filter((n) => inPhase(n, phase)).map(toCompletion);
    return { from, options: [...roots, ...snippets(phase)], validFor: /^[\w$]*$/ };
  };

  return javascriptLanguage.data.of({ autocomplete: source });
}
