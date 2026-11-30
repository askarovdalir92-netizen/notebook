var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/core.js
var core_exports = {};
__export(core_exports, {
  MG: () => MG,
  addDays: () => addDays,
  buildXlsx: () => buildXlsx,
  expandICS: () => expandICS,
  extractActions: () => extractActions,
  fromKey: () => fromKey,
  fromMin: () => fromMin,
  habitOn: () => habitOn,
  habitStreak: () => habitStreak,
  httpsUrl: () => httpsUrl,
  isRec: () => isRec,
  key: () => key,
  monday: () => monday,
  occDone: () => occDone,
  occursOn: () => occursOn,
  pad: () => pad,
  parseICS: () => parseICS,
  parseLocal: () => parseLocal,
  toMin: () => toMin,
  zonedToUtc: () => zonedToUtc
});
module.exports = __toCommonJS(core_exports);

// node_modules/fflate/esm/index.mjs
var import_module = require("module");
var require2 = (0, import_module.createRequire)("/");
var Worker;
try {
  Worker = require2("worker_threads").Worker;
} catch (e) {
}
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0,
  /* unused */
  0,
  0,
  /* impossible */
  0
]);
var fdeb = new u8([
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13,
  /* unused */
  0,
  0
]);
var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
var freb = function(eb, start) {
  var b = new u16(31);
  for (var i2 = 0; i2 < 31; ++i2) {
    b[i2] = start += 1 << eb[i2 - 1];
  }
  var r = new i32(b[30]);
  for (var i2 = 1; i2 < 30; ++i2) {
    for (var j = b[i2]; j < b[i2 + 1]; ++j) {
      r[j] = j - b[i2] << 5 | i2;
    }
  }
  return { b, r };
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (i = 0; i < 32768; ++i) {
  x = (i & 43690) >> 1 | (i & 21845) << 1;
  x = (x & 52428) >> 2 | (x & 13107) << 2;
  x = (x & 61680) >> 4 | (x & 3855) << 4;
  rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var x;
var i;
var hMap = (function(cd, mb, r) {
  var s = cd.length;
  var i2 = 0;
  var l = new u16(mb);
  for (; i2 < s; ++i2) {
    if (cd[i2])
      ++l[cd[i2] - 1];
  }
  var le = new u16(mb);
  for (i2 = 1; i2 < mb; ++i2) {
    le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
  }
  var co;
  if (r) {
    co = new u16(1 << mb);
    var rvb = 15 - mb;
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        var sv = i2 << 4 | cd[i2];
        var r_1 = mb - cd[i2];
        var v = le[cd[i2] - 1]++ << r_1;
        for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
          co[rev[v] >> rvb] = sv;
        }
      }
    }
  } else {
    co = new u16(s);
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
      }
    }
  }
  return co;
});
var flt = new u8(288);
for (i = 0; i < 144; ++i)
  flt[i] = 8;
var i;
for (i = 144; i < 256; ++i)
  flt[i] = 9;
var i;
for (i = 256; i < 280; ++i)
  flt[i] = 7;
var i;
for (i = 280; i < 288; ++i)
  flt[i] = 8;
var i;
var fdt = new u8(32);
for (i = 0; i < 32; ++i)
  fdt[i] = 5;
