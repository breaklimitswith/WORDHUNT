import {
  cloneBoard,
  generateRandomBoard,
  isAdjacent,
  renderBoardGrid,
  scoreWord,
} from "./board.js";
import { solveBoard } from "./solver.js";

const DEFAULT_DURATION_SECONDS = 120;

/**
 * Manages Play Game state, mouse/touch tile selection, timer, and word submission.
 */
export class WordHuntGame {
  /**
   * @param {{
   *   dictionary: import("./dictionary.js").WordDictionary,
   *   gridEl: HTMLElement,
   *   currentWordEl: HTMLElement,
   *   feedbackEl: HTMLElement,
   *   foundListEl: HTMLElement,
   *   timerEl: HTMLElement,
   *   onStatsChange: (stats: any) => void
   * }} config
   */
  constructor(config) {
    this.dictionary = config.dictionary;
    this.gridEl = config.gridEl;
    this.currentWordEl = config.currentWordEl;
    this.feedbackEl = config.feedbackEl;
    this.foundListEl = config.foundListEl;
    this.timerEl = config.timerEl;
    this.onStatsChange = config.onStatsChange;
    this.onWordFound = config.onWordFound;
    this.onRoundComplete = config.onRoundComplete;
    this.onGameStart = config.onGameStart;

    this.board = generateRandomBoard();
    this.selectedPath = [];
    this.foundWords = new Map(); // word -> score
    this.score = 0;
    this.totalPossibleWords = 0;
    this.maxPossibleScore = 0;

    this.timeLeft = DEFAULT_DURATION_SECONDS;
    this.timerId = null;
    this.isGameOver = false;
    this.isPointerDragging = false;
    this.dragMoved = false;

    this._bindGridEvents();
  }

  /**
   * Starts a new game on either a provided board or a freshly generated one.
   * @param {string[][] | null} customBoard
   */
  startNewGame(customBoard = null) {
    this.stopTimer();
    this.board = customBoard ? cloneBoard(customBoard) : generateRandomBoard();
    this.selectedPath = [];
    this.foundWords.clear();
    this.score = 0;
    this.timeLeft = DEFAULT_DURATION_SECONDS;
    this.isGameOver = false;

    this._recalculateBoardTotals();
    renderBoardGrid(this.gridEl, this.board, { interactive: true });
    this._syncSelectionUI();
    this._renderFoundWords();
    this._setFeedback("Select adjacent letters to form a word.", "neutral");
    this._updateTimerUI();
    this._emitStats();
    if (typeof this.onGameStart === "function") {
      this.onGameStart();
    }
    this.startTimer();
  }

  /**
   * Recalculates total possible words & max score when dictionary finishes loading.
   */
  refreshDictionaryStats() {
    this._recalculateBoardTotals();
    this._emitStats();
  }

  _recalculateBoardTotals() {
    if (!this.dictionary || !this.dictionary.loaded) {
      this.totalPossibleWords = 0;
      this.maxPossibleScore = 0;
      return;
    }
    const solved = solveBoard(this.board, this.dictionary);
    this.totalPossibleWords = solved.totalWords;
    this.maxPossibleScore = solved.maxScore;
  }

