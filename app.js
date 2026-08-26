"use strict";

const GRID_SIZE = 22;
const DIRECTIONS = [
  { dr: 0, dc: 1, group: 0 }, { dr: 0, dc: -1, group: 0 },
  { dr: 1, dc: 0, group: 1 }, { dr: -1, dc: 0, group: 1 },
  { dr: 1, dc: 1, group: 2 }, { dr: -1, dc: -1, group: 2 },
  { dr: 1, dc: -1, group: 3 }, { dr: -1, dc: 1, group: 3 }
];

// A broad, neutral word bank keeps picture answers from being accidentally revealed.
const WORD_BANK = `
ace act age air ant ape arc art ash bay bee bow box boy bus cap cat cob cod cup day den dew dig dog dot dry ear eel egg elf elm end fan far fig fin fix fly fog fox gem gum hay hen hop ice ink ivy jam jar jet joy key kid kit lap law leg lid log map mix net new oak oar odd oil owl pan paw pea pen pie pig pin pop pot ram ray red rib rug run sea sky sun tag tap tea ten tie tin top toy van wax web win yak zip zoo
able acid acorn actor acute admit adore after again agent agile agree alert alien alive amber angel apple apron arena arrow atlas avoid awake award badge baker basic beach beard beast begin berry birch black blade blank blaze blend bloom blush board brain brave bread brick bride brook broom brown brush cabin camel candy canoe cedar chair charm chart chase chess child? clean clear cliff cloud coast coral crane cream creek crown dance dream earth ember fairy feast field flame fleet flour flute focus forest frame fresh frost fruit giant glass globe grace grape grass green grove happy heart honey horse house human jelly jewel juice lemon light lilac magic maple metal minty moon? mouse music night noble north ocean olive orbit paint panda paper pearl petal piano pilot plant plate plum? point polar proud queen quick quiet raven river robin robot rocky royal scale shell shine shore short slate small smile smoke solar sound spark spice spire spoon spring star? stone storm story sugar sunny sweet swift sword table tiger toast trail train tree? tulip water whale wheat wheel white woman world young zebra
across admire anchor animal artist autumn banana beacon beauty before breeze bridge bright bubble button cactus camera candle castle cherry circle copper cotton course daisy dancer desert double dragon feather flower forest? friend galaxy garden gentle golden hammer harbor hidden island kitten ladder lantern little magnet meadow meteor mirror monkey morning nature noodle orange palace parrot pebble pencil pepper planet pocket rabbit rainbow rocket sailor shadow silver smooth spiral square stream summer sunset turtle velvet window winter wonder yellow
adventure airplane alphabet blueberry bracelet building butterfly calendar campfire cardinal champion cinnamon diamond dolphin emerald evening feather? firefly freedom giraffe harmony imagine journey kingdom ladybug mountain mystery notebook octopus painting penguin pumpkin sandwich seahorse snowflake sunshine treasure triangle umbrella unicorn waterfall wildflower
beautiful celebration chocolate evergreen hummingbird lighthouse marshmallow photograph pineapple playground strawberry sunflower telescope thunderstorm watermelon
`.trim().split(/\s+/).map(word => word.toUpperCase().replace(/[^A-Z]/g, "")).filter(word => word.length >= 3 && word.length <= 10);

const WORDS_BY_LENGTH = WORD_BANK.reduce((map, word) => {
  if (!map.has(word.length)) map.set(word.length, []);
  if (!map.get(word.length).includes(word)) map.get(word.length).push(word);
  return map;
}, new Map());

