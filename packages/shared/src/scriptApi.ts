/**
 * Script API'sinin (`rq.*`, `pm.*`) bildirimsel tanımı: editörün otomatik tamamlaması bunu okur.
 * Saf veri; kaynak sunucudaki `scripting/prelude.ts` + `pm-compat.ts`'dir. Oraya üye eklenip
 * çıkarılınca bu liste de güncellenir (yalnızca gerçekten var olan üyeler; desteklenmeyen
 * `pm.*` çağrısı çalışma zamanında hata verdiği için burada önerilmez).
 */
export type ScriptPhaseName = 'pre-request' | 'post-response';

export interface ScriptApiNode {
  name: string;
  kind: 'object' | 'method' | 'property';
  /** yöntemlerde parametre listesi, örn. "(key, value)" */
  signature?: string;
  /** yalnızca bu fazda var (yoksa iki fazda da) */
  phase?: ScriptPhaseName;
  doc: { tr: string; en: string };
  children?: ScriptApiNode[];
}

type Doc = ScriptApiNode['doc'];

function obj(name: string, doc: Doc, children?: ScriptApiNode[], phase?: ScriptPhaseName): ScriptApiNode {
  return { name, kind: 'object', doc, ...(children ? { children } : {}), ...(phase ? { phase } : {}) };
}

function method(name: string, signature: string, doc: Doc): ScriptApiNode {
  return { name, kind: 'method', signature, doc };
}

function prop(name: string, doc: Doc): ScriptApiNode {
  return { name, kind: 'property', doc };
}

const SCOPE_LABEL = {
  environment: { tr: 'seçili ortam', en: 'the active environment' },
  collection: { tr: 'koleksiyon', en: 'the collection' },
  global: { tr: 'global', en: 'global' },
};

function scopeMembers(scope: keyof typeof SCOPE_LABEL, withPmExtras: boolean): ScriptApiNode[] {
  const s = SCOPE_LABEL[scope];
  const members = [
    method('get', '(key)', {
      tr: `Değişkeni okur (kapsam: ${s.tr}); yoksa undefined döner.`,
      en: `Reads a variable of ${s.en}; undefined if missing.`,
    }),
    method('set', '(key, value)', {
      tr: `Değişkene yazar (kapsam: ${s.tr}; değer metne çevrilir).`,
      en: `Writes a variable of ${s.en} (value is converted to text).`,
    }),
    method('unset', '(key)', {
      tr: `Değişkeni siler (kapsam: ${s.tr}).`,
      en: `Removes a variable of ${s.en}.`,
    }),
  ];
  if (withPmExtras) {
    members.push(
      method('has', '(key)', {
        tr: `Değişken tanımlıysa true döner (kapsam: ${s.tr}).`,
        en: `True if ${s.en} defines the variable.`,
      }),
      method('toObject', '()', {
        tr: `Değişkenleri { anahtar: değer } nesnesi olarak döner (kapsam: ${s.tr}).`,
        en: `Returns the variables of ${s.en} as a { key: value } object.`,
      }),
    );
  }
  return members;
}

const ENV_NAME = prop('name', {
  tr: 'Seçili ortamın adı; ortam seçili değilse undefined.',
  en: 'Name of the active environment; undefined if none is selected.',
});

function infoMembers(): ScriptApiNode[] {
  return [
    prop('eventName', {
      tr: "Çalışan script'in türü: 'prerequest' ya da 'test'.",
      en: "Kind of the running script: 'prerequest' or 'test'.",
    }),
    prop('requestName', { tr: 'Çalışan isteğin adı.', en: 'Name of the running request.' }),
    prop('requestId', {
      tr: "Kayıtlı isteğin kimliği; kayıtsız istekte undefined.",
      en: 'Id of the saved request; undefined for an unsaved one.',
    }),
    prop('iteration', { tr: 'Yineleme sırası (her zaman 0).', en: 'Iteration index (always 0).' }),
    prop('iterationCount', { tr: 'Yineleme sayısı (her zaman 1).', en: 'Iteration count (always 1).' }),
  ];
}