  startTimer() {
    if (this.timerId !== null || this.isGameOver) return;
    this.timerId = window.setInterval(() => {
      if (this.timeLeft > 0) {
        this.timeLeft -= 1;
        this._updateTimerUI();
      }
      if (this.timeLeft <= 0) {
        this.isGameOver = true;
        this.stopTimer();
        this.clearSelection();
        this._setFeedback("Time's up! Click NEW GAME to play again.", "info");
        if (typeof this.onRoundComplete === "function") {
          this.onRoundComplete(this.score);
        }
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  _updateTimerUI() {
    if (!this.timerEl) return;
    const mins = Math.floor(this.timeLeft / 60);
    const secs = this.timeLeft % 60;
    this.timerEl.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    this.timerEl.classList.toggle("is-low-time", this.timeLeft <= 15 && this.timeLeft > 0);
  }

  _bindGridEvents() {
    if (!this.gridEl) return;

    // Pointer down: begin drag or handle click-to-build
    this.gridEl.addEventListener("pointerdown", (event) => {
      if (this.isGameOver) return;
      const tile = event.target.closest(".grid-tile");
      if (!tile) return;

      event.preventDefault();
      this.isPointerDragging = true;
      this.dragMoved = false;

      const cell = this._cellFromTile(tile);
      const existingIndex = this._findIndexInPath(cell);

      // If clicking the last tile in click-mode, allow deselecting it
      if (existingIndex === this.selectedPath.length - 1 && this.selectedPath.length > 0) {
        this.selectedPath.pop();
        this._syncSelectionUI();
        return;
      }

      if (this.selectedPath.length === 0) {
        this.selectedPath.push(cell);
        this._syncSelectionUI();
      } else {
        const last = this.selectedPath[this.selectedPath.length - 1];
        if (existingIndex === -1 && isAdjacent(last, cell)) {
          this.selectedPath.push(cell);
          this._syncSelectionUI();
        } else if (existingIndex === -1) {
          // Non-adjacent tap starts a fresh selection from the tapped tile
          this.selectedPath = [cell];
          this._syncSelectionUI();
        }
      }
    });

    // Pointer move: support smooth mouse drag and mobile touch swipe
    window.addEventListener("pointermove", (event) => {
      if (!this.isPointerDragging || this.isGameOver) return;
      const el = document.elementFromPoint(event.clientX, event.clientY);
      const tile = el ? el.closest(".grid-tile") : null;
      if (!tile || !this.gridEl.contains(tile)) return;

      const cell = this._cellFromTile(tile);
      const existingIndex = this._findIndexInPath(cell);
      const last = this.selectedPath[this.selectedPath.length - 1];

      if (!last) return;
      if (cell.row === last.row && cell.col === last.col) return;

      this.dragMoved = true;

      // Allow backtracking one step while dragging
      if (
        this.selectedPath.length >= 2 &&
        existingIndex === this.selectedPath.length - 2
      ) {
        this.selectedPath.pop();
        this._syncSelectionUI();
        return;
      }

      // Append only if not already in path (no tile reuse) and adjacent
      if (existingIndex === -1 && isAdjacent(last, cell)) {
        this.selectedPath.push(cell);
        this._syncSelectionUI();
      }
    });

    window.addEventListener("pointerup", () => {
      this.isPointerDragging = false;
      this.dragMoved = false;
    });

    window.addEventListener("pointercancel", () => {
      this.isPointerDragging = false;
      this.dragMoved = false;
    });
  }

  _cellFromTile(tile) {
    return {
      row: Number(tile.dataset.row),
      col: Number(tile.dataset.col),
      letter: tile.dataset.letter || "",
    };
  }

  _findIndexInPath(cell) {
    return this.selectedPath.findIndex(
      (item) => item.row === cell.row && item.col === cell.col
    );
  }

  getCurrentWord() {
    return this.selectedPath.map((item) => item.letter).join("");
  }

  clearSelection() {
    this.selectedPath = [];
    this._syncSelectionUI();
  }

  _syncSelectionUI() {
    if (this.currentWordEl) {
      const word = this.getCurrentWord();
      this.currentWordEl.textContent = word || "—";
      this.currentWordEl.classList.toggle("has-word", word.length > 0);
    }

    if (!this.gridEl) return;
    const tiles = this.gridEl.querySelectorAll(".grid-tile");
    tiles.forEach((tile) => {
      const r = Number(tile.dataset.row);
      const c = Number(tile.dataset.col);
      const pathIdx = this.selectedPath.findIndex((p) => p.row === r && p.col === c);
      tile.classList.toggle("is-selected", pathIdx !== -1);
      tile.classList.toggle(
        "is-last",
        pathIdx !== -1 && pathIdx === this.selectedPath.length - 1
      );
      if (pathIdx !== -1) {
        tile.dataset.step = String(pathIdx + 1);
      } else {
        delete tile.dataset.step;
      }
    });
  }

  /**
   * Validates and submits the currently selected word.
   */
  submitCurrentWord() {
    if (this.isGameOver) {
      this._setFeedback("Game over! Start a New Game to continue.", "info");
      return { status: "gameover" };
    }

    if (!this.dictionary || !this.dictionary.loaded) {
      this._setFeedback("Dictionary is not loaded yet.", "invalid");
      return { status: "error" };
    }

    const word = this.getCurrentWord();
    if (word.length < 3) {
      this._setFeedback("Too short! Words must be at least 3 letters.", "invalid");
      this.clearSelection();
      return { status: "invalid" };
    }

    if (this.foundWords.has(word)) {
      this._setFeedback(`Duplicate word: "${word}" was already found!`, "duplicate");
      this.clearSelection();
      return { status: "duplicate" };
    }

    if (!this.dictionary.isValidWord(word)) {
      this._setFeedback(`Invalid word: "${word}" is not in the dictionary.`, "invalid");
      this.clearSelection();
      return { status: "invalid" };
    }

    const points = scoreWord(word);
    this.foundWords.set(word, points);
    this.score += points;

    this._setFeedback(`Nice! "${word}" (+${points} pts)`, "valid");
    this.clearSelection();
    this._renderFoundWords();
    this._emitStats();
    if (typeof this.onWordFound === "function") {
      this.onWordFound(word, points, this.score);
    }

    return { status: "valid", word, points };
  }

  _renderFoundWords() {
    if (!this.foundListEl) return;
    this.foundListEl.innerHTML = "";

    if (this.foundWords.size === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-words-msg";
      empty.textContent = "No words found yet. Trace adjacent tiles!";
      this.foundListEl.appendChild(empty);
      return;
    }

    // Show newest found words first
    const entries = Array.from(this.foundWords.entries()).reverse();
    entries.forEach(([word, pts]) => {
      const chip = document.createElement("div");
      chip.className = "found-word-chip";

      const textSpan = document.createElement("span");
      textSpan.className = "found-word-text";
      textSpan.textContent = word;

      const ptsSpan = document.createElement("span");
      ptsSpan.className = "found-word-pts";
      ptsSpan.textContent = `+${pts}`;

      chip.append(textSpan, ptsSpan);
      this.foundListEl.appendChild(chip);
    });
  }

  _setFeedback(message, type = "neutral") {
    if (!this.feedbackEl) return;
    this.feedbackEl.textContent = message;
    this.feedbackEl.className = `feedback-banner feedback-${type}`;
  }

  _emitStats() {
    if (typeof this.onStatsChange === "function") {
      this.onStatsChange(this.getStats());
    }
  }

  getStats() {
    return {
      wordsFound: this.foundWords.size,
      currentScore: this.score,
      boardSize: "4 × 4",
      totalPossibleWords: this.totalPossibleWords,
      maxPossibleScore: this.maxPossibleScore,
    };
  }
}
