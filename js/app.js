import { cloneBoard, generateRandomBoard, renderBoardGrid } from "./board.js";
import { WordDictionary } from "./dictionary.js";
import { WordHuntGame } from "./game.js";
import { generateValidBoard, validateBoard } from "./generator.js";
import { solveBoard } from "./solver.js";

document.addEventListener("DOMContentLoaded", async () => {
  const dictionary = new WordDictionary();

  // Views
  const views = {
    home: document.getElementById("view-home"),
    play: document.getElementById("view-play"),
    solver: document.getElementById("view-solver"),
    generator: document.getElementById("view-generator"),
    "rules-stats": document.getElementById("view-rules-stats"),
  };

  // Error banner
  const dictErrorBanner = document.getElementById("dictErrorBanner");

  // Play elements
  const playGrid = document.getElementById("playGrid");
  const currentWordDisplay = document.getElementById("currentWordDisplay");
  const gameFeedback = document.getElementById("gameFeedback");
  const foundWordsList = document.getElementById("foundWordsList");
  const targetWordsList = document.getElementById("targetWordsList");
  const endSummaryCard = document.getElementById("endSummaryCard");
  const summaryFoundCount = document.getElementById("summaryFoundCount");
  const summaryMissedCount = document.getElementById("summaryMissedCount");
  const summaryScoreRatio = document.getElementById("summaryScoreRatio");
  const missedWordsList = document.getElementById("missedWordsList");
  const revealMissedBtn = document.getElementById("revealMissedBtn");
  const summaryNewGameBtn = document.getElementById("summaryNewGameBtn");
  const gameTimer = document.getElementById("gameTimer");
  const submitWordBtn = document.getElementById("submitWordBtn");
  const clearWordBtn = document.getElementById("clearWordBtn");
  const newGameBtn = document.getElementById("newGameBtn");

  // Solver elements
  const solverGrid = document.getElementById("solverGrid");
  const findAllWordsBtn = document.getElementById("findAllWordsBtn");
  const solverTotalWords = document.getElementById("solverTotalWords");
  const solverMaxScore = document.getElementById("solverMaxScore");
  const solverResultsList = document.getElementById("solverResultsList");

  // Generator elements
  const generatorGrid = document.getElementById("generatorGrid");
  const minWordsInput = document.getElementById("minWordsInput");
  const generateBoardBtn = document.getElementById("generateBoardBtn");
  const validateBoardBtn = document.getElementById("validateBoardBtn");
  const playGeneratedBtn = document.getElementById("playGeneratedBtn");
  const genAttemptsVal = document.getElementById("genAttemptsVal");
  const genWordsVal = document.getElementById("genWordsVal");
  const genMaxScoreVal = document.getElementById("genMaxScoreVal");
  const genStatusBanner = document.getElementById("genStatusBanner");

  // Modal & Home shortcuts
  const howtoModal = document.getElementById("howtoModal");
  const openHowToBtn = document.getElementById("openHowToBtn");
  const badgeHowToBtn = document.getElementById("badgeHowToBtn");
  const closeHowToBtn = document.getElementById("closeHowToBtn");
  const badgeStatsBtn = document.getElementById("badgeStatsBtn");
  const homeStatsSection = document.getElementById("homeStatsSection");

  // Persistent Game Statistics (localStorage)
  const STATS_STORAGE_KEY = "wordHuntStats_v1";
  const defaultPersistedStats = {
    totalWordsFound: 0,
    currentScore: 0,
    highScore: 0,
    gamesPlayed: 0,
    longestWord: "—",
  };

  const loadPersistedStats = () => {
    try {
      const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
      if (!raw) return { ...defaultPersistedStats };
      const parsed = JSON.parse(raw);
      return {
        totalWordsFound: Number.isFinite(parsed.totalWordsFound) ? parsed.totalWordsFound : 0,
        currentScore: Number.isFinite(parsed.currentScore) ? parsed.currentScore : 0,
        highScore: Number.isFinite(parsed.highScore) ? parsed.highScore : 0,
        gamesPlayed: Number.isFinite(parsed.gamesPlayed) ? parsed.gamesPlayed : 0,
        longestWord: typeof parsed.longestWord === "string" && parsed.longestWord.trim() ? parsed.longestWord : "—",
      };
    } catch {
      return { ...defaultPersistedStats };
    }
  };

  const persistedStats = loadPersistedStats();
  let isInitialSetup = true;
  let activeRoundHadWords = false;
  let roundCounted = false;

  const updatePersistedStatsUI = () => {
    document.querySelectorAll("[data-persist-stat]").forEach((el) => {
      const key = el.dataset.persistStat;
      if (key && persistedStats[key] !== undefined) {
        el.textContent = String(persistedStats[key]);
      }
    });
  };

  const savePersistedStats = () => {
    try {
      window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(persistedStats));
    } catch {
      // Ignore storage quota/privacy mode errors
    }
    updatePersistedStatsUI();
  };

  updatePersistedStatsUI();

  // Sync active-board statistics on Play screen
  const updateAllStatsUI = (stats) => {
    document.querySelectorAll("[data-stat]").forEach((el) => {
      const key = el.dataset.stat;
      if (key && stats[key] !== undefined) {
        el.textContent = String(stats[key]);
      }
    });
  };

  // Initialize Game controller
  const game = new WordHuntGame({
    dictionary,
    gridEl: playGrid,
    currentWordEl: currentWordDisplay,
    feedbackEl: gameFeedback,
    foundListEl: foundWordsList,
    targetListEl: targetWordsList,
    summaryCardEl: endSummaryCard,
    summaryFoundCountEl: summaryFoundCount,
    summaryMissedCountEl: summaryMissedCount,
    summaryScoreRatioEl: summaryScoreRatio,
    missedListEl: missedWordsList,
    revealBtnEl: revealMissedBtn,
    timerEl: gameTimer,
    onStatsChange: updateAllStatsUI,
    onWordFound: (word, _points, activeScore) => {
      activeRoundHadWords = true;
      persistedStats.totalWordsFound += 1;
      persistedStats.currentScore = activeScore;
      if (activeScore > persistedStats.highScore) {
        persistedStats.highScore = activeScore;
      }
      if (persistedStats.longestWord === "—" || word.length > persistedStats.longestWord.length) {
        persistedStats.longestWord = word;
      }
      savePersistedStats();
    },
    onRoundComplete: () => {
      if (!roundCounted) {
        persistedStats.gamesPlayed += 1;
        roundCounted = true;
        savePersistedStats();
      }
    },
    onGameStart: () => {
      if (isInitialSetup) {
        isInitialSetup = false;
        return;
      }
      if (activeRoundHadWords && !roundCounted) {
        persistedStats.gamesPlayed += 1;
      }
      persistedStats.currentScore = 0;
      activeRoundHadWords = false;
      roundCounted = false;
      savePersistedStats();
    },
  });

  // Track board shown in Generator
  let generatedBoard = cloneBoard(game.board);

  // Render Solver results helper
  const renderSolverResults = (result) => {
    if (solverTotalWords) solverTotalWords.textContent = String(result.totalWords);
    if (solverMaxScore) solverMaxScore.textContent = String(result.maxScore);
    if (!solverResultsList) return;

    solverResultsList.innerHTML = "";
    if (result.words.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-words-msg";
      empty.textContent = "No valid dictionary words found on this board.";
      solverResultsList.appendChild(empty);
      return;
    }

    result.words.forEach((item) => {
      const row = document.createElement("div");
      row.className = "solver-word-row";

      const wordSpan = document.createElement("span");
      wordSpan.className = "solver-word-main";
      wordSpan.textContent = item.word;

      const badges = document.createElement("div");
      badges.className = "solver-word-badges";

      const lenBadge = document.createElement("span");
      lenBadge.className = "solver-len-badge";
      lenBadge.textContent = `${item.length} letters`;

      const ptsBadge = document.createElement("span");
      ptsBadge.className = "solver-pts-badge";
      ptsBadge.textContent = `${item.score} pts`;

      badges.append(lenBadge, ptsBadge);
      row.append(wordSpan, badges);
      solverResultsList.appendChild(row);
    });
  };

  const runSolverView = () => {
    renderBoardGrid(solverGrid, game.board, { interactive: false });
    if (!dictionary.loaded) return;
    const result = solveBoard(game.board, dictionary);
    renderSolverResults(result);
  };

  // Navigation handler
  const navigateTo = (targetView) => {
    if (!views[targetView]) return;

    Object.entries(views).forEach(([key, section]) => {
      if (section) section.hidden = key !== targetView;
    });

    if (targetView === "play") {
      game.startTimer();
    } else {
      game.stopTimer();
    }

    if (targetView === "solver") {
      runSolverView();
    }

    if (targetView === "generator") {
      renderBoardGrid(generatorGrid, generatedBoard, { interactive: false });
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Bind all navigation triggers (avoid double-firing when clicking button inside card)
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const target = el.dataset.nav;
      if (target) {
        // Highlight mode card on home if applicable
        if (el.dataset.mode) {
          document.querySelectorAll(".mode-card").forEach((card) => {
            card.classList.toggle("is-selected", card.dataset.mode === el.dataset.mode);
          });
        }
        navigateTo(target);
      }
    });
  });

  // Play Game buttons
  submitWordBtn?.addEventListener("click", () => {
    game.submitCurrentWord();
  });

  clearWordBtn?.addEventListener("click", () => {
    game.clearSelection();
  });

  newGameBtn?.addEventListener("click", () => {
    game.startNewGame();
  });

  summaryNewGameBtn?.addEventListener("click", () => {
    game.startNewGame();
  });

  revealMissedBtn?.addEventListener("click", () => {
    game.revealMissedWords();
  });

  // Word Solver button
  findAllWordsBtn?.addEventListener("click", () => {
    if (!dictionary.loaded) return;
    runSolverView();
  });

  // Board Generator buttons
  const updateGeneratorUI = (board, attempts, solverResult, message, type) => {
    generatedBoard = cloneBoard(board);
    renderBoardGrid(generatorGrid, generatedBoard, { interactive: false });
    if (genAttemptsVal) genAttemptsVal.textContent = String(attempts);
    if (genWordsVal) genWordsVal.textContent = String(solverResult.totalWords);
    if (genMaxScoreVal) genMaxScoreVal.textContent = String(solverResult.maxScore);
    if (genStatusBanner) {
      genStatusBanner.textContent = message;
      genStatusBanner.className = `feedback-banner feedback-${type}`;
    }
  };

  generateBoardBtn?.addEventListener("click", () => {
    if (!dictionary.loaded) return;
    const minWords = Number(minWordsInput?.value || 10);
    const res = generateValidBoard(dictionary, minWords, 200);

    if (res.success) {
      updateGeneratorUI(
        res.board,
        res.attempts,
        res.solverResult,
        `Accepted! Found a board with ${res.solverResult.totalWords} words in ${res.attempts} attempt(s).`,
        "valid"
      );
    } else {
      updateGeneratorUI(
        res.board,
        res.attempts,
        res.solverResult,
        `Reached max ${res.attempts} attempts. Best board found has ${res.solverResult.totalWords} words.`,
        "duplicate"
      );
    }
  });

  validateBoardBtn?.addEventListener("click", () => {
    if (!dictionary.loaded) return;
    const minWords = Number(minWordsInput?.value || 10);
    const check = validateBoard(generatedBoard, dictionary, minWords);

    if (check.valid) {
      updateGeneratorUI(
        generatedBoard,
        genAttemptsVal?.textContent || "1",
        check.solverResult,
        `Board VALID: ${check.solverResult.totalWords} words (>= ${check.minWords} required).`,
        "valid"
      );
    } else {
      updateGeneratorUI(
        generatedBoard,
        genAttemptsVal?.textContent || "1",
        check.solverResult,
        `Board REJECTED: ${check.solverResult.totalWords} words (< ${check.minWords} required).`,
        "invalid"
      );
    }
  });

  playGeneratedBtn?.addEventListener("click", () => {
    game.startNewGame(generatedBoard);
    navigateTo("play");
  });

  // How To Play Modal
  const openModal = () => {
    if (howtoModal) howtoModal.hidden = false;
  };
  const closeModal = () => {
    if (howtoModal) howtoModal.hidden = true;
  };

  openHowToBtn?.addEventListener("click", openModal);
  badgeHowToBtn?.addEventListener("click", openModal);
  closeHowToBtn?.addEventListener("click", closeModal);
  howtoModal?.addEventListener("click", (event) => {
    if (event.target === howtoModal) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && howtoModal && !howtoModal.hidden) {
      closeModal();
    }
  });

  badgeStatsBtn?.addEventListener("click", () => {
    homeStatsSection?.scrollIntoView({ behavior: "smooth" });
  });

  // Load dictionary and initialize initial board
  const dictResult = await dictionary.load("data/words.json");
  if (!dictResult.loaded) {
    if (dictErrorBanner) {
      dictErrorBanner.textContent = `Dictionary Error: ${dictResult.error}`;
      dictErrorBanner.hidden = false;
    }
    return;
  }

  // Generate an initial playable board with at least 10 valid words
  const initialGen = generateValidBoard(dictionary, 10, 100);
  generatedBoard = cloneBoard(initialGen.board);
  game.startNewGame(initialGen.board);
  game.stopTimer(); // Pause timer until user enters Play Game
  game.refreshDictionaryStats();
  renderBoardGrid(solverGrid, game.board, { interactive: false });
  renderBoardGrid(generatorGrid, generatedBoard, { interactive: false });
});
