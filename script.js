// ================= DOM 元件 =================
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const endScreen = document.getElementById('end-screen');

const startBtn = document.getElementById('start-btn');
const playAgainBtn = document.getElementById('play-again-btn');
const backHomeBtn = document.getElementById('back-home-btn');
const restartBtn = document.getElementById('restart-btn');
const soundBtn = document.getElementById('sound-btn');

const cells = document.querySelectorAll('.cell');
const boardWrapper = document.getElementById('board-wrapper');
const winLineSvg = document.getElementById('win-line-svg');
const drawingHand = document.getElementById('drawing-hand');
const statusBox = document.getElementById('status');
const statusText = document.getElementById('status-text');

const boxPlayer = document.getElementById('box-player');
const boxAi = document.getElementById('box-ai');
const boxTimer = document.getElementById('box-timer');
const timerDisplay = document.getElementById('timer-display');

const endTitle = document.getElementById('end-title');
const endSubtitle = document.getElementById('end-subtitle');
const bgmAudio = document.getElementById('bgm');

// ================= 常數與遊戲狀態 =================
const HUMAN = 'X';
const AI = 'O';
const TURN_SECONDS = 10;
const END_DELAY_MS = 650; // 結束後停留在棋盤上的時間：0.65 秒
const BGM_VOLUME = 0.35;  // 背景音樂音量（0.0 ~ 1.0）
const SVG_NS = 'http://www.w3.org/2000/svg';
const HAND_TIP_OFFSET = 5.3;

const WIN_COMBOS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

let board = ['', '', '', '', '', '', '', '', ''];
let isGameActive = false;
let isBoardLocked = true;
let isTransitioning = false;
let currentSessionId = 0;
let activeRafId = null;

// 倒數計時器狀態
let timeLeft = TURN_SECONDS;
let timerInterval = null;

// ================= 背景音樂與 Web Audio 音效引擎 =================
let audioCtx = null;
let isSoundEnabled = true;

if (bgmAudio) {
    bgmAudio.volume = BGM_VOLUME;
}

function startBgm() {
    if (!bgmAudio || !isSoundEnabled) return;
    bgmAudio.volume = BGM_VOLUME;
    if (bgmAudio.paused) {
        const playPromise = bgmAudio.play();
        if (playPromise !== undefined) {
            playPromise.catch(() => {
                // 若尚未放入音檔或被瀏覽器阻擋，靜默忽略不中斷遊戲
            });
        }
    }
}

function pauseBgm() {
    if (bgmAudio && !bgmAudio.paused) {
        bgmAudio.pause();
    }
}

function getAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function playTransitionSound() {
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.28);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
}

function playDrawXSound(strokeNum = 1) {
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(strokeNum === 1 ? 520 : 660, now);
    osc.frequency.exponentialRampToValueAtTime(strokeNum === 1 ? 920 : 1120, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
}

function playDrawOSound() {
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.32);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
}

function playTickSound() {
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
}

function playTimeoutSound() {
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [520, 360].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const t = now + i * 0.09;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.09);
    });
}

function playWinSound(winner) {
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = winner === AI ? [440, 392, 330, 261.6] : [523.2, 659.2, 783.9, 1046.5];

    notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const t = now + i * 0.08;
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
    });
}

function playDrawGameSound() {
    if (!isSoundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [420, 420].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.15;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);
    });
}

// ================= 畫面退場與進場轉場控制 =================
async function switchScreen(fromEl, toEl, sessionId) {
    isTransitioning = true;
    playTransitionSound();

    fromEl.classList.remove('active');
    fromEl.classList.add('exiting');

    await sleep(520);
    if (sessionId !== currentSessionId) {
        isTransitioning = false;
        return false;
    }

    fromEl.classList.remove('exiting');
    toEl.classList.add('active');

    await sleep(650);
    isTransitioning = false;
    return sessionId === currentSessionId;
}

// ================= 事件綁定 =================
startBtn.addEventListener('click', () => enterGameFrom(startScreen));
playAgainBtn.addEventListener('click', () => enterGameFrom(endScreen));
backHomeBtn.addEventListener('click', async () => {
    if (isTransitioning) return;
    currentSessionId++;
    stopTurnTimer();
    await switchScreen(endScreen, startScreen, currentSessionId);
});

restartBtn.addEventListener('click', () => {
    if (isTransitioning) return;
    resetGame(true);
});

