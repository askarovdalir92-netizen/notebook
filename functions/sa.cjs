// Ключ читается устойчиво: лишний текст вокруг, «умные» кавычки, переносы строк внутри private_key.
function readSA(raw) {
  let t = String(raw || '').trim().replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'");
  if (!t.includes('{') && /^[A-Za-z0-9+/=\s]+$/.test(t) && t.length > 100) { try { t = Buffer.from(t, 'base64').toString('utf8'); } catch (e) { /* не base64 */ } }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) t = t.slice(a, b + 1);
  try { const o = JSON.parse(t); if (o.private_key) return o; } catch (e) { /* разбираем по полям */ }
  const f = k => { const m = t.match(new RegExp('"' + k + '"\\s*:\\s*"([^"]*)"')); return m ? m[1] : ''; };
  const pk = (t.match(/"private_key"\s*:\s*"([\s\S]*?)"\s*[,}]/) || [])[1] || '';
  const o = { project_id: f('project_id'), client_email: f('client_email'), private_key: pk.replace(/\\n/g, '\n') };
  return o.private_key.includes('PRIVATE KEY') && o.client_email ? o : null;
}
module.exports = { readSA };
