"use strict";

(() => {
  const canvas = document.getElementById("loveCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const button = document.getElementById("startButton");
  const photo = new Image();

  const WORDS = [
    "I LOVE YOU", "Я ЛЮБЛЮ ТЕБЯ", "JE T'AIME",
    "TE AMO", "ICH LIEBE DICH", "МЕН СЕНИ СҮЙӨМ",
    "愛してる", "사랑해", "我爱你", "أحبك",
    "TI AMO", "KOCHAM CIĘ", "TE QUIERO",
    "SENI SEVIYORUM", "EU TE AMO", "LOVE YOU",
    "Я ЛЮБЛЮ ТЕБЯ", "愛してる", "I LOVE YOU",
    "MON AMOUR", "MI AMOR", "MEIN HERZ",
    "JE T'ADORE", "TE AMO MUCHO", "FOREVER",
    "МОЯ ЛЮБОВЬ", "МОЁ СЕРДЦЕ", "Я ТЕБЯ ЛЮБЛЮ",
    "SWEETHEART", "MY LOVE", "BE MINE",
    "사랑해요", "愛してるよ", "大好き",
    "Я СЕНИ СҮЙӨМ", "SENI SEVIYORUM",
    "TE QUIERO MUCHO", "AMORE MIO",
    "ICH VERMISSE DICH", "Я СКУЧАЮ",
    "YOU ARE MINE", "ONLY YOU"
  ];

  const CFG = {
    width: 900,
    font: 8,
    row: 10,
    gap: 2,
    duration: 2.8,
    stagger: 0.7,
    vibration: 0.45,
    dpr: 1.25
  };

  let W = 0, H = 0;
  let pieces = [];
  let sourceW = 0, sourceH = 0;
  let state = "loading";
  let startTime = 0;
  let frame = 0;
  let lastFrame = 0;
  let portraitScale = 1;
  let portraitLeft = 0;
  let portraitTop = 0;

  const measure = document.createElement("canvas").getContext("2d");
  measure.font = `bold ${CFG.font}px Arial`;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function rnd(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function ease(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function clear() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
  }

  function resize() {
    W = innerWidth;
    H = innerHeight;

    const dpr = Math.min(devicePixelRatio || 1, CFG.dpr);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (state === "idle" || state === "loading") {
      clear();
    }

    if (sourceW) calculatePlacement();
  }

  function colorAt(data, x, y) {
    const px = clamp(Math.floor(x), 0, sourceW - 1);
    const py = clamp(Math.floor(y), 0, sourceH - 1);
    const i = (py * sourceW + px) * 4;

    return `rgb(${data[i]},${data[i+1]},${data[i+2]})`;
  }

  function createSprite(word, x, y, data) {
    const width = Math.ceil(measure.measureText(word).width) + 3;

    const c = document.createElement("canvas");
    c.width = Math.max(2, width);
    c.height = CFG.row;

    const g = c.getContext("2d");
    g.font = `bold ${CFG.font}px Arial`;
    g.textBaseline = "middle";

    let offset = 0;

    for (const letter of word) {
      const lw = g.measureText(letter).width;

      if (letter !== " ") {
        g.fillStyle = colorAt(
          data,
          x + offset + lw / 2,
          y + CFG.row / 2
        );

        g.fillText(letter, offset, CFG.row / 2);
      }

      offset += lw;
    }

    return c;
  }

  function build() {
    const ratio = photo.naturalHeight / photo.naturalWidth;

    sourceW = CFG.width;
    sourceH = Math.round(sourceW * ratio);

    const maxH = 1300;

    if (sourceH > maxH) {
      sourceH = maxH;
      sourceW = Math.round(sourceH / ratio);
    }

    const source = document.createElement("canvas");
    source.width = sourceW;
    source.height = sourceH;

    const sctx = source.getContext("2d", {
      willReadFrequently: true
    });

    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(photo, 0, 0, sourceW, sourceH);

    const data = sctx.getImageData(
      0, 0, sourceW, sourceH
    ).data;

    pieces = [];

    let id = 0;
    let specialPlaced = false;

    for (let y = 0; y < sourceH; y += CFG.row) {
      let x = 0;
      let wi = Math.floor(y / CFG.row) % WORDS.length;

      while (x < sourceW) {
        let word = WORDS[wi % WORDS.length];

        if (
          !specialPlaced &&
          y >= sourceH * 0.30 &&
          y <= sourceH * 0.39 &&
          x > sourceW * 0.48
        ) {
          word = "AKINAI";
          specialPlaced = true;
        }

        const sprite = createSprite(word, x, y, data);

        pieces.push({
          image: sprite,
          x,
          y,
          id,
          delay: rnd(id + 55) * CFG.stagger,
          direction: Math.floor(rnd(id + 99) * 8),
          phase: rnd(id + 145) * Math.PI * 2
        });

        x += sprite.width + CFG.gap;
        wi++;
        id++;
      }
    }

    calculatePlacement();
  }

  function calculatePlacement() {
    portraitScale = Math.min(
      W / sourceW,
      H / sourceH
    ) * 0.94;

    portraitLeft = (W - sourceW * portraitScale) / 2;
    portraitTop = (H - sourceH * portraitScale) / 2;
  }

  function getStartPosition(p) {
    const distance = Math.max(W, H) * 0.9;

    const targetX = portraitLeft + p.x * portraitScale;
    const targetY = portraitTop + p.y * portraitScale;

    const angle = p.direction * Math.PI / 4;

    return {
      x: targetX + Math.cos(angle) * distance,
      y: targetY + Math.sin(angle) * distance
    };
  }

  function drawAnimation(now) {
    if (state !== "assembling" && state !== "disassembling") return;

    if (now - lastFrame < 1000 / 30) {
      frame = requestAnimationFrame(drawAnimation);
      return;
    }

    lastFrame = now;

    const elapsed = (now - startTime) / 1000;
    const closing = state === "disassembling";

    clear();

    for (const p of pieces) {
      const start = getStartPosition(p);

      const targetX = portraitLeft + p.x * portraitScale;
      const targetY = portraitTop + p.y * portraitScale;

      const progress = ease(
        (elapsed - p.delay) / CFG.duration
      );

      const t = closing ? 1 - progress : progress;

      const x = start.x + (targetX - start.x) * t;
      const y = start.y + (targetY - start.y) * t;

      ctx.drawImage(
        p.image,
        x,
        y,
        p.image.width * portraitScale,
        p.image.height * portraitScale
      );
    }

    if (elapsed < CFG.duration + CFG.stagger) {
      frame = requestAnimationFrame(drawAnimation);
      return;
    }

    if (closing) {
      state = "idle";
      clear();
      button.textContent = "OPEN MY HEART";
    } else {
      state = "assembled";
      button.textContent = "CLOSE MY HEART";
      drawVibration();
    }

    button.disabled = false;
  }

  function drawVibration() {
    if (state !== "assembled") return;

    clear();

    const now = performance.now();

    for (const p of pieces) {
      const x = portraitLeft + p.x * portraitScale;
      const y = portraitTop + p.y * portraitScale;

      const vibration =
        Math.sin(now * 0.018 + p.phase) *
        CFG.vibration *
        portraitScale;

      ctx.drawImage(
        p.image,
        x,
        y + vibration,
        p.image.width * portraitScale,
        p.image.height * portraitScale
      );
    }

    frame = requestAnimationFrame(drawVibration);
  }

  function assemble() {
    state = "assembling";
    button.disabled = true;
    startTime = performance.now();
    lastFrame = 0;
    frame = requestAnimationFrame(drawAnimation);
  }

  function disassemble() {
    cancelAnimationFrame(frame);
    state = "disassembling";
    button.disabled = true;
    startTime = performance.now();
    lastFrame = 0;
    frame = requestAnimationFrame(drawAnimation);
  }

  button.addEventListener("click", () => {
    if (state === "idle") assemble();
    else if (state === "assembled") disassemble();
  });

  photo.onload = () => {
    try {
      build();
      state = "idle";
      button.disabled = false;
      button.textContent = "OPEN MY HEART";
      clear();
    } catch (e) {
      console.error(e);
      button.textContent = "ERROR";
    }
  };

  photo.onerror = () => {
    button.textContent = "PHOTO NOT FOUND";
  };

  window.addEventListener("resize", resize);

  resize();
  clear();

  photo.src = "./friend.jpg";
})();