const SEND_REQUEST = method('sendRequest', '(request, callback)', {
  tr: "Script içinden HTTP isteği gönderir; callback (err, res) alır ya da Promise döner.",
  en: 'Sends an HTTP request from the script; takes a callback (err, res) or returns a Promise.',
});

const TEST = method('test', '(name, fn)', {
  tr: 'Adlandırılmış bir test çalıştırır; fn hata fırlatırsa test başarısız sayılır.',
  en: 'Runs a named test; it fails if fn throws.',
});

const EXPECT = method('expect', '(value)', {
  tr: 'Değer için zincirlenebilir bir beklenti (assertion) başlatır.',
  en: 'Starts a chainable assertion on a value.',
});

const RQ_RESPONSE = obj(
  'response',
  { tr: 'Alınan yanıt (yalnızca post-response).', en: 'The received response (post-response only).' },
  [
    prop('status', { tr: 'HTTP durum kodu.', en: 'HTTP status code.' }),
    prop('statusText', { tr: 'Durum kodunun metin hali.', en: 'Status code as text.' }),
    prop('headers', {
      tr: 'Yanıt başlıkları: [ad, değer] çiftlerinden oluşan dizi.',
      en: 'Response headers: an array of [name, value] pairs.',
    }),
    prop('body', { tr: 'Yanıt gövdesi (metin).', en: 'Response body (text).' }),
    prop('durationMs', { tr: 'Yanıt süresi (ms).', en: 'Response time (ms).' }),
    method('json', '()', { tr: 'Gövdeyi JSON olarak ayrıştırır.', en: 'Parses the body as JSON.' }),
    method('text', '()', { tr: 'Gövdeyi metin olarak döner.', en: 'Returns the body as text.' }),
    method('getHeader', '(name)', {
      tr: 'Yanıt başlığının değerini döner (büyük/küçük harf duyarsız).',
      en: 'Returns a response header value (case-insensitive).',
    }),
  ],
  'post-response',
);

const RQ: ScriptApiNode = obj('rq', { tr: 'Reqster script API\'si.', en: 'Reqster script API.' }, [
  obj('environment', { tr: 'Seçili ortamın değişkenleri.', en: 'Variables of the active environment.' }, [
    ...scopeMembers('environment', false),
    ENV_NAME,
  ]),
  obj(
    'collectionVariables',
    { tr: 'Koleksiyon değişkenleri.', en: 'Collection variables.' },
    scopeMembers('collection', false),
  ),
  obj('globals', { tr: 'Global değişkenler.', en: 'Global variables.' }, scopeMembers('global', false)),
  obj(
    'variables',
    {
      tr: 'Öncelik sırasıyla (ortam → koleksiyon → global) değişken okuma.',
      en: 'Reads variables by precedence (environment → collection → global).',
    },
    [
      method('get', '(key)', {
        tr: 'Değişkeni öncelik sırasıyla arar; yoksa undefined döner.',
        en: 'Looks a variable up by precedence; undefined if missing.',
      }),
      method('replaceIn', '(text)', {
        tr: 'Metindeki {{değişken}} ifadelerini o anki değerlerle değiştirir.',
        en: 'Replaces {{variable}} expressions in the text with their current values.',
      }),
    ],
  ),
  SEND_REQUEST,
  obj('info', { tr: 'Çalışma bilgisi.', en: 'Run information.' }, infoMembers()),
  TEST,
  EXPECT,
  obj(
    'request',
    {
      tr: "Gönderilecek istek; pre-request'te değiştirilebilir, post-response'ta salt okunur.",
      en: 'The request being sent; editable in pre-request, read-only in post-response.',
    },
    [
      prop('method', { tr: 'HTTP yöntemi.', en: 'HTTP method.' }),
      prop('url', { tr: 'İstek adresi.', en: 'Request URL.' }),
      prop('headers', {
        tr: 'İstek başlıkları: { key, value, enabled } dizisi.',
        en: 'Request headers: an array of { key, value, enabled }.',
      }),
      prop('params', {
        tr: 'Sorgu parametreleri: { key, value, enabled } dizisi.',
        en: 'Query parameters: an array of { key, value, enabled }.',
      }),
      prop('body', { tr: 'İstek gövdesi.', en: 'Request body.' }),
    ],
  ),
  RQ_RESPONSE,
]);

