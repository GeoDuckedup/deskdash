(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const scoreValue = document.getElementById("scoreValue");
  const focusValue = document.getElementById("focusValue");
  const timerValue = document.getElementById("timerValue");
  const startButton = document.getElementById("startButton");

  const LETTERS = "QWERTYASDFGHZXCVBNMIOPLKJ";
  const bubbles = [];
  const ripples = [];
  const floatingTexts = [];

  const settings = {
    roundLength: 60,
    missPenalty: 14,
    hitFocus: 3,
    comboWindow: 1.8,
  };

  let running = false;
  let score = 0;
  let focus = 100;
  let timeLeft = settings.roundLength;
  let combo = 0;
  let comboTimer = 0;
  let spawnTimer = 0;
  let lastTimestamp = 0;
  let bannerText = "Click start, then pop bubbles by tapping or pressing their letter keys.";
  let highScore = 0;
  let deviceScale = window.devicePixelRatio || 1;
  let playWidth = 960;
  let playHeight = 540;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    deviceScale = window.devicePixelRatio || 1;
    playWidth = rect.width || playWidth;
    playHeight = rect.height || playHeight;
    canvas.width = playWidth * deviceScale;
    canvas.height = playHeight * deviceScale;
    ctx.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
  }

  function updateHud() {
    scoreValue.textContent = score.toString();
    focusValue.textContent = `${Math.round(focus)}%`;
    timerValue.textContent = `${Math.ceil(timeLeft)}s`;
  }

  function startGame() {
    running = true;
    score = 0;
    focus = 100;
    timeLeft = settings.roundLength;
    combo = 0;
    comboTimer = 0;
    spawnTimer = 0;
    bubbles.length = 0;
    ripples.length = 0;
    floatingTexts.length = 0;
    bannerText = "";
    startButton.disabled = true;
    updateHud();
  }

  function endGame(reason) {
    running = false;
    startButton.disabled = false;
    highScore = Math.max(highScore, score);
    bannerText = `${reason} Final score: ${score} • Best: ${highScore}`;
  }

  function getSpawnInterval() {
    const pressure = (settings.roundLength - timeLeft) * 0.012;
    const scoreBoost = score * 0.0025;
    return clamp(1.3 - pressure - scoreBoost, 0.45, 1.3);
  }

  function spawnBubble() {
    const fromLeft = Math.random() < 0.5;
    const radius = clamp(30 + Math.random() * 28 - score * 0.02, 20, 52);
    const y = clamp(Math.random() * playHeight, radius + 24, playHeight - radius - 24);
    const speed = 70 + Math.random() * 60 + score * 0.3;
    const vx = fromLeft ? speed : -speed;
    const vy = (Math.random() * 40 - 20) * 0.6;
    const letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    const hue = 160 + Math.random() * 160;

    bubbles.push({
      x: fromLeft ? -radius - 30 : playWidth + radius + 30,
      y,
      vx,
      vy,
      radius,
      letter,
      hue,
      life: 0,
      wobble: Math.random() * Math.PI * 2,
    });
  }

  function popBubble(index, method) {
    const bubble = bubbles.splice(index, 1)[0];
    score += 10 + Math.floor(combo * 1.5);
    focus = clamp(focus + settings.hitFocus, 0, 125);
    combo += 1;
    comboTimer = 0;
    ripples.push({ x: bubble.x, y: bubble.y, radius: bubble.radius, alpha: 0.7 });
    floatingTexts.push({
      x: bubble.x,
      y: bubble.y - bubble.radius * 0.6,
      text: method === "key" ? `${bubble.letter} ✓` : "+10",
      life: 0,
    });
    updateHud();
  }

  function handleMiss() {
    focus = clamp(focus - settings.missPenalty, 0, 100);
    combo = 0;
    comboTimer = 0;
    floatingTexts.push({
      x: playWidth * 0.5,
      y: playHeight * 0.4,
      text: "-Focus",
      life: 0,
      danger: true,
    });
    updateHud();
    if (focus <= 0) {
      endGame("Focus depleted!");
    }
  }

  function pointerToCanvas(evt) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = playWidth / rect.width;
    const scaleY = playHeight / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY,
    };
  }

  function handlePointer(evt) {
    if (!running) return;
    evt.preventDefault();
    const pos = pointerToCanvas(evt);
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const bubble = bubbles[i];
      if (Math.hypot(pos.x - bubble.x, pos.y - bubble.y) <= bubble.radius) {
        popBubble(i, "pointer");
        return;
      }
    }
    handleMiss();
  }

  function handleKey(evt) {
    if (!running) return;
    const key = evt.key.toUpperCase();
    if (key.length !== 1 || LETTERS.indexOf(key) === -1) return;
    const index = bubbles.findIndex((bubble) => bubble.letter === key);
    if (index >= 0) {
      popBubble(index, "key");
    } else {
      handleMiss();
    }
  }

  function updateGame(deltaSeconds) {
    timeLeft = Math.max(0, timeLeft - deltaSeconds);
    if (timeLeft <= 0) {
      endGame("Shift complete!");
      return;
    }

    spawnTimer += deltaSeconds;
    const spawnInterval = getSpawnInterval();
    if (spawnTimer >= spawnInterval) {
      spawnTimer = 0;
      spawnBubble();
    }

    comboTimer += deltaSeconds;
    if (comboTimer > settings.comboWindow) {
      combo = 0;
    }

    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const bubble = bubbles[i];
      bubble.x += bubble.vx * deltaSeconds;
      bubble.y += bubble.vy * deltaSeconds;
      bubble.life += deltaSeconds;
      bubble.wobble += deltaSeconds * 2.2;
      bubble.vy += Math.sin(bubble.wobble) * 2;

      if (bubble.y < bubble.radius + 24 || bubble.y > playHeight - bubble.radius - 24) {
        bubble.vy *= -0.92;
      }

      if (bubble.x < -bubble.radius - 80 || bubble.x > playWidth + bubble.radius + 80) {
        bubbles.splice(i, 1);
        handleMiss();
      }
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const ripple = ripples[i];
      ripple.radius += 220 * deltaSeconds;
      ripple.alpha -= deltaSeconds * 0.8;
      if (ripple.alpha <= 0) {
        ripples.splice(i, 1);
      }
    }

    for (let i = floatingTexts.length - 1; i >= 0; i -= 1) {
      const text = floatingTexts[i];
      text.life += deltaSeconds;
      text.y -= 30 * deltaSeconds;
      if (text.life > 1.2) {
        floatingTexts.splice(i, 1);
      }
    }

    updateHud();
  }

  function drawForegroundElements() {
    ripples.forEach((ripple) => {
      ctx.save();
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(255, 255, 255, ${ripple.alpha})`;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    floatingTexts.forEach((text) => {
      ctx.save();
      const opacity = clamp(1 - text.life / 1.2, 0, 1);
      ctx.globalAlpha = opacity;
      ctx.fillStyle = text.danger ? "#ff7675" : "#f5f6fa";
      ctx.font = "600 24px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(text.text, text.x, text.y);
      ctx.restore();
    });
  }

  function drawDeskScene(deltaSeconds) {
    const gradient = ctx.createLinearGradient(0, 0, 0, playHeight);
    gradient.addColorStop(0, "#0b1027");
    gradient.addColorStop(1, "#1a213a");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, playWidth, playHeight);

    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < 12; i += 1) {
      ctx.fillRect(0, (playHeight / 12) * i, playWidth, 1);
    }

    bubbles.forEach((bubble) => {
      const pulse = 4 * Math.sin(bubble.life * 4);
      const radius = bubble.radius + pulse;
      const bubbleGradient = ctx.createRadialGradient(
        bubble.x - radius * 0.3,
        bubble.y - radius * 0.3,
        radius * 0.2,
        bubble.x,
        bubble.y,
        radius
      );
      bubbleGradient.addColorStop(0, `hsla(${bubble.hue}, 75%, 75%, 0.95)`);
      bubbleGradient.addColorStop(1, `hsla(${bubble.hue}, 65%, 45%, 0.4)`);

      ctx.fillStyle = bubbleGradient;
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = `hsla(${bubble.hue}, 85%, 80%, 0.8)`;
      ctx.stroke();

      ctx.fillStyle = "rgba(7, 9, 22, 0.85)";
      ctx.font = `600 ${Math.max(26, radius * 0.9)}px 'Futura', 'Segoe UI', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bubble.letter, bubble.x, bubble.y + 2);
    });

    drawForegroundElements();

    if (!running) {
      ctx.save();
      ctx.fillStyle = "rgba(7, 9, 22, 0.75)";
      ctx.fillRect(0, 0, playWidth, playHeight);
      ctx.fillStyle = "#f5f6fa";
      ctx.font = "600 32px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Desk Dash", playWidth / 2, playHeight / 2 - 30);
      ctx.font = "400 20px 'Segoe UI', sans-serif";
      const text = bannerText || "Press start to begin!";
      wrapText(ctx, text, playWidth / 2, playHeight / 2 + 10, playWidth * 0.8, 24);
      ctx.restore();
    }

    if (combo >= 2 && running) {
      ctx.save();
      ctx.font = "700 24px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#ffeaa7";
      ctx.textAlign = "left";
      ctx.fillText(`Combo x${combo}`, 24, 38);
      ctx.restore();
    }
  }

  function wrapText(context, text, x, y, maxWidth, lineHeight) {
    const words = text.split(" ");
    let line = "";

    for (let i = 0; i < words.length; i += 1) {
      const testLine = `${line}${words[i]} `;
      const { width } = context.measureText(testLine);
      if (width > maxWidth && i > 0) {
        context.fillText(line, x, y);
        line = `${words[i]} `;
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    context.fillText(line, x, y);
  }

  function loop(timestamp) {
    const delta = lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0;
    lastTimestamp = timestamp;
    if (running) {
      updateGame(delta);
    } else {
      updateHud();
    }
    drawDeskScene(delta);
    requestAnimationFrame(loop);
  }

  canvas.addEventListener("pointerdown", handlePointer);
  window.addEventListener("keydown", handleKey);
  window.addEventListener("resize", resizeCanvas);
  startButton.addEventListener("click", startGame);
  resizeCanvas();
  updateHud();
  requestAnimationFrame(loop);
})();
