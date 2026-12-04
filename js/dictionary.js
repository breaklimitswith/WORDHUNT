/**
 * Dictionary loader and O(1) lookup/prefix index for Word Hunt.
 */
export class WordDictionary {
  constructor() {
    this.wordsSet = new Set();
    this.prefixSet = new Set();
    this.loaded = false;
    this.error = null;
  }

  /**
   * Loads words from a local JSON file, normalizes to uppercase,
   * removes duplicates, and filters invalid entries.
   * @param {string} url
   * @returns {Promise<{ loaded: boolean, count: number, error: string|null }>}
   */
  async load(url = "data/words.json") {
    this.wordsSet.clear();
    this.prefixSet.clear();
    this.loaded = false;
    this.error = null;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to load dictionary (HTTP ${response.status})`);
      }

      const rawList = await response.json();
      if (!Array.isArray(rawList)) {
        throw new Error("Dictionary JSON must be an array of words.");
      }

      for (const entry of rawList) {
        if (typeof entry !== "string") continue;
        const normalized = entry.trim().toUpperCase();
        // Accept only alphabetic words of length >= 3
        if (!/^[A-Z]{3,}$/.test(normalized)) continue;

        if (!this.wordsSet.has(normalized)) {
          this.wordsSet.add(normalized);
          for (let i = 1; i <= normalized.length; i++) {
            this.prefixSet.add(normalized.slice(0, i));
          }
        }
      }

      if (this.wordsSet.size === 0) {
        throw new Error("Dictionary contains no valid words.");
      }

      this.loaded = true;
      return { loaded: true, count: this.wordsSet.size, error: null };
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Unknown dictionary error";
      return { loaded: false, count: 0, error: this.error };
    }
  }

  isValidWord(word) {
    if (typeof word !== "string") return false;
    return this.wordsSet.has(word.trim().toUpperCase());
  }

  hasPrefix(prefix) {
    if (typeof prefix !== "string") return false;
    return this.prefixSet.has(prefix.trim().toUpperCase());
  }

  get size() {
    return this.wordsSet.size;
  }
}
