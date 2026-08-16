const WORDS = [
  { word: "PYRAMID", def: "A shape often linked to power and mystery" },
  { word: "TITANIC", def: "A story about pride meeting disaster" },
  { word: "GALAXY", def: "Something so big it defies imagination" },
  { word: "SHAKESPEARE", def: "A name whispered in every English classroom" },
  { word: "INTERNET", def: "A web with no spider but plenty of traps" },
  { word: "DINOSAUR", def: "Something that vanished long before memory began" },
  { word: "GUILLOTINE", def: "An invention born from revolution and fear" },
  { word: "ALGORITHM", def: "A hidden recipe that machines quietly follow" },
  { word: "HIEROGLYPHICS", def: "Messages left behind by people who are long gone" },
  { word: "SATELLITE", def: "A silent watcher circling far above us" },
  { word: "VOLCANO", def: "Something calm until it absolutely is not" },
  { word: "CLEOPATRA", def: "A ruler remembered more for charm than conquest" },
  { word: "BLOCKCHAIN", def: "A puzzle nobody can quietly rewrite" },
  { word: "TSUNAMI", def: "A warning that arrives after the danger already has" },
  { word: "GLADIATOR", def: "Someone who fought for applause rather than freedom" },
  { word: "QUANTUM", def: "Something so small it breaks common sense" },
  { word: "MONALISA", def: "A smile that has puzzled people for centuries" },
  { word: "ASTRONAUT", def: "Someone who left home to feel weightless" },
  { word: "PROHIBITION", def: "A rule that made people more creative not less" },
  { word: "CRYPTOGRAPHY", def: "An art built entirely on secrets" },
  { word: "EVEREST", def: "A goal that has humbled many climbers" },
  { word: "FRANKENSTEIN", def: "A creation that outgrew its creator" },
  { word: "SPACESHIP", def: "A vessel with no roads to follow" },
  { word: "NEANDERTHAL", def: "A cousin from a much older family tree" },
  { word: "BROADWAY", def: "A street where stories come alive nightly" },
  { word: "PENICILLIN", def: "A discovery made by accident that saved millions" },
  { word: "GODZILLA", def: "A giant with a habit of bad timing" },
  { word: "RENAISSANCE", def: "A moment when the past inspired the future" },
  { word: "BITCOIN", def: "Money nobody can hold in their hand" },
  { word: "ATLANTIS", def: "A city that legend says the sea swallowed whole" },
  { word: "STONEHENGE", def: "Stones arranged by hands nobody can name" },
  { word: "NAPOLEON", def: "A leader whose ambition outgrew his height" },
  { word: "COLOSSEUM", def: "A stage built for cheers and bloodshed alike" },
  { word: "TELESCOPE", def: "A tool that makes distance nearly disappear" },
  { word: "ROBOT", def: "Something built to obey without complaint" },
  { word: "PHARAOH", def: "A ruler treated as more than mortal" },
  { word: "COMET", def: "A visitor that only stops by once in a while" },
  { word: "ENIGMA", def: "A code built to keep its secrets forever" },
  { word: "MUMMY", def: "A body prepared for a journey after death" },
  { word: "GRAVITY", def: "The reason nothing ever truly floats away" },
  { word: "PANDEMIC", def: "A spread that ignores every border" },
  { word: "ORIGAMI", def: "Art that starts flat and ends with meaning" },
  { word: "LABYRINTH", def: "A path designed to confuse before it reveals" },
  { word: "PHOENIX", def: "Something that only rises after it has fallen" },
];

const MAX_WRONG = 10; // lifetime wrong-guess budget per player, across the whole game
const PART_THRESHOLDS = [2, 4, 5, 7, 9, 10]; // wrongCount at which each of the 6 gallows parts appears
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 5;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const REVEAL_COUNTDOWN = 3;
const COUNTDOWN_TICK_MS = 700;
const REVEAL_STAGGER_MS = 550;

let deck = [];
let deckIndex = 0;
let currentEntry = null;
let guessedLetters = new Set();
let players = []; // { name, wrongCount, out } - wrongCount and out persist for the whole game
let gameOver = false;

let playerCount = 3;
let nameDraft = ["", "", ""]; // preserves typed names when the player count changes