function pmStatusGetter(name: string, range: string): ScriptApiNode {
  return prop(name, {
    tr: `Durum kodu ${range} değilse testi başarısız yapar.`,
    en: `Fails the test unless the status code is ${range}.`,
  });
}

// `pm.response.to.have.*` ve `pm.response.to.be.*`; `to.not` altında aynı üyeler tersine çevrilmiş olarak vardır
const PM_RESPONSE_HAVE: ScriptApiNode[] = [
  method('status', '(codeOrText)', {
    tr: 'Durum kodunu (sayı) ya da metnini denetler.',
    en: 'Asserts the status code (number) or its text.',
  }),
  method('header', '(name, value)', {
    tr: 'Başlığın varlığını; değer verilirse eşitliğini denetler.',
    en: 'Asserts the header exists; equals the value if one is given.',
  }),
  method('body', '(expected)', {
    tr: 'Gövdenin boş olmadığını, metne eşitliğini ya da regex eşleşmesini denetler.',
    en: 'Asserts the body is non-empty, equals the text or matches the regex.',
  }),
  method('jsonBody', '()', {
    tr: 'Gövdenin geçerli JSON olduğunu denetler.',
    en: 'Asserts the body is valid JSON.',
  }),
];

const PM_RESPONSE_BE: ScriptApiNode[] = [
  pmStatusGetter('ok', '2xx'),
  pmStatusGetter('success', '2xx'),
  pmStatusGetter('redirection', '3xx'),
  pmStatusGetter('clientError', '4xx'),
  pmStatusGetter('serverError', '5xx'),
  pmStatusGetter('error', '4xx/5xx'),
];

const PM_RESPONSE = obj(
  'response',
  { tr: 'Alınan yanıt (yalnızca post-response).', en: 'The received response (post-response only).' },
  [
    method('json', '()', { tr: 'Gövdeyi JSON olarak ayrıştırır.', en: 'Parses the body as JSON.' }),
    method('text', '()', { tr: 'Gövdeyi metin olarak döner.', en: 'Returns the body as text.' }),
    prop('code', { tr: 'HTTP durum kodu.', en: 'HTTP status code.' }),
    prop('status', { tr: 'Durum kodunun metin hali.', en: 'Status code as text.' }),
    prop('responseTime', { tr: 'Yanıt süresi (ms).', en: 'Response time (ms).' }),
    prop('responseSize', { tr: 'Gövde uzunluğu (karakter).', en: 'Body length (characters).' }),
    obj('headers', { tr: 'Yanıt başlıkları.', en: 'Response headers.' }, [
      method('get', '(name)', {
        tr: 'Yanıt başlığının değerini döner (büyük/küçük harf duyarsız).',
        en: 'Returns a response header value (case-insensitive).',
      }),
      method('has', '(name)', { tr: 'Yanıtta başlık varsa true döner.', en: 'True if the response has the header.' }),
    ]),
    obj('to', { tr: 'Yanıt üzerinde Postman tarzı beklentiler.', en: 'Postman-style assertions on the response.' }, [
      obj('have', { tr: 'Yanıtın içerdiğini denetler.', en: 'Asserts what the response has.' }, PM_RESPONSE_HAVE),
      obj('be', { tr: 'Yanıtın durum sınıfını denetler.', en: 'Asserts the status class of the response.' }, PM_RESPONSE_BE),
      obj('not', { tr: 'Sonraki beklentiyi tersine çevirir.', en: 'Negates the following assertion.' }, [
        obj('have', { tr: 'Yanıtın içermediğini denetler.', en: 'Asserts what the response does not have.' }, PM_RESPONSE_HAVE),
        obj('be', { tr: 'Yanıtın o durum sınıfında olmadığını denetler.', en: 'Asserts the response is not in the status class.' }, PM_RESPONSE_BE),
      ]),
    ]),
  ],
  'post-response',
);

