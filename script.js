const board = document.getElementById("board");
const movesEl = document.getElementById("moves");
const limitValueEl = document.getElementById("limitValue");
const restartBtn = document.getElementById("restartBtn");
const playAgainBtn = document.getElementById("playAgainBtn");
const diskButtons = [...document.querySelectorAll("[data-disks]")];
const towersEl = [...document.querySelectorAll(".tower")];
const winLayer = document.getElementById("winLayer");
const winTitle = document.getElementById("winTitle");
const winText = document.getElementById("winText");
const resultCard = document.getElementById("resultCard");
const loaderScreen = document.getElementById("loaderScreen");

const colors = [
  ["#ff7f7f", "#ff5f7a"],
  ["#ffb36b", "#ff9557"],
  ["#ffd76e", "#ffbf42"],
  ["#7edc8b", "#55c874"],
  ["#6fd3ff", "#4db6ff"],
  ["#9f9dff", "#7f7dff"],
];

const MOVE_LIMITS = {
  3: 10,
  4: 20,
  5: 40,
};

const state = {
  diskCount: 4,
  towers: [[], [], []],
  selectedPeg: null,
  moves: 0,
  animating: false,
  locked: false,
  restartTimeoutId: null,
};

function minimumMoves(n) {
  return 2 ** n - 1;
}

function getMoveLimit(disks) {
  return MOVE_LIMITS[disks] ?? minimumMoves(disks) + disks * 2;
}

function clearPendingRestart() {
  if (state.restartTimeoutId) {
    clearTimeout(state.restartTimeoutId);
    state.restartTimeoutId = null;
  }
}

function getRootVarNumber(name) {
  return parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(name),
  );
}

function updateMovesUI() {
  movesEl.textContent = String(state.moves);
  limitValueEl.textContent = `${state.moves} / ${getMoveLimit(state.diskCount)}`;
}

function hideResult() {
  clearPendingRestart();
  state.locked = false;
  resultCard.classList.remove("lose");
  playAgainBtn.hidden = false;
  winLayer.classList.remove("show");
  winLayer.setAttribute("aria-hidden", "true");
}

function setup(disks = state.diskCount) {
  clearPendingRestart();

  state.diskCount = disks;
  state.towers = [Array.from({ length: disks }, (_, i) => disks - i), [], []];
  state.selectedPeg = null;
  state.moves = 0;
  state.animating = false;
  state.locked = false;

  hideResult();

  board.querySelectorAll(".disk").forEach((el) => el.remove());

  for (let size = disks; size >= 1; size--) {
    const disk = document.createElement("div");
    disk.className = "disk";
    disk.dataset.size = String(size);

    const [c1, c2] = colors[(size - 1) % colors.length];
    disk.style.background = `linear-gradient(145deg, ${c1}, ${c2})`;

    board.appendChild(disk);
  }

  updateDiskButtons();
  render();
}

function updateDiskButtons() {
  diskButtons.forEach((btn) => {
    btn.classList.toggle(
      "active",
      Number(btn.dataset.disks) === state.diskCount,
    );
  });
}

function getBaseMetrics(pegIndex) {
  const boardRect = board.getBoundingClientRect();
  const baseEl = towersEl[pegIndex].querySelector(".base");
  const baseRect = baseEl.getBoundingClientRect();

  return {
    width: baseRect.width,
    centerX: baseRect.left - boardRect.left + baseRect.width / 2,
  };
}

function getDiskWidth(size, pegIndex) {
  const { width: baseWidth } = getBaseMetrics(pegIndex);

  let min = baseWidth * 0.44;
  let max = baseWidth * 0.82;

  min = Math.max(54, Math.min(min, 96));
  max = Math.max(108, Math.min(max, 168));

  if (max <= min + 10) {
    max = min + 24;
  }

  if (state.diskCount === 1) return max;

  return min + ((size - 1) * (max - min)) / (state.diskCount - 1);
}

function findDisk(size) {
  return board.querySelector(`.disk[data-size="${size}"]`);
}

function getDiskBottom(levelIndex) {
  const baseBottom = getRootVarNumber("--base-bottom");
  const baseHeight = getRootVarNumber("--base-height");
  const step = getRootVarNumber("--disk-step");
  const gap = getRootVarNumber("--disk-base-gap");

  return baseBottom + baseHeight + gap + levelIndex * step;
}