let turnOrder = [];        // player indices taking a turn this pass, fixed order
let currentTurnPos = 0;    // pointer into turnOrder
let roundPicks = {};       // playerIdx -> letter, pending reveal
let claimedThisPass = new Set();
let phase = "idle";        // "idle" | "picking" | "revealing" | "ended"

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function nextEntry() {
  if (deckIndex >= deck.length) {
    deck = shuffle(WORDS);
    deckIndex = 0;
  }
  return deck[deckIndex++];
}

// ---------- Setup ----------
const setupScreen = document.getElementById("setupScreen");
const roundScreen = document.getElementById("roundScreen");
const scoreboard = document.getElementById("scoreboard");
const startBtn = document.getElementById("startBtn");
const nameFieldsContainer = document.getElementById("nameFields");
const playerCountEl = document.getElementById("playerCount");
const decPlayersBtn = document.getElementById("decPlayers");
const incPlayersBtn = document.getElementById("incPlayers");

function renderNameFields() {
  const existingInputs = nameFieldsContainer.querySelectorAll("input");
  existingInputs.forEach((input, i) => {
    nameDraft[i] = input.value;
  });

  nameFieldsContainer.innerHTML = "";
  for (let i = 0; i < playerCount; i++) {
    const label = document.createElement("label");
    label.className = "field";

    const span = document.createElement("span");
    span.textContent = `Player ${i + 1}`;

    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 20;
    input.placeholder = `Player ${i + 1}`;
    input.value = nameDraft[i] || "";

    label.appendChild(span);
    label.appendChild(input);
    nameFieldsContainer.appendChild(label);
  }

  playerCountEl.textContent = String(playerCount);
  decPlayersBtn.disabled = playerCount <= MIN_PLAYERS;
  incPlayersBtn.disabled = playerCount >= MAX_PLAYERS;
}

decPlayersBtn.addEventListener("click", () => {
  if (playerCount <= MIN_PLAYERS) return;
  playerCount--;
  renderNameFields();
});

incPlayersBtn.addEventListener("click", () => {
  if (playerCount >= MAX_PLAYERS) return;
  playerCount++;
  renderNameFields();
});

renderNameFields();

startBtn.addEventListener("click", () => {
  const inputs = [...nameFieldsContainer.querySelectorAll("input")];
  const names = inputs.map((input, i) => input.value.trim() || `Player ${i + 1}`);
  players = names.map((name) => ({ name, wrongCount: 0, out: false }));
  gameOver = false;
  deck = shuffle(WORDS);
  deckIndex = 0;

  setupScreen.hidden = true;
  scoreboard.hidden = false;
  roundScreen.hidden = false;

  buildPanels();
  dealWord();
});

function resetToSetup() {
  document.getElementById("roundEndOverlay").hidden = true;
  roundScreen.hidden = true;
  scoreboard.hidden = true;
  setupScreen.hidden = false;
}

// ---------- Panels (built once) ----------
const panelsContainer = document.getElementById("panels");
const panelTemplate = document.getElementById("panelTemplate");

function buildPanels() {
  panelsContainer.innerHTML = "";
  players.forEach((player, idx) => {
    const node = panelTemplate.content.cloneNode(true);
    const panelEl = node.querySelector(".panel");
    panelEl.dataset.playerIndex = idx;
    panelEl.querySelector(".player-name").textContent = player.name;

    const dotsContainer = panelEl.querySelector(".attempts-dots");
    for (let i = 0; i < MAX_WRONG; i++) {
      const dot = document.createElement("span");
      dot.className = "dot";
      dotsContainer.appendChild(dot);
    }

    const grid = panelEl.querySelector(".letter-grid");
    ALPHABET.forEach((letter) => {
      const btn = document.createElement("button");
      btn.className = "letter-btn";
      btn.textContent = letter;
      btn.dataset.letter = letter;
      btn.addEventListener("click", () => handleTurnPick(idx, letter));
      grid.appendChild(btn);
    });

    panelsContainer.appendChild(node);
  });
}

