// ============================================================
//  GFX — all pixel art is generated procedurally at boot.
//  Characters, monsters, tiles, props and 16x16 item icons.
// ============================================================
'use strict';
G.gfx = (function () {
  const OL = '#1b1424';
  const S = G.U.shade;
  const cache = {};

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }
  function painter(x) {
    return (col, X, Y, w = 1, h = 1) => { if (!col) return; x.fillStyle = col; x.fillRect(X, Y, w, h); };
  }
  // adds a 1px outline around opaque pixels (sprite should leave 1px margin)
  function outline(src, col = OL) {
    const w = src.width, h = src.height;
    const [c, x] = mk(w, h);
    const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
    const od = x.createImageData(w, h);
    const [r, g, b] = G.U.hexToRgb(col);
    const op = (X, Y) => X >= 0 && Y >= 0 && X < w && Y < h && sd[(Y * w + X) * 4 + 3] > 40;
    for (let y = 0; y < h; y++)
      for (let X = 0; X < w; X++) {
        if (op(X, y)) continue;
        if (op(X - 1, y) || op(X + 1, y) || op(X, y - 1) || op(X, y + 1)) {
          const i = (y * w + X) * 4;
          od.data[i] = r; od.data[i + 1] = g; od.data[i + 2] = b; od.data[i + 3] = 255;
        }
      }
    x.putImageData(od, 0, 0);
    x.drawImage(src, 0, 0);
    return c;
  }
  function flip(src) {
    const [c, x] = mk(src.width, src.height);
    x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
    return c;
  }
  function scaled(src, k) {
    const [c, x] = mk(src.width * k, src.height * k);
    x.imageSmoothingEnabled = false;
    x.drawImage(src, 0, 0, src.width * k, src.height * k);
    return c;
  }
  function tinted(src, col, alpha = 1) {
    const [c, x] = mk(src.width, src.height);
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.globalAlpha = alpha; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  // char-map → canvas
  function fromMap(rows, pal, ol = true) {
    const h = rows.length, w = rows[0].length;
    const [c, x] = mk(w + 2, h + 2);
    for (let y = 0; y < h; y++)
      for (let X = 0; X < w; X++) {
        const ch = rows[y][X];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) continue;
        x.fillStyle = col; x.fillRect(X + 1, y + 1, 1, 1);
      }
    return ol ? outline(c) : c;
  }
  function fullPal(p) {
    const o = Object.assign({ w: '#f4f0e6', k: '#2a2030', g: '#a8b0bc', h: '#6c7080', y: '#f0c040', r: '#9a6438', s: '#5e3a24', o: OL, p: '#e86a8a', m: '#c8d8ec' }, p);
    if (o.a) { o.b = o.b || S(o.a, -0.3); o.c = o.c || S(o.a, 0.35); }
    if (o.d) { o.e = o.e || S(o.d, -0.3); o.f = o.f || S(o.d, 0.35); }
    return o;
  }

  // ------------------------------------------------------------
  //  Characters (16x24 cells, feet at y=23)
  // ------------------------------------------------------------
  function drawHumanoid(x, s, dir, f) {
    const P = painter(x);
    const small = s.body === 'small', big = s.body === 'big';
    const oy = small ? 3 : 0;
    const bob = f === 1 || f === 2 ? -1 : 0;
    const skin = s.skin, skD = S(skin, -0.22);
    const hair = s.hair || '#4a3020', hairD = S(hair, -0.3), hairL = S(hair, 0.25);
    const top = s.top, topD = S(top, -0.28), topL = S(top, 0.22);
    const bot = s.bottom, botD = S(bot, -0.3);
    const shoe = s.shoes || '#3a2a24';
    const eye = s.eyes || '#2a2030';
    const hc = s.hornCol || '#e8dcc0';
    const hat = s.hatCol || '#5a4a8a', hatD = S(hat, -0.3), hatL = S(hat, 0.2);
    const cape = s.capeCol || '#8a2a3a', capeD = S(cape, -0.3);
    const hY = 6 + oy + bob, tY = 14 + oy + bob, tH = small ? 4 : 5;
    const legY = tY + tH, legH = 24 - legY;
    const tx = big ? 3 : 4, tw = big ? 10 : 8;

    const legs = () => {
      if (dir === 'left') {
        const st = f === 1 ? [5, 9] : f === 2 ? [8, 5] : [6, 8];
        // back leg first (darker)
        P(botD, st[1], legY, 2, legH - 1); P(S(shoe, -0.2), st[1], 23, 2, 1);
        P(bot, st[0], legY, 2, legH - 1); P(shoe, st[0] - 1, 23, 3, 1);
      } else {
        const lx = big ? 4 : 5, rx = big ? 10 : 9;
        const ll = f === 1 ? 1 : 0, rl = f === 2 ? 1 : 0;
        P(bot, lx, legY, 2, legH - 1 - ll); P(shoe, lx, 23 - ll, 2, 1);
        P(bot, rx, legY, 2, legH - 1 - rl); P(shoe, rx, 23 - rl, 2, 1);
        P(botD, lx + 1, legY, 1, 1); P(botD, rx, legY, 1, 1);
      }
    };
    const wings = () => {
      if (!s.wings) return;
      const wc = s.wingCol || '#3a2a4a', wl = S(wc, 0.2);
      const flap = f === 1 ? -1 : 0;
      if (dir === 'left') {
        P(wc, 10, tY - 2 + flap, 2, 1); P(wc, 10, tY - 1 + flap, 4, 2); P(wc, 11, tY + 1 + flap, 3, 1); P(wl, 13, tY + flap, 1, 1);
      } else {
        P(wc, 1, tY - 2 + flap, 2, 1); P(wc, 0, tY - 1 + flap, 4, 2); P(wc, 1, tY + 1 + flap, 3, 1);
        P(wc, 13, tY - 2 + flap, 2, 1); P(wc, 12, tY - 1 + flap, 4, 2); P(wc, 12, tY + 1 + flap, 3, 1);
        P(wl, 0, tY + flap, 1, 1); P(wl, 15, tY + flap, 1, 1);
      }
    };
    const tail = () => {
      if (!s.tail) return;
      const tc = s.tailCol || hair, tl = S(tc, 0.25);
      const wag = f === 2 ? 1 : 0;
      if (dir === 'down') { P(tc, 12, tY + 3, 2, 1); P(tc, 13, tY + 1 + wag, 1, 2); }
      else if (dir === 'up') { P(tc, 7, tY + tH - 1, 2, 3); P(tc, 8, tY + tH + 2, 2, 1); P(tl, 7, tY + tH, 1, 1); }
      else { P(tc, 11, tY + 3, 2, 2); P(tc, 13, tY + 1 + wag, 1, 3); P(tl, 12, tY + 3, 1, 1); }
    };
    const torso = () => {
      if (dir === 'left') {
        const bx = big ? 4 : 5, bw = big ? 8 : 6;
        P(top, bx, tY, bw, tH); P(topD, bx + bw - 1, tY, 1, tH); P(topL, bx, tY, 1, tH - 1);
        P(S(bot, -0.1), bx, tY + tH - 1, bw, 1);
        if (s.cape) { P(cape, bx + bw - 1, tY, 2, tH + 2); P(capeD, bx + bw, tY + 1, 1, tH + 1); }
      } else {
        P(top, tx, tY, tw, tH); P(topD, tx + tw - 1, tY, 1, tH); P(topL, tx, tY, 1, tH - 1);
        P(S(bot, -0.1), tx, tY + tH - 1, tw, 1);
        if (dir === 'down') {
          P(skD, 7, tY, 2, 1);
          if (s.apron) { P(s.apron, tx + 2, tY + 1, tw - 4, tH); P(S(s.apron, -0.2), tx + 2, tY + tH - 1, tw - 4, 1); }
          if (s.armor) { P(s.armor, tx, tY, tw, 2); P(S(s.armor, 0.3), tx + 1, tY, 2, 1); }
          if (s.cape) { P(cape, tx - 1, tY, 1, 4); P(cape, tx + tw, tY, 1, 4); }
        } else if (s.cape) { P(cape, tx - 1, tY, tw + 2, tH + 2); P(capeD, tx - 1, tY + tH + 1, tw + 2, 1); P(capeD, tx + 3, tY + 1, 1, tH); }
      }
    };
    const arms = () => {
      const sleeve = s.armor || top;
      if (dir === 'left') {
        const ax = f === 1 ? 6 : f === 2 ? 9 : 7;
        P(S(sleeve, -0.1), ax, tY, 2, 3); P(skin, ax, tY + 3, 2, 1);
      } else {
        const la = f === 1 ? 1 : 0, ra = f === 2 ? 1 : 0;
        P(sleeve, tx - 1, tY + la, 1, 3); P(skin, tx - 1, tY + 3 + la, 1, 1);
        P(topD, tx + tw, tY + ra, 1, 3); P(skin, tx + tw, tY + 3 + ra, 1, 1);
      }
    };
    const head = () => {
      if (dir === 'up') {
        P(hair, 5, hY, 6, 8); P(hair, 4, hY + 1, 8, 6); P(hairD, 5, hY + 7, 6, 1); P(hairL, 6, hY + 1, 3, 1);
        if (s.hairStyle === 'long') { P(hair, 4, hY + 7, 8, 4); P(hairD, 4, hY + 10, 8, 1); }
        if (s.hairStyle === 'pony') { P(hair, 7, hY + 7, 2, 4); }
        if (s.hairStyle === 'bun') { P(hair, 6, hY - 2, 4, 3); }
        if (s.hairStyle === 'bald') { P(skin, 5, hY, 6, 8); P(skin, 4, hY + 1, 8, 6); P(skD, 5, hY + 7, 6, 1); }
        if (s.ears === 'elf') { P(skin, 3, hY + 3); P(skin, 2, hY + 2); P(skin, 12, hY + 3); P(skin, 13, hY + 2); }
        return;
      }
      if (dir === 'left') {
        P(skin, 5, hY, 6, 8); P(skin, 4, hY + 1, 8, 6); P(skD, 5, hY + 7, 6, 1);
        P(eye, 5, hY + 4, 1, 2);
        if (s.blush) P('#ef8f8f', 5, hY + 6);
        if (s.tusks) P('#f4f0e0', 5, hY + 7);
        if (s.beard) { P(s.beardCol || hair, 4, hY + 5, 5, 3); P(s.beardCol || hair, 5, hY + 8, 3, 1); }
        if (s.hairStyle !== 'bald') {
          P(hair, 5, hY - 1, 6, 1); P(hair, 4, hY, 8, 2); P(hair, 8, hY + 2, 4, 4); P(hair, 4, hY + 2, 2, 1); P(hairL, 6, hY, 2, 1);
          if (s.hairStyle === 'long') P(hair, 9, hY + 6, 3, 6);
          if (s.hairStyle === 'bob') P(hair, 9, hY + 6, 3, 2);
          if (s.hairStyle === 'pony') { P(hair, 12, hY + 1, 2, 2); P(hair, 13, hY + 3, 1, 4); }
          if (s.hairStyle === 'spiky') { P(hair, 6, hY - 2); P(hair, 9, hY - 2); P(hair, 11, hY - 1, 2, 1); }
          if (s.hairStyle === 'bun') P(hair, 9, hY - 2, 3, 2);
          P(hairD, 11, hY + 2, 1, 4);
        }
        if (s.ears === 'elf') { P(skin, 11, hY + 4); P(skin, 12, hY + 3); }
        return;
      }
      // down
      P(skin, 5, hY, 6, 8); P(skin, 4, hY + 1, 8, 6); P(skD, 5, hY + 7, 6, 1);
      P(eye, 6, hY + 4, 1, 2); P(eye, 9, hY + 4, 1, 2);
      if (s.glow) { P(S(eye, 0.5), 6, hY + 4); P(S(eye, 0.5), 9, hY + 4); }
      if (s.blush) { P('#ef8f8f', 5, hY + 6); P('#ef8f8f', 10, hY + 6); }
      if (s.tusks) { P('#f4f0e0', 6, hY + 7); P('#f4f0e0', 9, hY + 7); }
      if (s.beard) { P(s.beardCol || hair, 5, hY + 6, 6, 2); P(s.beardCol || hair, 6, hY + 8, 4, 1); }
      if (s.ears === 'elf') { P(skin, 3, hY + 3); P(skin, 2, hY + 2); P(skin, 12, hY + 3); P(skin, 13, hY + 2); }
      const st = s.hairStyle || 'short';
      if (st !== 'bald') {
        P(hair, 5, hY - 1, 6, 1); P(hair, 4, hY, 8, 2); P(hair, 4, hY + 2, 1, 2); P(hair, 11, hY + 2, 1, 2);
        P(hair, 5, hY + 2, 3, 1); P(hairL, 6, hY, 3, 1); P(hairD, 11, hY + 3, 1, 1);
        if (st === 'long') { P(hair, 3, hY + 1, 1, 9); P(hair, 12, hY + 1, 1, 9); P(hair, 4, hY + 2, 1, 6); P(hair, 11, hY + 2, 1, 6); P(hairD, 3, hY + 9, 1, 1); P(hairD, 12, hY + 9, 1, 1); }
        if (st === 'bob') { P(hair, 4, hY + 2, 1, 5); P(hair, 11, hY + 2, 1, 5); P(hair, 3, hY + 2, 1, 4); P(hair, 12, hY + 2, 1, 4); }
        if (st === 'pony') { P(hair, 12, hY + 1, 2, 2); P(hair, 13, hY + 3, 1, 4); }
        if (st === 'spiky') { P(hair, 5, hY - 2); P(hair, 8, hY - 2); P(hair, 10, hY - 2); P(hair, 3, hY + 1); P(hair, 12, hY + 1); }
        if (st === 'bun') { P(hair, 6, hY - 3, 4, 2); P(hairL, 7, hY - 3, 1, 1); }
      }
    };
    const headwear = () => {
      const hs = s.hat;
      if (!hs) return;
      if (hs === 'hood') {
        if (dir === 'up') { P(hat, 4, hY - 1, 8, 9); P(hatD, 4, hY + 7, 8, 1); return; }
        P(hat, 4, hY - 1, 8, 3); P(hat, 3, hY + 1, 2, 7); P(hat, 11, hY + 1, 2, 7); P(hatL, 5, hY - 1, 3, 1); P(hatD, 11, hY + 2, 1, 6);
        if (dir === 'left') P(hat, 7, hY + 1, 5, 7);
      } else if (hs === 'helmet') {
        P(hat, 4, hY - 1, 8, 4); P(hat, 3, hY + 1, 1, 5); P(hat, 12, hY + 1, 1, 5); P(hatL, 5, hY - 1, 3, 1); P(hatD, 4, hY + 3, 8, 1);
        if (s.plume) { P(s.plume, 7, hY - 4, 2, 3); P(S(s.plume, 0.3), 7, hY - 4); }
      } else if (hs === 'witch') {
        P(hat, 2, hY + 1, 12, 1); P(hat, 4, hY - 1, 8, 2); P(hat, 5, hY - 3, 6, 2); P(hat, 6, hY - 5, 4, 2); P(hat, 8, hY - 6, 3, 1);
        P(hatD, 2, hY + 1, 12, 1); P(s.band || '#d8b040', 4, hY, 8, 1);
      } else if (hs === 'cap') {
        P(hat, 4, hY - 1, 8, 3); P(hatL, 5, hY - 1, 3, 1);
        if (dir === 'down') P(hatD, 4, hY + 1, 8, 1); else if (dir === 'left') P(hatD, 2, hY + 1, 4, 1);
      } else if (hs === 'crown') {
        P('#f0c840', 5, hY - 1, 6, 1); P('#f0c840', 5, hY - 2); P('#f0c840', 7, hY - 2, 2, 1); P('#f0c840', 10, hY - 2); P('#e04060', 7, hY - 1, 2, 1);
      } else if (hs === 'bandana') {
        P(hat, 4, hY, 8, 2); P(hatL, 5, hY, 2, 1);
        if (dir !== 'up') { P(hat, 12, hY + 1, 2, 1); P(hat, 13, hY + 2, 1, 2); }
      } else if (hs === 'straw') {
        P(hat, 2, hY + 1, 12, 1); P(hat, 4, hY - 2, 8, 3); P(hatD, 4, hY, 8, 1); P(hatL, 5, hY - 2, 4, 1);
      }
    };
    const horns = () => {
      if (!s.horns) return;
      const hd = S(hc, -0.3);
      if (s.horns === 'small') {
        if (dir === 'left') { P(hc, 6, hY - 2, 1, 2); P(hc, 9, hY - 2, 1, 2); }
        else { P(hc, 4, hY - 2, 1, 2); P(hc, 5, hY - 1); P(hc, 11, hY - 2, 1, 2); P(hc, 10, hY - 1); }
      } else if (s.horns === 'big') {
        if (dir === 'left') { P(hc, 7, hY - 2, 2, 2); P(hc, 8, hY - 4, 2, 2); P(hd, 9, hY - 5); }
        else { P(hc, 3, hY - 1, 2, 2); P(hc, 2, hY - 3, 2, 2); P(hd, 2, hY - 4); P(hc, 11, hY - 1, 2, 2); P(hc, 12, hY - 3, 2, 2); P(hd, 13, hY - 4); }
      } else if (s.horns === 'one') {
        P(hc, 7, hY - 3, 2, 2); P(hd, 7, hY - 4, 1, 1);
      }
    };
    const wolfEars = () => {
      if (s.ears !== 'wolf' && s.ears !== 'cat') return;
      const ec = s.earCol || hair;
      if (dir === 'left') { P(ec, 8, hY - 2, 2, 2); P(ec, 9, hY - 3); }
      else { P(ec, 4, hY - 2, 2, 2); P(ec, 4, hY - 3); P(ec, 10, hY - 2, 2, 2); P(ec, 11, hY - 3); if (dir === 'down') { P('#e8a0a8', 5, hY - 1); P('#e8a0a8', 10, hY - 1); } }
    };

    if (dir !== 'up') { wings(); tail(); }
    if (dir === 'down' && s.hairStyle === 'long' && !s.hat) { P(hairD, 3, hY + 4, 1, 7); P(hairD, 12, hY + 4, 1, 7); }
    legs();
    torso();
    arms();
    if (dir === 'up') { wings(); tail(); }
    head();
    headwear();
    horns();
    wolfEars();
    if (s.item && dir === 'down') { P(s.item, tx + tw, tY + 1, 1, 4); }
  }

  function drawBlob(x, s, dir, f) {
    const P = painter(x);
    const c = s.skin, d = S(c, -0.3), l = S(c, 0.35);
    const sq = f === 1 ? 1 : 0;
    P(c, 4 - sq, 15 + sq, 8 + sq * 2, 8 - sq); P(c, 3 - sq, 17 + sq, 10 + sq * 2, 5 - sq); P(c, 5, 14 + sq, 6, 1);
    P(d, 3 - sq, 22, 10 + sq * 2, 1); P(l, 5, 16 + sq, 2, 2); P('#ffffff', 5, 16 + sq);
    if (dir !== 'up') {
      const ex = dir === 'left' ? -2 : 0;
      P(s.eyes || OL, 6 + ex, 18 + sq, 1, 2); P(s.eyes || OL, 9 + ex, 18 + sq, 1, 2);
      if (s.blush) { P('#ef8f8f', 5 + ex, 20 + sq); P('#ef8f8f', 10 + ex, 20 + sq); }
    }
    if (s.hat === 'crown') { P('#f0c840', 6, 12 + sq, 4, 1); P('#f0c840', 6, 11 + sq); P('#f0c840', 9, 11 + sq); }
    if (s.hat === 'bow') { P('#ef6a8a', 10, 13 + sq, 3, 2); P('#c84a6a', 11, 13 + sq); }
  }

  function charFrames(spec) {
    const key = JSON.stringify(spec);
    if (cache[key]) return cache[key];
    const out = { down: [], up: [], left: [], right: [] };
    for (const dir of ['down', 'up', 'left']) {
      for (let f = 0; f < 3; f++) {
        const [c, x] = mk(16, 24);
        if (spec.kind === 'blob') drawBlob(x, spec, dir, f); else drawHumanoid(x, spec, dir, f);
        out[dir].push(outline(c));
      }
    }
    out.right = out.left.map(flip);
    cache[key] = out;
    return out;
  }
  function portrait(spec) {
    const fr = charFrames(spec).down[0];
    const [c, x] = mk(fr.width * 4, fr.height * 4);
    x.imageSmoothingEnabled = false;
    x.drawImage(fr, 0, 0, c.width, c.height);
    return c.toDataURL();
  }

  // ------------------------------------------------------------
  //  Enemies & creatures
  // ------------------------------------------------------------
  const EMAPS = {
    frog: [[
      '................',
      '................',
      '................',
      '...aaa....aaa...',
      '..awkaa..aawka..',
      '..aaaaaaaaaaaa..',
      '.aacaaaaaaaaaaa.',
      '.acaaarrrrrraaa.',
      '.aaadddddddddaa.',
      'aab.dddddddd.baa',
      'bb..bb....bb..bb',
    ], [
      '................',
      '...aaa....aaa...',
      '..awkaa..aawka..',
      '..aaaaaaaaaaaa..',
      '.aacaaaaaaaaaaa.',
      '.acaaarrrrrraaa.',
      '.aaadddddddddaa.',
      '.aadddddddddda..',
      'aa..dddddddd..aa',
      'a...b......b...a',
      '................',
    ]],
    wisp: [[
      '.....a....',
      '....aca...',
      '...acwca..',
      '..aacwwca.',
      '..acwwwca.',
      '..acwkwka.',
      '..aacwwca.',
      '...aacca..',
      '....aaa...',
      '.....a....',
    ], [
      '....a.....',
      '...aca....',
      '..acwca...',
      '.aacwwca..',
      '.acwwwca..',
      '.acwkwka..',
      '.aacwwca..',
      '..aacca...',
      '...aaa....',
      '....a.....',
    ]],
    toad: [[
      '................................',
      '................................',
      '...........y.y..y.y.............',
      '...........yyyyyyyy.............',
      '......aaaa..aaaaaa..aaaa........',
      '.....awwkaaaaaaaaaaawwkaa.......',
      '.....awkkaaaaaaaaaaaawkka.......',
      '....aaaaaaaacaaaacaaaaaaaa......',
      '...aacaaaaaaaaaaaaaaaaaaaaa.....',
      '..aacaaarrrrrrrrrrrrrraaaaaa....',
      '..acaaaaddddddddddddddaaaaaaa...',
      '..aaaadddddddddddddddddaaacaa...',
      '.aaaaddddfddddddfdddddddaaaaa...',
      '.aaabddddddddddddddddddddbaaa...',
      'aab..bddddddddddddddddddb..baa..',
      'abb...bbbb..........bbbb...bba..',
    ], [
      '................................',
      '...........y.y..y.y.............',
      '...........yyyyyyyy.............',
      '......aaaa..aaaaaa..aaaa........',
      '.....awwkaaaaaaaaaaawwkaa.......',
      '.....awkkaaaaaaaaaaaawkka.......',
      '....aaaaaaaacaaaacaaaaaaaa......',
      '...aacaaaaaaaaaaaaaaaaaaaaa.....',
      '..aacaaarrrrrrrrrrrrrraaaaaa....',
      '..acaaaaddddddddddddddaaaaaaa...',
      '..aaaadddddddddddddddddaaacaa...',
      '.aaaaddddfddddddfdddddddaaaaa...',
      '.aaabddddddddddddddddddddbaaa...',
      '.aab.bddddddddddddddddddb.baa...',
      'aab...bbbb..........bbbb...baa..',
      'ab..........................ba..',
    ]],
    slime: [[
      '................',
      '................',
      '................',
      '......aaaa......',
      '....aaaaaaaa....',
      '...aacaaaaaaa...',
      '..aacwaaaaaaaa..',
      '..acaaakaakaaa..',
      '.aaaaaakaakaaaa.',
      '.aaaaaaaaaaaaaa.',
      '.baaaaaaaaaaaab.',
      '..bbaaaaaaaabb..',
      '...bbbbbbbbbb...',
    ], [
      '................',
      '................',
      '................',
      '................',
      '................',
      '.....aaaaaa.....',
      '...aacaaaaaaa...',
      '..aacwaaaaaaaa..',
      '.aacaaakaakaaaa.',
      'aaaaaaakaakaaaaa',
      'baaaaaaaaaaaaaab',
      '.bbaaaaaaaaaabb.',
      '..bbbbbbbbbbbb..',
    ]],
    bat: [[
      '.a............a.',
      '.aa..........aa.',
      '.aaa..k..k..aaa.',
      '..aaakkkkkkaaa..',
      '...aakykkykaa...',
      '....kkkkkkkk....',
      '.....kkwwkk.....',
      '......k..k......',
      '................',
    ], [
      '................',
      '................',
      '......k..k......',
      '.....kkkkkk.....',
      '....kkykkykk....',
      '..aaakkkkkkaaa..',
      '.aaaa.kwwk.aaaa.',
      '.aa....kk....aa.',
      '.a............a.',
    ]],
    boar: [[
      '................',
      '.....ddd........',
      '....daaaadd.....',
      '..wdaaaaaaaad...',
      '.wkaaaaaaaaaaa..',
      'baaaaaaaaaaaaaa.',
      'bbaaaaaaaaaaaab.',
      '.bbaaaaaaaaaab..',
      '..bbbbbbbbbbb...',
      '..ss..s...s.ss..',
      '..ss......s.ss..',
    ], [
      '................',
      '.....ddd........',
      '....daaaadd.....',
      '..wdaaaaaaaad...',
      '.wkaaaaaaaaaaa..',
      'baaaaaaaaaaaaaa.',
      'bbaaaaaaaaaaaab.',
      '.bbaaaaaaaaaab..',
      '..bbbbbbbbbbb...',
      '...ss.s...ss.s..',
      '...s..s....s.s..',
    ]],
    golem: [[
      '.....gggggg.......',
      '....gggggggg......',
      '...gghgyggygh.....',
      '...gggggggggg.....',
      '.ggg.gggggggg.ggg.',
      'gggggghggggghgggg.',
      'ggg.ggggaaggg.ggg.',
      'ggg.gggaaaagg.ggg.',
      'hhh.ggggaaggg.hhh.',
      '....gggggggggg....',
      '....hgggggggggh...',
      '....ggg....ggg....',
      '....ggg....ggg....',
      '...hhhh....hhhh...',
    ], [
      '..................',
      '.....gggggg.......',
      '....gggggggg......',
      '...gghgyggygh.....',
      '...gggggggggg.....',
      '.ggg.gggggggg.ggg.',
      'gggggghggggghgggg.',
      'ggg.ggggaaggg.ggg.',
      'ggg.gggaaaagg.ggg.',
      'hhh.ggggaaggg.hhh.',
      '....gggggggggg....',
      '....hgggggggggh...',
      '...ggg......ggg...',
      '..hhhh......hhhh..',
    ]],
    shade: [[
      '......aaaa......',
      '.....aaaaaa.....',
      '....aaaaaaaa....',
      '....aayaayaa....',
      '....aaaaaaaa....',
      '.....acaaca.....',
      '....aaaaaaaa....',
      '...aaaaaaaaaa...',
      '..aaa.aaaa.aaa..',
      '..aa..aaaa..aa..',
      '.ca...aaaa...ac.',
      '......aaaa......',
      '.....aaaaaa.....',
      '....aaaaaaaa....',
      '....aa.aa.aa....',
      '...a..a..a..a...',
    ], [
      '................',
      '......aaaa......',
      '.....aaaaaa.....',
      '....aaaaaaaa....',
      '....aayaayaa....',
      '....aaaaaaaa....',
      '.....acaaca.....',
      '...aaaaaaaaaa...',
      '..aaaaaaaaaaaa..',
      '.aa..aaaaaa..aa.',
      '.c...aaaaaa...c.',
      '......aaaa......',
      '.....aaaaaa.....',
      '....aaaaaaaa....',
      '...aa.aaaa.aa...',
      '....a..aa..a....',
    ]],
    knight: [[
      '.......dd...........',
      '......dddd..........',
      '.....aaaaaa.........',
      '....aaaaaaaa........',
      '....ayyaayya........',
      '....aaaaaaaa........',
      '...gaaaaaaaag.......',
      '..ggaaaaaaaagg......',
      '.ggaaaaaaaaaagg..g..',
      '.ga.aaaaaaaa.ag.gg..',
      '.ga.aaaccaaa.agggg..',
      '.ga.aaccccaa.aggg...',
      '.aa.aaaccaaa.aa.g...',
      '....aaaaaaaa...g....',
      '....aaaaaaaa..g.....',
      '...aaaaaaaaaag......',
      '...aaaa..aaaa.......',
      '...aaa....aaa.......',
      '...aaa....aaa.......',
      '..aaaa....aaaa......',
      '.aaaaa....aaaaa.....',
    ], [
      '......dd............',
      '.....dddd...........',
      '.....aaaaaa.........',
      '....aaaaaaaa........',
      '....ayyaayya........',
      '....aaaaaaaa........',
      '...gaaaaaaaag.......',
      '..ggaaaaaaaagg......',
      '.ggaaaaaaaaaagg.....',
      '.ga.aaaaaaaa.agg....',
      '.ga.aaaccaaa.ag.g...',
      '.ga.aaccccaa.ag..g..',
      '.aa.aaaccaaa.aa...g.',
      '....aaaaaaaa.......g',
      '....aaaaaaaa........',
      '...aaaaaaaaaa.......',
      '...aaaa..aaaa.......',
      '..aaa......aaa......',
      '..aaa......aaa......',
      '.aaaa......aaaa.....',
      'aaaaa......aaaaa....',
    ]],
  };
  const EPAL = {
    slime: { a: '#6cc84a' }, slime_green: { a: '#6cc84a' }, slime_blue: { a: '#4a9ae8' }, slime_pink: { a: '#ef7ab0' }, slime_gold: { a: '#f0c040' },
    bat: { a: '#5a3a6a', k: '#3a2440', y: '#ff5a5a' },
    boar: { a: '#8a5a3a', d: '#5e3a24', s: '#3a2418', k: '#1a1010' },
    golem: { g: '#8a8478', h: '#5e5a50', y: '#7ae8ff', a: '#5ae0ff' },
    shade: { a: '#2a1a3e', c: '#6a3aa0', y: '#ff4ae0' },
    knight: { a: '#2a1a3e', c: '#c04aff', y: '#ff4ae0', g: '#7a6a9a', d: '#8a2ad0' },
    frog: { a: '#5a9a3a', d: '#d8d890', r: '#c84a4a', k: '#1a1010' },
    frog_red: { a: '#c8583a', d: '#f0d8a0', r: '#5a1a1a', k: '#1a1010' },
    wisp: { a: '#3ab0a0', c: '#7af0c8', w: '#e8fff8', k: '#1a3a3a' },
    toad: { a: '#6a7a3a', d: '#c8c088', r: '#8a3a3a', y: '#f0c040', f: '#e8e0b0', k: '#1a1010' },
  };
  function enemyFrames(type, palName) {
    const key = 'E:' + type + ':' + (palName || type);
    if (cache[key]) return cache[key];
    const pal = fullPal(EPAL[palName || type]);
    const fr = EMAPS[type].map((m) => fromMap(m, pal));
    const res = { right: fr, left: fr.map(flip) };
    if (type === 'boar') { res.left = fr; res.right = fr.map(flip); }
    cache[key] = res;
    return res;
  }
  // big boss: rift heart (procedural)
  function riftHeart(t) {
    const [c, x] = mk(48, 48);
    const P = painter(x);
    const pulse = Math.sin(t * 4) * 2;
    for (let y = 0; y < 48; y++)
      for (let X = 0; X < 48; X++) {
        const dx = X - 24, dy = y - 24;
        const d = Math.sqrt(dx * dx + dy * dy);
        const ang = Math.atan2(dy, dx);
        const r = 16 + pulse + Math.sin(ang * 6 + t * 2) * 3;
        if (d < r) {
          let col = d < 6 ? '#ff7af0' : d < 9 ? '#c040e0' : d < r - 3 ? '#4a1a6a' : '#2a0e3e';
          if (d < 4 && dx < 0 && dy < 0) col = '#ffd0ff';
          P(col, X, y);
        }
      }
    return outline(c);
  }

  // Moka the familiar cat (half-demon: tiny horns, violet eyes)
  function cat(f) {
    const rows = f === 0 ? [
      '.y........y.',
      '.aa......aa.',
      '.aaa....aaa.',
      '.aaaaaaaaaa.',
      '.aappaapaaa.',
      '.aaaaaaaaaa.',
      '..aaaaaaaa..',
      '..aaaaaaaaa.',
      '.aaaaaaaaaaa',
      '.aaaaaaaaaab',
      '.aaaaaaaaa.b',
      '..b.b..b.bbb',
    ] : [
      '.y........y.',
      '.aa......aa.',
      '.aaa....aaa.',
      '.aaaaaaaaaa.',
      '.aaaaaaaaaa.',
      '.aappaappaa.',
      '..aaaaaaaa..',
      '..aaaaaaaaa.',
      '.aaaaaaaaaaa',
      '.aaaaaaaaaa.',
      '.aaaaaaaaa.b',
      '..b.b..b.bb.',
    ];
    // fix eye row for frame 0
    if (f === 0) rows[4] = '.aaccaacaaa.';
    return fromMap(rows, fullPal({ a: '#2e2638', b: '#4a3e5a', p: '#c890ff', c: '#c890ff', y: '#e8dcc0' }));
  }

  // ------------------------------------------------------------
  //  Item icons (16x16, auto-outlined)
  // ------------------------------------------------------------
  const ICON = {
    fish: [
      '................',
      '................',
      '..........a.....',
      '.......aaaaa....',
      '.....aacaaaaa..a',
      '....acaaawkaaaaa',
      '...acaaaaaaaaaa.',
      '...aadddddddaaaa',
      '....addddddaa..a',
      '.....bbbbbbb....',
      '........b.......',
    ],
    eel: [
      '................',
      '................',
      '.............aa.',
      '............acwa',
      '...........aaaab',
      '..aaa.....aab...',
      '.acaaa...aab....',
      'aab.daa.aab.....',
      'ab...daaab......',
      '......dbb.......',
    ],
    crab: [
      '................',
      '..aa........aa..',
      '.ac.a......a.ca.',
      '.aa.a......a.aa.',
      '...aa.w..w.aa...',
      '....aakaakaa....',
      '...aacaaaaaaa...',
      '..baaaaaaaaaab..',
      '..b.bbbbbbbb.b..',
      '...b.b....b.b...',
    ],
    boot: [
      '................',
      '......aaaaa.....',
      '......acaab.....',
      '......acaab.....',
      '......aaaab.....',
      '......acaab.....',
      '......aaaab.....',
      '.....aaaaab.....',
      '..aaaaacaab.....',
      '.acaaaaaaab.....',
      '.bbbbbbbbbb.....',
    ],
    reed: [
      '................',
      '....b.....b.....',
      '....a..b..a.....',
      '....a..a..a..b..',
      '....a..a..a..a..',
      '....d..a..d..a..',
      '....d..d..d..a..',
      '...d.d.d.d...d..',
      '...d.dd.dd..d...',
      '....dddddddd....',
      '.....yyyyyy.....',
      '.....yyyyyy.....',
    ],
    lotus: [
      '................',
      '.......a........',
      '......aca.......',
      '...a..aca..a....',
      '...aa.aca.aa....',
      '....acaacaca....',
      '....aacyyaaa....',
      '.....aaaaaa.....',
      '..dddddddddddd..',
      '...dfffdddfff...',
      '....dddddddd....',
    ],
    basket: [
      '................',
      '.....yyyyyy.....',
      '....y......y....',
      '....y......y....',
      '..aaaaaaaaaaaa..',
      '..acacacacacab..',
      '...aaaaaaaaab...',
      '...acacacacab...',
      '...aaaaaaaaab...',
      '....bbbbbbbb....',
    ],
    rod: [
      '................',
      '.............r..',
      '............r.w.',
      '...........r..w.',
      '..........r...w.',
      '.........r....w.',
      '........r.....m.',
      '.......r........',
      '...mm.r.........',
      '...mmr..........',
      '....s...........',
      '...s............',
    ],
    potion: [
      '................',
      '......ssss......',
      '......rrrr......',
      '.......mm.......',
      '.......mm.......',
      '......maam......',
      '.....macaam.....',
      '....maacaaam....',
      '....macaaaam....',
      '....maaaaaam....',
      '....maaaaaam....',
      '.....mbbbbm.....',
      '......mmmm......',
    ],
    flask: [
      '................',
      '.......ss.......',
      '......mrrm......',
      '......m..m......',
      '......maam......',
      '......maam......',
      '.....macaam.....',
      '.....maaaam.....',
      '....macaaaam....',
      '....maaaaaam....',
      '....maaaaaam....',
      '....mbbbbbbm....',
      '.....mmmmmm.....',
    ],
    jar: [
      '................',
      '................',
      '.....dddddd.....',
      '....deeeeeed....',
      '.....mmmmmm.....',
      '....maaaaaam....',
      '....macaaaam....',
      '....macwwaam....',
      '....maawwaam....',
      '....maaaaaam....',
      '....mabbbbam....',
      '.....mmmmmm.....',
    ],
    log: [
      '................',
      '................',
      '................',
      '.....rrrrrrrrr..',
      '....rssrrrrrrrr.',
      '...yyyrrsrrrrsr.',
      '..ysyyyrrrrrrrr.',
      '..yysyyrrrsrrrr.',
      '..yyyyyrrrrrrr..',
      '...yyyrrrrrrr...',
      '................',
    ],
    stone: [
      '................',
      '................',
      '................',
      '......ggg.......',
      '....gggggg......',
      '...ggwggggh.....',
      '..gggggggghh....',
      '..ggggghgghh....',
      '..hggggghhhh....',
      '...hhhhhhhh.....',
    ],
    herb: [
      '................',
      '..........aa....',
      '.........aca....',
      '...aa...aca.....',
      '..acaa..aa......',
      '...aaca.a..aa...',
      '.....aaa..acca..',
      '......a.aaaa....',
      '......aaa.......',
      '......b.........',
      '.....b..........',
      '.....b..........',
    ],
    flower: [
      '................',
      '......aa........',
      '.....acca.aa....',
      '....aaccaacca...',
      '.....aaywaaca...',
      '....acayyaaa....',
      '....aacaaa......',
      '......aad.......',
      '.......d..dd....',
      '.......ddfd.....',
      '.......d........',
      '.......d........',
    ],
    berry: [
      '................',
      '.......dd.......',
      '......dfdd......',
      '....aa.d..aa....',
      '...acaa..acaa...',
      '...aaab..aaab...',
      '....bb.aa.bb....',
      '......acaa......',
      '......aaab......',
      '.......bb.......',
    ],
    mushroom: [
      '................',
      '................',
      '.....aaaaaa.....',
      '....awaaawaa....',
      '...aaaaaaaaaa...',
      '...aawaaaawaa...',
      '...bbbbbbbbbb...',
      '......wwww......',
      '......wwgw......',
      '......wwgw......',
      '.....wwwwww.....',
    ],
    leather: [
      '................',
      '................',
      '...aa......aa...',
      '...aaaaaaaaaa...',
      '....acaaaaaaa...',
      '....aaaaaaaa....',
      '....aaaaaaaa....',
      '...aaaaaaaaab...',
      '...aab....bbb...',
      '...bb......bb...',
    ],
    meat: [
      '................',
      '................',
      '.......aaaa.....',
      '......acccaa....',
      '.....aacaaaab...',
      '.....aaaaaaab...',
      '....waaaaaabb...',
      '...ww.abbbbb....',
      '..ww............',
      '.ww.............',
    ],
    jelly: [
      '................',
      '................',
      '................',
      '.......aa.......',
      '......acaa......',
      '.....acwaaa.....',
      '....aacaaaaa....',
      '....aaaaaaaa....',
      '....baaaaaab....',
      '.....bbbbbb.....',
    ],
    wing: [
      '................',
      '..a.............',
      '..aa............',
      '..aca....k......',
      '..aaca..kk......',
      '..aaaacakk......',
      '...aaaaaakk.....',
      '...a.aaaaak.....',
      '.......aaa......',
      '........a.......',
    ],
    orb: [
      '................',
      '................',
      '......aaaa......',
      '....aabbbbaa....',
      '....abbccbba....',
      '...abbcwwcbba...',
      '...abbcwwcbba...',
      '...abbbccbbba...',
      '....abbbbbba....',
      '....aaabbaaa....',
      '......aaaa......',
    ],
    crystal: [
      '................',
      '.......a........',
      '......aca.......',
      '......acaa..a...',
      '..a...acwa.aca..',
      '.aca..acaa.aca..',
      '.acaa.acaabaca..',
      '.aaab.aaaabaab..',
      '..aabbaaabbaab..',
      '...bbbbbbbbbb...',
    ],
    ore: [
      '................',
      '................',
      '................',
      '......ggg.......',
      '....ggggggg.....',
      '...ggacgggag....',
      '..gggaagggcah...',
      '..ggggggaagghh..',
      '..hggacgggghhh..',
      '...hhhhhhhhhh...',
    ],
    sword: [
      '................',
      '............mm..',
      '...........mcm..',
      '..........mcm...',
      '.........mcm....',
      '........mcm.....',
      '.......mcm......',
      '...y..mcm.......',
      '....yymm........',
      '....yyy.........',
      '...ss.yy........',
      '..ss............',
      '.ss.............',
    ],
    shield: [
      '................',
      '...rrrrrrrrrr...',
      '...rssrssrssr...',
      '...rsrrsrrssr...',
      '...rrrggggrrr...',
      '...rsrgddgrsr...',
      '...rrrggggrrr...',
      '....rsrrsrrr....',
      '....rrssrsrr....',
      '.....rrsrrr.....',
      '......rrrr......',
    ],
    axe: [
      '................',
      '.......mmm......',
      '......mcmmm.....',
      '......mcmmmm....',
      '......mmrmmm....',
      '.......rr.mm....',
      '.......rr.......',
      '.......rr.......',
      '.......rr.......',
      '.......ss.......',
    ],
    pick: [
      '................',
      '....mmmmmmmm....',
      '...mcmmrrmmmm...',
      '..mm...rr...mm..',
      '.mm....rr....mm.',
      '.......rr.......',
      '.......rr.......',
      '.......rr.......',
      '.......ss.......',
    ],
    cloak: [
      '................',
      '......yaay......',
      '.....aaaaaa.....',
      '....acaaaaaa....',
      '....acaaaaaa....',
      '...aacaaaaaab...',
      '...acaaaaaaab...',
      '..aacaaaaaaabb..',
      '..aaaaaaaaaabb..',
      '..abababababab..',
    ],
    lantern: [
      '................',
      '.......hh.......',
      '......h..h......',
      '.....hhhhhh.....',
      '.....haaaah.....',
      '.....hawcah.....',
      '.....hacwah.....',
      '.....haaaah.....',
      '.....hhhhhh.....',
      '......hhhh......',
    ],
    necklace: [
      '................',
      '...y........y...',
      '...y........y...',
      '....y......y....',
      '....y......y....',
      '.....y....y.....',
      '......yyyy......',
      '......aaaa......',
      '.....acwaaa.....',
      '......abba......',
      '.......bb.......',
    ],
    bowl: [
      '................',
      '........w.......',
      '.....w...w......',
      '......w.w.......',
      '...aaaaaaaaaa...',
      '..rcaaaaaaaaar..',
      '..rrrrrrrrrrrr..',
      '...rrrrrrrrrr...',
      '....ssssssss....',
    ],
    cup: [
      '................',
      '.......w........',
      '......w..w......',
      '.......ww.......',
      '...wwwwwwwww....',
      '...waaaaaaaw.ww.',
      '...wbaaaaaaw..w.',
      '...wwbbbbbbw.ww.',
      '....wwwwwww.....',
      '..mmmmmmmmmmmm..',
    ],
    charm: [
      '................',
      '......yyyy......',
      '.....wwwwww.....',
      '.....wwaaww.....',
      '.....waaaaw.....',
      '.....wwaaww.....',
      '.....wwwwww.....',
      '.....wwaaww.....',
      '.....waawaw.....',
      '.....wwwwww.....',
      '......d..d......',
      '......d..d......',
    ],
    letter: [
      '................',
      '................',
      '..wwwwwwwwwwww..',
      '..wmwwwwwwwwmw..',
      '..wwmwwwwwwmww..',
      '..wwwmwwwwmwww..',
      '..wwwwmaamwwww..',
      '..wwwwwaawwwww..',
      '..wwwwwwwwwwww..',
      '..mmmmmmmmmmmm..',
    ],
    torch: [
      '.......y........',
      '......yay.......',
      '.....yacay......',
      '.....yacay......',
      '......yay.......',
      '.....hhhhh......',
      '......rrr.......',
      '......rrr.......',
      '......rsr.......',
      '......rsr.......',
      '......rsr.......',
      '.......s........',
    ],
    crest: [
      '................',
      '...yyyyyyyyyy...',
      '...yaaaaaaaay...',
      '...yaaawwaaay...',
      '...yaawwwwaay...',
      '...yaaawwaaay...',
      '...yaaawwaaay...',
      '....yaaaaaay....',
      '.....yaaaay.....',
      '......yyyy......',
    ],
    fang: [
      '................',
      '....a...........',
      '....aaa.........',
      '....acwa........',
      '.....awwa.......',
      '......awwa......',
      '.......aww......',
      '........aw......',
      '........ww......',
      '.........w......',
      '.....dddd.d.....',
    ],
    core: [
      '................',
      '.....gggggg.....',
      '....ghhhhhhg....',
      '...ghhaaaahhg...',
      '...ghacwwaahg...',
      '...ghaawcaahg...',
      '...ghhaaaahhg...',
      '....ghhhhhhg....',
      '.....gggggg.....',
    ],
    sunflower: [
      '................',
      '.....y.y.y......',
      '....yyyyyyy.....',
      '...yyssssyyy....',
      '....yssrssy.....',
      '...yyssssyyy....',
      '....yyyyyyy.....',
      '.....y.ay.......',
      '......aaa.aa....',
      '.......a.aa.....',
      '.......a........',
      '.......a........',
    ],
    blade: [
      '..............m.',
      '.............mcm',
      '............mcam',
      '...........mcam.',
      '..........mcam..',
      '.........mcam...',
      '........mcam....',
      '...dd..mcam.....',
      '....ddmcam......',
      '.....dddm.......',
      '....ss.dd.......',
      '...ss...........',
      '..ss............',
    ],
    lamp: [
      '................',
      '......hhhh......',
      '.....hyyyyh.....',
      '.....yaaaay.....',
      '....yacwwaay....',
      '....yacwwaay....',
      '....yaaaaaay....',
      '.....yaaaay.....',
      '......yyyy......',
      '.....hhhhhh.....',
    ],
    bread: [
      '................',
      '................',
      '................',
      '.....aaaaaa.....',
      '...aaccaccaaa...',
      '..acaaaaaaaaaa..',
      '..aaaaaaaaaaab..',
      '..baaaaaaaaabb..',
      '...bbbbbbbbbb...',
    ],
    skewer: [
      '................',
      '...........r....',
      '..........r.....',
      '........aar.....',
      '.......acab.....',
      '......aabbr.....',
      '.....ddrr.......',
      '....dfdd........',
      '...ddrd.........',
      '...rrr..........',
      '..r.............',
      '.r..............',
    ],
    ring: [
      '................',
      '................',
      '.......aa.......',
      '......acwa......',
      '.......aa.......',
      '.....yyyyyy.....',
      '....yy....yy....',
      '....y......y....',
      '....yy....yy....',
      '.....yyyyyy.....',
    ],
    key: [
      '................',
      '....aaaa........',
      '...aa..aa.......',
      '...a....a.......',
      '...aa..aa.......',
      '....aaaaa.......',
      '........aa......',
      '.........aa.....',
      '........aaaa....',
      '..........aaa...',
      '...........a....',
    ],
  };
  function icon(tpl, pal) {
    const key = 'I:' + tpl + JSON.stringify(pal);
    if (cache[key]) return cache[key];
    const rows = ICON[tpl];
    // centre vertically into 16x16 (map is drawn with 1px margin → 18x?)
    const base = fromMap(rows, fullPal(pal));
    const [c, x] = mk(18, 18);
    x.drawImage(base, 0, Math.floor((16 - rows.length) / 2));
    cache[key] = c;
    return c;
  }

  // ------------------------------------------------------------
  //  Tiles
  // ------------------------------------------------------------
  function noiseTile(base, specks, seed, fn) {
    const [c, x] = mk(16, 16);
    const P = painter(x);
    const r = G.U.rng(seed);
    P(base, 0, 0, 16, 16);
    for (const [col, density] of specks) for (let i = 0; i < 256 * density; i++) P(col, r.int(0, 15), r.int(0, 15));
    if (fn) fn(P, r);
    return c;
  }
  const TILES = {};
  function buildTiles() {
    const T = TILES;
    for (let v = 0; v < 4; v++) {
      T['grass' + v] = noiseTile('#5c9a3e', [['#4e8a36', 0.12], ['#6aaa48', 0.08]], 10 + v, (P, r) => {
        for (let i = 0; i < 4; i++) { const X = r.int(1, 14), Y = r.int(2, 14); P('#3e7230', X, Y, 1, 2); P('#78b854', X, Y - 1); }
        if (v === 3) { const X = r.int(3, 12), Y = r.int(3, 12); P('#f4e8a0', X, Y); P('#f4e8a0', X + 2, Y + 1); P('#e8a0c0', X + 1, Y + 2); }
      });
      T['dirt' + v] = noiseTile('#b8905e', [['#a47e50', 0.14], ['#c8a272', 0.08]], 20 + v, (P, r) => {
        for (let i = 0; i < 2; i++) { const X = r.int(1, 13), Y = r.int(1, 13); P('#8e6a44', X, Y + 1, 2, 1); P('#d4b080', X, Y); }
      });
      T['floor' + v] = noiseTile('#a06a3e', [['#946038', 0.1]], 30 + v, (P, r) => {
        P('#7e4e2c', 0, 7, 16, 1); P('#7e4e2c', 0, 15, 16, 1);
        P('#b47c4c', 0, 0, 16, 1); P('#b47c4c', 0, 8, 16, 1);
        P('#7e4e2c', (v * 5) % 16, 0, 1, 7); P('#7e4e2c', (v * 5 + 9) % 16, 8, 1, 7);
      });
      T['cave' + v] = noiseTile('#5c5468', [['#4e4658', 0.14], ['#6a6276', 0.08]], 40 + v, (P, r) => {
        for (let i = 0; i < 2; i++) { const X = r.int(1, 13), Y = r.int(1, 13); P('#443c4e', X, Y + 1, 2, 1); P('#7a7286', X, Y); }
      });
      T['ruin' + v] = noiseTile('#4a3e5c', [['#40344e', 0.12]], 50 + v, (P, r) => {
        P('#382c46', 0, 0, 16, 1); P('#382c46', 0, 0, 1, 16); P('#5a4c6e', 1, 1, 15, 1);
        P('#382c46', 8, 8, 8, 1); P('#382c46', 8, 8, 1, 8);
        if (v === 2) { P('#2e2440', 3, 4, 1, 3); P('#2e2440', 4, 6, 2, 1); P('#2e2440', 6, 7, 1, 2); }
        if (v === 3) { P('#7a4ab0', r.int(2, 13), r.int(2, 13)); }
      });
    }
    for (let v = 0; v < 2; v++) {
      T['water' + v] = noiseTile('#3a78b8', [['#3470ae', 0.1]], 60 + v, (P, r) => {
        const o = v * 4;
        P('#6aaee0', (2 + o) % 16, 4, 4, 1); P('#6aaee0', (9 + o) % 16, 10, 3, 1); P('#5294d0', (12 + o) % 16, 2, 2, 1); P('#5294d0', (5 + o) % 16, 13, 3, 1);
      });
    }
    for (let v = 0; v < 4; v++) {
      T['mud' + v] = noiseTile('#6a5a3e', [['#5e4e34', 0.14], ['#7a6a4a', 0.08]], 90 + v, (P, r) => {
        for (let i = 0; i < 2; i++) { const X = r.int(1, 12), Y = r.int(2, 13); P('#4e4028', X, Y, 3, 1); P('#86765a', X + 1, Y - 1, 2, 1); }
        if (v === 3) { P('#5a7a8a', r.int(3, 10), r.int(3, 10), 3, 2); }
      });
      T['bog' + v] = noiseTile('#4a7a4a', [['#3e6e40', 0.14], ['#5a8a52', 0.08]], 94 + v, (P, r) => {
        for (let i = 0; i < 3; i++) { const X = r.int(1, 14), Y = r.int(2, 14); P('#2e5a34', X, Y, 1, 2); P('#6a9a5a', X, Y - 1); }
      });
    }
    T.marshwater = noiseTile('#2e5e6a', [['#2a5662', 0.12]], 98, (P) => { P('#4a8a8a', 3, 5, 4, 1); P('#4a8a8a', 10, 11, 3, 1); P('#3e7a7e', 12, 3, 2, 1); });
    T.void = noiseTile('#120e18', [], 1);
    T.bridge = noiseTile('#9a6438', [], 70, (P) => { for (let i = 0; i < 16; i += 4) { P('#7a4a2a', 0, i + 3, 16, 1); P('#b47c4c', 0, i, 16, 1); } P('#5e3a24', 0, 0, 1, 16); P('#5e3a24', 15, 0, 1, 16); });
    // walls: "top" face & "front" face
    T.wallTop = noiseTile('#4a3022', [['#40281c', 0.1]], 80, (P) => { P('#5e3e2c', 0, 0, 16, 1); });
    T.wallFront = noiseTile('#8a5e3e', [['#7e5436', 0.08]], 81, (P) => {
      P('#6e4a32', 0, 0, 16, 2); for (let X = 0; X < 16; X += 4) P('#6e4630', X, 2, 1, 14); P('#5a3a26', 0, 14, 16, 2); P('#a87850', 0, 2, 16, 1);
    });
    T.caveTop = noiseTile('#2e2836', [['#262030', 0.15], ['#3a3444', 0.06]], 82);
    T.caveFront = noiseTile('#4e4658', [['#443c4e', 0.15]], 83, (P, r) => {
      P('#6a6276', 0, 0, 16, 2); P('#3a3444', 0, 14, 16, 2);
      for (let i = 0; i < 4; i++) { const X = r.int(1, 13), Y = r.int(3, 11); P('#3a3444', X, Y, 3, 1); P('#5a5266', X, Y - 1, 2, 1); }
    });
    T.ruinTop = noiseTile('#241c30', [['#1e1828', 0.12]], 84);
    T.ruinFront = noiseTile('#3e3250', [], 85, (P) => {
      for (let Y = 0; Y < 16; Y += 5) { P('#2a2038', 0, Y, 16, 1); P('#52446a', 0, Y + 1, 16, 1); P('#2a2038', (Y * 3) % 8 + 4, Y + 1, 1, 4); P('#2a2038', (Y * 3) % 8 + 11, Y + 1, 1, 4); }
      P('#7a4ab0', 7, 8, 2, 1);
    });
    T.cliffTop = noiseTile('#4e8a36', [['#447e30', 0.15]], 86);
    T.cliffFront = noiseTile('#8a7a64', [['#7a6a56', 0.15]], 87, (P, r) => {
      P('#3e7230', 0, 0, 16, 2); P('#5e9a3e', 0, 0, 16, 1); P('#6a5a48', 0, 14, 16, 2);
      for (let i = 0; i < 3; i++) { const X = r.int(1, 12), Y = r.int(4, 11); P('#6a5a48', X, Y, 4, 1); P('#9a8a74', X, Y - 1, 3, 1); }
    });
  }

  // ------------------------------------------------------------
  //  Props (trees, rocks, furniture, buildings)
  // ------------------------------------------------------------
  function blobShape(x, cx, cy, rx, ry, base, seed, lightDir = true) {
    const P = painter(x);
    const r = G.U.rng(seed);
    const dk = S(base, -0.3), lt = S(base, 0.25), lt2 = S(base, 0.45);
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let X = Math.floor(cx - rx - 2); X <= cx + rx + 2; X++) {
        const dx = (X - cx) / rx, dy = (y - cy) / ry;
        const wob = Math.sin(Math.atan2(dy, dx) * 7 + seed) * 0.07;
        const d = dx * dx + dy * dy;
        if (d > 1 + wob) continue;
        let col = base;
        const sh = dx * 0.6 + dy * 0.8; // light from top-left
        if (sh > 0.45) col = dk; else if (sh < -0.55) col = lt;
        if (sh < -0.8) col = lt2;
        if (r() < 0.08) col = sh > 0 ? dk : lt;
        P(col, X, y);
      }
  }
  function tree(kind, seed) {
    const key = 'T:' + kind + seed;
    if (cache[key]) return cache[key];
    const big = kind === 'big';
    const W = big ? 44 : 32, H = big ? 54 : 40;
    const [c, x] = mk(W, H);
    const P = painter(x);
    const trunk = big ? '#5a3e2e' : '#7a5236';
    const tw = big ? 8 : 6, tx = W / 2 - tw / 2;
    // trunk reaches up into the canopy so the leaves never float above it
    const tTop = big ? 26 : 20, tH = H - 1 - tTop;
    P(trunk, tx, tTop, tw, tH); P(S(trunk, -0.3), tx + tw - 2, tTop, 2, tH); P(S(trunk, 0.2), tx + 1, H - 12, 1, 8);
    if (big) { P(trunk, tx - 3, tTop + 3, 3, 2); P(trunk, tx + tw, tTop + 1, 3, 2); }
    P(trunk, tx - 1, H - 3, tw + 2, 2);
    const leaf = kind === 'willow' ? '#7aa84a' : kind === 'dark' ? '#2e6a3a' : kind === 'big' ? '#3a6e3a' : kind === 'pink' ? '#e890b0' : kind === 'autumn' ? '#d08a38' : '#4a8e3a';
    if (big) {
      blobShape(x, 15, 22, 13, 11, leaf, seed);
      blobShape(x, 29, 21, 13, 12, leaf, seed + 1);
      blobShape(x, 22, 13, 15, 11, leaf, seed + 2);
    } else {
      blobShape(x, 11, 18, 9, 8, leaf, seed);
      blobShape(x, 21, 17, 9, 8, leaf, seed + 1);
      blobShape(x, 16, 11, 11, 9, leaf, seed + 2);
    }
    if (kind === 'willow') { for (let X = 4; X < W - 4; X += 3) { const L = 6 + ((X * 7 + seed) % 9); P('#6a9a3e', X, 16, 1, L); P('#9ac85a', X, 16 + L - 2, 1, 1); } }
    if (kind === 'normal' && seed % 3 === 0) { P('#e85a5a', 10, 15); P('#e85a5a', 20, 9); P('#e85a5a', 23, 18); }
    cache[key] = outline(c);
    return cache[key];
  }
  function stump(big) {
    const key = 'stump' + big;
    if (cache[key]) return cache[key];
    const [c, x] = mk(big ? 18 : 14, 12);
    const P = painter(x);
    const w = big ? 14 : 10;
    P('#7a5236', 2, 4, w, 7); P('#c8a070', 2, 3, w, 3); P('#a07a50', 4, 4, w - 4, 1); P('#5a3e2e', 2 + w - 2, 5, 2, 6);
    cache[key] = outline(c);
    return cache[key];
  }
  function rock(kind) {
    const key = 'R:' + kind;
    if (cache[key]) return cache[key];
    const [c, x] = mk(18, 16);
    const P = painter(x);
    const base = { stone: '#8a8a94', iron: '#86807a', crystal: '#7a7a90', gold: '#8a8478', rift: '#4a3a5e', coal: '#5a5660', mithril: '#7a8494' }[kind] || '#8a8a94';
    blobShape(x, 9, 9, 7, 5.5, base, kind.length * 7);
    P(S(base, -0.4), 3, 13, 12, 1);
    const spk = { iron: ['#d08a4a', '#a86a3a'], crystal: ['#7ae8ff', '#b0f4ff'], gold: ['#f0c840', '#ffe890'], rift: ['#c070ff', '#f0b0ff'], mithril: ['#a0e8d0', '#e0fff4'] }[kind];
    if (spk) {
      if (kind === 'crystal' || kind === 'rift') {
        P(spk[0], 6, 2, 2, 6); P(spk[1], 6, 2, 1, 4); P(spk[0], 10, 4, 2, 5); P(spk[1], 10, 4, 1, 2); P(spk[0], 12, 7, 2, 3);
      } else {
        [[5, 6], [9, 5], [11, 9], [6, 10], [12, 6]].forEach(([X, Y], i) => { P(spk[i % 2], X, Y, 2, 1); P(spk[0], X, Y + 1); });
      }
    }
    cache[key] = outline(c);
    return cache[key];
  }
  function bush(kind, open) {
    const key = 'B:' + kind + open;
    if (cache[key]) return cache[key];
    const [c, x] = mk(18, 16);
    const P = painter(x);
    if (kind === 'herb') {
      blobShape(x, 9, 10, 7, 5, '#4e9a40', 3);
      [[5, 6], [9, 4], [12, 7], [7, 9]].forEach(([X, Y]) => { P('#9ae070', X, Y, 2, 2); P('#c8ff9a', X, Y); });
    } else if (kind === 'berry') {
      blobShape(x, 9, 10, 7, 5, '#3e7a34', 5);
      if (open) [[5, 7], [9, 5], [12, 8], [7, 11], [11, 11]].forEach(([X, Y]) => { P('#e83a5a', X, Y, 2, 2); P('#ff9ab0', X, Y); });
    } else if (kind === 'mushroom') {
      [[4, 9, '#d84a3a'], [10, 7, '#c8783a'], [12, 11, '#d84a3a']].forEach(([X, Y, col]) => {
        P('#f0e8d8', X + 1, Y + 2, 2, 4); P(col, X - 1, Y, 6, 2); P(col, X, Y - 1, 4, 1); P('#ffffff', X, Y); P(S(col, -0.3), X - 1, Y + 1, 6, 1);
      });
    } else if (kind === 'moonflower') {
      P('#3e7a50', 8, 8, 1, 7); P('#3e7a50', 6, 11, 2, 1); P('#3e7a50', 10, 12, 2, 1);
      if (open) {
        [[8, 2], [5, 4], [11, 4], [6, 7], [10, 7]].forEach(([X, Y]) => { P('#b0c8ff', X - 1, Y, 3, 2); P('#e8f0ff', X, Y); });
        P('#fff8b0', 8, 5);
      } else { P('#5a6a9a', 7, 4, 3, 4); P('#7a8aba', 8, 4, 1, 2); }
    } else if (kind === 'reed') {
      for (const [X, h] of [[4, 10], [7, 13], [9, 9], [11, 12], [14, 8]]) { P('#6a8a3a', X, 15 - h, 1, h); P('#c8a85a', X, 15 - h - 3, 1, 3); P('#8a6a3a', X, 15 - h - 2); }
      P('#5a7a32', 3, 14, 13, 1);
    } else if (kind === 'lotus') {
      P('#2e6a4a', 2, 11, 14, 3); P('#3e8a5a', 3, 11, 12, 1); P('#1e4a3a', 8, 11, 1, 3);
      if (open) { [[8, 4], [5, 7], [11, 7], [7, 8], [10, 8]].forEach(([X, Y]) => { P('#f0b0e0', X - 1, Y, 3, 3); P('#ffe0f4', X, Y); }); P('#f8e870', 8, 8, 2, 1); }
      else { P('#a86a9a', 7, 6, 3, 5); P('#c88ab8', 8, 6, 1, 3); }
    } else if (kind === 'star') {
      P('#8a7a50', 5, 11, 9, 3); P('#fff0a0', 8, 3, 2, 9); P('#fff0a0', 4, 7, 10, 2); P('#ffffff', 8, 7, 2, 2); P('#f0c040', 6, 5, 1, 1); P('#f0c040', 11, 10, 1, 1);
    } else if (kind === 'sunflower') {
      const [c2, x2] = mk(18, 26);
      const P2 = painter(x2);
      P2('#4a8a3a', 8, 9, 2, 16); P2('#5aa040', 5, 15, 3, 2); P2('#5aa040', 10, 18, 3, 2);
      if (open) {
        for (let a = 0; a < 8; a++) { const X = 9 + Math.round(Math.cos(a * 0.785) * 4), Y = 6 + Math.round(Math.sin(a * 0.785) * 4); P2('#f8c830', X - 1, Y - 1, 2, 2); }
        P2('#6a3e1e', 7, 4, 4, 4); P2('#8a5a2e', 8, 5, 1, 1);
      } else { P2('#6a9a40', 7, 3, 4, 5); }
      cache[key] = outline(c2);
      return cache[key];
    }
    cache[key] = outline(c);
    return cache[key];
  }

  // generic prop builder (returns outlined canvas)
  function prop(name) {
    if (cache['P:' + name]) return cache['P:' + name];
    let c, x, P;
    const start = (w, h) => { [c, x] = mk(w, h); P = painter(x); };
    switch (name) {
      case 'counter': {
        start(50, 30);
        P('#8a5a36', 1, 8, 48, 20); P('#c08a5a', 1, 4, 48, 6); P('#d8a470', 1, 4, 48, 1); P('#6e4428', 1, 10, 48, 2);
        for (let X = 4; X < 48; X += 11) { P('#76482a', X, 13, 8, 12); P('#9a6a42', X, 13, 8, 1); }
        // bell, ledger book, coin tray
        P('#f0c840', 8, 1, 5, 3); P('#ffe890', 9, 1, 2, 1); P('#7a5a20', 10, 0, 1, 1);
        P('#8a2a3a', 30, 2, 9, 3); P('#f4f0e6', 31, 2, 7, 1); P('#5e1a28', 30, 4, 9, 1);
        P('#e8c050', 20, 3, 3, 1); P('#e8c050', 21, 2, 2, 1);
        break;
      }
      case 'pedestal': {
        start(18, 18);
        P('#8a5a36', 2, 6, 14, 3); P('#c08a5a', 2, 5, 14, 2); P('#6e4428', 3, 9, 2, 8); P('#6e4428', 13, 9, 2, 8); P('#5a3820', 3, 15, 12, 1);
        P('#7a3a5a', 2, 7, 14, 3); P('#9a4a7a', 2, 7, 14, 1); P('#f0c840', 2, 9, 14, 1);
        break;
      }
      case 'workbench': {
        start(34, 26);
        P('#9a6a42', 1, 8, 32, 5); P('#c08a5a', 1, 7, 32, 2); P('#6e4428', 2, 13, 3, 12); P('#6e4428', 29, 13, 3, 12); P('#6e4428', 5, 20, 24, 2);
        // tools: hammer, saw, planks
        P('#8a8a94', 5, 3, 5, 3); P('#6a4428', 7, 6, 1, 2); P('#c8c8d4', 14, 4, 9, 2); P('#6a4428', 22, 3, 3, 3);
        P('#b07848', 25, 5, 7, 2); P('#c08a5a', 26, 4, 5, 1);
        break;
      }
      case 'cauldron': {
        start(22, 22);
        P('#3a3240', 3, 8, 16, 11); P('#2a2430', 4, 18, 14, 2); P('#4e4658', 4, 9, 3, 7); P('#2a2430', 2, 7, 18, 2); P('#5a5266', 3, 7, 16, 1);
        P('#6ad86a', 4, 8, 14, 1); P('#9aff8a', 6, 8, 3, 1);
        P('#f08030', 6, 20, 2, 2); P('#f8c040', 10, 20, 3, 2); P('#f08030', 14, 20, 2, 2);
        P('#2a2430', 4, 19, 2, 3); P('#2a2430', 16, 19, 2, 3);
        break;
      }
      case 'bed': {
        start(20, 32);
        P('#7a4a2a', 1, 1, 18, 30); P('#9a6a42', 2, 2, 16, 4); P('#f4f0e6', 3, 6, 14, 6); P('#d8d4ca', 3, 11, 14, 1);
        P('#4a6aaa', 2, 12, 16, 17); P('#6a8aca', 2, 12, 16, 2); P('#3a5a8a', 16, 14, 2, 15);
        P('#f0c840', 6, 18, 2, 2); P('#f0c840', 12, 22, 2, 2); P('#c8c8f0', 9, 15, 2, 2);
        break;
      }
      case 'chest': {
        start(18, 16);
        P('#8a5a36', 1, 4, 16, 11); P('#a06a42', 1, 2, 16, 4); P('#6e4428', 1, 6, 16, 1); P('#f0c840', 8, 5, 2, 3); P('#5e3a24', 1, 14, 16, 1);
        P('#6e4428', 1, 2, 1, 13); P('#6e4428', 16, 2, 1, 13);
        break;
      }
      case 'shelf': {
        start(34, 30);
        P('#6e4428', 1, 1, 32, 28); P('#8a5a36', 2, 2, 30, 26);
        [9, 18, 27].forEach((Y) => { P('#5a3820', 2, Y, 30, 2); P('#a87850', 2, Y, 30, 1); });
        const cols = ['#e85a5a', '#5a9ae8', '#6ad86a', '#c870e8', '#f0c840', '#f08a40'];
        let k = 0;
        [3, 12, 21].forEach((Y) => { for (let X = 4; X < 30; X += 5) { const col = cols[k++ % cols.length]; P(col, X, Y + 1, 3, 5); P(S(col, 0.4), X, Y + 2, 1, 2); P('#d8c8b0', X + 1, Y, 1, 1); } });
        break;
      }
      case 'rug': {
        start(52, 36);
        P('#8a2a3a', 1, 1, 50, 34); P('#b04a4a', 3, 3, 46, 30); P('#f0c840', 5, 5, 42, 1); P('#f0c840', 5, 30, 42, 1); P('#f0c840', 5, 5, 1, 26); P('#f0c840', 46, 5, 1, 26);
        P('#4a2a6a', 20, 12, 12, 12); P('#f0c840', 25, 14, 2, 8); P('#f0c840', 22, 17, 8, 2);
        return (cache['P:' + name] = c); // flat — no outline
      }
      case 'plant': {
        start(16, 22);
        P('#b0603a', 4, 14, 8, 7); P('#8a4a2a', 4, 19, 8, 2); P('#d07a4a', 4, 14, 8, 1);
        blobShape(x, 8, 9, 6, 6, '#4a9a40', 9);
        break;
      }
      case 'fireplace': {
        start(34, 34);
        P('#6a6276', 1, 1, 32, 32); P('#8a8296', 1, 1, 32, 3); P('#4e4658', 1, 30, 32, 3);
        for (let Y = 5; Y < 30; Y += 5) for (let X = (Y % 10 ? 1 : 5); X < 32; X += 8) P('#5a5266', X, Y, 7, 1);
        P('#1a1420', 8, 12, 18, 18); P('#2a2030', 8, 12, 18, 2);
        P('#6a3a20', 10, 26, 14, 3);
        break;
      }
      case 'board': {
        start(30, 30);
        P('#6e4428', 4, 10, 2, 19); P('#6e4428', 24, 10, 2, 19);
        P('#8a5a36', 1, 2, 28, 18); P('#a87850', 1, 2, 28, 2); P('#5e3a24', 1, 19, 28, 1);
        P('#f8e8a0', 4, 6, 6, 7); P('#e8c050', 4, 6, 6, 1); P('#c8a0f0', 12, 5, 6, 8); P('#9a70d0', 12, 5, 6, 1); P('#f4f0e6', 20, 7, 6, 6);
        P('#e85a5a', 6, 5); P('#e85a5a', 14, 4); P('#e85a5a', 22, 6);
        P('#f0c840', 13, 0, 4, 2); // sun/moon sign
        break;
      }
      case 'lamppost': {
        start(10, 34);
        P('#3a3440', 4, 8, 2, 24); P('#3a3440', 2, 31, 6, 2); P('#2a2430', 2, 2, 6, 7); P('#f8d870', 3, 3, 4, 5); P('#fff4c0', 4, 4, 1, 2); P('#2a2430', 3, 0, 4, 2);
        break;
      }
      case 'well': {
        start(26, 30);
        P('#6e4428', 2, 2, 2, 18); P('#6e4428', 22, 2, 2, 18); P('#8a4a3a', 0, 0, 26, 4); P('#a05a48', 0, 0, 26, 1);
        P('#8a8a94', 2, 16, 22, 12); P('#6a6a74', 2, 26, 22, 2); for (let X = 2; X < 24; X += 5) P('#6a6a74', X, 18, 1, 8); P('#a8a8b4', 2, 16, 22, 1);
        P('#2a4a6a', 4, 14, 18, 3); P('#5a3a24', 12, 4, 1, 8); P('#8a5a36', 10, 10, 5, 4);
        break;
      }
      case 'sign': {
        start(18, 22);
        P('#6e4428', 8, 8, 2, 13); P('#a87850', 1, 2, 16, 7); P('#8a5a36', 1, 8, 16, 1); P('#5e3a24', 3, 4, 10, 1); P('#5e3a24', 3, 6, 7, 1);
        break;
      }
      case 'fence': {
        start(18, 14);
        P('#a07a50', 2, 2, 2, 11); P('#a07a50', 14, 2, 2, 11); P('#8a6440', 0, 5, 18, 2); P('#8a6440', 0, 9, 18, 2); P('#c09a6a', 2, 2, 2, 1); P('#c09a6a', 14, 2, 2, 1);
        break;
      }
      case 'barrel': {
        start(14, 18);
        P('#8a5a36', 1, 1, 12, 16); P('#a87850', 2, 1, 4, 16); P('#5a5a66', 1, 4, 12, 1); P('#5a5a66', 1, 12, 12, 1); P('#6e4428', 1, 1, 12, 2);
        break;
      }
      case 'crate': {
        start(16, 16);
        P('#a07a50', 1, 1, 14, 14); P('#7a5636', 1, 1, 14, 1); P('#7a5636', 1, 14, 14, 1); P('#7a5636', 1, 1, 1, 14); P('#7a5636', 14, 1, 1, 14);
        for (let i = 0; i < 12; i++) P('#7a5636', 2 + i, 2 + i, 1, 1);
        break;
      }
      case 'ladder': {
        start(18, 18);
        P('#120e18', 1, 1, 16, 16); P('#2a2030', 1, 1, 16, 2);
        P('#8a5a36', 4, 0, 2, 17); P('#8a5a36', 12, 0, 2, 17); for (let Y = 3; Y < 17; Y += 4) P('#a87850', 4, Y, 10, 1);
        return (cache['P:' + name] = c);
      }
      case 'stairsUp': {
        start(18, 18);
        for (let i = 0; i < 4; i++) { P(S('#8a8296', -i * 0.12), 1, 1 + i * 4, 16, 4); P('#a8a0b4', 1, 1 + i * 4, 16, 1); }
        return (cache['P:' + name] = c);
      }
      case 'mineEntrance': {
        start(50, 42);
        blobShape(x, 25, 22, 24, 19, '#7a6e60', 4);
        P('#120e18', 15, 18, 20, 24); P('#120e18', 17, 15, 16, 4); P('#120e18', 19, 13, 12, 2);
        P('#6e4428', 13, 15, 3, 27); P('#6e4428', 34, 15, 3, 27); P('#8a5a36', 12, 12, 26, 4); P('#a87850', 12, 12, 26, 1);
        P('#5a5a66', 20, 38, 2, 4); P('#5a5a66', 28, 38, 2, 4); for (let Y = 39; Y < 42; Y += 2) P('#6e4428', 19, Y, 12, 1);
        break;
      }
      case 'ruinGate': {
        start(54, 54);
        P('#4a3e5c', 4, 10, 10, 43); P('#4a3e5c', 40, 10, 10, 43); P('#5e5076', 4, 10, 2, 43); P('#5e5076', 40, 10, 2, 43);
        P('#4a3e5c', 2, 2, 50, 10); P('#5e5076', 2, 2, 50, 2); P('#382c46', 2, 11, 50, 1);
        P('#120818', 14, 12, 26, 41);
        P('#b070ff', 25, 5, 4, 3); P('#e0b0ff', 26, 6, 2, 1); P('#9a5ae0', 8, 20, 2, 2); P('#9a5ae0', 44, 26, 2, 2); P('#9a5ae0', 8, 38, 2, 2); P('#9a5ae0', 44, 42, 2, 2);
        break;
      }
      case 'riftCrack': {
        start(34, 22);
        P('#120818', 6, 8, 22, 6); P('#120818', 10, 5, 12, 12); P('#c070ff', 12, 9, 10, 3); P('#ffd0ff', 15, 10, 4, 1);
        return (cache['P:' + name] = c);
      }
      case 'campfire': {
        start(18, 14);
        P('#6e4428', 2, 9, 14, 3); P('#5a3820', 4, 8, 10, 2); P('#8a8a94', 0, 11, 3, 3); P('#8a8a94', 15, 11, 3, 3);
        break;
      }
      case 'banner': {
        start(14, 30);
        P('#6e4428', 6, 0, 2, 30); P('#c8a040', 1, 2, 12, 1); P('#4a4a9a', 2, 3, 5, 18); P('#d8a040', 7, 3, 5, 18); P('#f8e8a0', 9, 9, 2, 2); P('#e8e8ff', 4, 9, 2, 2);
        break;
      }
      case 'stall': {
        start(48, 40);
        P('#6e4428', 2, 10, 3, 29); P('#6e4428', 43, 10, 3, 29);
        for (let X = 0; X < 48; X += 8) { P(X % 16 ? '#f4f0e6' : '#d84a5a', X, 2, 8, 9); }
        P('#8a5a36', 2, 26, 44, 12); P('#c08a5a', 2, 25, 44, 2);
        break;
      }
      case 'lily': {
        start(12, 7);
        P('#3e8a4a', 1, 1, 10, 5); P('#5aaa5a', 2, 1, 8, 1); P('#2e6a3a', 6, 1, 1, 3); P('#2e6a3a', 1, 5, 10, 1);
        break;
      }
      case 'stallGoods': {
        start(48, 40);
        P('#6e4428', 2, 10, 3, 29); P('#6e4428', 43, 10, 3, 29);
        for (let X = 0; X < 48; X += 8) { P(X % 16 ? '#f8e0a0' : '#8a3a5a', X, 2, 8, 9); }
        P('#d8a040', 0, 10, 48, 1);
        P('#8a5a36', 2, 26, 44, 12); P('#c08a5a', 2, 25, 44, 2);
        // wares: bottles, scroll, fish, crystal
        P('#e84a5a', 8, 20, 3, 5); P('#5a7aff', 13, 19, 3, 6); P('#f4f0e6', 19, 21, 7, 4); P('#c8a070', 19, 21, 1, 4); P('#c8a070', 25, 21, 1, 4);
        P('#f0c040', 29, 22, 6, 3); P('#7ae8ff', 37, 19, 3, 6); P('#b0f4ff', 38, 19, 1, 3);
        P('#ffd080', 22, 12, 4, 5); P('#fff4c0', 23, 13, 2, 2);
        break;
      }
      default:
        start(16, 16); P('#ff00ff', 0, 0, 16, 16);
    }
    cache['P:' + name] = outline(c);
    return cache['P:' + name];
  }

  // The shop building — roof split into sun (gold) and moon (indigo) halves
  // The Twilight Shop — a two-storey shopfront in the cosy-shop-game tradition
  // (big display windows full of wares, striped awning, blade sign, upstairs home),
  // painted in one dusk palette. 112x136, anchored bottom-centre; door, collision and
  // the exit are where they always were. Night window glow rects live in maps.js.
  function shopBuilding() {
    if (cache.shopB) return cache.shopB;
    const W = 112, H = 136, MID = 56;
    const [c, x] = mk(W, H);
    const P = painter(x);
    const C = {
      roof: '#74506e', roofD: '#4c3050', roofL: '#96708c', barge: '#5a3c30', bargeL: '#7a5440',
      plas: '#e0cfb2', plasS: '#c8b494', tim: '#5a3c30', timL: '#74503e',
      paint: '#5e7466', paintD: '#46584e', paintL: '#7a9282', trim: '#ece0c4', trimD: '#c8b894',
      stone: '#8a8494', stoneD: '#5e5868', stoneL: '#aaa4b4',
      glass: '#3a4658', glassL: '#5a6a80', shine: '#a8c0d8',
      awnA: '#efe2c4', awnB: '#a85a72', awnBD: '#7e3e56',
    };
    const rect = P;
    // ---------- foundation & front steps (y 124..135) ----------
    for (let Y = 124; Y < 135; Y++) for (let X = 6; X < 106; X++) {
      const r = Math.floor((Y - 124) / 4), off = r % 2 ? 5 : 0;
      P((Y - 124) % 4 === 3 || (X + off) % 10 === 0 ? C.stoneD : (Y - 124) % 4 === 0 ? C.stoneL : C.stone, X, Y);
    }
    rect('#6a5a56', 44, 124, 24, 3); rect('#8a7a74', 44, 124, 24, 1); rect('#6a5a56', 41, 128, 30, 3); rect('#8a7a74', 41, 128, 30, 1);
    // ---------- upper storey: plaster + timber (y 52..90) ----------
    for (let Y = 52; Y < 90; Y++) for (let X = 8; X < 104; X++) P(Y < 57 || (X * 7 + Y * 11) % 31 === 0 ? C.plasS : C.plas, X, Y);
    const tim = (X, Y, w, h) => { rect(C.tim, X, Y, w, h); rect(C.timL, X, Y, w, 1); };
    tim(8, 52, 96, 3); tim(8, 86, 96, 4); tim(8, 52, 3, 38); tim(101, 52, 3, 38); tim(MID - 2, 52, 4, 34);
    for (let k = 0; k < 10; k++) { rect(C.tim, 11 + k, 76 + k, 2, 1); rect(C.tim, 99 - k, 76 + k, 2, 1); rect(C.tim, MID - 4 - k, 76 + k, 2, 1); rect(C.tim, MID + 2 + k, 76 + k, 2, 1); }
    // upstairs windows with shutters and flower boxes
    for (const wx of [22, 74]) {
      rect(C.tim, wx - 1, 59, 18, 17); rect(C.glass, wx + 1, 61, 14, 13);
      rect(C.glassL, wx + 1, 61, 14, 4); rect(C.tim, wx + 7, 61, 2, 13); rect(C.tim, wx + 1, 66, 14, 2); rect(C.shine, wx + 2, 62, 2, 1); rect(C.shine, wx + 10, 62, 2, 1);
      rect('#d89a6a', wx + 1, 61, 2, 13); rect('#d89a6a', wx + 13, 61, 2, 13); rect('#f0c090', wx + 1, 61, 1, 13); rect('#f0c090', wx + 13, 61, 1, 13); // curtains
      for (const sx of [wx - 5, wx + 17]) { rect(C.paint, sx, 59, 4, 17); for (let Y = 61; Y < 75; Y += 3) rect(C.paintD, sx, Y, 4, 1); }
      rect(C.timL, wx - 2, 76, 20, 3); rect(C.tim, wx - 2, 78, 20, 1);
      const fl = ['#f0a060', '#e8d070', '#c890c8', '#f08a8a'];
      for (let k = 0; k < 6; k++) { rect('#4e8a44', wx - 1 + k * 3, 74, 2, 2); rect(fl[k % 4], wx - 1 + k * 3, 73, 2, 1); }
    }
    // ---------- gabled roof with emblem window (y 2..54) ----------
    for (let Y = 4; Y < 55; Y++) {
      const half = Math.round(4 + 54 * (Y - 4) / 50);
      for (let X = MID - half; X < MID + half; X++) {
        if (X < 0 || X >= W) continue;
        const ry = (Y - 4) % 4, row = Math.floor((Y - 4) / 4), off = row % 2 ? 3 : 0;
        let col = C.roof;
        if (ry === 3) col = C.roofD; else if ((X + off) % 6 === 0) col = C.roofD; else if (ry === 0 && (X + off) % 6 === 1) col = C.roofL;
        if (X - (MID - half) < 3 || MID + half - X <= 3) col = X - (MID - half) < 1 || MID + half - X <= 1 ? C.barge : C.bargeL; // barge boards
        P(col, X, Y);
      }
    }
    rect(C.barge, 0, 53, W, 3); rect(C.bargeL, 0, 53, W, 1);
    for (let X = 6; X < W - 6; X += 6) rect('#b08aa0', X + ((X / 6) % 2 ? 3 : 0), 50, 2, 1); // dusk light on the shingles
    // gable plaster + round emblem window (sun & moon)
    for (let Y = 18; Y < 50; Y++) { const half = Math.round(2 + 20 * (Y - 18) / 32); rect(C.plas, MID - half, Y, half * 2, 1); }
    rect(C.tim, MID - 18, 46, 36, 3);
    const ex = MID, ey = 34, er = 8;
    const disc = (cx, cy, r, col, keep) => { for (let Y = Math.floor(cy - r - 1); Y <= cy + r + 1; Y++) for (let X = Math.floor(cx - r - 1); X <= cx + r + 1; X++) if ((X - cx + 0.5) ** 2 + (Y - cy + 0.5) ** 2 <= r * r && (!keep || keep(X, Y))) P(col, X, Y); };
    disc(ex, ey, er + 1.5, C.tim); disc(ex, ey, er, '#3e2a44');
    for (let a = 0; a < 7; a++) { const an = Math.PI / 2 + (a + 0.5) * Math.PI / 7; P('#f0c060', Math.round(ex - 3 + Math.cos(an) * 5), Math.round(ey + Math.sin(an) * 5)); }
    disc(ex - 3, ey, 2.8, '#f09a20'); P('#ffe070', ex - 4, ey - 1, 2, 2);
    disc(ex + 3, ey, 3.6, '#e8e8ff', (X, Y) => (X - (ex + 5)) ** 2 + (Y - (ey - 1.5)) ** 2 > 10);
    P('#ffffff', ex + 6, ey - 5); P('#c8c8ff', ex + 5, ey + 5);
    // chimney (behind the right slope)
    for (let Y = 6; Y < 28; Y++) for (let X = 82; X < 92; X++) P(Y % 3 === 0 ? '#5a3e3e' : (X + (Math.floor(Y / 3) % 2) * 2) % 4 === 0 ? '#6a4a4a' : X < 84 ? '#9a7272' : '#7a5a5a', X, Y);
    rect('#4a3a3a', 80, 4, 14, 3); rect('#7a6a6a', 80, 4, 14, 1);
    // ---------- ground floor shopfront (y 90..124) ----------
    for (let Y = 90; Y < 124; Y++) for (let X = 8; X < 104; X++) P(Y > 119 ? C.paintD : C.paint, X, Y);
    for (const px of [8, 42, 67, 101]) { rect(C.trim, px, 96, 3, 28); rect(C.trimD, px + 2, 96, 1, 28); }
    rect(C.trim, 8, 120, 96, 1);
    // display windows full of wares
    const display = (wx, kind) => {
      rect(C.trim, wx - 1, 100, 30, 21); rect(C.glass, wx, 101, 28, 18);
      for (let Y = 101; Y < 119; Y++) for (let X = wx; X < wx + 28; X++) if ((X - wx + Y) % 11 < 2) P(C.glassL, X, Y);
      rect('#7a5236', wx, 110, 28, 1); rect('#7a5236', wx, 118, 28, 1); // shelves
      if (kind === 'potion') {
        const cols = ['#e85a8a', '#6ac8e8', '#9ae070', '#c890e8', '#f0c040', '#ff8a5a'];
        for (let k = 0; k < 6; k++) { const bx = wx + 2 + k * 4, col = cols[k]; rect(col, bx, 106, 3, 4); rect('#e8e8f0', bx + 1, 104, 1, 2); rect('#ffffff', bx, 106); }
        for (let k = 0; k < 4; k++) { const bx = wx + 3 + k * 6; rect('#c8a070', bx, 114, 4, 4); rect(['#e85a5a', '#9ae070', '#f0c040', '#c890e8'][k], bx + 1, 113, 2, 1); }
      } else {
        rect('#c8ccd8', wx + 4, 102, 1, 8); rect('#8a6a3a', wx + 3, 108, 3, 1); rect('#e8ecf4', wx + 4, 102); // sword
        rect('#a85a3a', wx + 9, 103, 7, 7); rect('#e8c060', wx + 11, 105, 3, 3); // shield
        rect('#b0f0ff', wx + 19, 104, 3, 5); rect('#ffffff', wx + 20, 104); rect('#7a6ae0', wx + 23, 105, 3, 5); // crystals
        rect('#6a4a30', wx + 2, 113, 8, 5); rect('#8a6a4a', wx + 3, 113, 6, 1); rect('#e8d8b0', wx + 13, 112, 6, 6); rect('#c8b890', wx + 13, 112, 6, 1); rect('#e8a040', wx + 22, 114, 4, 4);
      }
      rect(C.shine, wx + 1, 102, 3, 1); rect(C.shine, wx + 1, 103, 1, 2);
      rect(C.trimD, wx - 1, 120, 30, 1);
    };
    display(13, 'potion'); display(71, 'gear');
    // door: panelled, with a glass light and a brass bell
    rect(C.tim, 45, 97, 22, 27); rect('#7a4e34', 47, 99, 18, 25);
    rect(C.glass, 49, 101, 14, 8); rect(C.glassL, 49, 101, 14, 2); rect('#7a4e34', 55, 101, 2, 8); rect(C.shine, 50, 102, 2, 1);
    rect('#6a4230', 49, 111, 6, 10); rect('#6a4230', 57, 111, 6, 10); rect('#8a5c40', 49, 111, 6, 1); rect('#8a5c40', 57, 111, 6, 1);
    rect('#f0c840', 61, 114, 2, 2); rect('#d8a838', 55, 96, 2, 2); // knob, bell
    // ---------- striped awning (y 88..99) with scalloped hem ----------
    for (let Y = 88; Y < 97; Y++) for (let X = 4; X < 108; X++) {
      const stripe = Math.floor((X - 4) / 6) % 2;
      let col = stripe ? C.awnB : C.awnA;
      if (Y < 90) col = stripe ? C.awnBD : C.trimD; // fold at the top
      else if (Y > 94 && (X - 4) % 6 === 5) col = stripe ? C.awnBD : C.trimD;
      P(col, X, Y);
    }
    for (let X = 4; X < 108; X += 6) {
      const stripe = Math.floor((X - 4) / 6) % 2;
      for (let k = 0; k < 6; k++) { const d = Math.abs(k - 2.5); P(stripe ? C.awnB : C.awnA, X + k, 97); if (d < 2.6) P(stripe ? C.awnB : C.awnA, X + k, 98); if (d < 1.6) P(stripe ? C.awnBD : C.trimD, X + k, 99); }
    }
    rect('#3a2a2a', 4, 88, 1, 12); rect('#3a2a2a', 107, 88, 1, 12); // awning arms
    // shop name plaque on the awning
    rect('#5a3c30', 36, 82, 40, 9); rect('#e8d8b0', 37, 83, 38, 7); rect('#f8ecc8', 37, 83, 38, 1);
    rect('#f09a20', 41, 85, 3, 3); rect('#ffe070', 42, 85); rect('#b8b8f0', 69, 85, 3, 3); rect('#e8d8b0', 70, 84, 2, 2);
    for (let k = 0; k < 7; k++) rect('#5a3c30', 47 + k * 3, 86, 2, 1); // lettering hint
    // ---------- blade sign hanging from the left corner ----------
    rect('#3a2a2a', 0, 60, 11, 1); rect('#3a2a2a', 2, 61, 1, 3); rect('#3a2a2a', 8, 61, 1, 3);
    rect('#5a3c30', 0, 64, 11, 14); rect('#a85a72', 1, 65, 9, 12); rect('#c87a90', 1, 65, 9, 1);
    rect('#e8e8f0', 4, 67, 3, 2); rect('#9ae0c0', 3, 69, 5, 6); rect('#ffffff', 4, 70, 1, 2); // potion icon
    // ---------- wall lanterns by the door ----------
    for (const lx of [38, 71]) { rect('#3a2a2a', lx, 100, 3, 1); rect('#3a2a2a', lx + 1, 101, 1, 2); rect('#2a2030', lx - 1, 103, 5, 1); rect('#ffd070', lx, 104, 3, 4); rect('#fff4c0', lx + 1, 105, 1, 2); rect('#2a2030', lx - 1, 108, 5, 1); }
    // ---------- ivy creeping up the right corner ----------
    for (const [X, Y] of [[103, 70], [102, 74], [104, 77], [102, 81], [103, 85], [101, 92], [103, 104], [102, 110], [104, 116], [102, 121]]) { rect('#4e7a44', X, Y, 3, 2); rect('#6a9a58', X + 1, Y, 1, 1); }
    cache.shopB = outline(c);
    return cache.shopB;
  }

  // speech bubbles
  function bubble(kind) {
    const key = 'bub:' + kind;
    if (cache[key]) return cache[key];
    const [c, x] = mk(14, 14);
    const P = painter(x);
    P('#ffffff', 2, 1, 10, 9); P('#ffffff', 1, 2, 12, 7); P('#ffffff', 5, 10, 3, 1); P('#ffffff', 6, 11, 1, 1);
    const draw = {
      heart: () => { P('#e83a5a', 4, 3, 2, 2); P('#e83a5a', 8, 3, 2, 2); P('#e83a5a', 3, 4, 8, 2); P('#e83a5a', 4, 6, 6, 1); P('#e83a5a', 5, 7, 4, 1); P('#e83a5a', 6, 8, 2, 1); P('#ff9ab0', 4, 3); },
      happy: () => { P('#f0a020', 4, 3, 1, 2); P('#f0a020', 9, 3, 1, 2); P('#f0a020', 3, 6, 1, 1); P('#f0a020', 4, 7, 6, 1); P('#f0a020', 10, 6, 1, 1); },
      meh: () => { P('#6a6a7a', 4, 3, 2, 1); P('#6a6a7a', 8, 3, 2, 1); P('#6a6a7a', 4, 7, 6, 1); },
      angry: () => { P('#e83a3a', 3, 3, 3, 1); P('#e83a3a', 8, 3, 3, 1); P('#e83a3a', 5, 4, 1, 1); P('#e83a3a', 8, 4, 1, 1); P('#e83a3a', 4, 7, 6, 1); P('#e83a3a', 3, 8, 1, 1); P('#e83a3a', 10, 8, 1, 1); },
      think: () => { P('#6a6a7a', 3, 5, 2, 2); P('#6a6a7a', 6, 5, 2, 2); P('#6a6a7a', 9, 5, 2, 2); },
      excl: () => { P('#e8a020', 6, 2, 2, 5); P('#e8a020', 6, 8, 2, 1); },
      quest: () => { P('#3a8ae8', 5, 2, 4, 1); P('#3a8ae8', 9, 3, 1, 2); P('#3a8ae8', 7, 5, 2, 1); P('#3a8ae8', 7, 6, 1, 1); P('#3a8ae8', 7, 8, 1, 1); },
      coin: () => { P('#f0c840', 4, 2, 6, 7); P('#f0c840', 3, 3, 8, 5); P('#c89020', 6, 4, 2, 3); P('#fff0a0', 4, 3); },
      zzz: () => { P('#6a6aaa', 3, 3, 4, 1); P('#6a6aaa', 5, 4, 1, 1); P('#6a6aaa', 4, 5, 1, 1); P('#6a6aaa', 3, 6, 4, 1); P('#6a6aaa', 8, 5, 3, 1); P('#6a6aaa', 9, 6, 1, 1); P('#6a6aaa', 8, 7, 3, 1); },
      music: () => { P('#c060e0', 5, 3, 5, 1); P('#c060e0', 5, 3, 1, 5); P('#c060e0', 9, 3, 1, 4); P('#c060e0', 3, 7, 3, 2); P('#c060e0', 8, 6, 2, 2); },
    };
    (draw[kind] || draw.think)();
    cache[key] = outline(c);
    return cache[key];
  }

  // particles: small pre-colored squares are drawn directly; here only special shapes
  function sparkle(col) {
    const key = 'spk' + col;
    if (cache[key]) return cache[key];
    const [c, x] = mk(5, 5);
    const P = painter(x);
    P(col, 2, 0, 1, 5); P(col, 0, 2, 5, 1); P('#ffffff', 2, 2);
    cache[key] = c;
    return c;
  }

  // tiny 3x5 digit font for damage / price numbers drawn on canvas
  const DIG = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
    '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
    '+': '000010111010000', '-': '000000111000000', 'G': '111100101101111', '!': '010010010000010', 'x': '000101010101000',
  };
  function drawNum(ctx, str, X, Y, col, ol = OL) {
    str = String(str);
    const w = str.length * 4 - 1;
    let sx = Math.round(X - w / 2);
    for (const pass of [0, 1]) {
      let cx = sx;
      for (const ch of str) {
        const m = DIG[ch];
        if (m) for (let i = 0; i < 15; i++) if (m[i] === '1') {
          const px = cx + (i % 3), py = Math.round(Y) + Math.floor(i / 3);
          ctx.fillStyle = pass ? col : ol;
          if (pass) ctx.fillRect(px, py, 1, 1); else ctx.fillRect(px - 1, py - 1, 3, 3);
        }
        cx += 4;
      }
    }
  }

  return {
    OL, mk, outline, flip, scaled, tinted, fromMap, charFrames, portrait, enemyFrames, riftHeart, cat, icon, TILES, buildTiles,
    tree, stump, rock, bush, prop, shopBuilding, bubble, sparkle, drawNum, cache,
  };
})();