soundBtn.addEventListener('click', () => {
    isSoundEnabled = !isSoundEnabled;
    soundBtn.textContent = isSoundEnabled ? '🔊 音效開' : '🔇 靜音';
    soundBtn.classList.toggle('muted', !isSoundEnabled);

    if (isSoundEnabled) {
        startBgm();
        playDrawXSound(1);
    } else {
        pauseBgm();
    }
});

cells.forEach(cell => cell.addEventListener('click', handleCellClick));

async function enterGameFrom(fromScreen) {
    if (isTransitioning) return;
    getAudioContext();
    startBgm();

    resetGame(false);
    const sessionId = currentSessionId;

    const ok = await switchScreen(fromScreen, gameScreen, sessionId);
    if (!ok) return;

    isGameActive = true;
    isBoardLocked = false;
    startTurnTimer(sessionId);
}

// ================= 10 秒倒數計時器 =================
function startTurnTimer(sessionId) {
    stopTurnTimer();
    timeLeft = TURN_SECONDS;
    updateTimerUI();

    timerInterval = setInterval(() => {
        if (sessionId !== currentSessionId || !isGameActive || isBoardLocked) {
            stopTurnTimer();
            return;
        }

        timeLeft--;
        updateTimerUI();

        if (timeLeft > 0 && timeLeft <= 3) {
            playTickSound();
        } else if (timeLeft <= 0) {
            stopTurnTimer();
            handlePlayerTimeout(sessionId);
        }
    }, 1000);
}

function stopTurnTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    boxTimer.classList.remove('urgent');
}

function updateTimerUI() {
    timerDisplay.textContent = `${timeLeft}s`;
    boxTimer.classList.toggle('urgent', timeLeft <= 3 && timeLeft > 0);
}

function handlePlayerTimeout(sessionId) {
    if (sessionId !== currentSessionId || !isGameActive || isBoardLocked) return;

    const emptyIndices = [];
    for (let i = 0; i < board.length; i++) {
        if (board[i] === '') emptyIndices.push(i);
    }
    if (emptyIndices.length === 0) return;

    const randomIndex = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    playTimeoutSound();
    setStatus('player-turn', '時間到！電腦已隨機幫你落子 X');
    executeTurn(randomIndex);
}

// ================= 遊戲主流程 =================
function handleCellClick(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (board[index] !== '' || !isGameActive || isBoardLocked || isTransitioning) return;
    executeTurn(index);
}

async function executeTurn(playerMoveIndex) {
    const sessionId = currentSessionId;
    isBoardLocked = true;
    stopTurnTimer();

    board[playerMoveIndex] = HUMAN;
    await animateHandMove(playerMoveIndex, HUMAN, sessionId);
    if (sessionId !== currentSessionId) return;

    if (checkGameEnd(HUMAN, sessionId)) return;

    setTurnHighlight('ai');
    timerDisplay.textContent = '--';
    setStatus('ai-turn', 'AI 思考中');
    await sleep(200);
    if (sessionId !== currentSessionId) return;

    const bestMoveIndex = getBestMove();
    board[bestMoveIndex] = AI;
    await animateHandMove(bestMoveIndex, AI, sessionId);
    if (sessionId !== currentSessionId) return;

    if (!checkGameEnd(AI, sessionId)) {
        setTurnHighlight('player');
        setStatus('player-turn', '輪到你了：請在 10 秒內下 X');
        isBoardLocked = false;
        startTurnTimer(sessionId);
    }
}

// ================= 機械手同步繪製 X / O 動畫 =================
function getCellRectInWrapper(index) {
    const wrapRect = boardWrapper.getBoundingClientRect();
    const cellRect = cells[index].getBoundingClientRect();
    return {
        x: cellRect.left - wrapRect.left,
        y: cellRect.top - wrapRect.top,
        w: cellRect.width,
        h: cellRect.height,
        wrapW: wrapRect.width,
        wrapH: wrapRect.height
    };
}

function setHandPosition(x, y, tiltDeg = 0, scale = 1) {
    const tx = x - HAND_TIP_OFFSET;
    const ty = y - HAND_TIP_OFFSET;
    drawingHand.style.transform = `translate(${tx}px, ${ty}px) rotate(${tiltDeg}deg) scale(${scale})`;
}