// ---------- Round lifecycle ----------
// Wrong guesses and eliminations carry over between words for the whole game;
// only the puzzle itself (currentEntry, guessedLetters) resets when a new word is dealt.
function dealWord() {
  currentEntry = nextEntry();
  guessedLetters = new Set();
  document.getElementById("hintText").hidden = true;
  document.getElementById("hintText").textContent = currentEntry.def;
  document.getElementById("roundEndOverlay").hidden = true;
  startPass();
}

// A pass is one cycle where every player still standing picks exactly one letter.
function startPass() {
  turnOrder = players.map((_, idx) => idx).filter((idx) => !players[idx].out);
  currentTurnPos = 0;
  roundPicks = {};
  claimedThisPass = new Set();
  phase = "picking";
  renderAll();
}

function activePlayerIdx() {
  return turnOrder[currentTurnPos];
}

function handleTurnPick(playerIdx, letter) {
  if (phase !== "picking") return;
  if (playerIdx !== activePlayerIdx()) return;
  if (guessedLetters.has(letter) || claimedThisPass.has(letter)) return;

  roundPicks[playerIdx] = letter;
  claimedThisPass.add(letter);
  currentTurnPos++;

  if (currentTurnPos < turnOrder.length) {
    renderAll();
  } else {
    beginReveal();
  }
}

