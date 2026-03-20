const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const PREVIEW_BLOCK_SIZE = 24;
const LINE_SCORES = [0, 100, 300, 500, 800];
const SPEED_CAP = 120;

const SHAPES = {
  I: [[1, 1, 1, 1]],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
};

const COLORS = {
  I: '#38bdf8',
  J: '#6366f1',
  L: '#f97316',
  O: '#facc15',
  S: '#22c55e',
  T: '#a855f7',
  Z: '#ef4444',
  ghost: 'rgba(148, 163, 184, 0.25)',
  grid: 'rgba(148, 163, 184, 0.08)',
  border: 'rgba(15, 23, 42, 0.35)',
};

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
context.scale(BLOCK_SIZE, BLOCK_SIZE);

const nextCanvas = document.querySelector('#next');
const nextContext = nextCanvas.getContext('2d');
nextContext.scale(PREVIEW_BLOCK_SIZE, PREVIEW_BLOCK_SIZE);

const scoreElement = document.querySelector('#score');
const levelElement = document.querySelector('#level');
const linesElement = document.querySelector('#lines');
const highScoreElement = document.querySelector('#high-score');
const startButton = document.querySelector('#start-button');
const overlay = document.querySelector('#overlay');
const overlayTitle = document.querySelector('#overlay-title');
const overlayMessage = document.querySelector('#overlay-message');

const highScoreKey = 'argocd-tetris-high-score';

const state = {
  board: createMatrix(COLS, ROWS),
  currentPiece: null,
  nextPiece: null,
  dropCounter: 0,
  lastTime: 0,
  lines: 0,
  score: 0,
  level: 1,
  gameOver: false,
  paused: false,
  highScore: Number(localStorage.getItem(highScoreKey) || 0),
  frameId: null,
};

highScoreElement.textContent = state.highScore;

function createMatrix(width, height) {
  return Array.from({ length: height }, () => Array(width).fill(0));
}

function cloneMatrix(matrix) {
  return matrix.map((row) => [...row]);
}

function randomPiece() {
  const types = Object.keys(SHAPES);
  const type = types[Math.floor(Math.random() * types.length)];
  return {
    type,
    matrix: cloneMatrix(SHAPES[type]),
    position: { x: 0, y: 0 },
  };
}

function stopLoop() {
  if (state.frameId !== null) {
    cancelAnimationFrame(state.frameId);
    state.frameId = null;
  }
}

function startLoop() {
  stopLoop();
  state.lastTime = 0;
  state.frameId = requestAnimationFrame(update);
}

function resetGame() {
  state.board = createMatrix(COLS, ROWS);
  state.currentPiece = null;
  state.nextPiece = randomPiece();
  state.dropCounter = 0;
  stopLoop();
  state.lastTime = 0;
  state.lines = 0;
  state.score = 0;
  state.level = 1;
  state.gameOver = false;
  state.paused = false;
  hideOverlay();
  spawnPiece();
  updateScoreboard();
}

function getDropInterval() {
  return Math.max(SPEED_CAP, 800 - (state.level - 1) * 70);
}

function updateScoreboard() {
  scoreElement.textContent = state.score;
  levelElement.textContent = state.level;
  linesElement.textContent = state.lines;
  highScoreElement.textContent = state.highScore;
}

function showOverlay(title, message) {
  overlayTitle.textContent = title;
  overlayMessage.textContent = message;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function spawnPiece() {
  state.currentPiece = state.nextPiece || randomPiece();
  state.nextPiece = randomPiece();
  state.currentPiece.position.y = 0;
  state.currentPiece.position.x = Math.floor((COLS - state.currentPiece.matrix[0].length) / 2);

  if (collides(state.board, state.currentPiece)) {
    endGame();
  }

  drawNextPiece();
}

function collides(board, piece) {
  const { matrix, position } = piece;
  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (!matrix[y][x]) {
        continue;
      }

      const boardY = y + position.y;
      const boardX = x + position.x;

      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
        return true;
      }

      if (boardY >= 0 && board[boardY][boardX]) {
        return true;
      }
    }
  }

  return false;
}

function merge(board, piece) {
  piece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        board[y + piece.position.y][x + piece.position.x] = piece.type;
      }
    });
  });
}

function sweepRows() {
  let cleared = 0;

  outer: for (let y = ROWS - 1; y >= 0; y -= 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (!state.board[y][x]) {
        continue outer;
      }
    }

    const removed = state.board.splice(y, 1)[0].fill(0);
    state.board.unshift(removed);
    cleared += 1;
    y += 1;
  }

  if (cleared > 0) {
    state.lines += cleared;
    state.score += LINE_SCORES[cleared] * state.level;
    state.level = Math.floor(state.lines / 10) + 1;
    if (state.score > state.highScore) {
      state.highScore = state.score;
      localStorage.setItem(highScoreKey, String(state.highScore));
    }
    updateScoreboard();
  }
}