var i;
var flm = /* @__PURE__ */ hMap(flt, 9, 0);
var fdm = /* @__PURE__ */ hMap(fdt, 5, 0);
var shft = function(p) {
  return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  return new u8(v.subarray(s, e));
};
var ec = [
  "unexpected EOF",
  "invalid block type",
  "invalid length/literal",
  "invalid distance",
  "stream finished",
  "no stream handler",
  ,
  "no callback",
  "invalid UTF-8 data",
  "extra field too long",
  "date not in range 1980-2099",
  "filename too long",
  "stream finishing",
  "invalid zip data"
  // determined by unknown compression method
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var wbits = function(d, p, v) {
  v <<= p & 7;
  var o = p / 8 | 0;
  d[o] |= v;
  d[o + 1] |= v >> 8;
};
var wbits16 = function(d, p, v) {
  v <<= p & 7;
  var o = p / 8 | 0;
  d[o] |= v;
  d[o + 1] |= v >> 8;
  d[o + 2] |= v >> 16;
};
var hTree = function(d, mb) {
  var t = [];
  for (var i2 = 0; i2 < d.length; ++i2) {
    if (d[i2])
      t.push({ s: i2, f: d[i2] });
  }
  var s = t.length;
  var t2 = t.slice();
  if (!s)
    return { t: et, l: 0 };
  if (s == 1) {
    var v = new u8(t[0].s + 1);
    v[t[0].s] = 1;
    return { t: v, l: 1 };
  }
  t.sort(function(a, b) {
    return a.f - b.f;
  });
  t.push({ s: -1, f: 25001 });
  var l = t[0], r = t[1], i0 = 0, i1 = 1, i22 = 2;
  t[0] = { s: -1, f: l.f + r.f, l, r };
  while (i1 != s - 1) {
    l = t[t[i0].f < t[i22].f ? i0++ : i22++];
    r = t[i0 != i1 && t[i0].f < t[i22].f ? i0++ : i22++];
    t[i1++] = { s: -1, f: l.f + r.f, l, r };
  }
  var maxSym = t2[0].s;
  for (var i2 = 1; i2 < s; ++i2) {
    if (t2[i2].s > maxSym)
      maxSym = t2[i2].s;
  }
  var tr = new u16(maxSym + 1);
  var mbt = ln(t[i1 - 1], tr, 0);
  if (mbt > mb) {
    var i2 = 0, dt = 0;
    var lft = mbt - mb, cst = 1 << lft;
    t2.sort(function(a, b) {
      return tr[b.s] - tr[a.s] || a.f - b.f;
    });
    for (; i2 < s; ++i2) {
      var i2_1 = t2[i2].s;
      if (tr[i2_1] > mb) {
        dt += cst - (1 << mbt - tr[i2_1]);
        tr[i2_1] = mb;
      } else
        break;
    }
    dt >>= lft;
    while (dt > 0) {
      var i2_2 = t2[i2].s;
      if (tr[i2_2] < mb)
        dt -= 1 << mb - tr[i2_2]++ - 1;
      else
        ++i2;
    }
    for (; i2 >= 0 && dt; --i2) {
      var i2_3 = t2[i2].s;
      if (tr[i2_3] == mb) {
        --tr[i2_3];
        ++dt;
      }
    }
    mbt = mb;
  }
  return { t: new u8(tr), l: mbt };
};
var ln = function(n, l, d) {
  return n.s == -1 ? Math.max(ln(n.l, l, d + 1), ln(n.r, l, d + 1)) : l[n.s] = d;
};
var lc = function(c) {
  var s = c.length;
  while (s && !c[--s])
    ;
  var cl = new u16(++s);
  var cli = 0, cln = c[0], cls = 1;
  var w = function(v) {
    cl[cli++] = v;
  };
  for (var i2 = 1; i2 <= s; ++i2) {
    if (c[i2] == cln && i2 != s)
      ++cls;
    else {
      if (!cln && cls > 2) {
        for (; cls > 138; cls -= 138)
          w(32754);
        if (cls > 2) {
          w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
          cls = 0;
        }
      } else if (cls > 3) {
        w(cln), --cls;
        for (; cls > 6; cls -= 6)
          w(8304);
        if (cls > 2)
          w(cls - 3 << 5 | 8208), cls = 0;
      }
      while (cls--)
        w(cln);
      cls = 1;
      cln = c[i2];
    }
  }
  return { c: cl.subarray(0, cli), n: s };
};
var clen = function(cf, cl) {
  var l = 0;
  for (var i2 = 0; i2 < cl.length; ++i2)
    l += cf[i2] * cl[i2];
  return l;
};
var wfblk = function(out, pos, dat) {
  var s = dat.length;
  var o = shft(pos + 2);
  out[o] = s & 255;
  out[o + 1] = s >> 8;
  out[o + 2] = out[o] ^ 255;
  out[o + 3] = out[o + 1] ^ 255;
  for (var i2 = 0; i2 < s; ++i2)
    out[o + i2 + 4] = dat[i2];
  return (o + 4 + s) * 8;
};
var wblk = function(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
  wbits(out, p++, final);
  ++lf[256];
  var _a2 = hTree(lf, 15), dlt = _a2.t, mlb = _a2.l;
  var _b2 = hTree(df, 15), ddt = _b2.t, mdb = _b2.l;
  var _c = lc(dlt), lclt = _c.c, nlc = _c.n;
  var _d = lc(ddt), lcdt = _d.c, ndc = _d.n;
  var lcfreq = new u16(19);
  for (var i2 = 0; i2 < lclt.length; ++i2)
    ++lcfreq[lclt[i2] & 31];
  for (var i2 = 0; i2 < lcdt.length; ++i2)
    ++lcfreq[lcdt[i2] & 31];
  var _e = hTree(lcfreq, 7), lct = _e.t, mlcb = _e.l;
  var nlcc = 19;
  for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc)
    ;
  var flen = bl + 5 << 3;
  var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
  var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
  if (bs >= 0 && flen <= ftlen && flen <= dtlen)
    return wfblk(out, p, dat.subarray(bs, bs + bl));
  var lm, ll, dm, dl;
  wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
  if (dtlen < ftlen) {
    lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
    var llm = hMap(lct, mlcb, 0);
    wbits(out, p, nlc - 257);
    wbits(out, p + 5, ndc - 1);
    wbits(out, p + 10, nlcc - 4);
    p += 14;
    for (var i2 = 0; i2 < nlcc; ++i2)
      wbits(out, p + 3 * i2, lct[clim[i2]]);
    p += 3 * nlcc;
    var lcts = [lclt, lcdt];
    for (var it = 0; it < 2; ++it) {
      var clct = lcts[it];
      for (var i2 = 0; i2 < clct.length; ++i2) {
        var len = clct[i2] & 31;
        wbits(out, p, llm[len]), p += lct[len];
        if (len > 15)
          wbits(out, p, clct[i2] >> 5 & 127), p += clct[i2] >> 12;
      }
    }
  } else {
    lm = flm, ll = flt, dm = fdm, dl = fdt;
  }
  for (var i2 = 0; i2 < li; ++i2) {
    var sym = syms[i2];
    if (sym > 255) {
      var len = sym >> 18 & 31;
      wbits16(out, p, lm[len + 257]), p += ll[len + 257];
      if (len > 7)
        wbits(out, p, sym >> 23 & 31), p += fleb[len];
      var dst = sym & 31;
      wbits16(out, p, dm[dst]), p += dl[dst];
      if (dst > 3)
        wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
    } else {
      wbits16(out, p, lm[sym]), p += ll[sym];
    }
  }
  wbits16(out, p, lm[256]);
  return p + ll[256];
};
var deo = /* @__PURE__ */ new i32([65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632]);
var et = /* @__PURE__ */ new u8(0);
var dflt = function(dat, lvl, plvl, pre, post, st) {
  var s = st.z || dat.length;
  var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
  var w = o.subarray(pre, o.length - post);
  var lst = st.l;
  var pos = (st.r || 0) & 7;
  if (lvl) {
    if (pos)
      w[0] = st.r >> 3;
    var opt = deo[lvl - 1];
    var n = opt >> 13, c = opt & 8191;
    var msk_1 = (1 << plvl) - 1;
    var prev = st.p || new u16(32768), head = st.h || new u16(msk_1 + 1);
    var bs1_1 = Math.ceil(plvl / 3), bs2_1 = 2 * bs1_1;
    var hsh = function(i3) {
      return (dat[i3] ^ dat[i3 + 1] << bs1_1 ^ dat[i3 + 2] << bs2_1) & msk_1;
    };
    var syms = new i32(25e3);
    var lf = new u16(288), df = new u16(32);
    var lc_1 = 0, eb = 0, i2 = st.i || 0, li = 0, wi = st.w || 0, bs = 0;
    for (; i2 + 2 < s; ++i2) {
      var hv = hsh(i2);
      var imod = i2 & 32767, pimod = head[hv];
      prev[imod] = pimod;
      head[hv] = imod;
      if (wi <= i2) {
        var rem = s - i2;
        if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
          pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i2 - bs, pos);
          li = lc_1 = eb = 0, bs = i2;
          for (var j = 0; j < 286; ++j)
            lf[j] = 0;
          for (var j = 0; j < 30; ++j)
            df[j] = 0;
        }
        var l = 2, d = 0, ch_1 = c, dif = imod - pimod & 32767;
        if (rem > 2 && hv == hsh(i2 - dif)) {
          var maxn = Math.min(n, rem) - 1;
          var maxd = Math.min(32767, i2);
          var ml = Math.min(258, rem);
          while (dif <= maxd && --ch_1 && imod != pimod) {
            if (dat[i2 + l] == dat[i2 + l - dif]) {
              var nl = 0;
              for (; nl < ml && dat[i2 + nl] == dat[i2 + nl - dif]; ++nl)
                ;
              if (nl > l) {
                l = nl, d = dif;
                if (nl > maxn)
                  break;
                var mmd = Math.min(dif, nl - 2);
                var md = 0;
                for (var j = 0; j < mmd; ++j) {
                  var ti = i2 - dif + j & 32767;
                  var pti = prev[ti];
                  var cd = ti - pti & 32767;
                  if (cd > md)
                    md = cd, pimod = ti;
                }
              }
            }
            imod = pimod, pimod = prev[imod];
            dif += imod - pimod & 32767;
          }
        }
        if (d) {
          syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
          var lin = revfl[l] & 31, din = revfd[d] & 31;
          eb += fleb[lin] + fdeb[din];
          ++lf[257 + lin];
          ++df[din];
          wi = i2 + l;
          ++lc_1;
        } else {
          syms[li++] = dat[i2];
          ++lf[dat[i2]];
        }
      }
    }
    for (i2 = Math.max(i2, wi); i2 < s; ++i2) {
      syms[li++] = dat[i2];
      ++lf[dat[i2]];
    }
    pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i2 - bs, pos);
    if (!lst) {
      st.r = pos & 7 | w[pos / 8 | 0] << 3;
      pos -= 7;
      st.h = head, st.p = prev, st.i = i2, st.w = wi;
    }
  } else {
    for (var i2 = st.w || 0; i2 < s + lst; i2 += 65535) {
      var e = i2 + 65535;
      if (e >= s) {
        w[pos / 8 | 0] = lst;
        e = s;
      }
      pos = wfblk(w, pos + 1, dat.subarray(i2, e));
    }
    st.i = s;
  }
  return slc(o, 0, pre + shft(pos) + post);
};
var crct = /* @__PURE__ */ (function() {
  var t = new Int32Array(256);
  for (var i2 = 0; i2 < 256; ++i2) {
    var c = i2, k = 9;
    while (--k)
      c = (c & 1 && -306674912) ^ c >>> 1;
    t[i2] = c;
  }
  return t;
})();
var crc = function() {
  var c = -1;
  return {
    p: function(d) {
      var cr = c;
      for (var i2 = 0; i2 < d.length; ++i2)
        cr = crct[cr & 255 ^ d[i2]] ^ cr >>> 8;
      c = cr;
    },
    d: function() {
      return ~c;
    }
  };
};
var dopt = function(dat, opt, pre, post, st) {
  if (!st) {
    st = { l: 1 };
    if (opt.dictionary) {
      var dict = opt.dictionary.subarray(-32768);
      var newDat = new u8(dict.length + dat.length);
      newDat.set(dict);
      newDat.set(dat, dict.length);
      dat = newDat;
      st.w = dict.length;
    }
  }
  return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
};
var mrg = function(a, b) {
  var o = {};
  for (var k in a)
    o[k] = a[k];
  for (var k in b)
    o[k] = b[k];
  return o;
};
var wbytes = function(d, b, v) {
  for (; v; ++b)
    d[b] = v, v >>>= 8;
};
function deflateSync(data, opts) {
  return dopt(data, opts || {}, 0, 0);
}
var fltn = function(d, p, t, o) {
  for (var k in d) {
    var val = d[k], n = p + k, op = o;
    if (Array.isArray(val))
      op = mrg(o, val[1]), val = val[0];
    if (val instanceof u8)
      t[n] = [val, op];
    else {
      t[n += "/"] = [new u8(0), op];
      fltn(val, n, t, o);
    }
  }
};
var te = typeof TextEncoder != "undefined" && /* @__PURE__ */ new TextEncoder();
var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
var tds = 0;
try {
  td.decode(et, { stream: true });
  tds = 1;
} catch (e) {
}
function strToU8(str, latin1) {
  if (latin1) {
    var ar_1 = new u8(str.length);
    for (var i2 = 0; i2 < str.length; ++i2)
      ar_1[i2] = str.charCodeAt(i2);
    return ar_1;
  }
  if (te)
    return te.encode(str);
  var l = str.length;
  var ar = new u8(str.length + (str.length >> 1));
  var ai = 0;
  var w = function(v) {
    ar[ai++] = v;
  };
  for (var i2 = 0; i2 < l; ++i2) {
    if (ai + 5 > ar.length) {
      var n = new u8(ai + 8 + (l - i2 << 1));
      n.set(ar);
      ar = n;
    }
    var c = str.charCodeAt(i2);
    if (c < 128 || latin1)
      w(c);
    else if (c < 2048)
      w(192 | c >> 6), w(128 | c & 63);
    else if (c > 55295 && c < 57344)
      c = 65536 + (c & 1023 << 10) | str.charCodeAt(++i2) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);
    else
      w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
  }
  return slc(ar, 0, ai);
}
var exfl = function(ex) {
  var le = 0;
  if (ex) {
    for (var k in ex) {
      var l = ex[k].length;
      if (l > 65535)
        err(9);
      le += l + 4;
    }
  }
  return le;
};
var wzh = function(d, b, f, fn, u, c, ce, co) {
  var fl2 = fn.length, ex = f.extra, col = co && co.length;
  var exl = exfl(ex);
  wbytes(d, b, ce != null ? 33639248 : 67324752), b += 4;
  if (ce != null)
    d[b++] = 20, d[b++] = f.os;
  d[b] = 20, b += 2;
  d[b++] = f.flag << 1 | (c < 0 && 8), d[b++] = u && 8;
  d[b++] = f.compression & 255, d[b++] = f.compression >> 8;
  var dt = new Date(f.mtime == null ? Date.now() : f.mtime), y = dt.getFullYear() - 1980;
  if (y < 0 || y > 119)
    err(10);
  wbytes(d, b, y << 25 | dt.getMonth() + 1 << 21 | dt.getDate() << 16 | dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1), b += 4;
  if (c != -1) {
    wbytes(d, b, f.crc);
    wbytes(d, b + 4, c < 0 ? -c - 2 : c);
    wbytes(d, b + 8, f.size);
  }
  wbytes(d, b + 12, fl2);
  wbytes(d, b + 14, exl), b += 16;
  if (ce != null) {
    wbytes(d, b, col);
    wbytes(d, b + 6, f.attrs);
    wbytes(d, b + 10, ce), b += 14;
  }
  d.set(fn, b);
  b += fl2;
  if (exl) {
    for (var k in ex) {
      var exf = ex[k], l = exf.length;
      wbytes(d, b, +k);
      wbytes(d, b + 2, l);
      d.set(exf, b + 4), b += 4 + l;
    }
  }
  if (col)
    d.set(co, b), b += col;
  return b;
};
var wzf = function(o, b, c, d, e) {
  wbytes(o, b, 101010256);
  wbytes(o, b + 8, c);
  wbytes(o, b + 10, c);
  wbytes(o, b + 12, d);
  wbytes(o, b + 16, e);
};
function zipSync(data, opts) {
  if (!opts)
    opts = {};
  var r = {};
  var files = [];
  fltn(data, "", r, opts);
  var o = 0;
  var tot = 0;
  for (var fn in r) {
    var _a2 = r[fn], file = _a2[0], p = _a2[1];
    var compression = p.level == 0 ? 0 : 8;
    var f = strToU8(fn), s = f.length;
    var com = p.comment, m = com && strToU8(com), ms = m && m.length;
    var exl = exfl(p.extra);
    if (s > 65535)
      err(11);
    var d = compression ? deflateSync(file, p) : file, l = d.length;
    var c = crc();
    c.p(file);
    files.push(mrg(p, {
      size: file.length,
      crc: c.d(),
      c: d,
      f,
      m,
      u: s != fn.length || m && com.length != ms,
      o,
      compression
    }));
    o += 30 + s + exl + l;
    tot += 76 + 2 * (s + exl) + (ms || 0) + l;
  }
  var out = new u8(tot + 22), oe = o, cdl = tot - o;
  for (var i2 = 0; i2 < files.length; ++i2) {
    var f = files[i2];
    wzh(out, f.o, f, f.f, f.u, f.c.length);
    var badd = 30 + f.f.length + exfl(f.extra);
    out.set(f.c, f.o + badd);
    wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m), o += 16 + badd + (f.m ? f.m.length : 0);
  }
  wzf(out, o, files.length, cdl, oe);
  return out;
}