function beginReveal() {
  phase = "revealing";
  let count = REVEAL_COUNTDOWN;
  renderTurnBanner(count);
  renderPanels();

  const tick = () => {
    count--;
    if (count > 0) {
      renderTurnBanner(count);
      setTimeout(tick, COUNTDOWN_TICK_MS);
    } else {
      resolvePass();
    }
  };
  setTimeout(tick, COUNTDOWN_TICK_MS);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolvePass() {
  renderTurnBanner(0);

  for (const playerIdx of turnOrder) {
    const player = players[playerIdx];
    const letter = roundPicks[playerIdx];
    guessedLetters.add(letter);

    if (!currentEntry.word.includes(letter)) {
      player.wrongCount++;
      if (player.wrongCount >= MAX_WRONG) player.out = true;
    }

    renderAll();
    await wait(REVEAL_STAGGER_MS);
  }

  const aliveCount = players.filter((p) => !p.out).length;

  if (aliveCount <= 1) {
    // A tie only happens when every remaining player hit the 10-guess cap in
    // this same pass, which means they all sat at 9 wrong guesses beforehand:
    // there is no "fewest wrong guesses" left to break the tie with, so it's shared.
    const winners = aliveCount === 1
      ? players.filter((p) => !p.out)
      : turnOrder.map((idx) => players[idx]);
    endGame(winners);
    return;
  }

  if (isWordSolved()) {
    endWord();
    return;
  }

  startPass();
}

function isWordSolved() {
  return [...currentEntry.word].every((ch) => guessedLetters.has(ch));
}

// Word solved, but more than one player is still standing: the game continues.
function endWord() {
  showResultsOverlay("Word Solved", "Word Solved!");
}

// Down to one player (or a tied group eliminated together): the whole game ends.
function endGame(winners) {
  gameOver = true;
  const title = winners.length === 1
    ? `${winners[0].name} Wins!`
    : `${winners.map((w) => w.name).join(" & ")} Tie!`;
  showResultsOverlay("Game Over", title);
}

function showResultsOverlay(eyebrow, title) {
  phase = "ended";

  const standingsEl = document.getElementById("roundEndSurvivors");
  standingsEl.innerHTML = "";
  players.forEach((p) => {
    const remaining = MAX_WRONG - p.wrongCount;
    const line = document.createElement("div");
    line.className = p.out ? "lose" : "win";
    line.textContent = p.out
      ? `${p.name}: eliminated`
      : `${p.name}: ${remaining} guess${remaining === 1 ? "" : "es"} left`;
    standingsEl.appendChild(line);
  });

  document.getElementById("roundEndEyebrow").textContent = eyebrow;
  document.getElementById("roundEndTitle").textContent = title;
  document.getElementById("roundEndWord").textContent = currentEntry.word;
  document.getElementById("roundEndDef").textContent = currentEntry.def;

  const actionBtn = document.getElementById("nextRoundBtn");
  actionBtn.textContent = gameOver ? "Play Again" : "Next Word";

  document.getElementById("roundEndOverlay").hidden = false;

  renderAll();
}

document.getElementById("nextRoundBtn").addEventListener("click", () => {
  if (gameOver) {
    resetToSetup();
  } else {
    dealWord();
  }
});

document.getElementById("hintBtn").addEventListener("click", () => {
  const hintText = document.getElementById("hintText");
  hintText.hidden = !hintText.hidden;
});

// ---------- Rendering ----------
function renderAll() {
  renderWordDisplay();
  renderPanels();
  renderScoreboard();
  renderTurnBanner();
  document.getElementById("roundLabel").textContent = `${currentEntry.word.length}-letter word`;
}

function renderTurnBanner(countdownValue) {
  const banner = document.getElementById("turnBanner");
  banner.classList.remove("counting");

  if (phase === "picking") {
    const idx = activePlayerIdx();
    banner.textContent = `${players[idx].name}, pick a letter`;
  } else if (phase === "revealing") {
    const count = countdownValue === undefined ? REVEAL_COUNTDOWN : countdownValue;
    banner.textContent = count > 0 ? `Revealing in ${count}...` : "Revealing...";
    banner.classList.add("counting");
  } else {
    banner.textContent = "";
  }
}

function renderWordDisplay() {
  const container = document.getElementById("wordDisplay");
  container.innerHTML = "";
  [...currentEntry.word].forEach((ch) => {
    const slot = document.createElement("span");
    const guessed = guessedLetters.has(ch);
    slot.className = guessed ? "letter-slot filled" : "letter-slot";
    slot.textContent = guessed ? ch : "";
    container.appendChild(slot);
  });
}

function renderPanels() {
  const isActiveIdx = (idx) => phase === "picking" && idx === activePlayerIdx();

  players.forEach((player, idx) => {
    const panelEl = panelsContainer.querySelector(`[data-player-index="${idx}"]`);
    panelEl.classList.toggle("out", player.out);
    panelEl.classList.toggle("active-turn", !player.out && isActiveIdx(idx));
    panelEl.style.setProperty("--wrong", player.wrongCount);

    const statusEl = panelEl.querySelector(".player-status");
    statusEl.classList.remove("status-turn", "status-locked", "status-waiting");
    if (player.out) {
      statusEl.textContent = "Hanged";
    } else if (isActiveIdx(idx)) {
      statusEl.textContent = "Your Turn";
      statusEl.classList.add("status-turn");
    } else if (phase === "picking" && Object.prototype.hasOwnProperty.call(roundPicks, idx)) {
      statusEl.textContent = "Locked In";
      statusEl.classList.add("status-locked");
    } else if (phase === "picking") {
      statusEl.textContent = "Waiting";
      statusEl.classList.add("status-waiting");
    } else {
      statusEl.textContent = "Standing";
    }

    const dots = panelEl.querySelectorAll(".attempts-dots .dot");
    dots.forEach((dot, i) => {
      dot.classList.toggle("used", i < player.wrongCount);
    });

    const parts = panelEl.querySelectorAll(".part");
    parts.forEach((part, i) => {
      part.classList.toggle("shown", player.wrongCount >= PART_THRESHOLDS[i]);
    });

    panelEl.querySelectorAll(".letter-btn").forEach((btn) => {
      const letter = btn.dataset.letter;
      const guessed = guessedLetters.has(letter);
      const claimedPending = claimedThisPass.has(letter) && !guessed;
      btn.disabled = guessed || claimedPending || player.out || !isActiveIdx(idx);
      btn.classList.toggle("correct", guessed && currentEntry.word.includes(letter));
      btn.classList.toggle("wrong", guessed && !currentEntry.word.includes(letter));
    });
  });
}

function renderScoreboard() {
  const scoresEl = document.getElementById("scores");
  scoresEl.innerHTML = "";
  players.forEach((p) => {
    const item = document.createElement("div");
    item.className = p.out ? "score-item eliminated" : "score-item";
    const remaining = MAX_WRONG - p.wrongCount;
    item.innerHTML = p.out
      ? `${p.name}<span class="pts">OUT</span>`
      : `${p.name}<span class="pts">${remaining}</span>`;
    scoresEl.appendChild(item);
  });
}
