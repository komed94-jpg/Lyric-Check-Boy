"use client";

import { useMemo, useState, type ReactNode } from "react";
import classNames from "classnames";

type Mode = "safe" | "aggressive";

type ReplacementRule = {
  to: string;
  reasonKo: string;
  reasonEn: string;
};

type WordCheckResult = {
  action: "replace" | "review" | "none";
  corrected?: string;
  reasonKo?: string;
  reasonEn?: string;
};

type Note = {
  id: string;
  type: "fix" | "review";
  original: string;
  corrected?: string;
  reasonKo: string;
  reasonEn: string;
  line: number;
};

type Segment = {
  text: string;
  kind: "normal" | "fix" | "review";
};

type AnnotatedLine = {
  segments: Segment[];
};

const TOKEN_REGEX = /[A-Za-z']+|[가-힣]+|[0-9]+|[^A-Za-z0-9가-힣]+/g;

const SAFE_KO_RULES: Record<string, ReplacementRule> = {
  됬: {
    to: "됐",
    reasonKo: "명확한 철자 오류를 수정했어요.",
    reasonEn: "Fixed a clear spelling error."
  },
  됬어: {
    to: "됐어",
    reasonKo: "명확한 철자 오류를 수정했어요.",
    reasonEn: "Fixed a clear spelling error."
  },
  됬다: {
    to: "됐다",
    reasonKo: "명확한 철자 오류를 수정했어요.",
    reasonEn: "Fixed a clear spelling error."
  },
  됬네: {
    to: "됐네",
    reasonKo: "명확한 철자 오류를 수정했어요.",
    reasonEn: "Fixed a clear spelling error."
  },
  되요: {
    to: "돼요",
    reasonKo: "표준 표기로 수정했어요.",
    reasonEn: "Corrected to the standard spelling."
  },
  됬어요: {
    to: "됐어요",
    reasonKo: "명확한 철자 오류를 수정했어요.",
    reasonEn: "Fixed a clear spelling error."
  },
  어떻해: {
    to: "어떻게",
    reasonKo: "명확한 철자 오류를 수정했어요.",
    reasonEn: "Fixed a clear spelling error."
  },
  있읍니다: {
    to: "있습니다",
    reasonKo: "표준 표기로 수정했어요.",
    reasonEn: "Corrected to the standard spelling."
  }
};

const REVIEW_KO_RULES: Record<string, ReplacementRule> = {
  안돼: {
    to: "안 돼",
    reasonKo: "띄어쓰기를 검토해 보세요.",
    reasonEn: "Consider spacing for standard usage."
  },
  안되: {
    to: "안 되",
    reasonKo: "띄어쓰기를 검토해 보세요.",
    reasonEn: "Consider spacing for standard usage."
  },
  할께: {
    to: "할게",
    reasonKo: "받침 표기를 검토해 보세요.",
    reasonEn: "Consider the standard ending."
  },
  할께요: {
    to: "할게요",
    reasonKo: "받침 표기를 검토해 보세요.",
    reasonEn: "Consider the standard ending."
  },
  않되: {
    to: "안 되",
    reasonKo: "표기를 검토해 보세요.",
    reasonEn: "Consider the standard spacing."
  },
  않되요: {
    to: "안 돼요",
    reasonKo: "표기를 검토해 보세요.",
    reasonEn: "Consider the standard spacing."
  }
};

const SAFE_EN_RULES: Record<string, ReplacementRule> = {
  teh: {
    to: "the",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  thier: {
    to: "their",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  recieve: {
    to: "receive",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  beleive: {
    to: "believe",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  wich: {
    to: "which",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  seperate: {
    to: "separate",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  definately: {
    to: "definitely",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  tomorow: {
    to: "tomorrow",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  goverment: {
    to: "government",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  },
  alot: {
    to: "a lot",
    reasonKo: "흔한 영어 오타를 수정했어요.",
    reasonEn: "Fixed a common English typo."
  }
};

const EN_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "but",
  "or",
  "for",
  "to",
  "from",
  "of",
  "in",
  "on",
  "with",
  "without",
  "into",
  "over",
  "under",
  "upon",
  "by",
  "as",
  "at",
  "be",
  "been",
  "being",
  "is",
  "am",
  "are",
  "was",
  "were",
  "i",
  "me",
  "my",
  "mine",
  "you",
  "your",
  "yours",
  "we",
  "our",
  "ours",
  "us",
  "he",
  "him",
  "his",
  "she",
  "her",
  "hers",
  "they",
  "them",
  "their",
  "theirs",
  "it",
  "its",
  "this",
  "that",
  "these",
  "those",
  "here",
  "there",
  "now",
  "then",
  "forever",
  "always",
  "love",
  "grace",
  "mercy",
  "peace",
  "hope",
  "faith",
  "joy",
  "light",
  "life",
  "breath",
  "song",
  "songs",
  "sing",
  "sings",
  "singing",
  "praise",
  "praises",
  "praised",
  "praising",
  "worship",
  "worships",
  "worshiping",
  "worshipping",
  "glory",
  "holy",
  "spirit",
  "lord",
  "god",
  "jesus",
  "christ",
  "cross",
  "heaven",
  "heavens",
  "earth",
  "king",
  "kingdom",
  "altar",
  "throne",
  "heart",
  "souls",
  "soul",
  "mind",
  "strength",
  "name",
  "names",
  "power",
  "mighty",
  "great",
  "higher",
  "highest",
  "deep",
  "deeper",
  "wide",
  "wider",
  "amazing",
  "sweet",
  "sound",
  "saved",
  "save",
  "saves",
  "saving",
  "wretch",
  "lost",
  "found",
  "blind",
  "see",
  "seen",
  "grateful",
  "hallelujah",
  "hallelujahs",
  "holy",
  "worthy",
  "worthy",
  "forevermore",
  "eternal",
  "eternity",
  "glorious",
  "glorify",
  "glorified",
  "rise",
  "rises",
  "rising",
  "fall",
  "falls",
  "fallen",
  "still",
  "stand",
  "stands",
  "standing",
  "strong",
  "stronger",
  "strengthen",
  "guide",
  "guides",
  "guided",
  "leading",
  "lead",
  "leads",
  "way",
  "truth",
  "life",
  "give",
  "gives",
  "given",
  "gift",
  "gifts",
  "open",
  "opens",
  "opened",
  "openly",
  "rise",
  "rising",
  "morning",
  "evening",
  "night",
  "day",
  "days",
  "sun",
  "moon",
  "star",
  "stars",
  "burn",
  "burning",
  "fire",
  "water",
  "river",
  "mountain",
  "valley",
  "storm",
  "storming",
  "peaceful",
  "quiet",
  "loud",
  "gentle",
  "gentleness",
  "graceful",
  "beautiful",
  "beauty",
  "sing",
  "singing",
  "sing",
  "singing",
  "sing",
  "singing",
  "sing",
  "songwriter",
  "lyrics",
  "lyric",
  "worshipper",
  "worshipers",
  "worshippers",
  "hallelujah",
  "amen",
  "amen",
  "oh",
  "ooh",
  "ah",
  "yeah",
  "yes",
  "no",
  "will",
  "won't",
  "can't",
  "don't",
  "doesn't",
  "didn't",
  "i'm",
  "you're",
  "we're",
  "they're",
  "it's",
  "that's",
  "there's",
  "let's",
  "we'll",
  "i'll",
  "you'll",
  "he'll",
  "she'll",
  "they'll",
  "i've",
  "we've",
  "you've",
  "they've",
  "i'd",
  "we'd",
  "you'd",
  "they'd"
]);

const LEGACY_HYMNS = [
  {
    title: "Amazing Grace (1절)",
    text: `Amazing grace how sweet the sound
That saved a wretch like me
I once was lost but now am found
Was blind but now I see`
  },
  {
    title: "주 하나님 지으신 모든 세계 (1절)",
    text: `주 하나님 지으신 모든 세계
내 마음 속에 그리어 볼 때
하늘의 별 울려 퍼지는 뇌성
주님의 권능 우주에 찼네`
  }
];

const SAMPLE_TEXT = `주님의 사랑이 넘치네
내 영혼이 기뻐하네
주의 은혜가 내게 되요
Amazing gace, how sweeet the sound
주님 앞에 서리라`;

function normalizeInput(text: string) {
  return text.replace(/\r\n/g, "\n");
}

function findLegacyMatch(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  return LEGACY_HYMNS.find(
    (hymn) => normalizeInput(hymn.text).trim() === trimmed
  );
}

function isEnglishWord(token: string) {
  return /^[A-Za-z']+$/.test(token);
}

function isKoreanWord(token: string) {
  return /^[가-힣]+$/.test(token);
}

function isStylizedEnglish(word: string) {
  if (/(.)\1\1/.test(word)) return true;
  if (word.endsWith("'")) return true;
  if (/^[A-Z]{2,5}$/.test(word)) return true;
  if (/[0-9]/.test(word)) return true;
  return false;
}

function capitalize(word: string) {
  return word ? `${word[0].toUpperCase()}${word.slice(1)}` : word;
}

function applyCase(original: string, replacement: string) {
  if (original.toUpperCase() === original) {
    return replacement.toUpperCase();
  }
  if (
    original[0]?.toUpperCase() === original[0] &&
    original.slice(1) === original.slice(1).toLowerCase()
  ) {
    return replacement
      .split(" ")
      .map((word) => capitalize(word))
      .join(" ");
  }
  return replacement;
}

function levenshteinDistance(a: string, b: string, maxDistance: number) {
  const aLen = a.length;
  const bLen = b.length;
  if (Math.abs(aLen - bLen) > maxDistance) {
    return maxDistance + 1;
  }
  let prev = new Array(bLen + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= aLen; i += 1) {
    const curr = new Array(bLen + 1);
    curr[0] = i;
    let minInRow = curr[0];
    for (let j = 1; j <= bLen; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < minInRow) minInRow = val;
    }
    if (minInRow > maxDistance) return maxDistance + 1;
    prev = curr;
  }
  return prev[bLen];
}

function findCloseMatch(word: string, maxDistance: number) {
  let bestMatch: string | null = null;
  let bestDistance = maxDistance + 1;
  let isAmbiguous = false;
  for (const candidate of EN_WORDS) {
    const distance = levenshteinDistance(word, candidate, maxDistance);
    if (distance <= maxDistance) {
      if (distance < bestDistance) {
        bestMatch = candidate;
        bestDistance = distance;
        isAmbiguous = false;
      } else if (distance === bestDistance) {
        isAmbiguous = true;
      }
    }
  }
  if (isAmbiguous) return null;
  return bestMatch;
}

function checkEnglishWord(word: string, mode: Mode): WordCheckResult {
  const lower = word.toLowerCase();
  const directRule = SAFE_EN_RULES[lower];
  if (directRule) {
    return {
      action: "replace",
      corrected: applyCase(word, directRule.to),
      reasonKo: directRule.reasonKo,
      reasonEn: directRule.reasonEn
    };
  }
  if (EN_WORDS.has(lower)) {
    return { action: "none" };
  }
  if (isStylizedEnglish(word)) {
    return { action: "none" };
  }
  if (lower.length < 3) {
    return { action: "none" };
  }
  const suggestion = findCloseMatch(lower, 1);
  if (!suggestion) {
    return { action: "none" };
  }
  const corrected = applyCase(word, suggestion);
  if (mode === "aggressive") {
    return {
      action: "replace",
      corrected,
      reasonKo: "사전에 없는 단어를 자동 수정했어요.",
      reasonEn: "Auto-corrected a dictionary miss."
    };
  }
  return {
    action: "review",
    corrected,
    reasonKo: "사전에 없는 단어라 검토가 필요해요.",
    reasonEn: "Not in dictionary; review suggested."
  };
}

function checkKoreanWord(word: string, mode: Mode): WordCheckResult {
  const safeRule = SAFE_KO_RULES[word];
  if (safeRule) {
    return {
      action: "replace",
      corrected: safeRule.to,
      reasonKo: safeRule.reasonKo,
      reasonEn: safeRule.reasonEn
    };
  }
  const reviewRule = REVIEW_KO_RULES[word];
  if (!reviewRule) {
    return { action: "none" };
  }
  if (mode === "aggressive") {
    return {
      action: "replace",
      corrected: reviewRule.to,
      reasonKo: reviewRule.reasonKo,
      reasonEn: reviewRule.reasonEn
    };
  }
  return {
    action: "review",
    corrected: reviewRule.to,
    reasonKo: reviewRule.reasonKo,
    reasonEn: reviewRule.reasonEn
  };
}

function processLine(line: string, lineIndex: number, mode: Mode) {
  const tokens = line.match(TOKEN_REGEX);
  if (!tokens) {
    return {
      correctedLine: "",
      segments: [{ text: "", kind: "normal" }] as Segment[],
      notes: [] as Note[]
    };
  }
  const segments: Segment[] = [];
  const notes: Note[] = [];
  const pushSegment = (text: string, kind: Segment["kind"]) => {
    if (!text && segments.length === 0) {
      segments.push({ text, kind });
      return;
    }
    const last = segments[segments.length - 1];
    if (last && last.kind === kind) {
      last.text += text;
      return;
    }
    segments.push({ text, kind });
  };

  let correctedLine = "";
  tokens.forEach((token, tokenIndex) => {
    if (isEnglishWord(token)) {
      const result = checkEnglishWord(token, mode);
      if (result.action === "replace" && result.corrected) {
        correctedLine += result.corrected;
        pushSegment(result.corrected, "fix");
        notes.push({
          id: `line-${lineIndex}-token-${tokenIndex}`,
          type: "fix",
          original: token,
          corrected: result.corrected,
          reasonKo: result.reasonKo ?? "",
          reasonEn: result.reasonEn ?? "",
          line: lineIndex + 1
        });
        return;
      }
      if (result.action === "review" && result.corrected) {
        correctedLine += token;
        pushSegment(token, "review");
        notes.push({
          id: `line-${lineIndex}-token-${tokenIndex}`,
          type: "review",
          original: token,
          corrected: result.corrected,
          reasonKo: result.reasonKo ?? "",
          reasonEn: result.reasonEn ?? "",
          line: lineIndex + 1
        });
        return;
      }
      correctedLine += token;
      pushSegment(token, "normal");
      return;
    }

    if (isKoreanWord(token)) {
      const result = checkKoreanWord(token, mode);
      if (result.action === "replace" && result.corrected) {
        correctedLine += result.corrected;
        pushSegment(result.corrected, "fix");
        notes.push({
          id: `line-${lineIndex}-token-${tokenIndex}`,
          type: "fix",
          original: token,
          corrected: result.corrected,
          reasonKo: result.reasonKo ?? "",
          reasonEn: result.reasonEn ?? "",
          line: lineIndex + 1
        });
        return;
      }
      if (result.action === "review" && result.corrected) {
        correctedLine += token;
        pushSegment(token, "review");
        notes.push({
          id: `line-${lineIndex}-token-${tokenIndex}`,
          type: "review",
          original: token,
          corrected: result.corrected,
          reasonKo: result.reasonKo ?? "",
          reasonEn: result.reasonEn ?? "",
          line: lineIndex + 1
        });
        return;
      }
      correctedLine += token;
      pushSegment(token, "normal");
      return;
    }

    correctedLine += token;
    pushSegment(token, "normal");
  });

  return { correctedLine, segments, notes };
}

function buildNeutralAnnotatedLines(text: string): AnnotatedLine[] {
  return text.split("\n").map((line) => ({
    segments: [{ text: line, kind: "normal" }]
  }));
}

function analyzeLyrics(text: string, mode: Mode) {
  const normalized = normalizeInput(text);
  const legacy = findLegacyMatch(normalized);
  if (legacy) {
    return {
      correctedText: normalized,
      annotatedLines: buildNeutralAnnotatedLines(normalized),
      notes: [] as Note[],
      fixCount: 0,
      reviewCount: 0,
      legacy
    };
  }

  const lines = normalized.split("\n");
  const annotatedLines: AnnotatedLine[] = [];
  const notes: Note[] = [];
  const correctedLines: string[] = [];

  lines.forEach((line, index) => {
    const result = processLine(line, index, mode);
    correctedLines.push(result.correctedLine);
    annotatedLines.push({ segments: result.segments });
    notes.push(...result.notes);
  });

  const fixCount = notes.filter((note) => note.type === "fix").length;
  const reviewCount = notes.filter((note) => note.type === "review").length;

  return {
    correctedText: correctedLines.join("\n"),
    annotatedLines,
    notes,
    fixCount,
    reviewCount,
    legacy: null
  };
}

function renderAnnotated(lines: AnnotatedLine[]) {
  const nodes: ReactNode[] = [];
  lines.forEach((line, lineIndex) => {
    line.segments.forEach((segment, segIndex) => {
      const key = `${lineIndex}-${segIndex}`;
      if (segment.kind === "fix") {
        nodes.push(
          <span
            key={key}
            className="rounded bg-accent/70 px-0.5 text-ink"
          >
            {segment.text}
          </span>
        );
        return;
      }
      if (segment.kind === "review") {
        nodes.push(
          <span
            key={key}
            className="underline decoration-dashed decoration-amber-500 underline-offset-4"
          >
            {segment.text}
          </span>
        );
        return;
      }
      nodes.push(<span key={key}>{segment.text}</span>);
    });
    if (lineIndex < lines.length - 1) {
      nodes.push("\n");
    }
  });
  return nodes;
}

export default function Home() {
  const [text, setText] = useState(SAMPLE_TEXT);
  const [mode, setMode] = useState<Mode>("safe");
  const [copied, setCopied] = useState(false);

  const analysis = useMemo(() => analyzeLyrics(text, mode), [text, mode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(analysis.correctedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const fixNotes = analysis.notes.filter((note) => note.type === "fix");
  const reviewNotes = analysis.notes.filter((note) => note.type === "review");

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-6 py-10">
      <header className="space-y-4">
        <p className="text-sm uppercase tracking-[0.2em] text-slate-500">
          Lyric Proofreader
        </p>
        <h1 className="text-3xl font-semibold text-ink">
          가사 검수하는 프로그램
        </h1>
        <p className="max-w-2xl text-base text-slate-600">
          한국어/영어 가사를 안전하게 검수하고, 의미를 흔들지 않는 선에서
          치명적인 오타만 조심스럽게 수정합니다. 표기나 띄어쓰기처럼
          민감한 부분은 &ldquo;검토 필요&rdquo;로 남겨 두어 창작자의
          의도를 지키도록 설계했습니다.
        </p>
      </header>

      <section className="flex flex-wrap items-center gap-3">
        <div className="rounded-full border border-slate-200 bg-white px-2 py-1">
          <button
            className={classNames(
              "rounded-full px-4 py-1 text-sm font-medium transition",
              mode === "safe"
                ? "bg-ink text-white"
                : "text-slate-500 hover:text-ink"
            )}
            onClick={() => setMode("safe")}
            type="button"
          >
            안전 모드
          </button>
          <button
            className={classNames(
              "rounded-full px-4 py-1 text-sm font-medium transition",
              mode === "aggressive"
                ? "bg-ink text-white"
                : "text-slate-500 hover:text-ink"
            )}
            onClick={() => setMode("aggressive")}
            type="button"
          >
            적극 모드
          </button>
        </div>
        <span className="text-sm text-slate-500">
          {mode === "safe"
            ? "안전 모드: 확실한 오타만 자동 수정합니다."
            : "적극 모드: 사전 기반 제안도 자동 수정합니다."}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 transition hover:border-slate-300"
            onClick={() => setText(SAMPLE_TEXT)}
            type="button"
          >
            예시 불러오기
          </button>
          <button
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 transition hover:border-slate-300"
            onClick={() => setText("")}
            type="button"
          >
            입력 초기화
          </button>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">입력 가사</h2>
            <span className="text-xs text-slate-400">
              {text.length} chars
            </span>
          </div>
          <textarea
            className="mt-4 min-h-[320px] w-full rounded-2xl border border-slate-200 bg-paper/70 px-4 py-3 text-base leading-7 text-ink shadow-inner focus:border-ink focus:outline-none"
            placeholder="가사를 입력하세요."
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">
              수정된 가사 (Annotated)
            </h2>
            <button
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 transition hover:border-slate-300"
              onClick={handleCopy}
              type="button"
            >
              {copied ? "복사됨" : "복사"}
            </button>
          </div>
          {analysis.legacy ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              <p className="font-semibold">
                레거시 찬송가가 감지되어 원문을 그대로 유지합니다.
              </p>
              <p className="mt-1 text-xs text-amber-600">
                Legacy hymn detected ({analysis.legacy.title}). The text is
                preserved verbatim.
              </p>
            </div>
          ) : null}
          <div className="mt-4 min-h-[320px] rounded-2xl border border-dashed border-slate-200 bg-paper/60 px-4 py-3 text-base leading-7 text-ink">
            <div className="whitespace-pre-wrap">
              {renderAnnotated(analysis.annotatedLines)}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded bg-accent/70" />
              수정됨
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded border border-amber-500" />
              검토 필요
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">검수 리포트</h2>
            <p className="text-sm text-slate-500">Analysis Report</p>
          </div>
          <div className="flex gap-4 text-sm text-slate-600">
            <span>수정: {analysis.fixCount}</span>
            <span>검토: {analysis.reviewCount}</span>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-ink">수정됨</h3>
            {fixNotes.length === 0 ? (
              <p className="text-sm text-slate-400">
                수정할 내용이 없어요.
              </p>
            ) : (
              <ul className="space-y-3">
                {fixNotes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-2xl border border-slate-200 bg-paper/60 px-4 py-3 text-sm"
                  >
                    <p className="font-medium text-ink">
                      {note.line}행 · &ldquo;{note.original}&rdquo; → &ldquo;
                      {note.corrected}&rdquo;
                    </p>
                    <p className="text-xs text-slate-500">{note.reasonKo}</p>
                    <p className="text-xs text-slate-400">{note.reasonEn}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-ink">검토 필요</h3>
            {reviewNotes.length === 0 ? (
              <p className="text-sm text-slate-400">
                검토할 내용이 없어요.
              </p>
            ) : (
              <ul className="space-y-3">
                {reviewNotes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-sm"
                  >
                    <p className="font-medium text-ink">
                      {note.line}행 · &ldquo;{note.original}&rdquo; → &ldquo;
                      {note.corrected}&rdquo;
                    </p>
                    <p className="text-xs text-amber-700">{note.reasonKo}</p>
                    <p className="text-xs text-amber-600">{note.reasonEn}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
        <h3 className="text-base font-semibold text-ink">검수 기준</h3>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>
            스타일을 해치지 않도록 확실한 오타만 자동으로 수정합니다.
          </li>
          <li>사전에 없는 단어는 검토 대상으로 남겨둡니다.</li>
          <li>레거시 찬송가와 일치하면 원문을 그대로 보존합니다.</li>
          <li className="text-xs text-slate-500">
            The built-in dictionary is intentionally small for demo purposes.
            Replace or expand it for production use.
          </li>
        </ul>
      </section>
    </main>
  );
}
