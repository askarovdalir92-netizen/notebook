// Разбирает firebaseConfig, вставленный как JSON или как JS-объект из консоли Firebase.
export function parseConfig(text) {
  if (!text) return null;
  if (typeof text === 'object') return valid(text);
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) return null;
  let s = m[0];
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
  const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'measurementId'];
  const out = {};
  for (const k of keys) if (typeof o[k] === 'string' && o[k]) out[k] = o[k];
  return out.apiKey && out.projectId && out.appId ? out : null;
}