const els = {
  welcomeView: document.querySelector("#welcomeView"),
  gameView: document.querySelector("#gameView"),
  libraryTitle: document.querySelector("#libraryTitle"),
  libraryStatus: document.querySelector("#libraryStatus"),
  playButton: document.querySelector("#playButton"),
  letterCloud: document.querySelector("#letterCloud"),
  board: document.querySelector("#board"),
  boardWrap: document.querySelector("#boardWrap"),
  wordList: document.querySelector("#wordList"),
  wordCounter: document.querySelector("#wordCounter"),
  progressRing: document.querySelector("#progressRing"),
  progressValue: document.querySelector("#progressValue"),
  puzzleCount: document.querySelector("#puzzleCount"),
  guessForm: document.querySelector("#guessForm"),
  guessInput: document.querySelector("#guessInput"),
  guessMessage: document.querySelector("#guessMessage"),
  hintButton: document.querySelector("#hintButton"),
  revealAllButton: document.querySelector("#revealAllButton"),
  shuffleButton: document.querySelector("#shuffleButton"),
  backButton: document.querySelector("#backButton"),
  howToButton: document.querySelector("#howToButton"),
  howToModal: document.querySelector("#howToModal"),
  modalClose: document.querySelector("#modalClose"),
  modalDone: document.querySelector("#modalDone"),
  resultPanel: document.querySelector("#resultPanel"),
  resultTitle: document.querySelector("#resultTitle"),
  resultCopy: document.querySelector("#resultCopy"),
  nextButton: document.querySelector("#nextButton"),
  replayButton: document.querySelector("#replayButton"),
  toast: document.querySelector("#toast"),
  imageCanvas: document.querySelector("#imageCanvas")
};

const state = {
  puzzles: [],
  current: 0,
  grid: null,
  found: new Set(),
  dragging: false,
  dragStart: null,
  selection: [],
  completed: false,
  remix: 0,
  toastTimer: null
};

function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed) {
  let value = seed || 1;
  return () => {
    value |= 0;
    value = value + 0x6D2B79F5 | 0;
    let result = Math.imul(value ^ value >>> 15, 1 | value);
    result = result + Math.imul(result ^ result >>> 7, 61 | result) ^ result;
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function fileAnswer(filename) {
  return filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeAnswer(text) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2500);
}

function makeHeroArt() {
  const random = seededRandom(48291);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let row = 0; row < 11; row += 1) {
    for (let col = 0; col < 11; col += 1) {
      const span = document.createElement("span");
      span.textContent = letters[Math.floor(random() * letters.length)];
      const x = (col - 5) / 4.5;
      const y = -(row - 5) / 4.5;
      const heart = Math.pow(x * x + y * y - 1, 3) - x * x * Math.pow(y, 3) <= 0;
      if (heart && random() > .47) span.classList.add("hot");
      els.letterCloud.append(span);
    }
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be read."));
    image.src = url;
  });
}

