import { generateRandomBoard } from "./board.js";
import { solveBoard } from "./solver.js";

/**
 * Generates random 4x4 boards and solves each one until a board meets
 * the minimum required valid word count, or until maxAttempts is reached.
 *
 * @param {import("./dictionary.js").WordDictionary} dictionary
 * @param {number} minWords
 * @param {number} maxAttempts
 * @returns {{ success: boolean, board: string[][], attempts: number, solverResult: { words: any[], totalWords: number, maxScore: number } }}
 */
export function generateValidBoard(dictionary, minWords = 10, maxAttempts = 200) {
  const safeMin = Math.max(1, Number.isFinite(minWords) ? Math.floor(minWords) : 10);
  const safeMaxAttempts = Math.max(1, Math.min(500, maxAttempts));

  let bestBoard = null;
  let bestResult = { words: [], totalWords: -1, maxScore: 0 };

  for (let attempt = 1; attempt <= safeMaxAttempts; attempt++) {
    const candidate = generateRandomBoard();
    const solverResult = solveBoard(candidate, dictionary);

    if (solverResult.totalWords > bestResult.totalWords) {
      bestBoard = candidate;
      bestResult = solverResult;
    }

    if (solverResult.totalWords >= safeMin) {
      return {
        success: true,
        board: candidate,
        attempts: attempt,
        solverResult,
      };
    }
  }

  return {
    success: false,
    board: bestBoard || generateRandomBoard(),
    attempts: safeMaxAttempts,
    solverResult: bestResult.totalWords >= 0 ? bestResult : { words: [], totalWords: 0, maxScore: 0 },
  };
}

/**
 * Validates an existing board against a minimum word count using the solver.
 *
 * @param {string[][]} board
 * @param {import("./dictionary.js").WordDictionary} dictionary
 * @param {number} minWords
 */
export function validateBoard(board, dictionary, minWords = 10) {
  const safeMin = Math.max(1, Number.isFinite(minWords) ? Math.floor(minWords) : 10);
  const solverResult = solveBoard(board, dictionary);
  return {
    valid: solverResult.totalWords >= safeMin,
    minWords: safeMin,
    solverResult,
  };
}
