/**
 * 4x4 Board utilities, Boggle-style letter generation, scoring, and grid rendering.
 */

export const BOARD_SIZE = 4;

// Standard 8-directional neighbor offsets (horizontal, vertical, diagonal)
export const DIRECTIONS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

// Balanced 16-die distribution for playable 4x4 Word Hunt boards
const BOGGLE_DICE = [
  "AAEEGN", "ABBJOO", "ACHOPS", "AFFKPS",
  "AOOTTW", "CIMOTU", "DEILRX", "DELRVY",
  "DISTTY", "EEGHNW", "EEINSU", "EHRTVW",
  "EIOSST", "ELRTTY", "HIMNQU", "HLNNRZ",
];

/**
 * Generates a random 4x4 matrix of uppercase letters using shuffled dice.
 * @param {number} size
 * @returns {string[][]}
 */
export function generateRandomBoard(size = BOARD_SIZE) {
  const dicePool = [...BOGGLE_DICE];
  for (let i = dicePool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [dicePool[i], dicePool[j]] = [dicePool[j], dicePool[i]];
  }

  const board = [];
  let idx = 0;
  for (let r = 0; r < size; r++) {
    const row = [];
    for (let c = 0; c < size; c++) {
      const die = dicePool[idx % dicePool.length];
      const letter = die[Math.floor(Math.random() * die.length)];
      row.push(letter);
      idx++;
    }
    board.push(row);
  }
  return board;
}

/**
 * Creates a deep copy of a 2D board array.
 * @param {string[][]} board
 * @returns {string[][]}
 */
export function cloneBoard(board) {
  return board.map((row) => [...row]);
}

/**
 * Checks whether two distinct cells are adjacent (horizontally, vertically, or diagonally).
 */
export function isAdjacent(cellA, cellB) {
  const dr = Math.abs(cellA.row - cellB.row);
  const dc = Math.abs(cellA.col - cellB.col);
  return dr <= 1 && dc <= 1 && !(dr === 0 && dc === 0);
}

/**
 * Scores a word according to its length (3 letters = 3 pts, 4 = 4 pts, etc.).
 * @param {string} word
 * @returns {number}
 */
export function scoreWord(word) {
  if (typeof word !== "string" || word.length < 3) return 0;
  return word.length;
}

/**
 * Renders a 4x4 board into a target container element.
 * @param {HTMLElement} container
 * @param {string[][]} board
 * @param {{ interactive?: boolean }} options
 */
export function renderBoardGrid(container, board, { interactive = false } = {}) {
  if (!container || !Array.isArray(board)) return;
  container.innerHTML = "";

  board.forEach((row, r) => {
    row.forEach((letter, c) => {
      const tile = document.createElement(interactive ? "button" : "div");
      tile.className = interactive ? "grid-tile is-interactive" : "grid-tile";
      tile.textContent = letter;
      tile.dataset.row = String(r);
      tile.dataset.col = String(c);
      tile.dataset.letter = letter;
      if (interactive) {
        tile.type = "button";
        tile.setAttribute("aria-label", `Letter ${letter} at row ${r + 1} column ${c + 1}`);
      }
      container.appendChild(tile);
    });
  });
}
