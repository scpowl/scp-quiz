(() => {
  'use strict';

  // =========================================================================
  // TRUMP CASINO QUIZ — PLAY ENGINE (PC 16:9 & MOBILE 9:16)
  // - Strict visual adherence to attached images
  // - 0.500s physical playing-card flip before typewriter reveal
  // - Transplanted ink-brush cut-in & FINISH! casino gold cut-in
  // - IME-safe input validation, scroll containment, mobile visualViewport sync
  // =========================================================================

  // External question bank loaded from data/minhaya-questions.js (not embedded in HTML)
  function getQuestionBank() {
    if (Array.isArray(window.MINHAYA_QUESTIONS) && window.MINHAYA_QUESTIONS.length > 0) {
      return window.MINHAYA_QUESTIONS;
    }
    return [];
  }

  const MAX_HEARTS = 3;
  const SETTINGS_STORAGE_KEY = 'scp_quiz_settings_v1';
  const MSG_ORIGIN = (window.location.origin && window.location.origin !== 'null')
    ? window.location.origin
    : '*';

  function isTrustedMessageOrigin(origin) {
    if (window.location.origin && window.location.origin !== 'null') {
      return origin === window.location.origin;
    }
    return origin === 'null';
  }

  function loadGameSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            soundEnabled: parsed.soundEnabled !== false,
            calmPlayMusic: Boolean(parsed.calmPlayMusic),
            oneCharHint: Boolean(parsed.oneCharHint),
            hardcore: Boolean(parsed.hardcore),
          };
        }
      }
    } catch (_) {
      // file:// or restricted storage fallback
    }
    return { soundEnabled: true, calmPlayMusic: false, oneCharHint: false, hardcore: false };
  }

  // Typewriter reveal timing (synced with play-common.css .tw-char)
  const TYPEWRITER_STAGGER_MS = 52;
  const TYPEWRITER_CHAR_ANIM_MS = 85;

  // Display numeric answers as natural numbers (e.g. "4.0" -> "4"),
  // while keeping raw decimal values intact for internal answer matching.
  function formatDisplayAnswer(answerStr) {
    const raw = String(answerStr == null ? '' : answerStr).trim();
    if (/^\d+\.\d+$/.test(raw)) {
      const num = Number(raw);
      if (Number.isFinite(num)) {
        return String(Math.round(num));
      }
    }
    return raw;
  }

  // Per-question automatic time limit: 5 seconds per answer character, minimum 30 seconds
  function getQuestionTimeLimit(question) {
    const len = Array.from(formatDisplayAnswer(question && question.answer)).length;
    return Math.max(30, Math.max(1, len) * 5);
  }

  // Exact typewriter display duration for a question's full text (ms)
  function getQuestionReadDurationMs(question) {
    const len = Array.from(String((question && question.question) || '')).length;
    if (len <= 0) return 0;
    return (len - 1) * TYPEWRITER_STAGGER_MS + TYPEWRITER_CHAR_ANIM_MS;
  }

  const STAGE5_PASS_LIMIT = 3;
  const JOKER_STAGE_ID = 4;

  const STAGE4_ALL_DIFF_WEIGHTS = Object.freeze({
    '低': 0.20,
    '中': 0.40,
    '難': 0.25,
    '激難': 0.15,
  });

  // Dynamic Endless Mode (Stage 4) difficulty progression:
  // - Q1..Q5:   100% 低
  // - Q6..Q10:  50% 低 / 50% 中
  // - Q11..Q25: Logarithmic curve from (70/20/9/1%) at Q11 to (10/45/40/5%) at Q25
  // - Q26+:     20% 低 / 40% 中 / 25% 難 / 15% 激難
  //             (if 低 appeared >=2 times consecutively, override strictly to 50% 難 / 50% 激難!)
  const ENDLESS_RAMP_START = Object.freeze({ '低': 0.70, '中': 0.20, '難': 0.09, '激難': 0.01 });
  const ENDLESS_RAMP_END   = Object.freeze({ '低': 0.10, '中': 0.45, '難': 0.40, '激難': 0.05 });
  const ENDLESS_STREAK_OVERRIDE = Object.freeze({ '難': 0.50, '激難': 0.50 });

  function getEndlessDifficultyWeights(qNum, consecutiveLowCount = 0) {
    const n = Math.max(1, Math.floor(Number(qNum) || 1));
    if (n <= 5) {
      return { '低': 1.0 };
    }
    if (n <= 10) {
      return { '低': 0.50, '中': 0.50 };
    }
    if (n <= 25) {
      // Logarithmic growth curve: t = ln(1 + (n - 11)) / ln(1 + 14) = ln(n - 10) / ln(15)
      const t = Math.log(n - 10) / Math.log(15);
      return {
        '低': ENDLESS_RAMP_START['低'] + (ENDLESS_RAMP_END['低'] - ENDLESS_RAMP_START['低']) * t,
        '中': ENDLESS_RAMP_START['中'] + (ENDLESS_RAMP_END['中'] - ENDLESS_RAMP_START['中']) * t,
        '難': ENDLESS_RAMP_START['難'] + (ENDLESS_RAMP_END['難'] - ENDLESS_RAMP_START['難']) * t,
        '激難': ENDLESS_RAMP_START['激難'] + (ENDLESS_RAMP_END['激難'] - ENDLESS_RAMP_START['激難']) * t,
      };
    }
    if (consecutiveLowCount >= 2) {
      return ENDLESS_STREAK_OVERRIDE;
    }
    return STAGE4_ALL_DIFF_WEIGHTS;
  }

  const STAGES = [
    { id: 1, label: 'STAGE 1', name: 'ジャック・カルテット', targetCorrect: 5,  questionCount: 5,  difficulties: ['低'], difficultyWeights: null },
    { id: 2, label: 'STAGE 2', name: 'クイーン・ティータイム', targetCorrect: 5,  questionCount: 5,  difficulties: ['低', '中'], difficultyWeights: { '低': 0.50, '中': 0.50 } },
    { id: 3, label: 'STAGE 3', name: 'ロイヤル・フラッシュ', targetCorrect: 5,  questionCount: 5,  difficulties: ['中', '難', '激難'], difficultyWeights: { '中': 0.50, '難': 0.30, '激難': 0.20 } },
    { id: 4, label: 'STAGE 4', name: 'オール・イン: ジョーカー', targetCorrect: null, questionCount: 20, difficulties: null, difficultyWeights: STAGE4_ALL_DIFF_WEIGHTS },
  ];

  const LOUNGE_DIFF_FILTERS = {
    easy: ['低'],
    normal: ['低', '中'],
    hard: ['難', '激難'],
    all: null,
  };

  const LOUNGE_DIFF_WEIGHTS = {
    easy: null,
    normal: null,
    hard: null,
    all: STAGE4_ALL_DIFF_WEIGHTS,
  };

  function getFilteredQuestions(allowedDifficulties) {
    const bank = getQuestionBank();
    if (!Array.isArray(allowedDifficulties) || allowedDifficulties.length === 0) {
      return bank;
    }
    const allowedSet = new Set(allowedDifficulties);
    const filtered = bank.filter((item) => allowedSet.has(item.difficulty));
    return filtered.length > 0 ? filtered : bank;
  }

  function getStageMeta(stageId) {
    const id = Math.max(1, Math.min(STAGES.length, Number(stageId) || 1));
    return STAGES[id - 1];
  }

  const LOUNGE_DIFF_LABELS = {
    easy: 'EASY',
    normal: 'NORMAL',
    hard: 'HARD',
    all: 'ALL',
  };

  function normalizeLoungeConfig(cfg = {}) {
    const rawDiff = String(cfg.difficulty || 'easy').toLowerCase();
    const difficulty = LOUNGE_DIFF_LABELS[rawDiff] ? rawDiff : 'easy';
    const difficultyLabel = String(cfg.difficultyLabel || LOUNGE_DIFF_LABELS[difficulty]).toUpperCase();
    const parsedCount = Number(cfg.questionCount);
    const questionCount = [5, 10, 15, 20].includes(parsedCount)
      ? parsedCount
      : Math.max(1, Math.min(20, Number.isFinite(parsedCount) ? Math.round(parsedCount) : 10));
    return { difficulty, difficultyLabel, questionCount };
  }

  const BEST_RECORDS_STORAGE_KEY = 'scp_quiz_best_records_v1';
  const STAGE5_UNLOCK_KEY = 'scp_quiz_stage5_unlocked_v1';
  const PROGRESS_STORAGE_KEY = 'scp_quiz_progress_v1';
  const STATS_STORAGE_KEY = 'scp_quiz_stats_v1';
  const HISTORY_STORAGE_KEY = 'scp_quiz_history_v1';
  let memoryBestRecords = {};

  function isStage5Unlocked() {
    try {
      return window.localStorage.getItem(STAGE5_UNLOCK_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setStage5Unlocked(unlocked) {
    try {
      if (unlocked) window.localStorage.setItem(STAGE5_UNLOCK_KEY, '1');
      else window.localStorage.removeItem(STAGE5_UNLOCK_KEY);
    } catch (_) {}
  }

  function loadMaxUnlockedStage() {
    let maxStage = 1;
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.maxUnlockedStage === 'number') {
          maxStage = Math.max(1, Math.min(STAGES.length, Math.floor(parsed.maxUnlockedStage)));
        }
      }
    } catch (_) {}
    if (isStage5Unlocked()) maxStage = Math.max(maxStage, JOKER_STAGE_ID);
    return maxStage;
  }

  function saveMaxUnlockedStage(stageNum) {
    const clamped = Math.max(1, Math.min(STAGES.length, Math.floor(Number(stageNum) || 1)));
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ maxUnlockedStage: clamped }));
    } catch (_) {}
    return clamped;
  }

  function isStageUnlocked(stageId) {
    const id = Math.floor(Number(stageId) || 1);
    if (id <= 1) return true;
    if (id >= JOKER_STAGE_ID) return isStage5Unlocked() && loadMaxUnlockedStage() >= JOKER_STAGE_ID;
    return id <= loadMaxUnlockedStage();
  }

  function formatHistoryTimestamp(dateObj = new Date()) {
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    const h = String(dateObj.getHours()).padStart(2, '0');
    const min = String(dateObj.getMinutes()).padStart(2, '0');
    return `${m}/${d} ${h}:${min}`;
  }

  function persistQuizAnswerRecord({ questionId, question, userAnswer, correctAnswer, isCorrect, isEndless, answeredCount, correctCount }) {
    try {
      // 1. Update cumulative stats
      let stats = { maxStreak: 0, currentStreak: 0, totalAnswers: 0, totalCorrect: 0, maxEndless: 0 };
      const rawStats = window.localStorage.getItem(STATS_STORAGE_KEY);
      if (rawStats) {
        const parsed = JSON.parse(rawStats);
        if (parsed && typeof parsed === 'object') {
          stats = {
            maxStreak: Math.max(0, Number(parsed.maxStreak) || 0),
            currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
            totalAnswers: Math.max(0, Number(parsed.totalAnswers) || 0),
            totalCorrect: Math.max(0, Number(parsed.totalCorrect) || 0),
            maxEndless: Math.max(0, Number(parsed.maxEndless) || 0),
          };
        }
      }
      stats.totalAnswers += 1;
      if (isCorrect) {
        stats.totalCorrect += 1;
        stats.currentStreak += 1;
        if (stats.currentStreak > stats.maxStreak) stats.maxStreak = stats.currentStreak;
      } else {
        stats.currentStreak = 0;
      }
      // Endless mode best record tracks total correct answers (総正解数), NOT total questions asked!
      const endlessCorrect = Math.max(0, Number(correctCount) || 0);
      if (isEndless && isCorrect && endlessCorrect > stats.maxEndless) {
        stats.maxEndless = endlessCorrect;
      }
      window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));

      // 2. Prepend detailed answer history (up to 300 most recent entries)
      let history = [];
      const rawHist = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (rawHist) {
        const parsedH = JSON.parse(rawHist);
        if (Array.isArray(parsedH)) history = parsedH;
      }
      history.unshift({
        qid: questionId ? String(questionId) : '',
        time: formatHistoryTimestamp(),
        ok: Boolean(isCorrect),
        q: String(question || ''),
        you: String(userAnswer || ''),
        ans: formatDisplayAnswer(correctAnswer),
      });
      if (history.length > 300) history.length = 300;
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch (_) {}
  }

  function loadBestRecords() {
    try {
      const raw = window.localStorage.getItem(BEST_RECORDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          memoryBestRecords = parsed;
          return parsed;
        }
      }
    } catch (_) {
      // file:// or restricted storage fallback
    }
    return memoryBestRecords;
  }

  function saveBestRecords(records) {
    memoryBestRecords = records;
    try {
      window.localStorage.setItem(BEST_RECORDS_STORAGE_KEY, JSON.stringify(records));
    } catch (_) {
      // Fallback stays in memoryBestRecords for current session
    }
  }

  function getLoungeRecordKey(difficulty, questionCount) {
    const diff = String(difficulty || 'easy').toLowerCase();
    const count = Math.max(1, Number(questionCount) || 10);
    return `lounge:${diff}:${count}`;
  }

  /**
   * Evaluates and persists per-setting NEW BEST record.
   * For Lounge, each (difficulty, questionCount) pair is tracked independently.
   * Beats previous record if:
   *  - No prior record exists for this key, OR
   *  - Higher correct count, OR
   *  - Equal correct count with better time (lower elapsed seconds in Lounge).
   */
  function evaluateAndSaveBestRecord(recordKey, correctCount, timeMetricSeconds, isLowerTimeBetter = true) {
    const records = loadBestRecords();
    const prev = records[recordKey];
    const c = Number(correctCount) || 0;
    const t = Number(timeMetricSeconds) || 0;
    let isNewBest = false;
    if (!prev) {
      isNewBest = true;
    } else if (c > prev.correct) {
      isNewBest = true;
    } else if (c === prev.correct) {
      isNewBest = isLowerTimeBetter ? (t < prev.time) : (t > prev.time);
    }
    if (isNewBest) {
      records[recordKey] = { correct: c, time: t, updatedAt: Date.now() };
      saveBestRecords(records);
    }
    return isNewBest;
  }

  const $ = (id) => document.getElementById(id);

  // Feature-detect native display transition support for <dialog> exit fallback
  const canTransitionDisplay = (() => {
    const el = document.createElement('div');
    return 'transitionBehavior' in el.style && CSS.supports('transition-behavior', 'allow-discrete');
  })();

  function closeTopLayerDialog(dialog, returnValue = '') {
    if (!dialog || !dialog.open) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (canTransitionDisplay || reduced) {
      dialog.close(returnValue);
      return;
    }
    if (dialog.dataset.closing) return;
    dialog.dataset.closing = '';
    const done = () => {
      delete dialog.dataset.closing;
      if (dialog.open) dialog.close(returnValue);
    };
    dialog.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 260);
  }

  function hasInvalidChars(value) {
    if (!value) return false;
    // Allow Kanji, Kana, Latin, digits, and standard punctuation (reject only control characters)
    return /[\u0000-\u001F\u007F]/.test(value);
  }

  function expandKanaIteration(str) {
    let out = '';
    for (const ch of Array.from(String(str || ''))) {
      if ((ch === 'ゝ' || ch === 'ヽ') && out.length > 0) {
        out += out[out.length - 1];
      } else if ((ch === 'ゞ' || ch === 'ヾ') && out.length > 0) {
        const prev = out[out.length - 1];
        out += String.fromCharCode(prev.charCodeAt(0) + 1);
      } else {
        out += ch;
      }
    }
    return out;
  }

  function foldLatinDiacritics(str) {
    return String(str || '')
      .replace(/[øØ]/g, 'o')
      .replace(/[œŒ]/g, 'oe')
      .replace(/[æÆ]/g, 'ae')
      .replace(/ß/g, 'ss')
      .replace(/[łŁ]/g, 'l')
      .replace(/[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/g, (ch) =>
        ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      );
  }

  const STRIP_PUNCT_RE = /[\s!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~・、。「」『』（）〈〉《》【】〔〕［］！？〜～‐‑–—―“”‘’'"…※☆♡♥♠♦♣♪★™]+/g;

  function normalizeAnswer(str) {
    if (!str) return '';
    let s = String(str).replace(/™/g, '');
    s = expandKanaIteration(s);
    s = foldLatinDiacritics(s);
    s = s.normalize('NFKC');
    s = s.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    s = s.toLowerCase();
    s = s.replace(STRIP_PUNCT_RE, '');
    return s;
  }

  function phoneticNorm(normStr) {
    return String(normStr || '')
      .replace(/ゔぁ/g, 'ば')
      .replace(/ゔぃ/g, 'び')
      .replace(/ゔぇ/g, 'べ')
      .replace(/ゔぉ/g, 'ぼ')
      .replace(/ゔゅ/g, 'びゅ')
      .replace(/ゔ/g, 'ぶ');
  }

  // Per-character reading tables (preserves all existing question-specific readings!)
  const LATIN_CHAR_READINGS = {
    a: ['ええ', 'えい', 'えー'],
    b: ['びー', 'びい', 'びぃ'],
    c: ['しー', 'しぃ', 'しい'],
    d: ['でー', 'でぃー', 'でえ', 'でぇ', 'でぃ', 'でぃい'],
    e: ['いー', 'いい', 'いぃ'],
    f: ['えふ'],
    g: ['じー', 'じぃ', 'じい'],
    h: ['えいち', 'えっち'],
    i: ['あい'],
    j: ['じぇい', 'じぇー', 'じぇえ'],
    k: ['けー', 'けい', 'けえ'],
    l: ['える'],
    m: ['えむ'],
    n: ['えぬ'],
    o: ['おー', 'おお', 'おう', 'おぉ'],
    p: ['ぴー', 'ぴぃ', 'ぴい'],
    q: ['きゅー', 'きゅう'],
    r: ['あーる'],
    s: ['えす'],
    t: ['てぃー', 'てぃい'],
    u: ['ゆー', 'ゆう'],
    v: ['ゔぃー', 'ぶい', 'ぶぃー', 'ゔぃい', 'ぶぃい'],
    w: ['だぶりゅー', 'だぶりゅう', 'だぶる'],
    x: ['えっくす', 'えくす'],
    y: ['わい'],
    z: ['ぜっと', 'じぃー', 'ずぃー', 'ずぃい', 'じぃい'],
  };

  const DIGIT_CHAR_READINGS = {
    '0': ['ぜろ', 'れい', 'まる'],
    '1': ['いち', 'わん'],
    '2': ['に', 'つー', 'とぅー', 'つう', 'とぅう'],
    '3': ['さん', 'すりー', 'すりぃ', 'み'],
    '4': ['よん', 'し', 'ふぉー', 'ふぉう', 'ふぉお'],
    '5': ['ご', 'ごー', 'ごう', 'ふぁいぶ'],
    '6': ['ろく', 'む', 'しっくす'],
    '7': ['なな', 'しち', 'せぶん'],
    '8': ['はち', 'や', 'えいと'],
    '9': ['きゅう', 'きゅー', 'く', 'ないん'],
  };

  const CHAR_READING_MAP = Object.assign({}, LATIN_CHAR_READINGS, DIGIT_CHAR_READINGS);
  const CHAR_READING_MAP_PHON = {};
  Object.keys(CHAR_READING_MAP).forEach((ch) => {
    const raw = CHAR_READING_MAP[ch];
    const seen = new Set();
    const list = [];
    for (let i = 0; i < raw.length; i++) {
      const p = phoneticNorm(raw[i]);
      if (!seen.has(p)) {
        seen.add(p);
        list.push(p);
      }
    }
    CHAR_READING_MAP_PHON[ch] = list;
  });

  const HAS_ALNUM_RE = /[a-z0-9]/;

  function findCharExpandedEndPositions(target, startPos, variant, usePhonetic) {
    const vLen = variant.length;
    const tLen = target.length;
    const charMap = usePhonetic ? CHAR_READING_MAP_PHON : CHAR_READING_MAP;
    let curPositions = new Set([startPos]);

    for (let ci = 0; ci < vLen; ci++) {
      const ch = variant[ci];
      const readings = charMap[ch];
      const nextPositions = new Set();
      curPositions.forEach((p) => {
        if (p < tLen && target[p] === ch) {
          nextPositions.add(p + 1);
        }
        if (readings) {
          for (let ri = 0; ri < readings.length; ri++) {
            const rd = readings[ri];
            if (target.startsWith(rd, p)) {
              nextPositions.add(p + rd.length);
            }
          }
        }
      });
      if (nextPositions.size === 0) return null;
      curPositions = nextPositions;
    }

    return curPositions;
  }

  function compileSlotVariants(slot, usePhonetic) {
    const rawList = typeof slot === 'string'
      ? [slot]
      : (Array.isArray(slot) ? slot : (Array.isArray(slot.v) ? slot.v : [slot.v]));
    const out = [];
    const seen = new Set();
    for (let i = 0; i < rawList.length; i++) {
      let n = normalizeAnswer(rawList[i]);
      if (usePhonetic) n = phoneticNorm(n);
      if (!seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
    return {
      variants: out,
      optional: !Array.isArray(slot) && typeof slot === 'object' && slot !== null && Boolean(slot.o),
    };
  }

  /**
   * Memoized DP word-level matcher: accepts any valid combination of per-word
   * spelling/reading variants (including per-character Latin/digit readings) in O(L * K).
   */
  function matchWordSlots(normInput, slots, usePhonetic = false) {
    if (!normInput || !Array.isArray(slots) || slots.length === 0) return false;
    const target = usePhonetic ? phoneticNorm(normInput) : normInput;
    const len = target.length;
    const n = slots.length;
    const compiled = slots.map((s) => compileSlotVariants(s, usePhonetic));
    const memo = new Map();

    function dp(pos, idx) {
      if (idx === n) return pos === len;
      const key = pos * (n + 1) + idx;
      if (memo.has(key)) return memo.get(key);
      const { variants, optional } = compiled[idx];
      let ok = false;
      if (optional && dp(pos, idx + 1)) {
        ok = true;
      } else {
        for (let i = 0; i < variants.length; i++) {
          const v = variants[i];
          if (v === '') {
            if (dp(pos, idx + 1)) { ok = true; break; }
            continue;
          }
          if (target.startsWith(v, pos) && dp(pos + v.length, idx + 1)) {
            ok = true;
            break;
          }
          if (HAS_ALNUM_RE.test(v)) {
            const endPositions = findCharExpandedEndPositions(target, pos, v, usePhonetic);
            if (endPositions) {
              for (const endPos of endPositions) {
                if (dp(endPos, idx + 1)) {
                  ok = true;
                  break;
                }
              }
              if (ok) break;
            }
          }
        }
      }
      memo.set(key, ok);
      return ok;
    }

    return dp(0, 0);
  }

  function matchesQuestionAnswer(rawInput, question) {
    if (!question) return false;
    const normUser = normalizeAnswer(rawInput);
    if (!normUser) return false;
    const phonUser = phoneticNorm(normUser);

    const normAns = normalizeAnswer(question.answer);
    if (normUser === normAns || phonUser === phoneticNorm(normAns)) return true;
    if (HAS_ALNUM_RE.test(normAns)) {
      if (matchWordSlots(normUser, [normAns], false) || matchWordSlots(normUser, [normAns], true)) {
        return true;
      }
    }

    if (Array.isArray(question.w) && question.w.length > 0) {
      if (matchWordSlots(normUser, question.w, false) || matchWordSlots(normUser, question.w, true)) {
        return true;
      }
    }

    if (Array.isArray(question.p)) {
      for (let i = 0; i < question.p.length; i++) {
        const pat = question.p[i];
        if (matchWordSlots(normUser, pat, false) || matchWordSlots(normUser, pat, true)) {
          return true;
        }
      }
    }

    // Legacy flat `accepts` fallback (for custom/test questions)
    if (Array.isArray(question.accepts)) {
      for (let i = 0; i < question.accepts.length; i++) {
        const na = normalizeAnswer(question.accepts[i]);
        if (na && (normUser === na || phonUser === phoneticNorm(na))) return true;
      }
    }
    return false;
  }

  function formatAnswerCutinSub(question) {
    if (!question) return '';
    const ans = formatDisplayAnswer(question.answer);
    const rd = String(question.reading || '');
    if (rd && normalizeAnswer(rd) !== normalizeAnswer(ans) && (ans.length + rd.length) <= 28) {
      return `${ans}（${rd}）`;
    }
    return ans;
  }

  function pickFairHintCharIndex(answerStr) {
    const chars = Array.from(formatDisplayAnswer(answerStr));
    // Disable 1-character hint when the answer itself is only 1 character long
    if (chars.length <= 1) return -1;
    const meaningful = [];
    for (let i = 0; i < chars.length; i++) {
      if (normalizeAnswer(chars[i]).length > 0) meaningful.push(i);
    }
    const pool = meaningful.length > 0 ? meaningful : chars.map((_, idx) => idx);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  const supportsSiblingIndex =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('animation-delay: calc(sibling-index() * 0.1s)');

  function initPlayScreen() {
    const stageEl = $('play-stage');
    if (!stageEl) return;

    const mode = stageEl.dataset.playMode === 'mobile' ? 'mobile' : 'pc';
    let currentStageId = 1;
    let gameSettings = loadGameSettings();

    function getMaxHearts() {
      return gameSettings.hardcore ? 1 : MAX_HEARTS;
    }

    function applyGameSettings(nextSettings) {
      if (!nextSettings || typeof nextSettings !== 'object') return;
      gameSettings = {
        soundEnabled: nextSettings.soundEnabled !== false,
        calmPlayMusic: Boolean(nextSettings.calmPlayMusic),
        oneCharHint: Boolean(nextSettings.oneCharHint),
        hardcore: Boolean(nextSettings.hardcore),
      };
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(gameSettings));
      } catch (_) {}
      if (window.SCPBgm) {
        window.SCPBgm.setEnabled(gameSettings.soundEnabled);
        if (typeof window.SCPBgm.setCalmPlayMusic === 'function') {
          window.SCPBgm.setCalmPlayMusic(gameSettings.calmPlayMusic);
        }
      }
      stageEl.classList.toggle('is-hardcore-play', gameSettings.hardcore && !session.isLounge);
      if (session.active && gameSettings.oneCharHint) {
        session.usedOneCharHint = true;
      }
      if (session.active && session.deck.length > 0) {
        const q = currentQuestion();
        if (q) renderAnswerCircles(q.answer, session.hintCharIndex);
      }
    }

    function setActiveStage(stageId) {
      const meta = getStageMeta(stageId);
      currentStageId = meta.id;
      return meta;
    }

    const cardPhysics = new window.CardFlipPhysics({
      mode,
      stageEl,
      cardPivotEl: $('card-pivot'),
      shadowCanvas: $('card-shadow-canvas'),
      backLightEl: $('card-back-light'),
      frontLightEl: $('card-front-light'),
      thicknessEl: $('card-edge-rim'),
    });

    const resultTransition = window.PlayResultTransition
      ? new window.PlayResultTransition({
          containerEl: stageEl.parentElement,
          playStageEl: stageEl,
          device: mode,
          isStageUnlocked,
          onRequestRetry: (target) => {
            if (target && typeof target === 'object' && target.isLounge) {
              startLoungeQuiz(target, 360, {
                keepCurtain: !target.keepPlayCurtain,
                keepPlayCurtain: Boolean(target.keepPlayCurtain),
                deferFlip: Boolean(target.deferFlip),
              });
              return;
            }
            const requestedStageId = (target && typeof target === 'object' && typeof target.stageId === 'number')
              ? target.stageId
              : (typeof target === 'number' ? target : currentStageId);
            if (!isStageUnlocked(requestedStageId)) {
              if (resultTransition) resultTransition.showHomeImmediate(1);
              return;
            }
            if (target && typeof target === 'object' && typeof target.stageId === 'number') {
              setActiveStage(target.stageId);
              startQuiz(360, {
                keepCurtain: !target.keepPlayCurtain,
                keepPlayCurtain: Boolean(target.keepPlayCurtain),
                deferFlip: Boolean(target.deferFlip),
              });
              return;
            }
            if (typeof target === 'number') setActiveStage(target);
            startQuiz(360, { keepCurtain: true });
          },
          onCurtainPlayComplete: () => {
            session.isTransitioning = false;
            triggerPreparedQuestionFlip(100);
          },
          onRequestHomeComplete: () => {
            session.active = false;
            session.isTransitioning = false;
            cancelQuestionReading();
            clearInterval(session.timerId);
            clearTimeout(session.flipDelayId);
          },
        })
      : null;

    const session = {
      active: false,
      isPaused: false,
      isFlipping: false,
      isReading: false,
      isTransitioning: false,
      isLounge: false,
      isEndless: false,
      targetCorrect: 5,
      stage5PassUsed: 0,
      stage5PassCooldown: false,
      loungeDifficulty: 'easy',
      loungeDifficultyLabel: 'EASY',
      loungeQuestionCount: 10,
      endlessBestCutinEligible: false,
      endlessBaselineBest: 0,
      endlessBestCutinShown: false,
      endlessGaugeBroken: false,
      endlessBreakTimerId: null,
      endlessBadgePopTimerId: null,
      deck: [],
      results: [], // 'correct' | 'wrong' per question index
      index: 0,
      answeredCount: 0,
      correctCount: 0,
      passCount: 0,
      usedOneCharHint: false,
      startedOneLife: false,
      streak: 0,
      maxHearts: MAX_HEARTS,
      hearts: MAX_HEARTS,
      hintCharIndex: -1,
      questionTimeLimit: 4,
      remainingSeconds: 4,
      elapsedMs: 0,
      elapsedSeconds: 0,
      timerId: null,
      readingTimerId: null,
      readingStartedAt: 0,
      readingRemainingMs: 0,
      readingTotalMs: 0,
      readingElapsedMs: 0,
      autoScrollRafId: 0,
      autoScrollNodes: [],
      userScrolledQuestion: false,
      flipDelayId: null,
      cutinTimerId: null,
    };

    let activeCutinCleanup = null;

    // -----------------------------------------------------------------------
    // Mobile Viewport & Keyboard Layout Lock (Full 5-Stage Fix Architecture)
    // - --stage-h: strictly locked to non-keyboard full height (NEVER shrinks
    //   even during keyboard slide-in/out animation or <110px toolbar changes!)
    // - --vvh: live visualViewport height (desktop layout & keyboardOpen detection)
    // - --vvt: visualViewport.offsetTop pan cancellation via GPU translate3d
    // - --q-kb-pad: dynamic bottom padding inside #quiz-q-scroll when KB is open
    // - No window.scrollTo(0, 0) inside visualViewport loop (avoids iOS conflict)
    // - Single rAF per frame, Math.round >=1px diff guard, 450ms focus/blur settle,
    //   and iOS Safari post-blur lingering offsetTop === 0 recovery guard
    // -----------------------------------------------------------------------
    let mobileStageLockH = Math.max(
      window.innerHeight,
      window.visualViewport ? window.visualViewport.height : window.innerHeight
    );
    let mobileBaseViewportW = window.innerWidth;
    let mobileBlurTimer = null;
    let mobileVvRafId = null;
    let mobileBurstUntil = 0;
    let lastAppliedStageH = -1;
    let lastAppliedVvh = -1;
    let lastAppliedT = -1;
    let lastAppliedKbPad = -1;

    function isMobileQuizViewport() {
      return mode === 'mobile' && window.innerWidth < 640;
    }

    function updateQuestionScrollFade() {
      const scrollEl = $('quiz-q-scroll');
      const wrapEl = $('quiz-q-box-wrap');
      if (!scrollEl || !wrapEl) return;
      const hasMore = (scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight) > 6;
      wrapEl.classList.toggle('has-scroll-more', hasMore);
    }

    function applyVisualViewport() {
      mobileVvRafId = null;
      const vv = window.visualViewport;
      const h = vv ? vv.height : window.innerHeight;
      let t = vv ? vv.offsetTop : 0;
      const curW = window.innerWidth;
      const isMobile = isMobileQuizViewport();
      const inputEl = $('quiz-input');
      const isInputFocused = !!(inputEl && document.activeElement === inputEl);

      // Recapture locked stage height ONLY on orientation / width change,
      // or upward growth when keyboard is closed and input is NOT focused (e.g. Safari URL bar collapse).
      // NEVER shrink --stage-h during focus, keyboard slide-in, typing, or slide-out!
      if (Math.abs(curW - mobileBaseViewportW) > 20) {
        mobileBaseViewportW = curW;
        mobileStageLockH = Math.max(window.innerHeight, h);
      } else if (isMobile && !isInputFocused && h > mobileStageLockH) {
        mobileStageLockH = h;
      } else if (!isMobile) {
        mobileStageLockH = h;
      }

      // Trigger keyboardOpen strictly on actual >110px visual viewport shrink (NEVER on focus alone)
      const keyboardOpen = isMobile && (
        (mobileStageLockH - h > 110) ||
        (window.innerHeight - h > 110)
      );

      // iOS Safari post-close lingering offsetTop > 0 recovery guard
      if (!keyboardOpen && !isInputFocused && Math.abs(h - window.innerHeight) < 2) {
        t = 0;
      }

      const rootStyle = document.documentElement.style;
      const nextStageH = Math.round(isMobile ? mobileStageLockH : h);
      const nextVvh = Math.round(h);
      const nextT = Math.round(isMobile ? t : 0);

      let stageGeometryChanged = false;
      if (Math.abs(nextStageH - lastAppliedStageH) >= 1) {
        rootStyle.setProperty('--stage-h', `${nextStageH}px`);
        lastAppliedStageH = nextStageH;
        stageGeometryChanged = true;
      }
      if (Math.abs(nextVvh - lastAppliedVvh) >= 1) {
        rootStyle.setProperty('--vvh', `${nextVvh}px`);
        lastAppliedVvh = nextVvh;
      }
      if (Math.abs(nextT - lastAppliedT) >= 1) {
        rootStyle.setProperty('--vvt', `${nextT}px`);
        lastAppliedT = nextT;
      }

      document.body.classList.toggle('quiz-compact', !isMobile && h < 540);
      document.body.classList.toggle('quiz-kb-open', keyboardOpen);

      // Dynamic internal bottom scroll padding (--q-kb-pad) inside #quiz-q-scroll when KB covers lower card
      let nextKbPad = 0;
      if (keyboardOpen) {
        const qScrollEl = $('quiz-q-scroll');
        if (qScrollEl) {
          const rect = qScrollEl.getBoundingClientRect();
          const visibleBottom = (vv ? vv.offsetTop : 0) + h;
          const overlap = Math.max(0, Math.round(rect.bottom - visibleBottom + 18));
          nextKbPad = Math.min(overlap, Math.round(rect.height * 0.85));
        }
      }
      if (Math.abs(nextKbPad - lastAppliedKbPad) >= 1) {
        rootStyle.setProperty('--q-kb-pad', `${nextKbPad}px`);
        lastAppliedKbPad = nextKbPad;
      }

      updateQuestionScrollFade();
      if (stageGeometryChanged) {
        cardPhysics.renderCurrentPose();
      }

      if (performance.now() < mobileBurstUntil) {
        mobileVvRafId = requestAnimationFrame(applyVisualViewport);
      }
    }

    function syncVisualViewport() {
      if (mobileVvRafId) return;
      mobileVvRafId = requestAnimationFrame(applyVisualViewport);
    }

    function scheduleMobileViewportSettle() {
      mobileBurstUntil = performance.now() + 450;
      syncVisualViewport();
    }

    function refreshMobileQuizViewportLock() {
      document.documentElement.classList.add('quiz-active-lock');
      document.body.classList.add('quiz-active');
      mobileBaseViewportW = window.innerWidth;
      mobileStageLockH = Math.max(
        window.innerHeight,
        window.visualViewport ? window.visualViewport.height : window.innerHeight
      );
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      syncVisualViewport();
    }

    function exitMobileQuizViewportLock() {
      document.documentElement.classList.remove('quiz-active-lock');
      document.body.classList.remove('quiz-active', 'quiz-kb-open');
      if (isMobileQuizViewport()) {
        scheduleMobileViewportSettle();
      }
    }

    syncVisualViewport();
    window.addEventListener('resize', syncVisualViewport, { passive: true });
    window.addEventListener('orientationchange', () => {
      const inp = $('quiz-input');
      if (inp && document.activeElement === inp) inp.blur();
      mobileBaseViewportW = window.innerWidth;
      mobileStageLockH = window.innerHeight;
      scheduleMobileViewportSettle();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncVisualViewport);
      window.visualViewport.addEventListener('scroll', syncVisualViewport);
    }

    // -----------------------------------------------------------------------
    // Accessibility live announcements
    // -----------------------------------------------------------------------
    function announceLiveStatus(message) {
      const live = $('quiz-live-status');
      if (!live) return;
      live.textContent = '';
      requestAnimationFrame(() => {
        live.textContent = message;
      });
    }

    // -----------------------------------------------------------------------
    // Deck & HUD rendering
    // -----------------------------------------------------------------------
    function buildDeck(overrideCount = null, allowedDifficulties = null, difficultyWeights = null, excludeIds = null) {
      const stageMeta = getStageMeta(currentStageId);
      const defaultCount = stageMeta.questionCount || 10;
      const targetCount = Math.max(1, Number(overrideCount) || defaultCount);

      if (difficultyWeights && typeof difficultyWeights === 'object') {
        const bank = getQuestionBank();
        const entries = Object.entries(difficultyWeights)
          .filter(([, w]) => Number.isFinite(w) && w > 0)
          .map(([diff, weight]) => {
            const fullPool = bank.filter((item) => item.difficulty === diff);
            const unusedPool = excludeIds && excludeIds.size > 0
              ? fullPool.filter((item) => !excludeIds.has(item.id))
              : fullPool;
            return {
              diff,
              weight,
              fullPool,
              queue: shuffle(unusedPool.length > 0 ? unusedPool : fullPool),
            };
          })
          .filter((e) => e.fullPool.length > 0);

        const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
        if (entries.length > 0 && totalWeight > 0) {
          const deck = [];
          for (let i = 0; i < targetCount; i++) {
            let roll = Math.random() * totalWeight;
            let chosen = entries[entries.length - 1];
            for (const entry of entries) {
              roll -= entry.weight;
              if (roll <= 0) {
                chosen = entry;
                break;
              }
            }
            if (chosen.queue.length === 0) {
              chosen.queue = shuffle(chosen.fullPool);
            }
            deck.push(chosen.queue.pop());
          }
          return deck;
        }
      }

      const pool = getFilteredQuestions(allowedDifficulties);
      if (pool.length === 0) return [];
      const deck = shuffle(pool);
      while (deck.length < targetCount) {
        deck.push(...shuffle(pool));
      }
      return deck.slice(0, targetCount);
    }

    function buildEndlessDeck(count = 50, startQNum = 1, initialConsecutiveLow = 0, excludeIds = null) {
      const targetCount = Math.max(1, Number(count) || 50);
      const bank = getQuestionBank();
      const allDiffs = ['低', '中', '難', '激難'];
      const pools = new Map();
      allDiffs.forEach((diff) => {
        const fullPool = bank.filter((item) => item.difficulty === diff);
        const unusedPool = excludeIds && excludeIds.size > 0
          ? fullPool.filter((item) => !excludeIds.has(item.id))
          : fullPool;
        if (fullPool.length > 0) {
          pools.set(diff, {
            diff,
            fullPool,
            queue: shuffle(unusedPool.length > 0 ? unusedPool : fullPool),
          });
        }
      });

      const deck = [];
      let consecutiveLowCount = Math.max(0, Number(initialConsecutiveLow) || 0);

      for (let i = 0; i < targetCount; i++) {
        const qNum = startQNum + i;
        const weights = getEndlessDifficultyWeights(qNum, consecutiveLowCount);
        const entries = Object.entries(weights)
          .filter(([diff, w]) => Number.isFinite(w) && w > 0 && pools.has(diff))
          .map(([diff, weight]) => ({ bucket: pools.get(diff), weight }));

        if (entries.length === 0) {
          const fallback = shuffle(bank);
          if (fallback.length > 0) deck.push(fallback[0]);
          continue;
        }

        const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
        let roll = Math.random() * totalWeight;
        let chosen = entries[entries.length - 1].bucket;
        for (const entry of entries) {
          roll -= entry.weight;
          if (roll <= 0) {
            chosen = entry.bucket;
            break;
          }
        }

        if (chosen.queue.length === 0) {
          chosen.queue = shuffle(chosen.fullPool);
        }
        const picked = chosen.queue.pop();
        deck.push(picked);
        if (picked && picked.difficulty === '低') {
          consecutiveLowCount += 1;
        } else {
          consecutiveLowCount = 0;
        }
      }

      return { deck, consecutiveLowCount };
    }

    function clearEndlessGaugeTimers() {
      clearTimeout(session.endlessBreakTimerId);
      clearTimeout(session.endlessBadgePopTimerId);
      session.endlessBreakTimerId = null;
      session.endlessBadgePopTimerId = null;
    }

    function spawnEndlessShards() {
      const layer = $('endless-shards-layer');
      if (!layer) return;
      layer.innerHTML = '';

      const isMobile = mode === 'mobile';
      const scale = isMobile ? 0.66 : 1;
      const shardPaths = [
        'M10 1L19 11L4 17L1 6Z',
        'M3 1L19 5L14 17L1 13Z',
        'M10 1L19 15L2 17Z',
        'M1 4L16 1L19 13L6 17Z',
      ];
      const shardFills = ['#fff1a8', '#f6c84c', '#e6ad2e', '#ffe47a'];
      // Deterministic radial burst choreography faithfully reproducing the shatter reference frames
      const shardSpecs = [
        { sx: 14, sy: -48, rot: -118, w: 17, h: 13, delay: 0, dur: 480 },
        { sx: 42, sy: -54, rot: 92, w: 21, h: 14, delay: 8, dur: 500 },
        { sx: 72, sy: -44, rot: 144, w: 18, h: 12, delay: 16, dur: 500 },
        { sx: 24, sy: -26, rot: -74, w: 13, h: 10, delay: 6, dur: 460 },
        { sx: 92, sy: -28, rot: 165, w: 16, h: 11, delay: 20, dur: 500 },
        { sx: 10, sy: 44, rot: 108, w: 16, h: 12, delay: 4, dur: 480 },
        { sx: 44, sy: 48, rot: -132, w: 20, h: 13, delay: 12, dur: 500 },
        { sx: 76, sy: 38, rot: 126, w: 17, h: 11, delay: 18, dur: 500 },
        { sx: 26, sy: 24, rot: 86, w: 13, h: 9, delay: 6, dur: 450 },
        { sx: 58, sy: -14, rot: 150, w: 14, h: 9, delay: 24, dur: 470 },
        { sx: 56, sy: 18, rot: -96, w: 13, h: 9, delay: 22, dur: 470 },
        { sx: -12, sy: -34, rot: -140, w: 13, h: 10, delay: 0, dur: 440 },
        { sx: -10, sy: 32, rot: 130, w: 13, h: 10, delay: 0, dur: 440 },
        { sx: 104, sy: -10, rot: 180, w: 14, h: 9, delay: 28, dur: 500 },
      ];
      const svgNS = 'http://www.w3.org/2000/svg';
      const frag = document.createDocumentFragment();
      shardSpecs.forEach((spec, idx) => {
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'endless-shard');
        svg.setAttribute('viewBox', '0 0 20 18');
        svg.setAttribute('aria-hidden', 'true');
        svg.style.setProperty('--sx', `${Math.round(spec.sx * scale)}px`);
        svg.style.setProperty('--sy', `${Math.round(spec.sy * scale)}px`);
        svg.style.setProperty('--rot', `${spec.rot}deg`);
        svg.style.setProperty('--sw', `${Math.max(7, Math.round(spec.w * scale))}px`);
        svg.style.setProperty('--sh', `${Math.max(5, Math.round(spec.h * scale))}px`);
        svg.style.setProperty('--delay', `${spec.delay}ms`);
        svg.style.setProperty('--dur', `${spec.dur}ms`);
        const poly = document.createElementNS(svgNS, 'path');
        poly.setAttribute('d', shardPaths[idx % shardPaths.length]);
        poly.setAttribute('fill', shardFills[idx % shardFills.length]);
        poly.setAttribute('stroke', '#694008');
        poly.setAttribute('stroke-width', '1.4');
        poly.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(poly);
        frag.appendChild(svg);
      });

      const sparkSpecs = [
        { sx: 28, sy: -32, size: 5, delay: 20, dur: 440 },
        { sx: 54, sy: -24, size: 6, delay: 36, dur: 470 },
        { sx: 84, sy: -16, size: 5, delay: 50, dur: 490 },
        { sx: 96, sy: 4, size: 6, delay: 60, dur: 490 },
        { sx: 76, sy: 22, size: 5, delay: 44, dur: 470 },
        { sx: 42, sy: 28, size: 5, delay: 28, dur: 450 },
        { sx: 18, sy: 20, size: 4, delay: 16, dur: 420 },
        { sx: 64, sy: -4, size: 4, delay: 48, dur: 430 },
      ];
      sparkSpecs.forEach((sp) => {
        const el = document.createElement('span');
        el.className = 'endless-spark';
        el.style.setProperty('--sx', `${Math.round(sp.sx * scale)}px`);
        el.style.setProperty('--sy', `${Math.round(sp.sy * scale)}px`);
        el.style.setProperty('--sp-size', `${Math.max(3, Math.round(sp.size * scale))}px`);
        el.style.setProperty('--delay', `${sp.delay}ms`);
        el.style.setProperty('--dur', `${sp.dur}ms`);
        frag.appendChild(el);
      });
      layer.appendChild(frag);
    }

    function updateEndlessGauge({ reset = false, animateBreakthrough = false, animateBadgePop = false } = {}) {
      const gauge = $('hud-endless-gauge');
      const fill = $('endless-gauge-fill');
      const countEl = $('endless-best-count');
      const shardsLayer = $('endless-shards-layer');
      if (!gauge) return;

      const showEndless = Boolean(session.isEndless && session.endlessBestCutinEligible);
      gauge.hidden = !showEndless;
      gauge.setAttribute('aria-hidden', String(!showEndless));

      if (!showEndless || reset) {
        clearEndlessGaugeTimers();
        gauge.classList.remove('is-endless-full', 'is-endless-broken', 'is-endless-breaking', 'is-badge-pop');
        if (shardsLayer) shardsLayer.innerHTML = '';
        if (fill) fill.style.width = '0%';
        if (countEl) countEl.textContent = '0';
        if (!showEndless) return;
      }

      const maxBest = Math.max(0, Number(session.endlessBaselineBest) || 0);
      const cur = Math.max(0, Number(session.correctCount) || 0);

      if (animateBreakthrough && !session.endlessGaugeBroken) {
        session.endlessGaugeBroken = true;
        if (fill) fill.style.width = '100%';
        if (countEl) countEl.textContent = String(cur);
        gauge.setAttribute('aria-label', `自己ベスト突破！ 現在 ${cur} 問正解（過去ベスト ${maxBest} 問）`);
        gauge.classList.add('is-endless-full', 'is-endless-broken');
        gauge.classList.remove('is-endless-breaking', 'is-badge-pop');
        spawnEndlessShards();
        void gauge.offsetWidth;
        gauge.classList.add('is-endless-breaking');
        clearTimeout(session.endlessBreakTimerId);
        session.endlessBreakTimerId = setTimeout(() => {
          gauge.classList.remove('is-endless-breaking');
          if (shardsLayer) shardsLayer.innerHTML = '';
          session.endlessBreakTimerId = null;
        }, 540);
        return;
      }

      if (animateBadgePop && session.endlessGaugeBroken) {
        if (fill) fill.style.width = '100%';
        if (countEl) countEl.textContent = String(cur);
        gauge.setAttribute('aria-label', `自己ベスト更新中！ 現在 ${cur} 問正解（過去ベスト ${maxBest} 問）`);
        gauge.classList.remove('is-badge-pop');
        void gauge.offsetWidth;
        gauge.classList.add('is-badge-pop');
        clearTimeout(session.endlessBadgePopTimerId);
        session.endlessBadgePopTimerId = setTimeout(() => {
          gauge.classList.remove('is-badge-pop');
          session.endlessBadgePopTimerId = null;
        }, 420);
        return;
      }

      if (session.endlessGaugeBroken) {
        if (fill) fill.style.width = '100%';
        gauge.classList.add('is-endless-full', 'is-endless-broken');
        return;
      }

      // Pre-breakthrough progress (0 .. maxBest)
      const ratio = maxBest > 0 ? Math.min(1, cur / maxBest) : (cur > 0 ? 1 : 0);
      if (fill) fill.style.width = `${(ratio * 100).toFixed(2)}%`;
      const isFull = (maxBest > 0 && cur >= maxBest) || (maxBest === 0 && cur > 0);
      gauge.classList.toggle('is-endless-full', isFull);
      gauge.setAttribute(
        'aria-label',
        maxBest > 0
          ? `自己ベストまで ${Math.min(cur, maxBest)} / ${maxBest} 問正解`
          : `自己ベスト更新まであと1問正解`
      );
    }

    function updateGoalGauge(pulseCrown = false) {
      updateEndlessGauge();
      const bar = $('hud-goal-bar');
      const prog = $('quiz-goal-progress');
      const countEl = $('hud-goal-count');
      if (!bar) return;
      const hasGoal = !session.isLounge && !session.isEndless && Number.isFinite(session.targetCorrect) && session.targetCorrect > 0;
      bar.hidden = !hasGoal;
      bar.setAttribute('aria-hidden', String(!hasGoal));
      if (!hasGoal) return;

      const target = session.targetCorrect;
      const cur = Math.max(0, Math.min(target, session.correctCount));
      if (prog) {
        prog.max = target;
        prog.value = cur;
        prog.setAttribute('aria-label', `勝利条件まで ${cur} / ${target} 問正解`);
      }
      if (countEl) {
        countEl.textContent = `${cur}/${target}`;
      }
      bar.classList.toggle('is-goal-complete', cur >= target);
      if (pulseCrown) {
        bar.classList.remove('is-goal-pulse');
        void bar.offsetWidth;
        bar.classList.add('is-goal-pulse');
        setTimeout(() => bar.classList.remove('is-goal-pulse'), 520);
      }
    }

    function updatePassButtonUI({ playLockAnim = false } = {}) {
      const passBtn = $('btn-pass-question');
      const hintEl = $('pass-btn-hint');
      if (!passBtn) return;

      const isStage5 = session.isEndless;
      const isJokerLocked = Boolean(isStage5 && session.stage5PassCooldown);
      const remainingPasses = Math.max(0, STAGE5_PASS_LIMIT - (session.stage5PassUsed || 0));

      passBtn.dataset.passState = isJokerLocked ? 'joker-locked' : 'ready';
      passBtn.classList.toggle('is-stage5-pass', isStage5);
      passBtn.classList.toggle('is-joker-locked', isJokerLocked);
      passBtn.setAttribute('aria-disabled', isJokerLocked ? 'true' : 'false');

      const pips = passBtn.querySelectorAll('.pass-pip');
      pips.forEach((pip, idx) => {
        const avail = !isJokerLocked && idx < remainingPasses;
        pip.classList.toggle('is-available', avail);
        pip.classList.toggle('is-used', !avail);
      });

      if (isJokerLocked) {
        passBtn.setAttribute('aria-label', 'パス封印中（ジョーカーのいたずらによりこの問題はパス不可）');
        if (hintEl) hintEl.textContent = 'ジョーカーのいたずらにより、この問題はパスできません。次の問題で解除されます。';
        if (playLockAnim) {
          passBtn.classList.remove('is-joker-slam');
          void passBtn.offsetWidth;
          passBtn.classList.add('is-joker-slam');
          setTimeout(() => passBtn.classList.remove('is-joker-slam'), 520);
        }
      } else if (isStage5) {
        passBtn.setAttribute('aria-label', `この問題をパス（クールタイムまであと${remainingPasses}回）`);
        if (hintEl) hintEl.textContent = `ライフ消費なしでパス可能。残り${remainingPasses}回使うと次の1問はパス封印されます。`;
      } else {
        passBtn.setAttribute('aria-label', 'この問題をパス（ライフ消費なし）');
        if (hintEl) hintEl.textContent = 'ライフ消費なしで次の問題へ進みます。';
      }
    }

    function triggerJokerPassTaunt() {
      const passBtn = $('btn-pass-question');
      if (passBtn) {
        passBtn.classList.remove('is-joker-taunt');
        void passBtn.offsetWidth;
        passBtn.classList.add('is-joker-taunt');
        setTimeout(() => passBtn.classList.remove('is-joker-taunt'), 420);
      }
      announceLiveStatus('ジョーカーのいたずらにより、この問題はパスできません。次の問題で解除されます。');
    }

    function applyPlayModeUI() {
      stageEl.classList.toggle('is-lounge-play', session.isLounge);
      stageEl.classList.toggle('is-endless-play', session.isEndless);
      document.body.classList.toggle('is-stage4-play', session.isEndless);
      stageEl.classList.toggle('is-hardcore-play', gameSettings.hardcore && !session.isLounge);
      const hasAnyTopGauge = (!session.isLounge && !session.isEndless)
        || Boolean(session.isEndless && session.endlessBestCutinEligible);
      stageEl.classList.toggle('has-goal-gauge', hasAnyTopGauge);
      const loungePill = $('hud-lounge-pill');
      if (loungePill) {
        loungePill.classList.toggle('hidden', !session.isLounge);
        if (session.isLounge) {
          loungePill.textContent = mode === 'mobile'
            ? `♠ ${session.loungeDifficultyLabel}`
            : `LOUNGE · ${session.loungeDifficultyLabel}`;
          loungePill.setAttribute('aria-label', `ラウンジ ${session.loungeDifficultyLabel}`);
        }
      }
      updateGoalGauge(false);
      updatePassButtonUI();
    }

    function currentQuestion() {
      return session.deck[session.index % session.deck.length];
    }

    function updateProgressHUD() {
      const total = session.deck.length;
      const qText = $('quiz-progress-badge');
      if (qText) {
        if (session.isLounge) {
          qText.textContent = `Q ${session.index + 1} / ${total}`;
        } else {
          qText.textContent = `Q ${session.index + 1}`;
        }
      }

      updateGoalGauge(false);

      const dotsWrap = $('hud-progress-dots');
      if (!dotsWrap) return;
      // Show compact progress dots ONLY in Lounge (fixed question count); Stage 1-4 uses top gold crown gauge!
      if (!session.isLounge) {
        dotsWrap.innerHTML = '';
        return;
      }
      dotsWrap.classList.toggle('is-many', total > 6);
      dotsWrap.classList.toggle('is-very-many', total > 12);
      dotsWrap.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const dot = document.createElement('span');
        dot.className = 'hud-dot';
        if (i === session.index) {
          dot.classList.add('is-current');
        } else if (session.results[i] === 'correct') {
          dot.classList.add('is-done-correct');
        } else if (session.results[i] === 'wrong') {
          dot.classList.add('is-done-wrong');
        }
        dotsWrap.appendChild(dot);
      }
    }

    function updateTimerDisplay() {
      const box = $('quiz-timer-box');
      const timerEl = $('quiz-timer');
      if (session.isLounge) {
        const formatted = formatTime(session.elapsedSeconds);
        if (timerEl) timerEl.textContent = formatted;
        if (box) {
          box.classList.remove('is-warning');
          box.setAttribute('aria-label', `経過時間 ${formatted}`);
        }
        return;
      }
      const formatted = formatTime(session.remainingSeconds);
      if (timerEl) timerEl.textContent = formatted;
      const isCountingDown = session.active && !session.isFlipping && !session.isReading;
      const warnThreshold = Math.min(5, Math.max(1, Math.floor(session.questionTimeLimit * 0.25)));
      if (box) {
        box.classList.toggle('is-warning', isCountingDown && session.remainingSeconds <= warnThreshold);
        box.setAttribute(
          'aria-label',
          session.isReading
            ? `問題読み上げ中 制限時間 ${formatted}`
            : `この問題の残り時間 ${formatted}`
        );
      }
      if (isCountingDown && session.remainingSeconds === warnThreshold) {
        announceLiveStatus(`この問題の残り時間あと${session.remainingSeconds}秒です。`);
      }
    }

    function renderHearts() {
      const container = $('quiz-hearts');
      if (!container) return;
      const maxH = session.maxHearts || getMaxHearts();
      container.setAttribute('aria-label', `残りライフ ${session.hearts} / ${maxH}`);
      let html = '';
      for (let i = 0; i < maxH; i++) {
        const alive = i < session.hearts;
        const cls = alive ? 'heart-icon is-alive' : 'heart-icon is-lost';
        html += `<svg aria-hidden="true" class="${cls}" viewBox="0 0 24 24" fill="currentColor" stroke="${alive ? 'none' : 'rgba(235,75,80,0.65)'}" stroke-width="1.8"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
      }
      container.innerHTML = html;
    }

    function renderAnswerCircles(answerStr, hintIdx = -1) {
      const wrap = $('answer-slots-circles');
      if (!wrap) return;
      const chars = Array.from(formatDisplayAnswer(answerStr));
      const len = chars.length;
      const showHint = Boolean(gameSettings.oneCharHint && len > 1 && hintIdx >= 0 && hintIdx < len);
      const hintChar = showHint ? chars[hintIdx] : '';

      wrap.setAttribute(
        'aria-label',
        showHint ? `答えは${len}文字、${hintIdx + 1}文字目は「${hintChar}」` : `答えは${len}文字`
      );
      wrap.innerHTML = '';

      if (len <= 14) {
        for (let i = 0; i < len; i++) {
          const c = document.createElement('span');
          const isRevealed = showHint && i === hintIdx;
          c.className = isRevealed ? 'answer-circle is-hint-revealed' : 'answer-circle';
          c.setAttribute('aria-hidden', 'true');
          if (isRevealed) c.textContent = hintChar;
          wrap.appendChild(c);
        }
        return;
      }

      // Compact hint for long SCP titles (15+ chars) so the answer row never overflows
      for (let i = 0; i < 6; i++) {
        const c = document.createElement('span');
        const isRevealed = showHint && i === hintIdx;
        c.className = isRevealed ? 'answer-circle is-hint-revealed' : 'answer-circle';
        c.setAttribute('aria-hidden', 'true');
        if (isRevealed) c.textContent = hintChar;
        wrap.appendChild(c);
      }
      const badge = document.createElement('span');
      badge.className = 'answer-slots-count';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = showHint && hintIdx >= 6
        ? `…（全${len}文字・${hintIdx + 1}文字目「${hintChar}」）`
        : `…（全${len}文字）`;
      wrap.appendChild(badge);
    }

    // -----------------------------------------------------------------------
    // Typewriter 1-character typography reveal
    // -----------------------------------------------------------------------
    function clearQuestionText() {
      stopQuestionAutoScroll();
      const container = $('quiz-question-text');
      if (!container) return;
      container.classList.remove('is-instant');
      container.textContent = '';
    }

    function renderTypewriter(text) {
      stopQuestionAutoScroll();
      const container = $('quiz-question-text');
      if (!container) return;
      const raw = String(text || '');
      const chars = Array.from(raw);
      container.classList.remove('is-instant');
      container.textContent = '';

      const fragment = document.createDocumentFragment();
      chars.forEach((ch) => {
        if (ch === '\n') {
          fragment.appendChild(document.createElement('br'));
          return;
        }
        const span = document.createElement('span');
        span.className = 'tw-char';
        span.textContent = ch;
        fragment.appendChild(span);
      });

      container.appendChild(fragment);

      const children = [...container.children];
      if (!supportsSiblingIndex) {
        children.forEach((el, index) => {
          el.style.setProperty('--sibling-index', index + 1);
        });
      }

      session.autoScrollNodes = children;
      session.userScrolledQuestion = false;

      const qScroll = $('quiz-q-scroll');
      if (qScroll) qScroll.scrollTop = 0;
      requestAnimationFrame(updateQuestionScrollFade);
    }

    function stopQuestionAutoScroll() {
      if (session.autoScrollRafId) {
        cancelAnimationFrame(session.autoScrollRafId);
        session.autoScrollRafId = 0;
      }
    }

    function startQuestionAutoScroll() {
      stopQuestionAutoScroll();
      const qScroll = $('quiz-q-scroll');
      const nodes = session.autoScrollNodes;
      if (!qScroll || !nodes || nodes.length === 0) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let lastTickTs = performance.now();

      const step = (now) => {
        session.autoScrollRafId = 0;
        if (!session.active || session.isPaused || session.isTransitioning || session.isFlipping) {
          return;
        }
        const dt = Math.max(0, Math.min(100, now - lastTickTs));
        lastTickTs = now;
        session.readingElapsedMs += dt;

        if (!session.userScrolledQuestion) {
          const idx = Math.min(nodes.length - 1, Math.floor(session.readingElapsedMs / TYPEWRITER_STAGGER_MS));
          let targetEl = nodes[idx];
          if (targetEl && targetEl.tagName === 'BR') {
            targetEl = nodes[Math.min(nodes.length - 1, idx + 1)] || nodes[Math.max(0, idx - 1)];
          }
          if (targetEl) {
            const scrollRect = qScroll.getBoundingClientRect();
            const elRect = targetEl.getBoundingClientRect();
            const padBottom = Math.max(8, elRect.height * 0.42);
            const overflow = (elRect.bottom + padBottom) - scrollRect.bottom;
            if (overflow > 0) {
              const maxTop = Math.max(0, qScroll.scrollHeight - qScroll.clientHeight);
              const desiredTop = Math.min(maxTop, qScroll.scrollTop + overflow);
              if (reducedMotion || Math.abs(desiredTop - qScroll.scrollTop) < 0.8) {
                qScroll.scrollTop = desiredTop;
              } else {
                qScroll.scrollTop += (desiredTop - qScroll.scrollTop) * 0.28;
              }
              updateQuestionScrollFade();
            }
          }
        }

        // Keep chasing smooth scroll until reading finishes + brief settle buffer
        if (session.readingElapsedMs < session.readingTotalMs + 320 && !session.userScrolledQuestion) {
          session.autoScrollRafId = requestAnimationFrame(step);
        } else {
          updateQuestionScrollFade();
        }
      };

      session.autoScrollRafId = requestAnimationFrame(step);
    }

    function recordReadingElapsed() {
      if (session.readingStartedAt > 0) {
        const dt = Math.max(0, performance.now() - session.readingStartedAt);
        session.readingStartedAt = 0;
        session.readingRemainingMs = Math.max(0, session.readingRemainingMs - dt);
        if (!session.isLounge) {
          session.elapsedMs += dt;
          session.elapsedSeconds = Math.floor(session.elapsedMs / 1000);
        }
      }
    }

    function cancelQuestionReading() {
      clearTimeout(session.readingTimerId);
      session.readingTimerId = null;
      stopQuestionAutoScroll();
      recordReadingElapsed();
      session.isReading = false;
      session.readingRemainingMs = 0;
      session.readingTotalMs = 0;
      session.readingElapsedMs = 0;
      stageEl.classList.remove('is-paused');
    }

    function pauseQuestionReading() {
      stageEl.classList.add('is-paused');
      stopQuestionAutoScroll();
      if (!session.isReading) return;
      clearTimeout(session.readingTimerId);
      session.readingTimerId = null;
      recordReadingElapsed();
    }

    function resumeQuestionReading() {
      stageEl.classList.remove('is-paused');
      if (!session.active || session.isTransitioning || session.isPaused) return;
      if (session.pendingFlipOnResume) {
        session.pendingFlipOnResume = false;
        triggerPreparedQuestionFlip(60);
        return;
      }
      if (session.readingElapsedMs < session.readingTotalMs + 320 && !session.userScrolledQuestion) {
        startQuestionAutoScroll();
      }
      if (!session.isReading) return;
      if (session.readingRemainingMs <= 0) {
        finishQuestionReading();
        return;
      }
      session.readingStartedAt = performance.now();
      session.readingTimerId = setTimeout(finishQuestionReading, Math.ceil(session.readingRemainingMs));
    }

    function finishQuestionReading() {
      if (!session.isReading) return;
      clearTimeout(session.readingTimerId);
      session.readingTimerId = null;
      recordReadingElapsed();
      session.isReading = false;
      session.readingRemainingMs = 0;
      if (!session.active || session.isTransitioning || session.isFlipping) return;
      updateTimerDisplay();
      if (!session.isLounge) {
        startCountdownTimer();
      }
    }

    function startQuestionReading(question) {
      cancelQuestionReading();
      if (session.isPaused) {
        stageEl.classList.add('is-paused');
      }
      renderTypewriter(question ? question.question : '');
      const readMs = getQuestionReadDurationMs(question);
      session.readingTotalMs = readMs;
      session.readingElapsedMs = 0;
      if (readMs > 0 && !session.isPaused) {
        startQuestionAutoScroll();
      }
      if (session.isLounge) {
        startCountdownTimer();
        return;
      }
      if (readMs <= 0) {
        session.isReading = false;
        updateTimerDisplay();
        startCountdownTimer();
        return;
      }
      session.isReading = true;
      session.readingRemainingMs = readMs;
      updateTimerDisplay();
      if (!session.isPaused) {
        session.readingStartedAt = performance.now();
        session.readingTimerId = setTimeout(finishQuestionReading, readMs);
      }
    }

    // -----------------------------------------------------------------------
    // Input validation & error feedback
    // -----------------------------------------------------------------------
    function updateInputErrorState(modeState) {
      const input = $('quiz-input');
      const errEl = $('quiz-input-error');
      const slotEl = $('quiz-caption-slot');
      const submitBtn = $('btn-submit-answer');
      const state = modeState === true ? 'invalid' : (modeState === false || !modeState ? 'none' : modeState);

      if (state === 'invalid') {
        if (errEl) {
          errEl.textContent = '使用できない文字が含まれています';
          errEl.classList.remove('hidden');
        }
        if (slotEl) slotEl.classList.add('has-error');
        if (input) {
          input.classList.add('quiz-input-invalid');
          input.setAttribute('aria-invalid', 'true');
          input.setAttribute('aria-describedby', 'quiz-input-error');
        }
        if (submitBtn) submitBtn.disabled = true;
      } else if (state === 'empty') {
        if (errEl) {
          errEl.textContent = '答えを入力してください';
          errEl.classList.remove('hidden');
        }
        if (slotEl) slotEl.classList.add('has-error');
        if (input) {
          input.classList.add('quiz-input-invalid');
          input.setAttribute('aria-invalid', 'true');
          input.setAttribute('aria-describedby', 'quiz-input-error');
        }
        if (submitBtn) submitBtn.disabled = false;
      } else {
        if (errEl) {
          errEl.textContent = '';
          errEl.classList.add('hidden');
        }
        if (slotEl) slotEl.classList.remove('has-error');
        if (input) {
          input.classList.remove('quiz-input-invalid');
          input.setAttribute('aria-invalid', 'false');
          input.setAttribute('aria-describedby', 'quiz-input-caption');
        }
        if (submitBtn) submitBtn.disabled = false;
      }
    }

    function flashInputError() {
      const input = $('quiz-input');
      if (!input) return;
      input.classList.remove('animate-shake');
      void input.offsetWidth;
      input.classList.add('animate-shake');
      setTimeout(() => input.classList.remove('animate-shake'), 400);
    }

    // -----------------------------------------------------------------------
    // Timer (Stage 1-5: per-question 5s/char countdown | Lounge: count-up)
    // -----------------------------------------------------------------------
    function startCountdownTimer() {
      clearInterval(session.timerId);
      session.timerId = setInterval(() => {
        if (!session.active || session.isPaused || session.isTransitioning || session.isFlipping) return;
        if (!session.isLounge && session.isReading) return;
        session.elapsedMs += 1000;
        session.elapsedSeconds = Math.floor(session.elapsedMs / 1000);
        if (session.isLounge) {
          updateTimerDisplay();
          return;
        }
        session.remainingSeconds = Math.max(0, session.remainingSeconds - 1);
        updateTimerDisplay();
        if (session.remainingSeconds <= 0) {
          clearInterval(session.timerId);
          handleQuestionTimeout();
        }
      }, 1000);
    }

    function handleQuestionTimeout() {
      if (!session.active || session.isTransitioning || session.isPaused || session.isFlipping) return;
      const passDlg = $('pass-confirm-modal');
      if (passDlg && passDlg.open) passDlg.close();

      const q = currentQuestion();
      const input = $('quiz-input');
      const passBtn = $('btn-pass-question');
      if (mode === 'mobile' && input) input.blur();
      if (input) input.disabled = true;
      if (passBtn) passBtn.disabled = true;

      session.answeredCount += 1;
      session.streak = 0;
      session.hearts -= 1;
      if (session.isEndless && session.stage5PassCooldown) {
        session.stage5PassCooldown = false;
      }
      session.results[session.index] = 'wrong';
      if (q) {
        persistQuizAnswerRecord({
          questionId: q.id,
          question: q.question,
          userAnswer: '時間切れ',
          correctAnswer: q.answer,
          isCorrect: false,
          isEndless: session.isEndless,
          answeredCount: session.answeredCount,
          correctCount: session.correctCount,
        });
        syncRecordsToHomeIframe();
      }
      renderHearts();
      updateProgressHUD();
      if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
        window.SCPBgm.playSfx('wrong');
      }

      triggerCutin({
        isCorrect: false,
        sub: formatAnswerCutinSub(q),
        isPass: false,
        badgeText: 'TIME UP',
        onDone: () => {
          if (session.hearts <= 0) {
            finishQuiz('timeup');
          } else {
            advanceQuestion();
          }
        },
      });
    }

    // -----------------------------------------------------------------------
    // Transplanted Ink-Brush Cut-in Controller (Correct / Wrong / Pass)
    // -----------------------------------------------------------------------
    function forceCloseCutin() {
      if (activeCutinCleanup) {
        activeCutinCleanup();
        activeCutinCleanup = null;
      } else {
        clearTimeout(session.cutinTimerId);
        const ov = $('cutin-overlay');
        if (ov) ov.classList.remove('active');
        const vig = $('damage-vignette');
        if (vig) vig.classList.remove('active');
        session.isTransitioning = false;
      }
    }

    function triggerCutin({ isCorrect, sub = '', isPass = false, isBestUpdate = false, badgeText = '', onDone }) {
      const CutinEngine = window.PlayCutins && window.PlayCutins.CutinEngine;
      if (!CutinEngine) {
        if (onDone) onDone();
        return;
      }

      forceCloseCutin();
      session.isTransitioning = true;

      const overlay = $('cutin-overlay');
      const canvas = $('cutin-canvas');
      const hud = $('cutin-meta-hud');
      const badge = $('cutin-badge');
      const subEl = $('cutin-sub');
      const modeName = isPass ? 'pass' : (isBestUpdate ? 'best' : (isCorrect ? 'correct' : 'wrong'));
      const plan = (CutinEngine.PLAN && CutinEngine.PLAN[modeName]) || { duration: 1.2, hudReveal: 0.35 };
      const dur = typeof CutinEngine.getDuration === 'function' ? CutinEngine.getDuration(modeName) : plan.duration;
      const hudReveal = typeof CutinEngine.getHudReveal === 'function' ? CutinEngine.getHudReveal(modeName) : plan.hudReveal;

      if (hud) {
        hud.classList.remove('visible', 'is-correct', 'is-wrong', 'is-pass');
        hud.style.opacity = '';
        hud.classList.add(modeName === 'pass' ? 'is-pass' : (isCorrect ? 'is-correct' : 'is-wrong'));
      }
      if (badge) {
        if (badgeText) {
          badge.textContent = badgeText;
          badge.classList.remove('hidden', 'is-correct', 'is-wrong', 'is-pass');
          badge.classList.add(modeName === 'pass' ? 'is-pass' : (isCorrect ? 'is-correct' : 'is-wrong'));
        } else {
          badge.textContent = '';
          badge.classList.add('hidden');
        }
      }
      if (subEl) subEl.textContent = sub ? `正解：${sub}` : '';

      if (!isCorrect && !isPass) {
        const vig = $('damage-vignette');
        if (vig) {
          vig.classList.remove('active');
          void vig.offsetWidth;
          vig.classList.add('active');
        }
        const shakeTarget = $('play-ui-layer');
        if (shakeTarget) {
          shakeTarget.classList.remove('screen-shake-intense');
          void shakeTarget.offsetWidth;
          shakeTarget.classList.add('screen-shake-intense');
          setTimeout(() => shakeTarget.classList.remove('screen-shake-intense'), 460);
        }
      }

      announceLiveStatus(isCorrect ? `正解。${sub}` : `${isPass ? 'パス' : '不正解'}。正解は${sub}`);

      overlay.classList.add('active');
      if (mode !== 'mobile') {
        overlay.focus({ preventScroll: true });
      } else if (isMobileQuizViewport()) {
        scheduleMobileViewportSettle();
      }

      let closed = false;
      let rafId = 0;
      const startTime = performance.now();

      const cleanup = () => {
        if (closed) return;
        closed = true;
        cancelAnimationFrame(rafId);
        clearTimeout(session.cutinTimerId);
        overlay.removeEventListener('click', skipHandler);
        document.removeEventListener('keydown', keyHandler);
        overlay.classList.remove('active');
        if (hud) {
          hud.classList.remove('visible');
          hud.style.opacity = '';
        }
        const vig = $('damage-vignette');
        if (vig) vig.classList.remove('active');
        const cctx = canvas.getContext('2d');
        if (cctx) cctx.clearRect(0, 0, canvas.width, canvas.height);
        session.isTransitioning = false;
        activeCutinCleanup = null;
      };

      const finish = () => {
        if (closed) return;
        cleanup();
        if (onDone) onDone();
      };

      const skipHandler = (e) => {
        if (e) e.stopPropagation();
        if (performance.now() - startTime < 140) return;
        finish();
      };

      const keyHandler = (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          skipHandler();
        }
      };

      activeCutinCleanup = cleanup;
      overlay.addEventListener('click', skipHandler);
      document.addEventListener('keydown', keyHandler);

      const step = (now) => {
        if (closed) return;
        const t = (now - startTime) / 1000;
        if (t >= dur) {
          finish();
          return;
        }
        const { fade } = CutinEngine.renderFrame(canvas, modeName, t, false);
        if (hud && (sub || badgeText)) {
          if (t >= hudReveal) {
            hud.classList.add('visible');
            if (fade < 1) hud.style.opacity = fade.toFixed(3);
          }
        }
        rafId = requestAnimationFrame(step);
      };

      CutinEngine.renderFrame(canvas, modeName, 0, false);
      rafId = requestAnimationFrame(step);
      session.cutinTimerId = setTimeout(finish, Math.ceil(dur * 1000) + 180);
    }

    // -----------------------------------------------------------------------
    // Question Lifecycle: Face-down -> 0.500s physical flip -> Typewriter
    // -----------------------------------------------------------------------
    function triggerPreparedQuestionFlip(delayMs = 100) {
      clearTimeout(session.flipDelayId);
      const q = currentQuestion();
      if (!session.active || !q) return;
      const input = $('quiz-input');
      const passBtn = $('btn-pass-question');

      session.flipDelayId = setTimeout(() => {
        session.flipDelayId = null;
        if (!session.active) return;
        if (session.isPaused) {
          session.pendingFlipOnResume = true;
          return;
        }

        cardPhysics.flipToFront(() => {
          session.isFlipping = false;
          if (!session.active) return;

          // Begin 1-character typewriter reading; Stage 1-4 countdown starts ONLY after reading finishes
          startQuestionReading(q);

          if (input) {
            input.disabled = false;
            if (mode === 'pc' && !session.isPaused) {
              input.focus({ preventScroll: true });
            }
          }
          if (passBtn) {
            passBtn.disabled = false;
            updatePassButtonUI({ playLockAnim: Boolean(session.isEndless && session.stage5PassCooldown) });
          }

          syncVisualViewport();
        });
      }, delayMs);
    }

    function loadQuestion(flipDelayMs = 260, { deferFlip = false } = {}) {
      clearTimeout(session.flipDelayId);
      clearInterval(session.timerId);
      cancelQuestionReading();
      const q = currentQuestion();

      if (!session.isLounge) {
        session.questionTimeLimit = getQuestionTimeLimit(q);
        session.remainingSeconds = session.questionTimeLimit;
      }

      session.hintCharIndex = pickFairHintCharIndex(q && q.answer);

      updateProgressHUD();
      updateTimerDisplay();
      renderHearts();
      renderAnswerCircles(q.answer, session.hintCharIndex);
      clearQuestionText();

      const input = $('quiz-input');
      const passBtn = $('btn-pass-question');
      if (input) {
        input.value = '';
        input.disabled = true;
      }
      if (passBtn) passBtn.disabled = true;
      updatePassButtonUI();
      updateInputErrorState('none');

      // Start strictly face-down
      session.isFlipping = true;
      cardPhysics.setFaceDown();

      // When opening via the 3.00s Theater Curtain, keep card face-down cleanly until curtains clear at 3.00s!
      if (deferFlip) return;

      // Brief anticipation pause so the ornate card back is unmistakably seen,
      // then run the 0.500s physical flip simulation.
      triggerPreparedQuestionFlip(flipDelayMs);
    }

    function startQuiz(initialDelayMs = 360, { keepCurtain = false, keepPlayCurtain = false, deferFlip = false } = {}) {
      cancelFirstHomeTutorialPrompt();
      forceCloseCutin();
      if (window.PlayCutins) window.PlayCutins.stopFinishCutin();
      if (resultTransition) resultTransition.resetToPlay({ keepCurtain, keepPlayCurtain });
      else stageEl.style.visibility = 'visible';
      cancelQuestionReading();
      clearInterval(session.timerId);
      clearTimeout(session.flipDelayId);
      session.pendingFlipOnResume = false;
      pausedByLandscape = false;

      // Close any open dialogs cleanly
      ['pause-modal', 'pass-confirm-modal', 'quiz-end-modal'].forEach((id) => {
        const d = $(id);
        if (d && d.open) d.close();
      });

      gameSettings = loadGameSettings();
      const stageMeta = getStageMeta(currentStageId);
      const isStage5Endless = stageMeta.id === JOKER_STAGE_ID;
      const poolLen = getFilteredQuestions(stageMeta.difficulties).length;
      const initialBufferCount = Math.min(50, Math.max(25, poolLen));
      const maxH = getMaxHearts();
      session.active = true;
      session.isPaused = false;
      session.isFlipping = false;
      session.isReading = false;
      session.isTransitioning = Boolean(keepPlayCurtain);
      session.isLounge = false;
      session.isEndless = isStage5Endless;
      session.targetCorrect = isStage5Endless ? null : stageMeta.targetCorrect;
      session.stage5PassUsed = 0;
      session.stage5PassCooldown = false;
      // Best-update cut-in eligibility for Stage 4 Endless:
      // Aborted matches are NEVER counted — only completed FINISH matches ('stage:4') qualify!
      // Triggers whenever correctCount beats the prior best, even if prior best is < 5.
      const prevEndlessRec = isStage5Endless ? loadBestRecords()['stage:4'] : null;
      const prevEndlessBestCorrect = prevEndlessRec ? Math.max(0, Number(prevEndlessRec.correct) || 0) : 0;
      const hasCompletedEndlessMatch = Boolean(
        prevEndlessRec && (typeof prevEndlessRec.finishedMatches === 'number' ? prevEndlessRec.finishedMatches >= 1 : true)
      );
      session.endlessBestCutinEligible = Boolean(isStage5Endless && hasCompletedEndlessMatch);
      session.endlessBaselineBest = prevEndlessBestCorrect;
      session.endlessBestCutinShown = false;
      session.endlessGaugeBroken = false;
      session.endlessConsecutiveLow = 0;
      if (isStage5Endless) {
        const built = buildEndlessDeck(initialBufferCount, 1, 0);
        session.deck = built.deck;
        session.endlessConsecutiveLow = built.consecutiveLowCount;
      } else {
        session.deck = buildDeck(initialBufferCount, stageMeta.difficulties, stageMeta.difficultyWeights);
      }
      session.results = new Array(session.deck.length).fill(null);
      session.index = 0;
      session.answeredCount = 0;
      session.correctCount = 0;
      session.passCount = 0;
      session.usedOneCharHint = Boolean(gameSettings.oneCharHint);
      session.startedOneLife = Boolean(gameSettings.hardcore);
      session.streak = 0;
      session.maxHearts = maxH;
      session.hearts = maxH;
      session.questionTimeLimit = getQuestionTimeLimit(session.deck[0]);
      session.remainingSeconds = session.questionTimeLimit;
      session.elapsedMs = 0;
      session.elapsedSeconds = 0;

      setActiveStage(currentStageId);
      if (window.SCPBgm) {
        window.SCPBgm.setEnabled(gameSettings.soundEnabled);
        if (typeof window.SCPBgm.setCalmPlayMusic === 'function') {
          window.SCPBgm.setCalmPlayMusic(gameSettings.calmPlayMusic);
        }
        window.SCPBgm.setDucked(false);
        window.SCPBgm.playForStage(currentStageId);
      }
      applyPlayModeUI();
      updateEndlessGauge({ reset: true });
      updateTimerDisplay();
      renderHearts();
      refreshMobileQuizViewportLock();
      loadQuestion(initialDelayMs, { deferFlip });
      if (isLandscapeLocked) {
        pausedByLandscape = true;
        session.isPaused = true;
        pauseQuestionReading();
        if (window.SCPBgm) window.SCPBgm.setDucked(true);
      }
    }

    function startLoungeQuiz(loungeCfg = {}, initialDelayMs = 360, { keepCurtain = false, keepPlayCurtain = false, deferFlip = false } = {}) {
      cancelFirstHomeTutorialPrompt();
      forceCloseCutin();
      if (window.PlayCutins) window.PlayCutins.stopFinishCutin();
      if (resultTransition) resultTransition.resetToPlay({ keepCurtain, keepPlayCurtain });
      else stageEl.style.visibility = 'visible';
      cancelQuestionReading();
      clearInterval(session.timerId);
      clearTimeout(session.flipDelayId);
      session.pendingFlipOnResume = false;
      pausedByLandscape = false;

      ['pause-modal', 'pass-confirm-modal', 'quiz-end-modal'].forEach((id) => {
        const d = $(id);
        if (d && d.open) d.close();
      });

      gameSettings = loadGameSettings();
      const normalized = normalizeLoungeConfig(loungeCfg);
      session.active = true;
      session.isPaused = false;
      session.isFlipping = false;
      session.isReading = false;
      session.isTransitioning = Boolean(keepPlayCurtain);
      session.isLounge = true;
      session.isEndless = false;
      session.endlessBestCutinEligible = false;
      session.endlessGaugeBroken = false;
      session.targetCorrect = null;
      session.stage5PassUsed = 0;
      session.stage5PassCooldown = false;
      session.loungeDifficulty = normalized.difficulty;
      session.loungeDifficultyLabel = normalized.difficultyLabel;
      session.loungeQuestionCount = normalized.questionCount;
      session.deck = buildDeck(
        normalized.questionCount,
        LOUNGE_DIFF_FILTERS[normalized.difficulty],
        LOUNGE_DIFF_WEIGHTS[normalized.difficulty]
      );
      session.results = new Array(session.deck.length).fill(null);
      session.index = 0;
      session.answeredCount = 0;
      session.correctCount = 0;
      session.passCount = 0;
      session.usedOneCharHint = Boolean(gameSettings.oneCharHint);
      session.startedOneLife = false;
      session.streak = 0;
      session.hearts = 99;
      session.remainingSeconds = 0;
      session.elapsedMs = 0;
      session.elapsedSeconds = 0;

      if (window.SCPBgm) {
        window.SCPBgm.setEnabled(gameSettings.soundEnabled);
        if (typeof window.SCPBgm.setCalmPlayMusic === 'function') {
          window.SCPBgm.setCalmPlayMusic(gameSettings.calmPlayMusic);
        }
        window.SCPBgm.setDucked(false);
        window.SCPBgm.playForLounge(normalized.difficulty);
      }
      applyPlayModeUI();
      updateEndlessGauge({ reset: true });
      updateTimerDisplay();
      refreshMobileQuizViewportLock();
      loadQuestion(initialDelayMs, { deferFlip });
      if (isLandscapeLocked) {
        pausedByLandscape = true;
        session.isPaused = true;
        pauseQuestionReading();
        if (window.SCPBgm) window.SCPBgm.setDucked(true);
      }
    }

    function advanceQuestion() {
      session.index += 1;
      if (session.isEndless) {
        // Stage 4 Endless: dynamically continue difficulty progression & consecutive-low override across batches!
        if (session.index >= session.deck.length) {
          const seenIds = new Set(session.deck.map((q) => q && q.id).filter(Boolean));
          const built = buildEndlessDeck(50, session.deck.length + 1, session.endlessConsecutiveLow || 0, seenIds);
          session.endlessConsecutiveLow = built.consecutiveLowCount;
          session.deck.push(...built.deck);
          session.results.push(...new Array(built.deck.length).fill(null));
        }
        loadQuestion(180);
        return;
      }
      if (!session.isLounge) {
        // Stage 1-3: Win upon reaching targetCorrect; otherwise keep supplying weighted questions (unlimited passes)
        if (session.targetCorrect && session.correctCount >= session.targetCorrect) {
          finishQuiz('clear');
          return;
        }
        if (session.index >= session.deck.length) {
          const stageMeta = getStageMeta(currentStageId);
          const seenIds = new Set(session.deck.map((q) => q && q.id).filter(Boolean));
          const more = buildDeck(40, stageMeta.difficulties, stageMeta.difficultyWeights, seenIds);
          session.deck.push(...more);
          session.results.push(...new Array(more.length).fill(null));
        }
        loadQuestion(180);
        return;
      }
      // Lounge: fixed selected question count (5 / 10 / 15 / 20)
      if (session.index >= session.deck.length) {
        finishQuiz('clear');
        return;
      }
      loadQuestion(180);
    }

    function handleAnswerSubmit(rawInput, isPass = false) {
      if (!session.active || session.isTransitioning || session.isPaused || session.isFlipping) return;

      if (isPass && session.isEndless && session.stage5PassCooldown) {
        triggerJokerPassTaunt();
        return;
      }

      const q = currentQuestion();
      const normUser = isPass ? '' : normalizeAnswer(rawInput);

      if (!isPass && !normUser) {
        updateInputErrorState('empty');
        flashInputError();
        return;
      }

      const isCorrect = !isPass && matchesQuestionAnswer(rawInput, q);
      cancelQuestionReading();
      clearInterval(session.timerId);
      session.answeredCount += 1;

      const input = $('quiz-input');
      const passBtn = $('btn-pass-question');
      if (mode === 'mobile' && input) input.blur();
      if (input) input.disabled = true;
      if (passBtn) passBtn.disabled = true;

      if (isCorrect) {
        session.correctCount += 1;
        session.streak += 1;
        if (session.isEndless && session.stage5PassCooldown) {
          session.stage5PassCooldown = false;
        }
        session.results[session.index] = 'correct';
        persistQuizAnswerRecord({
          questionId: q.id,
          question: q.question,
          userAnswer: rawInput.trim(),
          correctAnswer: q.answer,
          isCorrect: true,
          isEndless: session.isEndless,
          answeredCount: session.answeredCount,
          correctCount: session.correctCount,
        });
        syncRecordsToHomeIframe();
        updateProgressHUD();
        updateGoalGauge(true);
        if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
          window.SCPBgm.playSfx('correct');
        }

        const reachedStageGoal = !session.isLounge && !session.isEndless
          && session.targetCorrect && session.correctCount >= session.targetCorrect;

        const shouldShowBestUpdateCutin = Boolean(
          session.isEndless
          && session.endlessBestCutinEligible
          && !session.endlessBestCutinShown
          && session.correctCount > session.endlessBaselineBest
        );
        if (shouldShowBestUpdateCutin) {
          session.endlessBestCutinShown = true;
        }
        const shouldAnimateEndlessBreakthrough = Boolean(
          session.isEndless
          && session.endlessBestCutinEligible
          && !session.endlessGaugeBroken
          && session.correctCount > session.endlessBaselineBest
        );
        const shouldAnimateEndlessBadgePop = Boolean(
          session.isEndless
          && session.endlessBestCutinEligible
          && session.endlessGaugeBroken
        );

        triggerCutin({
          isCorrect: true,
          isBestUpdate: shouldShowBestUpdateCutin,
          sub: formatAnswerCutinSub(q),
          badgeText: '',
          onDone: () => {
            if (shouldAnimateEndlessBreakthrough) {
              updateEndlessGauge({ animateBreakthrough: true });
            } else if (shouldAnimateEndlessBadgePop) {
              updateEndlessGauge({ animateBadgePop: true });
            }
            if (reachedStageGoal) {
              finishQuiz('clear');
            } else {
              advanceQuestion();
            }
          },
        });
      } else if (isPass) {
        // Passing NEVER reduces hearts; Stage 5 triggers 1-question Joker lock after 3 passes!
        session.passCount += 1;
        session.streak = 0;
        if (session.isEndless) {
          session.stage5PassUsed += 1;
          if (session.stage5PassUsed >= STAGE5_PASS_LIMIT) {
            session.stage5PassUsed = 0;
            session.stage5PassCooldown = true;
          }
        }
        session.results[session.index] = 'wrong';
        persistQuizAnswerRecord({
          questionId: q.id,
          question: q.question,
          userAnswer: 'パス',
          correctAnswer: q.answer,
          isCorrect: false,
          isEndless: session.isEndless,
          answeredCount: session.answeredCount,
          correctCount: session.correctCount,
        });
        syncRecordsToHomeIframe();
        updateProgressHUD();
        updatePassButtonUI();
        if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
          window.SCPBgm.playSfx('pass');
        }

        triggerCutin({
          isCorrect: false,
          sub: formatAnswerCutinSub(q),
          isPass: true,
          badgeText: '',
          onDone: () => advanceQuestion(),
        });
      } else {
        session.streak = 0;
        if (!session.isLounge) {
          session.hearts -= 1;
          renderHearts();
        }
        if (session.isEndless && session.stage5PassCooldown) {
          session.stage5PassCooldown = false;
        }
        session.results[session.index] = 'wrong';
        persistQuizAnswerRecord({
          questionId: q.id,
          question: q.question,
          userAnswer: rawInput.trim(),
          correctAnswer: q.answer,
          isCorrect: false,
          isEndless: session.isEndless,
          answeredCount: session.answeredCount,
          correctCount: session.correctCount,
        });
        syncRecordsToHomeIframe();
        updateProgressHUD();
        if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
          window.SCPBgm.playSfx('wrong');
        }

        triggerCutin({
          isCorrect: false,
          sub: formatAnswerCutinSub(q),
          isPass: false,
          badgeText: 'MISS',
          onDone: () => {
            if (!session.isLounge && session.hearts <= 0) {
              finishQuiz('hearts');
            } else {
              advanceQuestion();
            }
          },
        });
      }
    }

    function finishQuiz(reason) {
      const input = $('quiz-input');
      const passBtn = $('btn-pass-question');
      if (input) {
        input.blur();
        input.disabled = true;
      }
      exitMobileQuizViewportLock();
      if (passBtn) passBtn.disabled = true;

      session.active = false;
      session.isTransitioning = true;
      cancelQuestionReading();
      clearInterval(session.timerId);
      clearTimeout(session.cutinTimerId);
      clearTimeout(session.flipDelayId);

      // Unlock next stage immediately upon clear (Stage 1->2, 2->3, 3->4 Joker)
      const stageMetaAtWin = !session.isLounge ? getStageMeta(currentStageId) : null;
      const isFirstStage4Clear = Boolean(
        stageMetaAtWin
        && stageMetaAtWin.id === 3
        && reason === 'clear'
        && !isStage5Unlocked()
      );
      if (stageMetaAtWin && reason === 'clear') {
        const nextUnlock = Math.max(loadMaxUnlockedStage(), Math.min(STAGES.length, stageMetaAtWin.id + 1));
        saveMaxUnlockedStage(nextUnlock);
        if (stageMetaAtWin.id >= 3) {
          setStage5Unlocked(true);
        }
        syncProgressToHomeIframe();
      }

      let stage3FirstClearIsNewBest = false;
      if (isFirstStage4Clear) {
        stage3FirstClearIsNewBest = evaluateAndSaveBestRecord(
          'stage:3',
          session.correctCount,
          session.elapsedSeconds,
          true
        );
      }

      // Record completed Stage 4 Endless FINISH match immediately (aborted matches never reach finishQuiz!)
      let stage4IsNewBest = false;
      if (stageMetaAtWin && stageMetaAtWin.id === JOKER_STAGE_ID) {
        const recsBefore = loadBestRecords();
        const prevFinished = Math.max(0, Number(recsBefore['stage:4'] && recsBefore['stage:4'].finishedMatches) || 0);
        stage4IsNewBest = evaluateAndSaveBestRecord(
          'stage:4',
          session.correctCount,
          session.elapsedSeconds,
          true
        );
        const recsAfter = loadBestRecords();
        if (recsAfter['stage:4']) {
          recsAfter['stage:4'].finishedMatches = prevFinished + 1;
          saveBestRecords(recsAfter);
        }
      }

      const launchResultTransition = () => {
        if (resultTransition) {
          if (session.isLounge) {
            // Lounge has NO win/lose — skip WIN/LOSE and go directly into Lounge Result printing transition!
            const recordKey = getLoungeRecordKey(session.loungeDifficulty, session.deck.length);
            const isNewBest = evaluateAndSaveBestRecord(
              recordKey,
              session.correctCount,
              session.elapsedSeconds,
              true
            );
            const loungeTotal = Math.max(1, session.deck.length);
            const loungePassRate = Math.round((session.passCount / loungeTotal) * 100);
            resultTransition.playDetailDirect({
              isLounge: true,
              difficulty: session.loungeDifficulty,
              difficultyLabel: session.loungeDifficultyLabel,
              correctCount: session.correctCount,
              totalCount: session.deck.length,
              passCount: session.passCount,
              passRatePct: loungePassRate,
              noHintClear: false,
              oneLifeClear: false,
              timeText: formatTime(session.elapsedSeconds),
              isNewBest,
              onComplete: () => {
                session.isTransitioning = false;
              },
            });
            return;
          }

          const meta = getStageMeta(currentStageId);

          // First-time Stage 3 clear: Stage 4 (Joker) is ALREADY persisted unlocked at victory;
          // fade out -> fade in to Stage 4 (Joker) unlock cinematic -> fade to Stage 3 WIN screen!
          if (isFirstStage4Clear) {
            const totalAnsweredS3 = Math.max(1, session.answeredCount);
            const passRateS3 = Math.round((session.passCount / totalAnsweredS3) * 100);
            triggerStage5UnlockCinematic({
              withFinishCutin: false,
              stage4WinPayload: {
                stageId: 3,
                stageLabel: meta.label,
                stageName: meta.name,
                correctCount: session.correctCount,
                totalCount: totalAnsweredS3,
                scoreText: `${session.correctCount} / ${totalAnsweredS3}`,
                passCount: session.passCount,
                passRatePct: passRateS3,
                noHintClear: !session.usedOneCharHint,
                oneLifeClear: Boolean(session.startedOneLife),
                heartsLeft: session.hearts,
                maxHearts: session.maxHearts || getMaxHearts(),
                timeText: formatTime(session.elapsedSeconds),
                isNewBest: stage3FirstClearIsNewBest,
              },
            });
            return;
          }

          if (meta.id === JOKER_STAGE_ID) {
            // Stage 4 (Joker Endless) unifies WIN/LOSE into the Joker-King FINISH! screen!
            const totalAnswered = Math.max(1, session.answeredCount || session.deck.length);
            const passRateS4 = Math.round((session.passCount / totalAnswered) * 100);
            resultTransition.play({
              outcome: 'finish',
              stageId: JOKER_STAGE_ID,
              stageLabel: meta.label,
              stageName: meta.name,
              correctCount: session.correctCount,
              totalCount: totalAnswered,
              scoreText: `${session.correctCount} / ${totalAnswered}`,
              passCount: session.passCount,
              passRatePct: passRateS4,
              noHintClear: !session.usedOneCharHint,
              oneLifeClear: Boolean(session.startedOneLife),
              heartsLeft: session.hearts,
              maxHearts: session.maxHearts || getMaxHearts(),
              timeText: formatTime(session.elapsedSeconds),
              isNewBest: stage4IsNewBest,
              autoAdvanceToDetail: false,
              onComplete: () => {
                session.isTransitioning = false;
              },
            });
            return;
          }

          const outcome = reason === 'clear' ? 'win' : 'lose';
          const totalAnsweredStage = Math.max(1, session.answeredCount);
          const passRateStage = Math.round((session.passCount / totalAnsweredStage) * 100);
          const isNewBestStage = outcome === 'win'
            ? evaluateAndSaveBestRecord(
                `stage:${meta.id}`,
                session.correctCount,
                session.elapsedSeconds,
                true
              )
            : false;
          resultTransition.play({
            outcome,
            stageId: meta.id,
            stageLabel: meta.label,
            stageName: meta.name,
            correctCount: session.correctCount,
            totalCount: totalAnsweredStage,
            scoreText: `${session.correctCount} / ${totalAnsweredStage}`,
            passCount: session.passCount,
            passRatePct: passRateStage,
            noHintClear: outcome === 'win' && !session.usedOneCharHint,
            oneLifeClear: outcome === 'win' && Boolean(session.startedOneLife),
            heartsLeft: session.hearts,
            maxHearts: session.maxHearts || getMaxHearts(),
            timeText: formatTime(session.elapsedSeconds),
            isNewBest: isNewBestStage,
            autoAdvanceToDetail: false,
            onComplete: () => {
              session.isTransitioning = false;
            },
          });
          return;
        }

        session.isTransitioning = false;
        const titleEl = $('quiz-end-title');
        if (titleEl) {
          titleEl.classList.remove('is-danger');
          if (reason === 'clear') {
            titleEl.textContent = 'クリア！';
          } else if (reason === 'timeup') {
            titleEl.textContent = 'タイムアップ';
            titleEl.classList.add('is-danger');
          } else {
            titleEl.textContent = 'ライフ切れ';
            titleEl.classList.add('is-danger');
          }
        }
        const correctEl = $('quiz-end-correct');
        const timeEl = $('quiz-end-time');
        if (correctEl) correctEl.textContent = `${session.correctCount} / ${session.deck.length}`;
        if (timeEl) timeEl.textContent = formatTime(session.elapsedSeconds);

        const endDialog = $('quiz-end-modal');
        if (endDialog && !endDialog.open) {
          endDialog.showModal();
        }
      };

      if (window.PlayCutins && typeof window.PlayCutins.playFinishCutin === 'function') {
        window.PlayCutins.playFinishCutin(launchResultTransition);
      } else {
        launchResultTransition();
      }
    }

    // -----------------------------------------------------------------------
    // Native <dialog> Modals (Pause, Pass-Confirm at 1 Heart, End Result)
    // -----------------------------------------------------------------------
    function openPauseModal() {
      if (!session.active || session.isTransitioning || session.isPaused) return;
      const dlg = $('pause-modal');
      if (!dlg || dlg.open) return;
      if (isMobileQuizViewport()) {
        const inp = $('quiz-input');
        if (inp) inp.blur();
        scheduleMobileViewportSettle();
      }
      session.isPaused = true;
      pauseQuestionReading();
      if (window.SCPBgm) window.SCPBgm.setDucked(true);
      dlg.showModal();
    }

    function openPassConfirmModal() {
      if (!session.active || session.isTransitioning || session.isPaused || session.isFlipping) return;
      const dlg = $('pass-confirm-modal');
      if (!dlg || dlg.open) return;
      session.isPaused = true;
      pauseQuestionReading();
      if (window.SCPBgm) window.SCPBgm.setDucked(true);
      dlg.showModal();
    }

    function bindDialogs() {
      const pauseDlg = $('pause-modal');
      if (pauseDlg) {
        pauseDlg.addEventListener('close', () => {
          const action = pauseDlg.returnValue;
          pauseDlg.returnValue = '';
          session.isPaused = false;
          if (window.SCPBgm) window.SCPBgm.setDucked(false);
          if (action === 'abort') {
            forceCloseCutin();
            if (window.PlayCutins) window.PlayCutins.stopFinishCutin();
            cancelQuestionReading();
            clearInterval(session.timerId);
            clearTimeout(session.flipDelayId);
            session.active = false;
            session.isTransitioning = true;
            const inp = $('quiz-input');
            const passBtn = $('btn-pass-question');
            if (inp) { inp.blur(); inp.disabled = true; }
            if (passBtn) passBtn.disabled = true;
            exitMobileQuizViewportLock();
            if (resultTransition) {
              resultTransition.transitionFadeToHome({
                onComplete: () => {
                  session.isTransitioning = false;
                },
              });
            }
          } else {
            resumeQuestionReading();
            if (mode === 'pc' && session.active && !session.isFlipping) {
              const inp = $('quiz-input');
              if (inp && !inp.disabled) inp.focus({ preventScroll: true });
            }
          }
        });

        const resumeBtn = $('btn-pause-resume');
        if (resumeBtn) resumeBtn.addEventListener('click', () => closeTopLayerDialog(pauseDlg, 'resume'));
        const restartBtn = $('btn-pause-restart');
        if (restartBtn) restartBtn.addEventListener('click', () => closeTopLayerDialog(pauseDlg, 'abort'));
      }

      const passDlg = $('pass-confirm-modal');
      if (passDlg) {
        passDlg.addEventListener('close', () => {
          const action = passDlg.returnValue;
          passDlg.returnValue = '';
          session.isPaused = false;
          if (action === 'confirm') {
            handleAnswerSubmit('', true);
          } else {
            resumeQuestionReading();
          }
        });

        const cancelBtn = $('btn-pass-cancel');
        if (cancelBtn) cancelBtn.addEventListener('click', () => closeTopLayerDialog(passDlg, 'cancel'));
        const confirmBtn = $('btn-pass-confirm');
        if (confirmBtn) confirmBtn.addEventListener('click', () => closeTopLayerDialog(passDlg, 'confirm'));
      }

      const endDlg = $('quiz-end-modal');
      if (endDlg) {
        endDlg.addEventListener('close', () => {
          const action = endDlg.returnValue;
          endDlg.returnValue = '';
          if (action === 'replay' || action === '') {
            startQuiz(320);
          }
        });
        const replayBtn = $('btn-quiz-replay');
        if (replayBtn) replayBtn.addEventListener('click', () => closeTopLayerDialog(endDlg, 'replay'));
      }
    }

    // -----------------------------------------------------------------------
    // Core Event Bindings (Input, IME-safe Enter, Mobile blur/scroll, Buttons)
    // -----------------------------------------------------------------------
    function bindCoreEvents() {
      const qScroll = $('quiz-q-scroll');
      if (qScroll) {
        qScroll.addEventListener('scroll', updateQuestionScrollFade, { passive: true });
        qScroll.addEventListener('wheel', () => {
          session.userScrolledQuestion = true;
        }, { passive: true });
        qScroll.addEventListener('touchmove', () => {
          session.userScrolledQuestion = true;
        }, { passive: true });
      }

      // Lock scroll & zoom completely: ONLY #quiz-q-scroll may scroll; pinch/double-tap/ctrl zoom disabled
      document.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          return;
        }
        if (!e.target || !e.target.closest('#quiz-q-scroll')) {
          e.preventDefault();
        }
      }, { passive: false });

      document.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length > 1) {
          e.preventDefault();
        }
      }, { passive: false });

      document.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches.length > 1) {
          e.preventDefault();
          return;
        }
        const scrollBox = e.target && e.target.closest('#quiz-q-scroll');
        if (!scrollBox || scrollBox.scrollHeight <= scrollBox.clientHeight + 1) {
          e.preventDefault();
        }
      }, { passive: false });

      ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
        document.addEventListener(evtName, (e) => {
          e.preventDefault();
        }, { passive: false });
      });

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key)) {
          e.preventDefault();
        }
      });

      const input = $('quiz-input');
      if (input) {
        input.addEventListener('focus', () => {
          if (mobileBlurTimer) {
            clearTimeout(mobileBlurTimer);
            mobileBlurTimer = null;
          }
          if (isMobileQuizViewport()) {
            scheduleMobileViewportSettle();
          }
        });

        input.addEventListener('blur', () => {
          if (isMobileQuizViewport()) {
            if (mobileBlurTimer) clearTimeout(mobileBlurTimer);
            mobileBlurTimer = setTimeout(() => {
              mobileBlurTimer = null;
              scheduleMobileViewportSettle();
            }, 120);
          }
        });

        // IME-safe Enter handling (Modern Web Guidance)
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) {
            e.preventDefault();
          }
        });

        input.addEventListener('compositionend', () => {
          const invalid = hasInvalidChars(input.value);
          updateInputErrorState(invalid ? 'invalid' : 'none');
          if (invalid) flashInputError();
        });

        input.addEventListener('input', () => {
          const invalid = hasInvalidChars(input.value);
          updateInputErrorState(invalid ? 'invalid' : 'none');
        });
      }

      // Mobile submit button: prevent blur before click fires
      const submitBtn = $('btn-submit-answer');
      if (submitBtn) {
        submitBtn.addEventListener('mousedown', (e) => {
          if (mode === 'mobile') e.preventDefault();
        });
      }

      const form = $('quiz-form');
      if (form && input) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          if (hasInvalidChars(input.value)) {
            updateInputErrorState('invalid');
            flashInputError();
            return;
          }
          handleAnswerSubmit(input.value, false);
        });
      }

      const passBtn = $('btn-pass-question');
      if (passBtn) {
        passBtn.addEventListener('click', () => {
          if (!session.active || session.isTransitioning || session.isPaused || session.isFlipping) return;
          if (session.isEndless && session.stage5PassCooldown) {
            triggerJokerPassTaunt();
            return;
          }
          handleAnswerSubmit('', true);
        });
      }

      const pauseBtn = $('btn-pause-quiz');
      if (pauseBtn) {
        pauseBtn.addEventListener('click', openPauseModal);
      }

      // Auto-pause when tab becomes hidden
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && session.active && !session.isPaused && !session.isTransitioning) {
          openPauseModal();
        }
      });
    }

    // Interactive Live-Demo Tutorial Controller (Non-interactive stage demos + spotlight cutout)
    const playDemoHooks = {
      enterDemoPlay: (demoQ) => {
        forceCloseCutin();
        if (window.PlayCutins) window.PlayCutins.stopFinishCutin();
        cancelQuestionReading();
        clearInterval(session.timerId);
        clearTimeout(session.flipDelayId);
        session.active = false;
        session.isPaused = false;
        session.isFlipping = false;
        session.isTransitioning = false;
        session.isLounge = false;
        session.isEndless = false;
        session.targetCorrect = 5;
        session.correctCount = 2;
        session.stage5PassUsed = 0;
        session.stage5PassCooldown = false;
        session.deck = Array.from({ length: 10 }, () => demoQ);
        session.results = new Array(10).fill(null);
        session.index = 0;
        session.maxHearts = MAX_HEARTS;
        session.hearts = MAX_HEARTS;
        session.questionTimeLimit = getQuestionTimeLimit(demoQ);
        session.remainingSeconds = session.questionTimeLimit;
        session.hintCharIndex = -1;

        setActiveStage(1);
        applyPlayModeUI();
        updateProgressHUD();
        updateTimerDisplay();
        renderHearts();
        renderAnswerCircles(demoQ.answer, -1);
        clearQuestionText();

        const inp = $('quiz-input');
        const passBtn = $('btn-pass-question');
        if (inp) {
          inp.value = '';
          inp.disabled = true;
        }
        if (passBtn) passBtn.disabled = true;
        updateInputErrorState('none');
        cardPhysics.setFaceDown();
      },
      demoCardFlip: (demoQ) => {
        clearQuestionText();
        cardPhysics.setFaceDown();
        session.flipDelayId = setTimeout(() => {
          session.flipDelayId = null;
          cardPhysics.flipToFront(() => {
            renderTypewriter(demoQ.question);
          });
        }, 220);
      },
      demoShowFullQuestion: (demoQ) => {
        clearTimeout(session.flipDelayId);
        cardPhysics.setFaceUp();
        const container = $('quiz-question-text');
        if (!container || !container.textContent) {
          renderTypewriter(demoQ.question);
        }
        if (container) container.classList.add('is-instant');
      },
      demoSetTimer: (sec, limit) => {
        session.questionTimeLimit = limit || 4;
        session.remainingSeconds = sec;
        const box = $('quiz-timer-box');
        const timerEl = $('quiz-timer');
        const formatted = formatTime(sec);
        if (timerEl) timerEl.textContent = formatted;
        if (box) {
          box.classList.toggle('is-warning', sec <= 1);
          box.setAttribute('aria-label', `この問題の残り時間 ${formatted}`);
        }
      },
      demoSetInput: (val) => {
        const inp = $('quiz-input');
        if (inp) inp.value = String(val || '');
      },
      demoTriggerCorrect: (ans) => {
        triggerCutin({
          isCorrect: true,
          sub: ans,
          badgeText: '',
        });
      },
      demoClearCutin: () => {
        forceCloseCutin();
      },
      exitDemoPlay: () => {
        forceCloseCutin();
        cancelQuestionReading();
        clearInterval(session.timerId);
        clearTimeout(session.flipDelayId);
        const inp = $('quiz-input');
        if (inp) inp.value = '';
      },
    };

    function syncSettingsToHomeIframe() {
      if (resultTransition && resultTransition.homeIframe && resultTransition.homeIframe.contentWindow) {
        try {
          resultTransition.homeIframe.contentWindow.postMessage(
            { type: 'scp-sync-settings', settings: { ...gameSettings } },
            MSG_ORIGIN
          );
        } catch (_) {}
      }
    }

    function syncProgressToHomeIframe() {
      if (resultTransition && resultTransition.homeIframe && resultTransition.homeIframe.contentWindow) {
        try {
          resultTransition.homeIframe.contentWindow.postMessage(
            {
              type: 'scp-sync-progress',
              maxUnlockedStage: loadMaxUnlockedStage(),
              stage5Unlocked: isStage5Unlocked(),
            },
            MSG_ORIGIN
          );
        } catch (_) {}
      }
    }

    function syncRecordsToHomeIframe() {
      if (resultTransition && resultTransition.homeIframe && resultTransition.homeIframe.contentWindow) {
        try {
          resultTransition.homeIframe.contentWindow.postMessage({ type: 'scp-sync-records' }, MSG_ORIGIN);
        } catch (_) {}
      }
    }

    if (resultTransition && resultTransition.homeIframe) {
      resultTransition.homeIframe.addEventListener('load', () => {
        syncSettingsToHomeIframe();
        syncProgressToHomeIframe();
        syncRecordsToHomeIframe();
      });
    }

    const tutorial = window.QuizTutorial
      ? new window.QuizTutorial({
          containerEl: stageEl.parentElement,
          device: mode,
          resultTransition,
          playDemoHooks,
        })
      : null;

    let pendingFirstHomePrompt = null;
    let cancelFirstHomeTutorialPrompt = () => {};
    let isLandscapeLocked = false;
    let pausedByLandscape = false;

    function initMobileLandscapeGuard() {
      if (mode !== 'mobile') return;
      const landscapeDlg = $('mobile-landscape-dialog');
      if (!landscapeDlg || !window.matchMedia) return;

      const landscapeMq = window.matchMedia('(orientation: landscape) and (max-height: 540px) and (min-width: 500px)');

      landscapeDlg.addEventListener('cancel', (e) => {
        if (isLandscapeLocked) e.preventDefault();
      });

      const syncLandscape = () => {
        const shouldLock = Boolean(landscapeMq.matches);
        if (shouldLock && !isLandscapeLocked) {
          isLandscapeLocked = true;
          const inp = $('quiz-input');
          if (inp && document.activeElement === inp) inp.blur();
          if (session.active && !session.isTransitioning && !session.isPaused) {
            pausedByLandscape = true;
            session.isPaused = true;
            pauseQuestionReading();
            if (window.SCPBgm) window.SCPBgm.setDucked(true);
          }
          if (!landscapeDlg.open) {
            try {
              landscapeDlg.showModal();
            } catch (_) {
              landscapeDlg.setAttribute('open', '');
            }
          }
        } else if (!shouldLock && isLandscapeLocked) {
          isLandscapeLocked = false;
          if (landscapeDlg.open) {
            try {
              landscapeDlg.close();
            } catch (_) {
              landscapeDlg.removeAttribute('open');
            }
          }
          if (pausedByLandscape) {
            pausedByLandscape = false;
            const pauseOpen = Boolean($('pause-modal') && $('pause-modal').open);
            const passOpen = Boolean($('pass-confirm-modal') && $('pass-confirm-modal').open);
            if (!pauseOpen && !passOpen) {
              session.isPaused = false;
              if (window.SCPBgm) window.SCPBgm.setDucked(false);
              if (session.active && !session.isTransitioning) {
                resumeQuestionReading();
              }
            }
          }
          syncVisualViewport();
        }
      };

      if (typeof landscapeMq.addEventListener === 'function') {
        landscapeMq.addEventListener('change', syncLandscape);
      } else if (typeof landscapeMq.addListener === 'function') {
        landscapeMq.addListener(syncLandscape);
      }
      window.addEventListener('resize', syncLandscape);
      window.addEventListener('orientationchange', syncLandscape);
      syncLandscape();
    }

    const introFlow = window.IntroFlowController
      ? new window.IntroFlowController({
          containerEl: stageEl.parentElement,
          device: mode,
          onApplySoundChoice: (soundOn) => {
            applyGameSettings({ ...gameSettings, soundEnabled: Boolean(soundOn) });
            syncSettingsToHomeIframe();
          },
          onEnterHome: ({ phase }) => {
            if (phase === 'midpoint') {
              if (resultTransition) {
                resultTransition.showHomeImmediate(currentStageId);
                syncSettingsToHomeIframe();
              }
            } else if (phase === 'complete') {
              if (typeof pendingFirstHomePrompt === 'function') {
                pendingFirstHomePrompt();
              }
            }
          },
        })
      : null;

    // Boot
    bindDialogs();
    bindCoreEvents();
    initMobileLandscapeGuard();

    if (window.PlayCutins) {
      window.PlayCutins.hydrateFinishCutinImages();
      if (window.PlayCutins.CutinEngine && typeof window.PlayCutins.CutinEngine.prewarm === 'function') {
        if (window.requestIdleCallback) {
          window.requestIdleCallback(() => window.PlayCutins.CutinEngine.prewarm());
        } else {
          setTimeout(() => window.PlayCutins.CutinEngine.prewarm(), 300);
        }
      }
    }

    // Receive settings updates, device switch requests, Tutorial, Lounge, and PLAY clicks from embedded Home Screen
    // First-visit PLAY tutorial prompt abolished — launch directly!
    const handlePlayLaunchRequest = (launchGame) => {
      launchGame();
    };

    // Stage 4 First-Unlock Cinematic Coordinator (Stage 3 Victory -> Immediate Unlock Persistence ->
    // FINISH -> Fade Out -> Fade In WARNING! + 10s Boss Unlock -> Fade to Stage 3 WIN Screen!)
    let isStage5UnlockAnimating = false;
    let stage5UnlockFallbackTimer = 0;
    let stage5UnlockCompleteCb = null;
    let pendingStage4WinPayload = null;
    let unlockInputShieldEl = null;

    function setUnlockInputShield(active) {
      if (active) {
        if (!unlockInputShieldEl) {
          const shield = document.createElement('div');
          shield.id = 'stage4-unlock-input-shield';
          shield.setAttribute('aria-hidden', 'true');
          shield.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:all;touch-action:none;background:transparent;cursor:default;';
          document.body.appendChild(shield);
          unlockInputShieldEl = shield;
        }
        if (stageEl) stageEl.inert = true;
        if (resultTransition && resultTransition.homeLayerEl) resultTransition.homeLayerEl.inert = true;
        if (resultTransition && resultTransition.hostEl) resultTransition.hostEl.inert = true;
      } else {
        if (unlockInputShieldEl) {
          unlockInputShieldEl.remove();
          unlockInputShieldEl = null;
        }
        if (stageEl) stageEl.inert = false;
        if (resultTransition && resultTransition.homeLayerEl) {
          resultTransition.homeLayerEl.inert = resultTransition.state !== 'home';
        }
        if (resultTransition && resultTransition.hostEl) resultTransition.hostEl.inert = false;
      }
    }

    function blockUnlockInputEvent(e) {
      if (!isStage5UnlockAnimating) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    ['keydown', 'pointerdown', 'mousedown', 'touchstart', 'click', 'wheel'].forEach((evt) => {
      document.addEventListener(evt, blockUnlockInputEvent, { capture: true, passive: false });
    });

    function buildDefaultStage4WinPayload() {
      const meta = getStageMeta(3);
      const total = meta.questionCount || 5;
      return {
        stageId: 3,
        stageLabel: meta.label,
        stageName: meta.name,
        correctCount: total,
        totalCount: total,
        scoreText: `${total} / ${total}`,
        heartsLeft: getMaxHearts(),
        maxHearts: getMaxHearts(),
        timeText: '01:00',
        isNewBest: true,
      };
    }

    function finishStage5UnlockLock() {
      if (!isStage5UnlockAnimating) return;
      isStage5UnlockAnimating = false;
      clearTimeout(stage5UnlockFallbackTimer);
      stage5UnlockFallbackTimer = 0;
      setUnlockInputShield(false);
      setStage5Unlocked(true);
      if (resultTransition && resultTransition.homeIframe && resultTransition.homeIframe.contentWindow) {
        try {
          resultTransition.homeIframe.contentWindow.postMessage({ type: 'scp-set-stage5-visible', visible: true }, MSG_ORIGIN);
        } catch (_) {}
      }

      const winPayload = pendingStage4WinPayload;
      pendingStage4WinPayload = null;
      const cb = stage5UnlockCompleteCb;
      stage5UnlockCompleteCb = null;

      // Transition smoothly via dark fade into Stage 3's WIN screen!
      if (winPayload && resultTransition && typeof resultTransition.transitionFadeToWin === 'function') {
        setActiveStage(3);
        resultTransition.transitionFadeToWin({
          ...winPayload,
          onComplete: () => {
            session.isTransitioning = false;
            if (typeof cb === 'function') cb();
          },
        });
        return;
      }

      session.isTransitioning = false;
      if (window.SCPBgm) {
        window.SCPBgm.setDucked(false);
        window.SCPBgm.play('home', { fadeMs: 650 });
      }
      if (typeof cb === 'function') cb();
    }

    function triggerStage5UnlockCinematic({
      withFinishCutin = false,
      stage4WinPayload = null,
      transitionToStage4Win = true,
      onComplete,
    } = {}) {
      // Always persist Stage 4 Joker unlock immediately before starting the visual sequence!
      setStage5Unlocked(true);

      const resolvedWinPayload = transitionToStage4Win
        ? (stage4WinPayload || buildDefaultStage4WinPayload())
        : null;

      if (!resultTransition) {
        if (typeof onComplete === 'function') onComplete();
        return;
      }
      forceCloseCutin();
      cancelQuestionReading();
      clearInterval(session.timerId);
      clearTimeout(session.flipDelayId);
      session.active = false;
      session.isTransitioning = true;
      isStage5UnlockAnimating = true;
      setUnlockInputShield(true);
      pendingStage4WinPayload = resolvedWinPayload;
      stage5UnlockCompleteCb = typeof onComplete === 'function' ? onComplete : null;

      const input = $('quiz-input');
      const passBtn = $('btn-pass-question');
      if (input) { input.blur(); input.disabled = true; }
      if (passBtn) passBtn.disabled = true;

      const beginFadeToUnlockHome = () => {
        // Guard against missing/broken iframe: still recover cleanly to Stage 3 WIN with Stage 4 unlocked!
        const iframeWin = resultTransition.homeIframe && resultTransition.homeIframe.contentWindow;
        if (!iframeWin) {
          finishStage5UnlockLock();
          return;
        }
        if (resultTransition.homeLayerEl) resultTransition.homeLayerEl.inert = true;
        try {
          resultTransition.runCurtainFade(
            () => {
              // While obscured by dark curtain: switch directly to Home WITHOUT triggering home BGM or clearing curtain/lock!
              resultTransition.showHomeImmediate(1, { suppressBgm: true, keepCurtain: true, lockInput: true });
              if (window.SCPBgm) {
                window.SCPBgm.setDucked(false);
                window.SCPBgm.play('warning', { restart: true, fadeMs: 260 });
              }
              try {
                iframeWin.postMessage({ type: 'scp-stage5-unlock-prepare' }, MSG_ORIGIN);
              } catch (_) {
                finishStage5UnlockLock();
              }
            },
            () => {
              if (!isStage5UnlockAnimating) return;
              // Fade-in complete -> launch WARNING! pre-roll + 10.0s 13-frame Boss Unlock VFX sequence!
              try {
                iframeWin.postMessage({ type: 'scp-stage5-unlock-run' }, MSG_ORIGIN);
              } catch (_) {
                finishStage5UnlockLock();
                return;
              }
              clearTimeout(stage5UnlockFallbackTimer);
              stage5UnlockFallbackTimer = setTimeout(finishStage5UnlockLock, 15000);
            }
          );
        } catch (_) {
          finishStage5UnlockLock();
        }
      };

      if (withFinishCutin && window.PlayCutins && typeof window.PlayCutins.playFinishCutin === 'function') {
        window.PlayCutins.playFinishCutin(beginFadeToUnlockHome);
      } else {
        beginFadeToUnlockHome();
      }
    }

    window.addEventListener('message', (e) => {
      if (!isTrustedMessageOrigin(e.origin)) return;
      const expectedIframeWin = resultTransition && resultTransition.homeIframe
        ? resultTransition.homeIframe.contentWindow
        : null;
      if (!expectedIframeWin || e.source !== expectedIframeWin) return;
      if (!e.data) return;
      if (e.data.type === 'scp-audio-unlock') {
        if (window.SCPBgm) window.SCPBgm.unlock();
        return;
      }
      if (e.data.type === 'scp-bgm-play') {
        if (isStage5UnlockAnimating && e.data.track !== 'warning') return;
        if (window.SCPBgm && e.data.track) window.SCPBgm.play(e.data.track, e.data.opts || {});
        return;
      }
      if (e.data.type === 'scp-bgm-stop') {
        if (window.SCPBgm) window.SCPBgm.stop(e.data.fadeMs);
        return;
      }
      if (e.data.type === 'scp-sfx-play') {
        if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function' && e.data.key) {
          window.SCPBgm.playSfx(e.data.key);
        }
        return;
      }
      if (e.data.type === 'scp-stage5-unlock-phase') {
        if (typeof window.onStage5UnlockPhaseChange === 'function') {
          try { window.onStage5UnlockPhaseChange(e.data.phase, e.data.time); } catch (_) {}
        }
        return;
      }
      if (e.data.type === 'scp-stage5-unlock-done') {
        finishStage5UnlockLock();
        return;
      }
      if (isStage5UnlockAnimating) return;
      if (e.data.type === 'scp-settings-change') {
        applyGameSettings(e.data.settings);
        return;
      }
      if (e.data.type === 'scp-save-imported') {
        if (e.data.settings) applyGameSettings(e.data.settings);
        syncProgressToHomeIframe();
        return;
      }
      if (e.data.type === 'scp-start-tutorial') {
        cancelFirstHomeTutorialPrompt();
        if (tutorial && (!resultTransition || resultTransition.state === 'home')) {
          tutorial.markSeen('home');
          tutorial.open({ mode: 'hub' });
        }
        return;
      }
      if (!resultTransition || resultTransition.state !== 'home') return;
      if (e.data.type === 'scp-lounge-clicked') {
        cancelFirstHomeTutorialPrompt();
        // First-visit Lounge tutorial prompt abolished — open Lounge directly!
        if (tutorial) {
          tutorial.sendHomeCmd({ action: 'openLoungeFade' }, false);
        } else if (resultTransition.homeIframe && resultTransition.homeIframe.contentWindow) {
          resultTransition.homeIframe.contentWindow.postMessage({ type: 'scp-show-lounge' }, MSG_ORIGIN);
        }
        return;
      }
      if (e.data.type === 'scp-play-stage') {
        if (session.isTransitioning) return;
        const requestedStage = Number(e.data.stageId) || 1;
        if (!isStageUnlocked(requestedStage)) return;
        cancelFirstHomeTutorialPrompt();
        const meta = setActiveStage(requestedStage);
        handlePlayLaunchRequest(() => {
          if (session.isTransitioning) return;
          session.isTransitioning = true;
          resultTransition.transitionCurtainToPlay({
            stageId: meta.id,
            onComplete: () => {
              session.isTransitioning = false;
              triggerPreparedQuestionFlip(100);
            },
          });
        });
      } else if (e.data.type === 'scp-play-lounge') {
        if (session.isTransitioning) return;
        cancelFirstHomeTutorialPrompt();
        const loungeConfig = normalizeLoungeConfig(e.data);
        handlePlayLaunchRequest(() => {
          if (session.isTransitioning) return;
          session.isTransitioning = true;
          resultTransition.transitionCurtainToPlay({
            loungeConfig,
            onComplete: () => {
              session.isTransitioning = false;
              triggerPreparedQuestionFlip(100);
            },
          });
        });
      }
    });

    // Production Boot: Sound ON/OFF -> (1.0s Fade) -> Title -> (1.0s Fade) -> Home -> Play/Lounge
    // Shared Result Card Links (?result=1&...) open directly to the shared Result Card!
    syncVisualViewport();
    const urlParams = new URLSearchParams(window.location.search);
    const stageParam = parseInt(urlParams.get('stage') || '1', 10);
    setActiveStage(Number.isFinite(stageParam) ? stageParam : 1);

    const isSharedResultLink = urlParams.get('result') === '1';

    const scheduleFirstHomeTutorialPrompt = () => {
      cancelFirstHomeTutorialPrompt();
      if (!tutorial || tutorial.hasSeen('home')) return;
      let triggered = false;
      let promptTimerId = 0;
      let fallbackTimerId = 0;
      let loadHandler = null;
      const iframeEl = resultTransition && resultTransition.homeIframe ? resultTransition.homeIframe : null;

      cancelFirstHomeTutorialPrompt = () => {
        triggered = true;
        if (promptTimerId) { clearTimeout(promptTimerId); promptTimerId = 0; }
        if (fallbackTimerId) { clearTimeout(fallbackTimerId); fallbackTimerId = 0; }
        if (iframeEl && loadHandler) {
          iframeEl.removeEventListener('load', loadHandler);
          loadHandler = null;
        }
      };

      const triggerFirstHomePrompt = () => {
        if (triggered || tutorial.isActive || tutorial.isPrompting) return;
        if (session.active || session.isTransitioning) return;
        if (!resultTransition || resultTransition.state !== 'home' || tutorial.hasSeen('home')) return;
        cancelFirstHomeTutorialPrompt();
        tutorial.promptTutorialConfirm('home').then((accepted) => {
          tutorial.markSeen('home');
          if (accepted) {
            tutorial.open({ mode: 'hub' });
          }
        });
      };
      if (iframeEl) {
        let loaded = false;
        try {
          loaded = Boolean(
            iframeEl.contentDocument &&
            iframeEl.contentDocument.readyState === 'complete'
          );
        } catch (_) {}
        if (loaded) {
          promptTimerId = setTimeout(triggerFirstHomePrompt, 160);
        } else {
          loadHandler = () => {
            loadHandler = null;
            promptTimerId = setTimeout(triggerFirstHomePrompt, 160);
          };
          iframeEl.addEventListener('load', loadHandler, { once: true });
          fallbackTimerId = setTimeout(triggerFirstHomePrompt, 950);
        }
      } else {
        promptTimerId = setTimeout(triggerFirstHomePrompt, 160);
      }
    };

    pendingFirstHomePrompt = scheduleFirstHomeTutorialPrompt;

    // Keep Play stage strictly hidden on initial boot until a quiz actually launches
    stageEl.style.visibility = 'hidden';

    const releaseBootLock = () => {
      const cssReady = window.__SCP_CSS_READY__ && typeof window.__SCP_CSS_READY__.then === 'function'
        ? window.__SCP_CSS_READY__
        : Promise.resolve();
      cssReady.then(() => {
        requestAnimationFrame(() => {
          document.documentElement.classList.remove('scp-boot-sound-lock', 'scp-boot-result-lock');
        });
      });
    };

    if (isSharedResultLink && resultTransition) {
      const modeParam = String(urlParams.get('mode') || 'stage').toLowerCase();
      const isLoungeShared = modeParam === 'lounge';
      const defaultStageId = (modeParam === 'stage5' || modeParam === 'joker') ? JOKER_STAGE_ID : 1;
      const resolvedStageId = urlParams.get('stage') ? stageParam : defaultStageId;
      const meta = getStageMeta(resolvedStageId);
      setActiveStage(meta.id);
      const normLounge = normalizeLoungeConfig({
        difficulty: urlParams.get('diff') || 'easy',
        questionCount: urlParams.get('total') ? parseInt(urlParams.get('total'), 10) : 10,
      });
      const totalVal = urlParams.get('total') ? parseInt(urlParams.get('total'), 10) : 10;
      const correctVal = urlParams.get('correct') ? parseInt(urlParams.get('correct'), 10) : 0;
      const oneLifeShared = urlParams.get('onelife') === '1';
      const noHintShared = urlParams.get('nohint') === '1';
      const maxHeartsRaw = urlParams.get('maxhearts') !== null ? parseInt(urlParams.get('maxhearts'), 10) : (oneLifeShared ? 1 : MAX_HEARTS);
      const safeMaxHearts = Number.isFinite(maxHeartsRaw)
        ? Math.max(1, Math.min(MAX_HEARTS, maxHeartsRaw))
        : MAX_HEARTS;
      const heartsRaw = urlParams.get('hearts') !== null ? parseInt(urlParams.get('hearts'), 10) : safeMaxHearts;
      const safeHearts = Number.isFinite(heartsRaw)
        ? Math.max(0, Math.min(safeMaxHearts, heartsRaw))
        : safeMaxHearts;
      const passRateParam = urlParams.get('passrate') !== null ? parseInt(urlParams.get('passrate'), 10) : 0;
      const timeVal = urlParams.get('time') || '00:00';
      resultTransition.showDetailImmediate({
        isLounge: isLoungeShared,
        difficulty: normLounge.difficulty,
        difficultyLabel: normLounge.difficultyLabel,
        stageId: meta.id,
        stageLabel: meta.label,
        stageName: meta.name,
        correctCount: Number.isFinite(correctVal) ? correctVal : 0,
        totalCount: Number.isFinite(totalVal) ? totalVal : 10,
        passRatePct: Number.isFinite(passRateParam) ? Math.max(0, Math.min(100, passRateParam)) : 0,
        noHintClear: noHintShared,
        oneLifeClear: oneLifeShared,
        heartsLeft: safeHearts,
        maxHearts: safeMaxHearts,
        timeText: timeVal,
        isNewBest: urlParams.get('newbest') === '1',
      });
      releaseBootLock();
    } else if (introFlow) {
      introFlow.showSoundScreen();
      releaseBootLock();
    } else if (resultTransition) {
      resultTransition.showHomeImmediate(currentStageId);
      releaseBootLock();
      scheduleFirstHomeTutorialPrompt();
    } else {
      stageEl.style.visibility = 'visible';
      releaseBootLock();
      startQuiz(420);
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initPlayScreen, { once: true });
  } else {
    initPlayScreen();
  }
})();