async function maskFromImage(url) {
  const image = await loadImage(url);
  const scanCanvas = document.createElement("canvas");
  const maxSide = 700;
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  scanCanvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  scanCanvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const scan = scanCanvas.getContext("2d", { willReadFrequently: true });
  scan.clearRect(0, 0, scanCanvas.width, scanCanvas.height);
  scan.drawImage(image, 0, 0, scanCanvas.width, scanCanvas.height);
  const pixels = scan.getImageData(0, 0, scanCanvas.width, scanCanvas.height).data;
  let minX = scanCanvas.width, minY = scanCanvas.height, maxX = -1, maxY = -1;

  for (let y = 0; y < scanCanvas.height; y += 1) {
    for (let x = 0; x < scanCanvas.width; x += 1) {
      const offset = (y * scanCanvas.width + x) * 4;
      const alpha = pixels[offset + 3] / 255;
      const luminance = (pixels[offset] * .2126 + pixels[offset + 1] * .7152 + pixels[offset + 2] * .0722) / 255;
      if (alpha * (1 - luminance) > .24) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }

  if (maxX < minX || maxY < minY) throw new Error("No dark silhouette was found in that image.");

  const contentWidth = maxX - minX + 1;
  const contentHeight = maxY - minY + 1;
  const workingSize = 440;
  const cellPixels = workingSize / GRID_SIZE;
  const inset = cellPixels * 1.25;
  const drawScale = Math.min((workingSize - inset * 2) / contentWidth, (workingSize - inset * 2) / contentHeight);
  const drawWidth = contentWidth * drawScale;
  const drawHeight = contentHeight * drawScale;
  const drawX = (workingSize - drawWidth) / 2;
  const drawY = (workingSize - drawHeight) / 2;

  els.imageCanvas.width = workingSize;
  els.imageCanvas.height = workingSize;
  const context = els.imageCanvas.getContext("2d", { willReadFrequently: true });
  context.clearRect(0, 0, workingSize, workingSize);
  context.imageSmoothingEnabled = true;
  context.drawImage(scanCanvas, minX, minY, contentWidth, contentHeight, drawX, drawY, drawWidth, drawHeight);
  const sampled = context.getImageData(0, 0, workingSize, workingSize).data;
  const mask = Array(GRID_SIZE * GRID_SIZE).fill(false);

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      let darkness = 0;
      let count = 0;
      const x0 = Math.floor(col * cellPixels + cellPixels * .12);
      const x1 = Math.ceil((col + 1) * cellPixels - cellPixels * .12);
      const y0 = Math.floor(row * cellPixels + cellPixels * .12);
      const y1 = Math.ceil((row + 1) * cellPixels - cellPixels * .12);
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const offset = (y * workingSize + x) * 4;
          const alpha = sampled[offset + 3] / 255;
          const luminance = (sampled[offset] * .2126 + sampled[offset + 1] * .7152 + sampled[offset + 2] * .0722) / 255;
          darkness += alpha * (1 - luminance);
          count += 1;
        }
      }
      mask[row * GRID_SIZE + col] = darkness / count > .25;
    }
  }

  return strengthenMask(mask);
}

function strengthenMask(mask) {
  const darkCount = mask.filter(Boolean).length;
  if (darkCount >= 85) return mask;
  const expanded = [...mask];
  mask.forEach((isDark, index) => {
    if (!isDark) return;
    const row = Math.floor(index / GRID_SIZE);
    const col = index % GRID_SIZE;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const nr = row + dr, nc = col + dc;
        if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) expanded[nr * GRID_SIZE + nc] = true;
      }
    }
  });
  return expanded;
}

function compatiblePlacement(word, start, direction, mask, letters) {
  const path = [];
  let newCells = 0;
  for (let i = 0; i < word.length; i += 1) {
    const row = start.row + direction.dr * i;
    const col = start.col + direction.dc * i;
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) return null;
    const index = row * GRID_SIZE + col;
    if (!mask[index] || (letters[index] && letters[index] !== word[i])) return null;
    path.push(index);
    if (!letters[index]) newCells += 1;
  }
  if (newCells < Math.ceil(word.length * .55)) return null;
  return { path, newCells };
}

function generateAttempt(mask, answer, random) {
  const letters = Array(GRID_SIZE * GRID_SIZE).fill("");
  const placements = [];
  const used = new Set();
  const directionUses = [0, 0, 0, 0];
  const targetCount = mask.filter(Boolean).length;
  let covered = 0;
  const excluded = normalizeAnswer(answer);
  const pool = shuffle(WORD_BANK.filter(word => !excluded.includes(word.toLowerCase()) && !word.toLowerCase().includes(excluded)), random);
  const maxWords = Math.min(30, Math.max(12, Math.ceil(targetCount / 5.7)));

  while (placements.length < maxWords && pool.length) {
    let best = null;
    const candidates = pool.slice(0, Math.min(pool.length, 115));
    for (const word of candidates) {
      if (used.has(word)) continue;
      for (let row = 0; row < GRID_SIZE; row += 1) {
        for (let col = 0; col < GRID_SIZE; col += 1) {
          if (!mask[row * GRID_SIZE + col]) continue;
          for (const direction of DIRECTIONS) {
            const result = compatiblePlacement(word, { row, col }, direction, mask, letters);
            if (!result) continue;
            const variety = Math.max(0, 4 - directionUses[direction.group]) * 1.8;
            const score = result.newCells * 13 + word.length + variety + random() * 2.5;
            if (!best || score > best.score) best = { word, direction, ...result, score };
          }
        }
      }
    }
    if (!best) break;
    best.path.forEach((index, i) => { letters[index] = best.word[i]; });
    placements.push({ word: best.word, path: best.path, directionGroup: best.direction.group });
    used.add(best.word);
    directionUses[best.direction.group] += 1;
    covered += best.newCells;
    const position = pool.indexOf(best.word);
    if (position >= 0) pool.splice(position, 1);
    if (placements.length >= 14 && covered / targetCount >= .82) break;
  }

  return { letters, placements, covered, coverage: targetCount ? covered / targetCount : 0, directionUses };
}

