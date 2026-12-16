// ============================================================
//  Input — keyboard + gamepad, with "pressed this frame" edges
// ============================================================
'use strict';
G.input = (function () {
  const down = new Set();
  const pressed = new Set();
  const MAP = {
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    action: ['Space', 'KeyJ', 'KeyZ'], interact: ['KeyE', 'KeyF', 'Enter'], dodge: ['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyX'],
    bag: ['KeyI', 'Tab'], quest: ['KeyQ'], menu: ['Escape'], heal: ['KeyR'], ledger: ['KeyL'], decor: ['KeyB'], dex: ['KeyY'],
  };
  let padPrev = {};
  const padNow = {};

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
    G.audio.init();
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  window.addEventListener('mousedown', () => G.audio.init());
  window.addEventListener('touchstart', () => G.audio.init(), { passive: true });

  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && pads[0];
    for (const k in padNow) padNow[k] = false;
    if (!p) return;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const b = (i) => p.buttons[i] && p.buttons[i].pressed;
    padNow.left = ax < -0.4 || b(14); padNow.right = ax > 0.4 || b(15);
    padNow.up = ay < -0.4 || b(12); padNow.down = ay > 0.4 || b(13);
    padNow.action = b(0); padNow.dodge = b(1); padNow.interact = b(2); padNow.bag = b(3);
    padNow.menu = b(9); padNow.quest = b(8); padNow.heal = b(5);
  }

  return {
    // touch / virtual buttons can set these
    virtual: {},
    update() { pollPad(); },
    endFrame() { pressed.clear(); padPrev = Object.assign({}, padNow); for (const k in this.virtualPressed) delete this.virtualPressed[k]; },
    virtualPressed: {},
    held(act) {
      if (padNow[act] || this.virtual[act]) return true;
      return MAP[act].some((c) => down.has(c));
    },
    hit(act) {
      if (padNow[act] && !padPrev[act]) return true;
      if (this.virtualPressed[act]) return true;
      return MAP[act].some((c) => pressed.has(c));
    },
    axis() {
      let x = 0, y = 0;
      if (this.held('left')) x -= 1;
      if (this.held('right')) x += 1;
      if (this.held('up')) y -= 1;
      if (this.held('down')) y += 1;
      if (x && y) { x *= 0.7071; y *= 0.7071; }
      return { x, y };
    },
    clear() { pressed.clear(); down.clear(); },
  };
})();