function runTween(duration, onUpdate, sessionId) {
    return new Promise(resolve => {
        const startTime = performance.now();
        function frame(now) {
            if (sessionId !== currentSessionId) {
                resolve(false);
                return;
            }
            const t = Math.min((now - startTime) / duration, 1);
            onUpdate(t);
            if (t < 1) {
                activeRafId = requestAnimationFrame(frame);
            } else {
                resolve(true);
            }
        }
        activeRafId = requestAnimationFrame(frame);
    });
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

async function animateHandMove(index, player, sessionId) {
    const cell = cells[index];
    const rect = getCellRectInWrapper(index);

    cell.classList.add('taken', player.toLowerCase());
    drawingHand.classList.remove('hand-x', 'hand-o', 'is-drawing');
    drawingHand.classList.add(player === HUMAN ? 'hand-x' : 'hand-o');

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.classList.add('mark-svg');
    cell.innerHTML = '';
    cell.appendChild(svg);

    const entryX = rect.wrapW + 30;
    const entryY = player === HUMAN ? rect.wrapH + 20 : -20;

    if (player === HUMAN) {
        const line1 = document.createElementNS(SVG_NS, 'line');
        line1.setAttribute('x1', '22');
        line1.setAttribute('y1', '22');
        line1.setAttribute('x2', '78');
        line1.setAttribute('y2', '78');
        line1.setAttribute('class', 'mark-x');
        line1.style.strokeDasharray = '80';
        line1.style.strokeDashoffset = '80';

        const line2 = document.createElementNS(SVG_NS, 'line');
        line2.setAttribute('x1', '78');
        line2.setAttribute('y1', '22');
        line2.setAttribute('x2', '22');
        line2.setAttribute('y2', '78');
        line2.setAttribute('class', 'mark-x');
        line2.style.strokeDasharray = '80';
        line2.style.strokeDashoffset = '80';

        svg.appendChild(line1);
        svg.appendChild(line2);

        const p1Start = { x: rect.x + rect.w * 0.22, y: rect.y + rect.h * 0.22 };
        const p1End   = { x: rect.x + rect.w * 0.78, y: rect.y + rect.h * 0.78 };
        const p2Start = { x: rect.x + rect.w * 0.78, y: rect.y + rect.h * 0.22 };
        const p2End   = { x: rect.x + rect.w * 0.22, y: rect.y + rect.h * 0.78 };

        setHandPosition(entryX, entryY, 8, 1.05);
        drawingHand.classList.add('visible');
        let ok = await runTween(150, t => {
            const e = easeOutCubic(t);
            setHandPosition(
                entryX + (p1Start.x - entryX) * e,
                entryY + (p1Start.y - entryY) * e,
                8 * (1 - e),
                1.05 - 0.05 * e
            );
        }, sessionId);
        if (!ok) return;

        drawingHand.classList.add('is-drawing');
        playDrawXSound(1);
        ok = await runTween(150, t => {
            const e = easeInOutQuad(t);
            setHandPosition(
                p1Start.x + (p1End.x - p1Start.x) * e,
                p1Start.y + (p1End.y - p1Start.y) * e,
                -4,
                0.97
            );
            line1.style.strokeDashoffset = String(80 * (1 - e));
        }, sessionId);
        if (!ok) return;

        drawingHand.classList.remove('is-drawing');
        ok = await runTween(90, t => {
            const e = easeInOutQuad(t);
            setHandPosition(
                p1End.x + (p2Start.x - p1End.x) * e,
                p1End.y + (p2Start.y - p1End.y) * e,
                4,
                1.04
            );
        }, sessionId);
        if (!ok) return;

        drawingHand.classList.add('is-drawing');
        playDrawXSound(2);
        ok = await runTween(150, t => {
            const e = easeInOutQuad(t);
            setHandPosition(
                p2Start.x + (p2End.x - p2Start.x) * e,
                p2Start.y + (p2End.y - p2Start.y) * e,
                -4,
                0.97
            );
            line2.style.strokeDashoffset = String(80 * (1 - e));
        }, sessionId);
        if (!ok) return;

        drawingHand.classList.remove('is-drawing');
        await runTween(140, t => {
            const e = easeInOutQuad(t);
            setHandPosition(
                p2End.x + (entryX - p2End.x) * e,
                p2End.y + (entryY - p2End.y) * e,
                10 * e,
                1 + 0.05 * e
            );
        }, sessionId);
        drawingHand.classList.remove('visible');
    } else {
        const circle = document.createElementNS(SVG_NS, 'circle');
        const circumference = 2 * Math.PI * 30;
        circle.setAttribute('cx', '50');
        circle.setAttribute('cy', '50');
        circle.setAttribute('r', '30');
        circle.setAttribute('transform', 'rotate(-90 50 50)');
        circle.setAttribute('class', 'mark-o');
        circle.style.strokeDasharray = String(circumference);
        circle.style.strokeDashoffset = String(circumference);
        svg.appendChild(circle);

        const cx = rect.x + rect.w * 0.5;
        const cy = rect.y + rect.h * 0.5;
        const rx = rect.w * 0.3;
        const ry = rect.h * 0.3;
        const startX = cx;
        const startY = cy - ry;

        setHandPosition(entryX, entryY, -8, 1.05);
        drawingHand.classList.add('visible');
        let ok = await runTween(150, t => {
            const e = easeOutCubic(t);
            setHandPosition(
                entryX + (startX - entryX) * e,
                entryY + (startY - entryY) * e,
                -8 * (1 - e),
                1.05 - 0.05 * e
            );
        }, sessionId);
        if (!ok) return;

        drawingHand.classList.add('is-drawing');
        playDrawOSound();
        ok = await runTween(300, t => {
            const e = easeInOutQuad(t);
            const angle = -Math.PI / 2 + e * Math.PI * 2;
            const px = cx + rx * Math.cos(angle);
            const py = cy + ry * Math.sin(angle);
            setHandPosition(px, py, -3, 0.97);
            circle.style.strokeDashoffset = String(circumference * (1 - e));
        }, sessionId);
        if (!ok) return;

        drawingHand.classList.remove('is-drawing');
        await runTween(150, t => {
            const e = easeInOutQuad(t);
            setHandPosition(
                startX + (entryX - startX) * e,
                startY + (entryY - startY) * e,
                -10 * e,
                1 + 0.05 * e
            );
        }, sessionId);
        drawingHand.classList.remove('visible');
    }
}

// ================= 獲勝連線雷射特效 =================
function drawWinLine(combo, player) {
    const startCell = getCellRectInWrapper(combo[0]);
    const endCell = getCellRectInWrapper(combo[2]);

    let x1 = ((startCell.x + startCell.w / 2) / startCell.wrapW) * 300;
    let y1 = ((startCell.y + startCell.h / 2) / startCell.wrapH) * 300;
    let x2 = ((endCell.x + endCell.w / 2) / endCell.wrapW) * 300;
    let y2 = ((endCell.y + endCell.h / 2) / endCell.wrapH) * 300;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const extend = 26;
    x1 -= (dx / dist) * extend;
    y1 -= (dy / dist) * extend;
    x2 += (dx / dist) * extend;
    y2 += (dy / dist) * extend;

    const totalLen = Math.hypot(x2 - x1, y2 - y1);
    winLineSvg.innerHTML = '';

    const glowLine = document.createElementNS(SVG_NS, 'line');
    const coreLine = document.createElementNS(SVG_NS, 'line');

    [glowLine, coreLine].forEach((line, idx) => {
        line.setAttribute('x1', x1);
        line.setAttribute('y1', y1);
        line.setAttribute('x2', x2);
        line.setAttribute('y2', y2);
        line.style.strokeDasharray = String(totalLen);
        line.style.strokeDashoffset = String(totalLen);
        line.setAttribute(
            'class',
            idx === 0
                ? `win-laser-glow ${player === HUMAN ? 'win-laser-x' : 'win-laser-o'}`
                : 'win-laser-core'
        );
        winLineSvg.appendChild(line);
    });

    requestAnimationFrame(() => {
        glowLine.style.strokeDashoffset = '0';
        coreLine.style.strokeDashoffset = '0';
    });
}

// ================= 勝負判定與結算畫面轉場 =================
function checkGameEnd(player, sessionId) {
    const winCombo = getWinCombo(board, player);

    if (winCombo) {
        isGameActive = false;
        isBoardLocked = true;
        stopTurnTimer();
        timerDisplay.textContent = '--';

        winCombo.forEach(idx => cells[idx].classList.add('win'));
        drawWinLine(winCombo, player);
        playWinSound(player);

        if (player === AI) {
            setStatus('ai-turn', 'AI 連線獲勝！');
            triggerEndScreen('lose', END_DELAY_MS, sessionId);
        } else {
            setStatus('player-turn', '你贏了！');
            triggerEndScreen('win', END_DELAY_MS, sessionId);
        }
        return true;
    }

    if (!board.includes('')) {
        isGameActive = false;
        isBoardLocked = true;
        stopTurnTimer();
        timerDisplay.textContent = '--';

        playDrawGameSound();
        setStatus('draw-state', '平手！');
        triggerEndScreen('draw', END_DELAY_MS, sessionId);
        return true;
    }

    return false;
}

async function triggerEndScreen(result, delayMs, sessionId) {
    await sleep(delayMs);
    if (sessionId !== currentSessionId) return;

    endTitle.className = 'end-title';
    if (result === 'draw') {
        endTitle.textContent = 'Draw';
        endTitle.classList.add('result-draw');
        endSubtitle.textContent = '看起來勢均力敵呢';
    } else if (result === 'lose') {
        endTitle.textContent = 'You Lose';
        endTitle.classList.add('result-lose');
        endSubtitle.textContent = '太粗心了，再挑戰一次吧';
    } else {
        endTitle.textContent = 'You Win';
        endTitle.classList.add('result-win');
        endSubtitle.textContent = '能打敗不敗AI的神話，你已經不屬於地球！';
    }

    await switchScreen(gameScreen, endScreen, sessionId);
}

// ================= 不敗 Minimax + Alpha-Beta 演算法 =================
function getWinCombo(currentBoard, player) {
    for (const combo of WIN_COMBOS) {
        if (combo.every(idx => currentBoard[idx] === player)) {
            return combo;
        }
    }
    return null;
}

function getBestMove() {
    let bestScore = -Infinity;
    let move = -1;

    for (let i = 0; i < 9; i++) {
        if (board[i] === '') {
            board[i] = AI;
            const score = minimax(board, 0, false, -Infinity, Infinity);
            board[i] = '';

            if (score > bestScore) {
                bestScore = score;
                move = i;
            }
        }
    }
    return move;
}

function minimax(currentBoard, depth, isMaximizing, alpha, beta) {
    if (getWinCombo(currentBoard, AI)) return 10 - depth;
    if (getWinCombo(currentBoard, HUMAN)) return depth - 10;
    if (!currentBoard.includes('')) return 0;

    if (isMaximizing) {
        let bestScore = -Infinity;
        for (let i = 0; i < 9; i++) {
            if (currentBoard[i] === '') {
                currentBoard[i] = AI;
                const score = minimax(currentBoard, depth + 1, false, alpha, beta);
                currentBoard[i] = '';
                bestScore = Math.max(bestScore, score);
                alpha = Math.max(alpha, bestScore);
                if (beta <= alpha) break;
            }
        }
        return bestScore;
    } else {
        let bestScore = Infinity;
        for (let i = 0; i < 9; i++) {
            if (currentBoard[i] === '') {
                currentBoard[i] = HUMAN;
                const score = minimax(currentBoard, depth + 1, true, alpha, beta);
                currentBoard[i] = '';
                bestScore = Math.min(bestScore, score);
                beta = Math.min(beta, bestScore);
                if (beta <= alpha) break;
            }
        }
        return bestScore;
    }
}

// ================= 工具與重置函式 =================
function setTurnHighlight(turn) {
    boxPlayer.classList.toggle('active-turn', turn === 'player');
    boxAi.classList.toggle('active-turn', turn === 'ai');
}

function setStatus(stateClass, message) {
    statusBox.className = `status ${stateClass}`;
    statusText.textContent = message;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function resetGame(startImmediately = true) {
    currentSessionId++;
    stopTurnTimer();
    if (activeRafId) cancelAnimationFrame(activeRafId);

    board = ['', '', '', '', '', '', '', '', ''];
    winLineSvg.innerHTML = '';
    drawingHand.classList.remove('visible', 'is-drawing');

    timeLeft = TURN_SECONDS;
    updateTimerUI();
    setTurnHighlight('player');
    setStatus('player-turn', '輪到你了：請在 10 秒內下 X');

    cells.forEach(cell => {
        cell.innerHTML = '';
        cell.className = 'cell';
    });

    if (startImmediately) {
        isGameActive = true;
        isBoardLocked = false;
        startTurnTimer(currentSessionId);
    } else {
        isGameActive = false;
        isBoardLocked = true;
    }
}