function buildGrid(mask, answer, seed) {
  let best = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const random = seededRandom(seed + attempt * 7919);
    const result = generateAttempt(mask, answer, random);
    const directionScore = result.directionUses.filter(Boolean).length * .025;
    if (!best || result.coverage + directionScore > best.coverage + best.directionScore) {
      best = { ...result, directionScore, random };
    }
  }

  // If a very thin image cannot hold enough words, gently thicken it and try once more.
  if (!best || best.placements.length < 7) {
    const thick = strengthenMask(mask.map((value, index) => value || hasDarkNeighbor(mask, index)));
    const random = seededRandom(seed + 104729);
    best = { ...generateAttempt(thick, answer, random), random };
  }

  const filler = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  best.letters = best.letters.map(letter => letter || filler[Math.floor(best.random() * filler.length)]);
  return best;
}

function hasDarkNeighbor(mask, index) {
  const row = Math.floor(index / GRID_SIZE), col = index % GRID_SIZE;
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const nr = row + dr, nc = col + dc;
      if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && mask[nr * GRID_SIZE + nc]) return true;
    }
  }
  return false;
}

async function loadPuzzleLibrary() {
  els.playButton.disabled = true;
  try {
    const response = await fetch("/api/puzzles", { cache: "no-store" });
    if (!response.ok) throw new Error(`Puzzle server returned ${response.status}`);
    const files = await response.json();
    if (!Array.isArray(files) || !files.length) {
      els.libraryTitle.textContent = "No silhouettes found";
      els.libraryStatus.innerHTML = "Add PNG, JPG, WebP, or SVG files to <code>puzzles/</code>, then refresh.";
      return;
    }

    const loaded = [];
    els.libraryTitle.textContent = `Preparing ${files.length} puzzle${files.length === 1 ? "" : "s"}…`;
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      els.libraryStatus.textContent = `Reading ${index + 1} of ${files.length}: ${file.filename}`;
      try {
        loaded.push({
          name: fileAnswer(file.filename),
          filename: file.filename,
          mask: await maskFromImage(file.url)
        });
      } catch (error) {
        console.warn(`Skipped ${file.filename}:`, error);
      }
    }

    if (!loaded.length) throw new Error("The folder has no readable dark silhouettes.");
    state.puzzles = loaded;
    state.current = 0;
    state.remix = 0;
    els.libraryTitle.textContent = `${loaded.length} puzzle${loaded.length === 1 ? "" : "s"} ready`;
    els.libraryStatus.textContent = "Loaded automatically from the puzzles folder.";
    els.playButton.disabled = false;
  } catch (error) {
    els.libraryTitle.textContent = "Could not load the puzzle folder";
    els.libraryStatus.innerHTML = "Start the game with <code>node server.js</code>, then open the displayed address.";
    console.error(error);
  }
}