// src/core.js
var pad = (n) => String(n).padStart(2, "0");
var key = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
var fromKey = (k) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
var addDays = (d, n) => {
  const x2 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x2.setDate(x2.getDate() + n);
  return x2;
};
var toMin = (t) => t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null;
var fromMin = (m) => pad(Math.floor(m / 60) % 24) + ":" + pad(m % 60);
var monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
var httpsUrl = (s) => {
  const m = String(s || "").match(/https:\/\/[^\s<>"']+/);
  return m ? m[0] : null;
};
var MG = ["\u044F\u043D\u0432\u0430\u0440\u044F", "\u0444\u0435\u0432\u0440\u0430\u043B\u044F", "\u043C\u0430\u0440\u0442\u0430", "\u0430\u043F\u0440\u0435\u043B\u044F", "\u043C\u0430\u044F", "\u0438\u044E\u043D\u044F", "\u0438\u044E\u043B\u044F", "\u0430\u0432\u0433\u0443\u0441\u0442\u0430", "\u0441\u0435\u043D\u0442\u044F\u0431\u0440\u044F", "\u043E\u043A\u0442\u044F\u0431\u0440\u044F", "\u043D\u043E\u044F\u0431\u0440\u044F", "\u0434\u0435\u043A\u0430\u0431\u0440\u044F"];
var isRec = (it) => !!(it.repeat && it.repeat.freq && it.repeat.freq !== "none");
function occursOn(it, k) {
  if (!it.date) return false;
  if (!isRec(it)) return it.date === k;
  if (k < it.date) return false;
  const r = it.repeat;
  if (r.until && k > r.until) return false;
  if ((it.exdates || []).includes(k)) return false;
  const d = fromKey(k), s = fromKey(it.date);
  if (r.freq === "daily") return true;
  if (r.freq === "weekdays") {
    const w = d.getDay();
    return w > 0 && w < 6;
  }
  if (r.freq === "weekly") return d.getDay() === s.getDay();
  if (r.freq === "monthly") return d.getDate() === s.getDate();
  return false;
}
var occDone = (it, k) => isRec(it) ? (it.doneDates || []).includes(k) : !!it.done;
var habitOn = (h, d) => !h.days || !h.days.length || h.days.includes(d.getDay());
function habitStreak(h, today = /* @__PURE__ */ new Date()) {
  const log = new Set(h.log || []);
  let d = addDays(today, 0), n = 0, guard = 0;
  if (!log.has(key(d))) d = addDays(d, -1);
  while (guard++ < 800) {
    if (habitOn(h, d)) {
      if (log.has(key(d))) n++;
      else break;
    }
    d = addDays(d, -1);
    if (h.created && d.getTime() < h.created - 864e5) break;
  }
  return n;
}
var MRX = { "\u044F\u043D\u0432": 0, "\u0444\u0435\u0432": 1, "\u043C\u0430\u0440": 2, "\u0430\u043F\u0440": 3, "\u043C\u0430\u044F": 4, "\u043C\u0430\u0439": 4, "\u0438\u044E\u043D": 5, "\u0438\u044E\u043B": 6, "\u0430\u0432\u0433": 7, "\u0441\u0435\u043D": 8, "\u043E\u043A\u0442": 9, "\u043D\u043E\u044F": 10, "\u0434\u0435\u043A": 11 };
function parseLocal(text, n = /* @__PURE__ */ new Date()) {
  let s = " " + text + " ";
  const r = { type: "task", priority: "normal", tags: [], date: null, start: null, end: null, remind: null, comment: "", people: [], place: "", repeat: null };
  s = s.replace(/#([\p{L}\d_-]+)/gu, (_, t2) => {
    r.tags.push(t2.toLowerCase());
    return " ";
  });
  s = s.replace(/\s(?:тег|теги|тегом|тегами)\s+([^,.;!?]+)/giu, (_, t2) => {
    r.tags.push(...t2.trim().toLowerCase().split(/\s+/));
    return " ";
  });
  r.tags = [...new Set(r.tags)];
  const u = httpsUrl(s);
  if (u) {
    r.place = u;
    s = s.replace(u, " ");
  }
  if (/срочн/i.test(s)) {
    r.priority = "urgent";
    s = s.replace(/\s(очень\s)?срочн\S*/gi, " ");
  } else if (/важн/i.test(s)) {
    r.priority = "high";
    s = s.replace(/\s(очень\s)?важн\S*/gi, " ");
  }
  const rp = [[/\s(каждый день|ежедневно)/i, "daily"], [/\s(по будням|каждый будний день)/i, "weekdays"], [/\s(каждую неделю|еженедельно)/i, "weekly"], [/\s(каждый месяц|ежемесячно)/i, "monthly"]];
  for (const [rx, f] of rp) {
    const m2 = s.match(rx);
    if (m2) {
      r.repeat = { freq: f, until: null };
      s = s.replace(m2[0], " ");
      break;
    }
  }
  const rm = s.match(/напомн\S*\s+за\s+(\d+)?\s*(мин\S*|час\S*|полчаса|дн\S*|день|сутки)/i);
  if (rm) {
    const k = +(rm[1] || 1);
    r.remind = /полчаса/i.test(rm[2]) ? 30 : /час/i.test(rm[2]) ? k * 60 : /д|сут/i.test(rm[2]) ? k * 1440 : k;
    s = s.replace(rm[0], " ");
  }
  let m;
  if (m = s.match(/\sпослезавтра/i)) {
    r.date = key(addDays(n, 2));
    s = s.replace(m[0], " ");
  } else if (m = s.match(/\sзавтра/i)) {
    r.date = key(addDays(n, 1));
    s = s.replace(m[0], " ");
  } else if (m = s.match(/\sсегодня/i)) {
    r.date = key(n);
    s = s.replace(m[0], " ");
  } else if (m = s.match(/\s(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=[\s,;!?])/)) {
    let y = m[3] ? +m[3] : n.getFullYear();
    if (y < 100) y += 2e3;
    r.date = key(new Date(y, +m[2] - 1, +m[1]));
    s = s.replace(m[0], " ");
  } else if (m = s.match(/\s(\d{1,2})\s+(янв|фев|мар|апр|мая|май|июн|июл|авг|сен|окт|ноя|дек)\S*/i)) {
    const d = new Date(n.getFullYear(), MRX[m[2].toLowerCase()], +m[1]);
    if (key(d) < key(n)) d.setFullYear(d.getFullYear() + 1);
    r.date = key(d);
    s = s.replace(m[0], " ");
  } else if (m = s.match(/\s(?:в|во|по)\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)\S*/i)) {
    const map = { "\u043F\u043E\u043D\u0435\u0434\u0435\u043B\u044C\u043D\u0438\u043A": 1, "\u0432\u0442\u043E\u0440\u043D\u0438\u043A": 2, "\u0441\u0440\u0435\u0434\u0443": 3, "\u0447\u0435\u0442\u0432\u0435\u0440\u0433": 4, "\u043F\u044F\u0442\u043D\u0438\u0446\u0443": 5, "\u0441\u0443\u0431\u0431\u043E\u0442\u0443": 6, "\u0432\u043E\u0441\u043A\u0440\u0435\u0441\u0435\u043D\u044C\u0435": 0 };
    const diff = (map[m[1].toLowerCase()] - n.getDay() + 7) % 7 || 7;
    r.date = key(addDays(n, diff));
    if (/^\s*по/i.test(m[0]) && !r.repeat) r.repeat = { freq: "weekly", until: null };
    s = s.replace(m[0], " ");
  } else if (m = s.match(/\s(?:до|к|ко)\s+(понедельник|вторник|сред|четверг|пятниц|суббот|воскресень)\S*/i)) {
    const map = { "\u043F\u043E\u043D\u0435\u0434\u0435\u043B\u044C\u043D\u0438\u043A": 1, "\u0432\u0442\u043E\u0440\u043D\u0438\u043A": 2, "\u0441\u0440\u0435\u0434": 3, "\u0447\u0435\u0442\u0432\u0435\u0440\u0433": 4, "\u043F\u044F\u0442\u043D\u0438\u0446": 5, "\u0441\u0443\u0431\u0431\u043E\u0442": 6, "\u0432\u043E\u0441\u043A\u0440\u0435\u0441\u0435\u043D\u044C": 0 };
    const diff = (map[m[1].toLowerCase()] - n.getDay() + 7) % 7 || 7;
    r.date = key(addDays(n, diff));
    s = s.replace(m[0], " ");
  }
  const T = "(\\d{1,2})(?:[:.](\\d{2}))?";
  if (m = s.match(new RegExp("\\s(?:\u0441\\s+)?" + T + "\\s*(?:-|\u2013|\u2014|\u0434\u043E)\\s*" + T + "(?=[\\s,.;!?])", "i"))) {
    const a = +m[1] * 60 + (+m[2] || 0), b = +m[3] * 60 + (+m[4] || 0);
    if (a < 1440 && b < 1440 && (m[2] || m[4] || /с\s/i.test(m[0]))) {
      r.start = fromMin(a);
      r.end = fromMin(b);
      s = s.replace(m[0], " ");
    }
  }
  if (!r.start && (m = s.match(new RegExp("\\s(?:\u0432|\u043D\u0430)\\s+" + T + "(?=[\\s,.;!?])", "i")) || s.match(/\s(\d{1,2})[:](\d{2})(?=[\s,.;!?])/))) {
    const a = +m[1] * 60 + (+m[2] || 0);
    if (a < 1440) {
      r.start = fromMin(a);
      s = s.replace(m[0], " ");
    }
  }
  if (/встреч|созвон|звонок|совещан|переговор|планёрк|планерк|zoom|зум/i.test(text)) r.type = "meeting";
  if (r.start && !r.end && r.type === "meeting") r.end = fromMin(Math.min(toMin(r.start) + 60, 1439));
  if ((r.start || r.repeat) && !r.date) r.date = key(n);
  if (r.type === "meeting" && r.start && r.remind == null) r.remind = 15;
  const t = s.replace(/\s+/g, " ").trim().replace(/^[,.\-–\s]+|[,.\-–\s]+$/g, "");
  r.title = t ? t[0].toUpperCase() + t.slice(1) : text.trim();
  return r;
}
var ACTION_RX = /(нужно|надо|необходимо|должн|сделать|подготов|отправ|позвон|напис|согласов|договорил|провер|созвон|встрет|подпис|выстав|скин|присл|пришл|обнов|запуст)/i;
function extractActions(text, n = /* @__PURE__ */ new Date()) {
  return String(text || "").split(/(?<=[.!?;])\s+|\n+/).map((x2) => x2.trim().replace(/^[-–•*\d.)\s]+/, "")).filter((x2) => x2.length > 4 && ACTION_RX.test(x2)).slice(0, 15).map((x2) => {
    const p = parseLocal(x2, n);
    return { title: p.title.replace(/^(нужно|надо|необходимо|договорились)\s*,?\s*/i, "").replace(/^./, (c) => c.toUpperCase()).slice(0, 200), date: p.date, start: p.start, priority: p.priority };
  });
}
function tzOffsetMin(ms, tz) {
  try {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const p = {};
    for (const x2 of f.formatToParts(new Date(ms))) p[x2.type] = x2.value;
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms) / 6e4;
  } catch (e) {
    return null;
  }
}
function zonedToUtc(y, mo, d, h, mi, tz) {
  const guess = Date.UTC(y, mo, d, h, mi);
  const o1 = tzOffsetMin(guess, tz);
  if (o1 == null) return new Date(y, mo, d, h, mi).getTime();
  const t1 = guess - o1 * 6e4;
  const o2 = tzOffsetMin(t1, tz);
  return o2 === o1 ? t1 : guess - o2 * 6e4;
}
var WDK = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
function unesc(v) {
  return String(v || "").replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();
}
function parseDT(v, params) {
  const m = String(v).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!m) return null;
  const allDay = /VALUE=DATE(?!-)/i.test(params || "") || !m[4];
  const tz = ((params || "").match(/TZID=([^;:]+)/i) || [])[1];
  return { allDay, y: +m[1], mo: +m[2] - 1, d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), utc: !!m[7], tz: tz ? tz.replace(/^"|"$/g, "") : null };
}
function dtToMs(t) {
  if (t.allDay) return new Date(t.y, t.mo, t.d).getTime();
  if (t.utc) return Date.UTC(t.y, t.mo, t.d, t.h, t.mi);
  if (t.tz) return zonedToUtc(t.y, t.mo, t.d, t.h, t.mi, t.tz);
  return new Date(t.y, t.mo, t.d, t.h, t.mi).getTime();
}
function durMs(v) {
  const m = String(v || "").match(/P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/);
  if (!m) return 0;
  return ((+m[1] || 0) * 7 * 1440 + (+m[2] || 0) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0)) * 6e4 + (+m[5] || 0) * 1e3;
}
function parseICS(text) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const evs = [];
  let cur = null;
  for (const ln2 of lines) {
    if (ln2 === "BEGIN:VEVENT") {
      cur = { exdates: [] };
      continue;
    }
    if (ln2 === "END:VEVENT") {
      if (cur && cur.start) evs.push(cur);
      cur = null;
      continue;
    }
    if (!cur) continue;
    const i2 = ln2.indexOf(":");
    if (i2 < 0) continue;
    const head = ln2.slice(0, i2), val = ln2.slice(i2 + 1), name = head.split(";")[0].toUpperCase(), params = head.slice(name.length);
    if (name === "DTSTART") cur.start = parseDT(val, params);
    else if (name === "DTEND") cur.end = parseDT(val, params);
    else if (name === "DURATION") cur.dur = durMs(val);
    else if (name === "SUMMARY") cur.title = unesc(val);
    else if (name === "LOCATION") cur.location = unesc(val);
    else if (name === "DESCRIPTION") cur.desc = unesc(val).slice(0, 500);
    else if (name === "UID") cur.uid = val.trim();
    else if (name === "STATUS") cur.status = val.trim().toUpperCase();
    else if (name === "RRULE") cur.rrule = Object.fromEntries(val.split(";").map((p) => p.split("=")).map(([a, b]) => [a.toUpperCase(), b]));
    else if (name === "EXDATE") for (const x2 of val.split(",")) {
      const t = parseDT(x2, params);
      if (t) cur.exdates.push(t);
    }
    else if (name === "RECURRENCE-ID") cur.recId = parseDT(val, params);
  }
  return evs.filter((e) => e.status !== "CANCELLED");
}
function expandICS(evs, fromMs, toMs) {
  const out = [], overrides = /* @__PURE__ */ new Map();
  for (const e of evs) if (e.recId && e.uid) {
    const s = overrides.get(e.uid) || /* @__PURE__ */ new Set();
    s.add(key(new Date(dtToMs(e.recId))));
    overrides.set(e.uid, s);
  }
  for (const e of evs) {
    const s0 = dtToMs(e.start), len = e.end ? Math.max(0, dtToMs(e.end) - s0) : e.dur || (e.start.allDay ? 864e5 : 36e5);
    const push = (st) => {
      if (st + len >= fromMs && st <= toMs) out.push({ title: e.title || "(\u0431\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F)", start: st, end: st + len, allDay: e.start.allDay, location: e.location || "", desc: e.desc || "", uid: e.uid || "" });
    };
    if (!e.rrule || e.recId) {
      push(s0);
      continue;
    }
    const r = e.rrule, freq = r.FREQ, iv = Math.max(1, +r.INTERVAL || 1), count = +r.COUNT || 0;
    const until = r.UNTIL ? dtToMs(parseDT(r.UNTIL, "")) + (/T/.test(r.UNTIL) ? 0 : 864e5 - 1) : Infinity;
    const ex = new Set(e.exdates.map((t) => key(new Date(dtToMs(t))))), ov = overrides.get(e.uid) || /* @__PURE__ */ new Set();
    const byday = (r.BYDAY || "").split(",").filter(Boolean).map((x2) => {
      const m = x2.match(/^([+-]?\d+)?([A-Z]{2})$/);
      return m ? { n: m[1] ? +m[1] : 0, wd: WDK[m[2]] } : null;
    }).filter(Boolean);
    const bymd = (r.BYMONTHDAY || "").split(",").filter(Boolean).map(Number);
    const base = new Date(e.start.y, e.start.mo, e.start.d), baseMon = monday(base);
    let n = 0;
    for (let i2 = 0, d = base; i2 < 4e3; i2++, d = addDays(d, 1)) {
      const dk = key(d), ms0 = d.getTime();
      if (ms0 > toMs || ms0 > until) break;
      let ok = false;
      if (freq === "DAILY") ok = Math.round((ms0 - base.getTime()) / 864e5) % iv === 0 && (!byday.length || byday.some((b) => b.wd === d.getDay()));
      else if (freq === "WEEKLY") ok = Math.round((monday(d) - baseMon) / (7 * 864e5)) % iv === 0 && (byday.length ? byday.some((b) => b.wd === d.getDay()) : d.getDay() === base.getDay());
      else if (freq === "MONTHLY") {
        const mdiff = (d.getFullYear() - base.getFullYear()) * 12 + d.getMonth() - base.getMonth();
        if (mdiff % iv === 0) {
          if (bymd.length) ok = bymd.some((x2) => x2 > 0 ? d.getDate() === x2 : d.getDate() === new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() + x2 + 1);
          else if (byday.length) ok = byday.some((b) => {
            if (b.wd !== d.getDay()) return false;
            if (!b.n) return true;
            const nth = Math.ceil(d.getDate() / 7);
            const last = Math.ceil((new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1) / 7);
            return b.n > 0 ? nth === b.n : last === -b.n;
          });
          else ok = d.getDate() === base.getDate();
        }
      } else if (freq === "YEARLY") ok = (d.getFullYear() - base.getFullYear()) % iv === 0 && d.getMonth() === base.getMonth() && d.getDate() === base.getDate();
      if (!ok) continue;
      n++;
      if (count && n > count) break;
      if (ex.has(dk) || ov.has(dk)) continue;
      const t = e.start;
      const st = t.allDay ? ms0 : t.utc ? Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi) + (s0 - Date.UTC(t.y, t.mo, t.d, t.h, t.mi)) : t.tz ? zonedToUtc(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi, t.tz) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi).getTime();
      push(st);
    }
  }
  return out;
}
var xe = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
var colName = (i2) => {
  let s = "";
  i2++;
  while (i2) {
    const m = (i2 - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i2 = Math.floor((i2 - 1) / 26);
  }
  return s;
};
function buildXlsx(sheets) {
  const files = {};
  files["[Content_Types].xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i2) => `<Override PartName="/xl/worksheets/sheet${i2 + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  files["_rels/.rels"] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  files["xl/workbook.xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i2) => `<sheet name="${xe(s.name.slice(0, 31))}" sheetId="${i2 + 1}" r:id="rId${i2 + 1}"/>`).join("")}</sheets></workbook>`);
  files["xl/_rels/workbook.xml.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i2) => `<Relationship Id="rId${i2 + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i2 + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  files["xl/styles.xml"] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EAF8"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>');
  sheets.forEach((s, i2) => {
    const widths = (s.rows[0] || []).map((_, c) => Math.min(60, Math.max(8, ...s.rows.map((r) => String(r[c] ?? "").length + 2))));
    const rows = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
      const ref = colName(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : "";
      if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
    }).join("")}</row>`).join("");
    files[`xl/worksheets/sheet${i2 + 1}.xml`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData><autoFilter ref="A1:${colName(Math.max(0, (s.rows[0] || []).length - 1))}${Math.max(1, s.rows.length)}"/></worksheet>`);
  });
  return zipSync(files, { level: 6 });
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  MG,
  addDays,
  buildXlsx,
  expandICS,
  extractActions,
  fromKey,
  fromMin,
  habitOn,
  habitStreak,
  httpsUrl,
  isRec,
  key,
  monday,
  occDone,
  occursOn,
  pad,
  parseICS,
  parseLocal,
  toMin,
  zonedToUtc
});
