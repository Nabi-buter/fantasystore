// boot: wait for the pixel font so the first frames render with it, then start the game
'use strict';
(document.fonts && document.fonts.load
  ? Promise.all([document.fonts.load('12px Galmuri11'), document.fonts.load('bold 12px Galmuri11')]).catch(() => {})
  : Promise.resolve()
).then(() => G.game.boot());
