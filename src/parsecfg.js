// Разбирает firebaseConfig, вставленный как JSON или как JS-объект из консоли Firebase.
export function parseConfig(text) {
  if (!text) return null;
  if (typeof text === 'object') return valid(text);
  const src = String(text);
  // Ищем объект, в котором есть apiKey: фигурные скобки из строк import { … } не мешают.
  const k = src.search(/["']?apiKey["']?\s*:/);
  let st = -1;
  if (k >= 0) st = src.lastIndexOf('{', k); else { const m = src.match(/\{/); st = m ? m.index : -1; }
  if (st < 0) return null;
  let depth = 0, en = -1, q = null;
  for (let i = st; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') q = c;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { en = i; break; }
  }
  if (en < 0) return null;
  let s = src.slice(st, en + 1).replace(/`/g, '"');
  try { return valid(JSON.parse(s)); } catch (e) { /* JS-объект */ }
  s = s
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/'([^'\\]*)'/g, (_, v) => JSON.stringify(v))
    .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
    .replace(/,\s*([}\]])/g, '$1');
  try { return valid(JSON.parse(s)); } catch (e) { return null; }
}
function valid(o) {
  if (!o || typeof o !== 'object') return null;
  const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'measurementId', 'databaseId'];
  const out = {};
  for (const k of keys) if (typeof o[k] === 'string' && o[k]) out[k] = o[k];
  return out.apiKey && out.projectId && out.appId ? out : null;
}