function startCurrentPuzzle() {
  const puzzle = state.puzzles[state.current];
  if (!puzzle) return;
  const seed = hashString(`${puzzle.filename || puzzle.name}:${state.remix}`);
  state.grid = buildGrid(puzzle.mask, puzzle.name, seed);
  state.found.clear();
  state.completed = false;
  state.dragging = false;
  state.selection = [];
  els.welcomeView.hidden = true;
  els.gameView.hidden = false;
  els.guessInput.value = "";
  els.guessMessage.textContent = "";
  els.guessMessage.className = "guess-message";
  els.resultPanel.hidden = true;
  els.puzzleCount.textContent = `Puzzle ${state.current + 1} of ${state.puzzles.length}`;
  renderBoard();
  renderWords();
  updateProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderBoard() {
  els.board.replaceChildren();
  els.board.style.gridTemplateColumns = `repeat(${GRID_SIZE}, 1fr)`;
  els.board.style.gridTemplateRows = `repeat(${GRID_SIZE}, 1fr)`;
  const fragment = document.createDocumentFragment();
  state.grid.letters.forEach((letter, index) => {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.textContent = letter;
    cell.dataset.index = index;
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-label", letter);
    fragment.append(cell);
  });
  els.board.append(fragment);
}

function renderWords() {
  els.wordList.replaceChildren();
  [...state.grid.placements].sort((a, b) => a.word.localeCompare(b.word)).forEach(placement => {
    const item = document.createElement("div");
    item.className = "word-item";
    item.dataset.word = placement.word;
    item.textContent = placement.word;
    els.wordList.append(item);
  });
}

function updateProgress() {
  const total = state.grid.placements.length;
  const found = state.found.size;
  const percent = total ? Math.round(found / total * 100) : 0;
  els.progressRing.style.setProperty("--progress", percent);
  els.progressValue.textContent = `${percent}%`;
  els.wordCounter.textContent = `${found} / ${total}`;
}

function selectionFromPointer(event) {
  if (state.dragStart === null) return [];
  const startCell = els.board.children[state.dragStart];
  const bounds = startCell.getBoundingClientRect();
  const boardBounds = els.board.getBoundingClientRect();
  const cellWidth = boardBounds.width / GRID_SIZE;
  const cellHeight = boardBounds.height / GRID_SIZE;
  const dx = event.clientX - (bounds.left + bounds.width / 2);
  const dy = event.clientY - (bounds.top + bounds.height / 2);
  if (Math.abs(dx) < cellWidth * .45 && Math.abs(dy) < cellHeight * .45) return [state.dragStart];
  const angle = Math.atan2(dy, dx);
  const directionIndex = Math.round(angle / (Math.PI / 4));
  const dc = Math.round(Math.cos(directionIndex * Math.PI / 4));
  const dr = Math.round(Math.sin(directionIndex * Math.PI / 4));
  const steps = Math.max(1, Math.round(Math.max(Math.abs(dx) / cellWidth, Math.abs(dy) / cellHeight)));
  const startRow = Math.floor(state.dragStart / GRID_SIZE);
  const startCol = state.dragStart % GRID_SIZE;
  const path = [];
  for (let i = 0; i <= steps; i += 1) {
    const row = startRow + dr * i, col = startCol + dc * i;
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) break;
    path.push(row * GRID_SIZE + col);
  }
  return path;
}

function paintSelection(path) {
  state.selection.forEach(index => els.board.children[index]?.classList.remove("is-selecting"));
  state.selection = path;
  path.forEach(index => els.board.children[index]?.classList.add("is-selecting"));
}

function samePath(a, b) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function finishSelection() {
  if (!state.dragging) return;
  state.dragging = false;
  const path = [...state.selection];
  paintSelection([]);
  state.dragStart = null;
  if (path.length < 3) return;
  const reversed = [...path].reverse();
  const match = state.grid.placements.find(item => !state.found.has(item.word) && (samePath(item.path, path) || samePath(item.path, reversed)));
  if (match) findWord(match);
}

function findWord(placement, hinted = false) {
  if (state.found.has(placement.word)) return;
  state.found.add(placement.word);
  const color = (state.found.size - 1) % 4 + 1;
  placement.path.forEach(index => els.board.children[index].classList.add("is-found", `color-${color}`));
  els.wordList.querySelector(`[data-word="${placement.word}"]`)?.classList.add("is-found");
  updateProgress();
  showToast(hinted ? `${placement.word} revealed` : `${placement.word} found!`);
  if (state.found.size === state.grid.placements.length) completePuzzle(false);
}