function rotate(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

function rotatePiece() {
  const rotated = rotate(state.currentPiece.matrix);
  const originalX = state.currentPiece.position.x;
  let offset = 1;
  state.currentPiece.matrix = rotated;

  while (collides(state.board, state.currentPiece)) {
    state.currentPiece.position.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));

    if (Math.abs(offset) > state.currentPiece.matrix[0].length) {
      state.currentPiece.matrix = rotate(rotate(rotate(rotated)));
      state.currentPiece.position.x = originalX;
      return;
    }
  }
}

function movePiece(offset) {
  state.currentPiece.position.x += offset;
  if (collides(state.board, state.currentPiece)) {
    state.currentPiece.position.x -= offset;
  }
}

function lockPiece() {
  merge(state.board, state.currentPiece);
  sweepRows();
  spawnPiece();
}

function dropPiece() {
  state.currentPiece.position.y += 1;
  if (collides(state.board, state.currentPiece)) {
    state.currentPiece.position.y -= 1;
    lockPiece();
  }
  state.dropCounter = 0;
}

function hardDrop() {
  while (!collides(state.board, state.currentPiece)) {
    state.currentPiece.position.y += 1;
  }
  state.currentPiece.position.y -= 1;
  lockPiece();
  state.dropCounter = 0;
}

function getGhostPiece() {
  const ghost = {
    type: state.currentPiece.type,
    matrix: state.currentPiece.matrix,
    position: { ...state.currentPiece.position },
  };

  while (!collides(state.board, ghost)) {
    ghost.position.y += 1;
  }

  ghost.position.y -= 1;
  return ghost;
}

function drawCell(x, y, color, ctx = context) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 0.06;
  ctx.strokeRect(x, y, 1, 1);
}

function drawMatrix(matrix, offset, color, ctx = context) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        drawCell(x + offset.x, y + offset.y, color, ctx);
      }
    });
  });
}

function drawGrid() {
  context.save();
  context.strokeStyle = COLORS.grid;
  context.lineWidth = 0.03;
  for (let x = 0; x <= COLS; x += 1) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, ROWS);
    context.stroke();
  }
  for (let y = 0; y <= ROWS; y += 1) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(COLS, y);
    context.stroke();
  }
  context.restore();
}

function drawBoard() {
  context.fillStyle = '#020617';
  context.fillRect(0, 0, COLS, ROWS);
  drawGrid();

  state.board.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        drawCell(x, y, COLORS[value]);
      }
    });
  });

  if (!state.currentPiece || state.gameOver) {
    return;
  }

  const ghost = getGhostPiece();
  drawMatrix(ghost.matrix, ghost.position, COLORS.ghost);
  drawMatrix(
    state.currentPiece.matrix,
    state.currentPiece.position,
    COLORS[state.currentPiece.type],
  );
}

function drawNextPiece() {
  nextContext.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextContext.fillStyle = '#020617';
  nextContext.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

  if (!state.nextPiece) {
    return;
  }

  const matrix = state.nextPiece.matrix;
  const offset = {
    x: (5 - matrix[0].length) / 2,
    y: (5 - matrix.length) / 2,
  };

  drawMatrix(matrix, offset, COLORS[state.nextPiece.type], nextContext);
}

function endGame() {
  state.gameOver = true;
  if (state.score > state.highScore) {
    state.highScore = state.score;
    localStorage.setItem(highScoreKey, String(state.highScore));
    updateScoreboard();
  }
  showOverlay('게임 오버', '다시 시작 버튼을 눌러 새 판을 시작하세요.');
}

function togglePause() {
  if (state.gameOver) {
    return;
  }

  state.paused = !state.paused;
  if (state.paused) {
    showOverlay('일시정지', 'P 키를 다시 누르면 게임이 이어집니다.');
  } else {
    hideOverlay();
    startLoop();
  }
}

function update(time = 0) {
  if (state.gameOver || state.paused) {
    drawBoard();
    return;
  }

  if (!state.lastTime) {
    state.lastTime = time;
  }

  const deltaTime = time - state.lastTime;
  state.lastTime = time;
  state.dropCounter += deltaTime;

  if (state.dropCounter > getDropInterval()) {
    dropPiece();
  }

  drawBoard();
  state.frameId = requestAnimationFrame(update);
}

window.addEventListener('keydown', (event) => {
  if (!state.currentPiece) {
    return;
  }

  if (event.code === 'KeyP') {
    togglePause();
    return;
  }

  if (state.gameOver || state.paused) {
    return;
  }

  switch (event.code) {
    case 'ArrowLeft':
      event.preventDefault();
      movePiece(-1);
      break;
    case 'ArrowRight':
      event.preventDefault();
      movePiece(1);
      break;
    case 'ArrowDown':
      event.preventDefault();
      dropPiece();
      break;
    case 'ArrowUp':
      event.preventDefault();
      rotatePiece();
      break;
    case 'Space':
      event.preventDefault();
      hardDrop();
      break;
    default:
      break;
  }

  drawBoard();
});

startButton.addEventListener('click', () => {
  resetGame();
  startLoop();
});

resetGame();
startLoop();