function render() {
  towersEl.forEach((tower, i) => {
    tower.classList.toggle("selected", state.selectedPeg === i);
  });

  for (let size = 1; size <= state.diskCount; size++) {
    let pegIndex = 0;
    let levelIndex = 0;

    for (let i = 0; i < 3; i++) {
      const idx = state.towers[i].indexOf(size);
      if (idx !== -1) {
        pegIndex = i;
        levelIndex = idx;
        break;
      }
    }

    const disk = findDisk(size);
    const width = getDiskWidth(size, pegIndex);
    const { centerX } = getBaseMetrics(pegIndex);
    const left = centerX - width / 2;
    const bottom = getDiskBottom(levelIndex);

    disk.style.width = `${width}px`;
    disk.style.left = `${left}px`;
    disk.style.bottom = `${bottom}px`;

    const topDisk = state.towers[pegIndex][state.towers[pegIndex].length - 1];
    disk.classList.toggle(
      "selected",
      state.selectedPeg === pegIndex && topDisk === size,
    );
  }

  updateMovesUI();
}

function isValidMove(from, to) {
  if (from === to) return false;

  const source = state.towers[from];
  const target = state.towers[to];

  if (!source.length) return false;

  const moving = source[source.length - 1];
  const targetTop = target[target.length - 1];

  return !targetTop || moving < targetTop;
}

function flashInvalid(pegIndex) {
  const tower = towersEl[pegIndex];
  tower.classList.add("invalid");
  setTimeout(() => tower.classList.remove("invalid"), 340);
}

function showResult(title, text, isLoss = false) {
  state.locked = true;
  resultCard.classList.toggle("lose", isLoss);
  playAgainBtn.hidden = isLoss;
  winTitle.textContent = title;
  winText.textContent = text;
  winLayer.classList.add("show");
  winLayer.setAttribute("aria-hidden", "false");
}

function showWin() {
  const min = minimumMoves(state.diskCount);
  showResult(
    state.moves === min ? "Perfeito" : "Concluído",
    `${state.moves} movimentos • mínimo ${min}`,
    false,
  );
}

function triggerLoss() {
  state.animating = false;
  state.selectedPeg = null;
  render();
  showResult("Você perdeu", "Limite excedido • reiniciando...", true);

  state.restartTimeoutId = setTimeout(() => {
    setup(state.diskCount);
  }, 1400);
}

function checkWin() {
  return state.towers[2].length === state.diskCount;
}

function handlePostMove() {
  const limit = getMoveLimit(state.diskCount);

  if (state.moves > limit) {
    triggerLoss();
    return;
  }

  if (checkWin()) {
    showWin();
  }
}

function handlePegClick(pegIndex) {
  if (state.animating || state.locked) return;

  const tower = state.towers[pegIndex];

  if (state.selectedPeg === null) {
    if (!tower.length) return;
    state.selectedPeg = pegIndex;
    render();
    return;
  }

  if (state.selectedPeg === pegIndex) {
    state.selectedPeg = null;
    render();
    return;
  }

  const from = state.selectedPeg;
  const to = pegIndex;

  if (!isValidMove(from, to)) {
    flashInvalid(to);
    return;
  }

  state.animating = true;

  const movingDisk = state.towers[from].pop();
  state.towers[to].push(movingDisk);
  state.moves += 1;
  state.selectedPeg = to;
  render();

  setTimeout(() => {
    state.selectedPeg = null;
    render();
  }, 150);

  setTimeout(() => {
    state.animating = false;
    handlePostMove();
  }, 320);
}

function hideLoader() {
  if (!loaderScreen) return;
  loaderScreen.classList.add("hide");
  loaderScreen.setAttribute("aria-hidden", "true");

  setTimeout(() => {
    loaderScreen.remove();
  }, 500);
}

towersEl.forEach((tower, index) => {
  tower.addEventListener("click", () => handlePegClick(index));
});

restartBtn.addEventListener("click", () => setup(state.diskCount));
playAgainBtn.addEventListener("click", () => setup(state.diskCount));

diskButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const disks = Number(btn.dataset.disks);
    if (disks !== state.diskCount) {
      setup(disks);
    }
  });
});

window.addEventListener("resize", render);
window.addEventListener("load", () => {
  setTimeout(hideLoader, 1050);
});

setup(4);