const PM: ScriptApiNode = obj(
  'pm',
  { tr: "Postman uyumluluk katmanı (rq.*'ya yönlenir).", en: 'Postman compatibility layer (delegates to rq.*).' },
  [
    obj('environment', { tr: 'Seçili ortamın değişkenleri.', en: 'Variables of the active environment.' }, [
      ...scopeMembers('environment', true),
      ENV_NAME,
    ]),
    obj(
      'collectionVariables',
      { tr: 'Koleksiyon değişkenleri.', en: 'Collection variables.' },
      scopeMembers('collection', true),
    ),
    obj('globals', { tr: 'Global değişkenler.', en: 'Global variables.' }, scopeMembers('global', true)),
    obj(
      'variables',
      {
        tr: 'Öncelik sırasıyla (ortam → koleksiyon → global) değişken okuma.',
        en: 'Reads variables by precedence (environment → collection → global).',
      },
      [
        method('get', '(key)', {
          tr: 'Değişkeni öncelik sırasıyla arar; yoksa undefined döner.',
          en: 'Looks a variable up by precedence; undefined if missing.',
        }),
        method('has', '(key)', {
          tr: 'Değişken herhangi bir kapsamda tanımlıysa true döner.',
          en: 'True if the variable is defined in any scope.',
        }),
        method('replaceIn', '(text)', {
          tr: 'Metindeki {{değişken}} ifadelerini o anki değerlerle değiştirir.',
          en: 'Replaces {{variable}} expressions in the text with their current values.',
        }),
      ],
    ),
    obj('info', { tr: 'Çalışma bilgisi.', en: 'Run information.' }, infoMembers()),
    obj('request', { tr: 'Gönderilecek istek.', en: 'The request being sent.' }, [
      obj('headers', { tr: 'İstek başlıkları.', en: 'Request headers.' }, [
        method('get', '(name)', {
          tr: 'İstek başlığının değerini döner (büyük/küçük harf duyarsız).',
          en: 'Returns a request header value (case-insensitive).',
        }),
        method('has', '(name)', { tr: 'İstekte başlık varsa true döner.', en: 'True if the request has the header.' }),
        method('add', '({ key, value })', {
          tr: "Başlık ekler (yalnızca pre-request'te).",
          en: 'Adds a header (pre-request only).',
        }),
        method('upsert', '({ key, value })', {
          tr: "Başlığı ekler ya da değerini günceller (yalnızca pre-request'te).",
          en: 'Adds a header or updates its value (pre-request only).',
        }),
        method('remove', '(name)', {
          tr: "Başlığı kaldırır (yalnızca pre-request'te).",
          en: 'Removes a header (pre-request only).',
        }),
        method('toObject', '()', {
          tr: 'Etkin başlıkları { ad: değer } nesnesi olarak döner.',
          en: 'Returns enabled headers as a { name: value } object.',
        }),
      ]),
      obj('url', { tr: 'İstek adresi.', en: 'Request URL.' }, [
        method('toString', '()', { tr: 'Adresi metin olarak döner.', en: 'Returns the URL as text.' }),
      ]),
      prop('method', { tr: 'HTTP yöntemi.', en: 'HTTP method.' }),
      prop('body', { tr: 'İstek gövdesi.', en: 'Request body.' }),
    ]),
    TEST,
    EXPECT,
    SEND_REQUEST,
    PM_RESPONSE,
  ],
);

export const SCRIPT_API: ScriptApiNode[] = [RQ, PM];

function chain(name: string): ScriptApiNode {
  return obj(name, {
    tr: 'Okunabilirlik için zincir sözcüğü; etkisi yok.',
    en: 'Chain word for readability; no effect.',
  });
}

const EQUAL_DOC: Doc = { tr: 'Değerin beklenene (===) eşit olduğunu denetler.', en: 'Asserts strict (===) equality.' };
const INCLUDE_DOC: Doc = {
  tr: 'Metnin/dizinin öğeyi ya da nesnenin anahtarı içerdiğini denetler.',
  en: 'Asserts a string/array contains the item or an object has the key.',
};
const LEAST_DOC: Doc = { tr: 'Değerin en az n olduğunu denetler.', en: 'Asserts the value is at least n.' };
const MOST_DOC: Doc = { tr: 'Değerin en çok n olduğunu denetler.', en: 'Asserts the value is at most n.' };
const ABOVE_DOC: Doc = { tr: "Değerin n'den büyük olduğunu denetler.", en: 'Asserts the value is greater than n.' };
const BELOW_DOC: Doc = { tr: "Değerin n'den küçük olduğunu denetler.", en: 'Asserts the value is less than n.' };
const TYPE_DOC: Doc = {
  tr: "Değerin türünü denetler ('string', 'number', 'object', 'array'…).",
  en: "Asserts the value's type ('string', 'number', 'object', 'array'…).",
};