function revealAll() {
  state.grid.placements.forEach((placement, index) => {
    if (!state.found.has(placement.word)) {
      state.found.add(placement.word);
      const color = index % 4 + 1;
      placement.path.forEach(cellIndex => els.board.children[cellIndex].classList.add("is-found", `color-${color}`));
      els.wordList.querySelector(`[data-word="${placement.word}"]`)?.classList.add("is-found");
    }
  });
  updateProgress();
}

function completePuzzle(guessed) {
  if (state.completed) return;
  state.completed = true;
  revealAll();
  const answer = state.puzzles[state.current].name;
  els.resultTitle.textContent = guessed ? "Great eye!" : "Silhouette complete!";
  els.resultCopy.textContent = `The hidden picture is ${answer}.`;
  els.nextButton.hidden = state.puzzles.length <= 1;
  setTimeout(() => {
    els.resultPanel.hidden = false;
    els.resultPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 420);
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

els.board.addEventListener("pointerdown", event => {
  if (state.completed || event.button > 0) return;
  const cell = event.target.closest(".cell");
  if (!cell) return;
  event.preventDefault();
  state.dragging = true;
  state.dragStart = Number(cell.dataset.index);
  els.board.setPointerCapture?.(event.pointerId);
  paintSelection([state.dragStart]);
});

els.board.addEventListener("pointermove", event => {
  if (!state.dragging) return;
  event.preventDefault();
  paintSelection(selectionFromPointer(event));
});

els.board.addEventListener("pointerup", finishSelection);
els.board.addEventListener("pointercancel", finishSelection);
window.addEventListener("pointerup", finishSelection);

els.guessForm.addEventListener("submit", event => {
  event.preventDefault();
  if (state.completed) return;
  const guess = normalizeAnswer(els.guessInput.value);
  if (!guess) return;
  if (guess === normalizeAnswer(state.puzzles[state.current].name)) {
    els.guessMessage.textContent = "That’s it — you recognized it!";
    els.guessMessage.className = "guess-message";
    completePuzzle(true);
  } else {
    const messages = ["Not quite. Keep revealing the shape!", "Good guess — try another angle.", "Nope, but you may be close."];
    els.guessMessage.textContent = messages[Math.floor(Math.random() * messages.length)];
    els.guessMessage.className = "guess-message wrong";
    els.guessInput.select();
  }
});

els.hintButton.addEventListener("click", () => {
  if (state.completed) return;
  const remaining = state.grid.placements.filter(item => !state.found.has(item.word));
  if (!remaining.length) return;
  const placement = remaining[Math.floor(Math.random() * remaining.length)];
  placement.path.forEach(index => {
    const cell = els.board.children[index];
    cell.classList.add("is-hint");
    setTimeout(() => cell.classList.remove("is-hint"), 1600);
  });
  setTimeout(() => findWord(placement, true), 450);
});

els.revealAllButton.addEventListener("click", () => {
  if (state.completed) return;
  showToast("Cheat activated — revealing everything!");
  completePuzzle(false);
});

els.shuffleButton.addEventListener("click", () => {
  state.remix += 1;
  startCurrentPuzzle();
  showToast("Puzzle remixed");
});

els.backButton.addEventListener("click", () => {
  els.gameView.hidden = true;
  els.welcomeView.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

els.playButton.addEventListener("click", startCurrentPuzzle);

els.howToButton.addEventListener("click", () => els.howToModal.showModal());
els.modalClose.addEventListener("click", () => closeDialog(els.howToModal));
els.modalDone.addEventListener("click", () => closeDialog(els.howToModal));
els.howToModal.addEventListener("click", event => {
  if (event.target === els.howToModal) closeDialog(els.howToModal);
});
els.nextButton.addEventListener("click", () => {
  state.current = (state.current + 1) % state.puzzles.length;
  state.remix = 0;
  startCurrentPuzzle();
});

els.replayButton.addEventListener("click", () => {
  state.remix += 1;
  startCurrentPuzzle();
});

makeHeroArt();
loadPuzzleLibrary();
