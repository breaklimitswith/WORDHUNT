import { BOARD_SIZE, DIRECTIONS, scoreWord } from "./board.js";

/**
 * Recursive backtracking DFS solver that finds all valid dictionary words
 * on a 4x4 board across all 8 neighboring directions without reusing cells.
 *
 * @param {string[][]} board
 * @param {import("./dictionary.js").WordDictionary} dictionary
 * @returns {{ words: Array<{ word: string, length: number, score: number }>, totalWords: number, maxScore: number }}
 */
export function solveBoard(board, dictionary) {
  if (!Array.isArray(board) || board.length === 0 || !dictionary || !dictionary.loaded) {
    return { words: [], totalWords: 0, maxScore: 0 };
  }

  const rows = board.length;
  const cols = board[0].length || BOARD_SIZE;
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const foundMap = new Map();

  const dfs = (r, c, currentWord, currentPath) => {
    const nextWord = currentWord + board[r][c];

    // Prune branches that cannot form any dictionary word
    if (!dictionary.hasPrefix(nextWord)) {
      return;
    }

    visited[r][c] = true;
    currentPath.push({ row: r, col: c });

    if (nextWord.length >= 3 && dictionary.isValidWord(nextWord)) {
      if (!foundMap.has(nextWord)) {
        foundMap.set(nextWord, {
          word: nextWord,
          length: nextWord.length,
          score: scoreWord(nextWord),
          path: currentPath.map((cell) => ({ ...cell })),
        });
      }
    }

    for (const [dr, dc] of DIRECTIONS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc]) {
        dfs(nr, nc, nextWord, currentPath);
      }
    }

    // Backtrack
    currentPath.pop();
    visited[r][c] = false;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dfs(r, c, "", []);
    }
  }

  const words = Array.from(foundMap.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.word.localeCompare(b.word);
  });

  const maxScore = words.reduce((sum, item) => sum + item.score, 0);

  return {
    words,
    totalWords: words.length,
    maxScore,
  };
}