export const EXPECT_CHAIN: ScriptApiNode[] = [
  obj('not', { tr: 'Sonraki beklentiyi tersine çevirir.', en: 'Negates the following assertion.' }),
  chain('to'),
  chain('be'),
  chain('been'),
  chain('is'),
  chain('have'),
  chain('has'),
  chain('at'),
  chain('that'),
  chain('which'),
  chain('and'),
  prop('exist', { tr: 'Değerin null/undefined olmadığını denetler.', en: 'Asserts the value is not null/undefined.' }),
  prop('exists', { tr: 'Değerin null/undefined olmadığını denetler.', en: 'Asserts the value is not null/undefined.' }),
  prop('true', { tr: 'Değerin true olduğunu denetler.', en: 'Asserts the value is true.' }),
  prop('false', { tr: 'Değerin false olduğunu denetler.', en: 'Asserts the value is false.' }),
  prop('null', { tr: 'Değerin null olduğunu denetler.', en: 'Asserts the value is null.' }),
  prop('undefined', { tr: 'Değerin undefined olduğunu denetler.', en: 'Asserts the value is undefined.' }),
  prop('ok', { tr: 'Değerin truthy olduğunu denetler.', en: 'Asserts the value is truthy.' }),
  prop('empty', {
    tr: 'Metnin, dizinin ya da nesnenin boş olduğunu denetler.',
    en: 'Asserts the string, array or object is empty.',
  }),
  method('a', '(type)', TYPE_DOC),
  method('an', '(type)', TYPE_DOC),
  method('length', '(n)', { tr: 'Uzunluğun n olduğunu denetler.', en: 'Asserts the length is n.' }),
  method('lengthOf', '(n)', { tr: 'Uzunluğun n olduğunu denetler.', en: 'Asserts the length is n.' }),
  method('oneOf', '(list)', {
    tr: 'Değerin listedeki öğelerden biri olduğunu denetler.',
    en: 'Asserts the value is one of the list items.',
  }),
  method('match', '(regex)', {
    tr: 'Değerin düzenli ifadeyle eşleştiğini denetler.',
    en: 'Asserts the value matches the regular expression.',
  }),
  method('least', '(n)', LEAST_DOC),
  method('most', '(n)', MOST_DOC),
  method('within', '(min, max)', {
    tr: 'Değerin min ile max arasında (dahil) olduğunu denetler.',
    en: 'Asserts the value is between min and max (inclusive).',
  }),
  method('equal', '(expected)', EQUAL_DOC),
  method('eql', '(expected)', {
    tr: 'Derin eşitliği (nesne/dizi içeriği) denetler.',
    en: 'Asserts deep equality (object/array contents).',
  }),
  method('include', '(item)', INCLUDE_DOC),
  method('property', '(name)', {
    tr: 'Nesnenin bu adda kendi özelliği olduğunu denetler.',
    en: 'Asserts the object has an own property with this name.',
  }),
  method('above', '(n)', ABOVE_DOC),
  method('below', '(n)', BELOW_DOC),
  method('greaterThan', '(n)', ABOVE_DOC),
  method('lessThan', '(n)', BELOW_DOC),
  method('gte', '(n)', LEAST_DOC),
  method('lte', '(n)', MOST_DOC),
  method('equals', '(expected)', EQUAL_DOC),
  method('eq', '(expected)', EQUAL_DOC),
  obj('deep', {
    tr: 'Sonraki equal/eq/equals derin eşitlik denetler.',
    en: 'Makes the following equal/eq/equals compare deeply.',
  }),
  method('includes', '(item)', INCLUDE_DOC),
  method('contain', '(item)', INCLUDE_DOC),
  method('contains', '(item)', INCLUDE_DOC),
];
