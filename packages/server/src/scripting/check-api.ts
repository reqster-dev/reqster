/**
 * Geliştirme denetimi (`npm run check:script-api`): editördeki otomatik tamamlamanın okuduğu API tanımı
 * (`shared` `SCRIPT_API` / `EXPECT_CHAIN`) ile sandbox'ta gerçekten var olan `rq.*` / `pm.*` üyelerini
 * karşılaştırır. Tanımda olup sandbox'ta olmayan ya da sandbox'ta olup tanımda olmayan üye varsa 1 ile çıkar.
 * Prelude'a/pm-compat'a üye eklenince ya da kaldırılınca tanım da güncellenmelidir.
 *
 * Yalnızca aşağıdaki sabit gezgin script'i çalıştırır (kullanıcı script'i değil), kendi sürecinde.
 */
import { EXPECT_CHAIN, SCRIPT_API, type ScriptApiNode } from '@reqster/shared';
import type { RunScriptRequest, ScriptPhase } from './protocol.js';
import { runScriptInSandbox } from './sandbox.js';

/** Sandbox'ta var ama bilerek önerilmeyen üyeler (iç kullanım) */
const IGNORED = new Set(['rq.environmentName']);

// Getter'ı hata fırlatan üye (ör. `.true`, `pm.response.to.be.clientError`) vardır ama değeri okunamaz.
// `expect()` zincirinde her halka yeni nesne döndürdüğü için yalnızca ilk düzey okunur.
const WALKER = `
var SKIP = ['constructor', 'prototype', 'arguments', 'caller'];
function names(o) {
  var out = [];
  for (var p = o, hops = 0; p && p !== Object.prototype && p !== Function.prototype && hops < 3; p = Object.getPrototypeOf(p), hops++) {
    Object.getOwnPropertyNames(p).forEach(function (n) {
      if (SKIP.indexOf(n) >= 0 || ((n === 'name' || n === 'length') && typeof o === 'function') || out.indexOf(n) >= 0) return;
      out.push(n);
    });
  }
  return out;
}
function walk(o, path, depth, out) {
  names(o).forEach(function (k) {
    out.push(path + '.' + k);
    var v;
    try { v = o[k]; } catch (e) { return; }
    if (depth > 0 && v !== null && typeof v === 'object' && !Array.isArray(v)) walk(v, path + '.' + k, depth - 1, out);
  });
}
var tree = [];
walk(rq, 'rq', 6, tree);
walk(pm, 'pm', 6, tree);
var chain = { rq: [], pm: [] };
walk(rq.expect(1), '', 0, chain.rq);
walk(pm.expect(1), '', 0, chain.pm);
console.log(JSON.stringify({ tree: tree, chain: chain }));
`;

interface Surface {
  tree: string[];
  chain: { rq: string[]; pm: string[] };
}

async function actualSurface(phase: ScriptPhase): Promise<Surface> {
  const input: RunScriptRequest = {
    id: 'check-api',
    script: WALKER,
    phase,
    timeoutMs: 5000,
    memoryLimitMb: 64,
    consoleMaxBytes: 1_000_000,
    variables: { environment: {}, collection: {}, global: {} },
    request: { method: 'GET', url: 'http://localhost/', headers: [], params: [], body: null },
    response:
      phase === 'post-response'
        ? { status: 200, headers: [['content-type', 'application/json']], body: '{}', durationMs: 1 }
        : undefined,
    requestName: '',
    language: 'en',
  };
  const result = await runScriptInSandbox(input, {
    sendRequest: () => Promise.reject(new Error('check-api: ağ yok')),
  });
  const line = result.logs[0]?.message;
  if (!result.ok || !line) throw new Error(`gezgin script çalışmadı (${phase}): ${result.ok ? 'çıktı yok' : result.error}`);
  return JSON.parse(line) as Surface;
}

function definedPaths(nodes: ScriptApiNode[], phase: ScriptPhase, prefix = ''): string[] {
  return nodes
    .filter((n) => !n.phase || n.phase === phase)
    .flatMap((n) => {
      const path = prefix ? `${prefix}.${n.name}` : n.name;
      return [...(prefix ? [path] : []), ...definedPaths(n.children ?? [], phase, path)];
    });
}

function diff(label: string, defined: string[], actual: string[]): string[] {
  const d = new Set(defined);
  const a = new Set(actual.filter((p) => !IGNORED.has(p)));
  return [
    ...[...d].filter((p) => !a.has(p)).map((p) => `${label}: tanımda var, sandbox'ta yok → ${p}`),
    ...[...a].filter((p) => !d.has(p)).map((p) => `${label}: sandbox'ta var, tanımda yok → ${p}`),
  ];
}

const problems: string[] = [];
for (const phase of ['pre-request', 'post-response'] as const) {
  const actual = await actualSurface(phase);
  problems.push(...diff(phase, definedPaths(SCRIPT_API, phase), actual.tree));
  const chain = EXPECT_CHAIN.filter((n) => !n.phase || n.phase === phase).map((n) => `.${n.name}`);
  problems.push(...diff(`${phase} rq.expect()`, chain, actual.chain.rq));
  problems.push(...diff(`${phase} pm.expect()`, chain, actual.chain.pm));
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\nScript API tanımı sandbox ile uyuşmuyor (${problems.length} fark): packages/shared/src/scriptApi.ts`);
  process.exit(1);
}
console.log('Script API tanımı sandbox ile uyumlu.');
