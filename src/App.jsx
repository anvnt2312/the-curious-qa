
import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import {
  ArrowDown, ArrowUpRight, Mail, Download,
  Star, Sparkles, Coffee, ChevronRight, ChevronLeft, Check,
  X, RotateCcw, Lightbulb, ShieldCheck, Eye, Zap, BookOpen,
  ExternalLink, Menu, Heart, Code2, Terminal, Bug, Award
} from "lucide-react";

/*
 * THE CURIOUS QA — An Vo (Anne)
 * Single-page React portfolio.
 *
 * Requirements:
 * - React + Tailwind CSS
 * - lucide-react
 * - Responsive editorial Bento layout
 *
 * Quality invariants:
 * - Bug counter is derived from a Set: 0 <= count <= 4.
 * - Bug logging is idempotent.
 * - Sudoku input is always 1–6 or empty.
 * - Sudoku validation never mutates the puzzle.
 * - AI review answers are evaluated against exactly two
 *   out-of-scope lines.
 * - All interactive states are local and deterministic.
 */

const BUGS = {
  1: "Invalid calendar date: November has only 30 days.",
  2: "Typographical error: INVESTGATIONS is missing an I.",
  3: "Duplicate word: 'the the' should appear only once.",
  4: "Never skip QA! Production deployment needs verification."
};

const CLUE_STEPS = [
  { title: "Annual Payment", result: "Verified ✓", detail: "The annual payment was successfully processed." },
  { title: "Credits Reset", result: "Final cycle: incorrect ✗", detail: "In the last cycle of the annual plan, credits did not reset correctly." },
  { title: "UI vs PostgreSQL", result: "Cross-checked", detail: "Compared subscription state, billing records and stored credits to isolate the mismatch." }
];
const INVESTIGATIONS = [
  {
    id: "billing-reset",
    tag: "INVESTIGATION 01",
    title: "Annual Plan: Credits Didn’t Reset Correctly in the Final Cycle",
    status: "Fixed and verified",
    resolved: true,
    summary: "Found by comparing the UI with the database. Fixed by the developer and retested.",
    sections: [
      { label: "Context", items: [
        "Annual plans run 365 days (366 in a leap year).",
        "Credits reset every 30 days."
      ]},
      { label: "What I saw", items: [
        "Twelve 30-day cycles cover 360 days, so the last cycle is only 5 days (6 in a leap year).",
        "In that last month the UI didn’t reset the correct number of credits, even though the payment chart showed the full amount.",
        "Expected: the end-cycle date equals the reset-cycle date."
      ]},
      { label: "Evidence", items: [
        "Set up a yearly-plan workspace.",
        "Advanced the dates in the database to reach the final reset.",
        "Compared the UI with the database: the end-cycle date and the reset-cycle date did not match.",
        "Documented the mismatched values side by side in Jira."
      ]},
      { label: "Cause", items: [
        "Technical: the reset schedule used fixed 30-day steps and did not account for the end of the annual cycle.",
        "Why it escaped: a legacy feature with incomplete documentation. The previous test cases didn’t cover it, and the developer confirmed it had been skipped in earlier releases because analysing the fix took time."
      ]},
      { label: "Outcome", items: [
        "The developer fixed it. I retested the annual reset scenario and the related payment flows.",
        "Priority: High, because it affects billing accuracy that paying users can see.",
        "Severity: Medium, because it was limited to the final cycle of annual plans, with no crash."
      ]},
      { label: "Why it mattered", items: [
        "It involves money and is visible in the UI.",
        "Users who notice would doubt the billing, which hurts trust and the business."
      ]}
    ]
  },
  {
    id: "workspace-switch",
    tag: "INVESTIGATION 02",
    title: "Switching Workspace Didn’t Switch the Data (Intermittent)",
    status: "Unresolved when I left the team",
    resolved: false,
    summary: "Intermittent and hard to reproduce. Hypothesis documented; unresolved when I left the team.",
    sections: [
      { label: "Context", items: [
        "A Chrome extension (a side panel) built from a creative-studio web app.",
        "One account can have several workspaces, each meant to have fully separate data."
      ]},
      { label: "What I saw", items: [
        "After switching from workspace A to B, the panel still showed A’s data and B could operate on it.",
        "Sometimes switching also showed a blank error page."
      ]},
      { label: "Evidence", items: [
        "Opened a new tab and logged into the web app as workspace A.",
        "A’s credits had been deducted, products added in B appeared there, and the templates and ads shown were B’s.",
        "B itself showed no data in the web app.",
        "Verified the changes in the UI and in the API responses in the DevTools Network tab."
      ]},
      { label: "How often", items: [
        "About 5–7 of 10 attempts during QA and BA testing and demos.",
        "This is what we observed while testing, not a measured production rate.",
        "Developers could not reproduce it."
      ]},
      { label: "Investigation", items: [
        "Worked closely with the developer to reproduce it.",
        "Logged each step in real time, with the environment and state at every occurrence.",
        "Tested different hypotheses, retested the bug and related flows, and documented it."
      ]},
      { label: "Developer’s hypothesis", items: [
        "Related to the email of the Google account signed into Chrome.",
        "Not confirmed; there may be other causes."
      ]},
      { label: "Status", items: ["Unresolved when I left the team."] }
    ]
  }
];
const TEASERS = [
  {
    question: "Age field accepts 18–60. Which boundary values should you test?",
    answer: "17, 18, 19 and 59, 60, 61.",
    explanation: "Test just below, at, and just above both boundaries."
  },
  {
    question: "Smoke, sanity, retest, regression: which targets one fixed bug?",
    answer: "Retest.",
    explanation: "Retesting verifies that a previously reported defect has actually been fixed."
  },
  {
    question: "Passes locally, fails in CI. What do you check first?",
    answer: "Environment variables, config/secrets, data state, and CI logs.",
    explanation: "Start by comparing the execution environments before assuming the application code is broken."
  }
];

const PUZZLE = [
  [1, 0, 0, 4, 0, 6],
  [0, 5, 6, 0, 2, 0],
  [2, 0, 1, 0, 6, 0],
  [0, 6, 0, 2, 0, 1],
  [3, 0, 2, 0, 4, 0],
  [0, 4, 0, 3, 0, 2]
];

const SOLUTION = [
  [1, 2, 3, 4, 5, 6],
  [4, 5, 6, 1, 2, 3],
  [2, 3, 1, 5, 6, 4],
  [5, 6, 4, 2, 3, 1],
  [3, 1, 2, 6, 4, 5],
  [6, 4, 5, 3, 1, 2]
];

// A valid solution must have no duplicate in any row,
// column or 2x3 box.
const isValidSudokuSolution = (grid) => {
  const valid = [1, 2, 3, 4, 5, 6];

  for (let r = 0; r < 6; r++) {
    if ([...grid[r]].sort().join() !== valid.join()) return false;
    const column = grid.map(row => row[r]).sort().join();
    if (column !== valid.join()) return false;
  }

  for (let br = 0; br < 6; br += 2) {
    for (let bc = 0; bc < 6; bc += 3) {
      const values = [];
      for (let r = br; r < br + 2; r++) {
        for (let c = bc; c < bc + 3; c++) {
          values.push(grid[r][c]);
        }
      }
      if (values.sort().join() !== valid.join()) return false;
    }
  }

  return true;
};

const INITIAL_GRID = PUZZLE.map(row => [...row]);

function SectionLabel({ number, children, light = false }) {
  return (
    <div className={`flex items-center gap-3 text-xs md:text-[13px] font-bold tracking-[.2em] uppercase ${light ? "text-[#F3B749]" : "text-[#E55B3C]"}`}>
      <span>0{number}</span>
      <span className={`h-px flex-1 ${light ? "bg-white/30" : "bg-black/20"}`} />
      {children}
    </div>
  );
}

function Stamp({ children }) {
  return (
    <span className="inline-flex rotate-[-5deg] items-center border-2 border-[#E55B3C] px-2 py-1 text-[11px] font-black uppercase tracking-widest text-[#E55B3C]">
      {children}
    </span>
  );
}

function BugStamp({ visible }) {
  if (!visible) return null;
  return (
    <div className="absolute right-3 top-3 z-10 rotate-[-8deg] rounded-sm border-2 border-red-600 bg-[#F9F6F0] px-2 py-1 text-[11px] font-black tracking-widest text-red-600 shadow-md">
      BUG LOGGED!
    </div>
  );
}

function App() {
  const [foundBugs, setFoundBugs] = useState(() => new Set());
  const [toast, setToast] = useState("");
  const [showHints, setShowHints] = useState(false);
  const [clueIndex, setClueIndex] = useState(0);
  const [aiSelected, setAiSelected] = useState(new Set());
  const [aiChecked, setAiChecked] = useState(false);
  const [runawayCount, setRunawayCount] = useState(0);
  const [runawayText, setRunawayText] = useState("Deploy to Production (Skip QA)");
  const [runawayPosition, setRunawayPosition] = useState(0);
  const [sudoku, setSudoku] = useState(() => INITIAL_GRID.map(r => [...r]));
  const [activeCell, setActiveCell] = useState([0, 1]);
  const [sudokuStatus, setSudokuStatus] = useState("");
  const [revealed, setRevealed] = useState(new Set());
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeInv, setActiveInv] = useState(null);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const lastTrigger = useRef(null);
  const dialogRef = useRef(null);

  const openInv = (id, e) => {
    lastTrigger.current = e.currentTarget;
    setActiveInv(id);
  };
  const closeInv = () => {
    setActiveInv(null);
    lastTrigger.current?.focus();
  };

  useEffect(() => {
    if (!activeInv) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeInv();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeInv]);

  const bugCount = foundBugs.size;

  const logBug = useCallback((id) => {
    if (!BUGS[id]) return;

    setFoundBugs(previous => {
      if (previous.has(id)) return previous;
      const next = new Set(previous);
      next.add(id);
      return next;
    });

    setToast(BUGS[id]);
    window.clearTimeout(window.__qaToast);
    window.__qaToast = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const resetBugs = () => {
    setFoundBugs(new Set());
    setRunawayCount(0);
    setRunawayText("Deploy to Production (Skip QA)");
    setRunawayPosition(0);
    setToast("Bug tracker reset. Fresh eyes, fresh tests!");
  };

  const handleRunaway = () => {
    const next = runawayCount + 1;
    setRunawayCount(next);
    setRunawayPosition(next % 3);
    setRunawayText(
      ["Nice try!", "Are you sure?", "Not on a Friday!"][next % 3]
    );
    if (next >= 2) logBug(4);
  };

  const toggleAiLine = (line) => {
    setAiSelected(previous => {
      const next = new Set(previous);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });
    setAiChecked(false);
  };

  const checkAiAnswer = () => setAiChecked(true);

  const aiCorrect = aiSelected.size === 2 &&
    aiSelected.has(4) && aiSelected.has(7);

  const updateSudoku = (value) => {
    const [r, c] = activeCell;
    if (PUZZLE[r][c] !== 0) return;
    if (value < 1 || value > 6) return;

    setSudoku(previous => {
      const next = previous.map(row => [...row]);
      next[r][c] = value;
      return next;
    });
    setSudokuStatus("");
  };

  const checkSudoku = () => {
    const complete = sudoku.every(row => row.every(v => v >= 1 && v <= 6));
    if (!complete) {
      setSudokuStatus("Keep going! Fill every cell first.");
      return;
    }
    if (JSON.stringify(sudoku) === JSON.stringify(SOLUTION) &&
        isValidSudokuSolution(sudoku)) {
      setSudokuStatus("Perfect! All 36 cells verified. ✓");
    } else {
      setSudokuStatus("Not quite. Check your rows, columns and 2×3 boxes.");
    }
  };

  const resetSudoku = () => {
    setSudoku(INITIAL_GRID.map(r => [...r]));
    setSudokuStatus("");
    setActiveCell([0, 1]);
  };

  const toggleTeaser = (i) => {
    setRevealed(previous => {
      const next = new Set(previous);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMobileMenu(false);
  };

  const navItems = [
  ["About", "about"],
  ["Investigations", "cases"],
  ["AI Lab", "lab"],
  ["Skills", "skills"],
  ["Beyond QA", "beyond"],
  ["Contact", "contact"]
];

  return (
    <div className="min-h-screen bg-[#F9F6F0] font-['Plus_Jakarta_Sans',sans-serif] text-[#141414] selection:bg-[#F3B749]">

      {/* GLOBAL TYPOGRAPHY */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=DM+Mono:wght@400;500&family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700;9..144,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        :root { scroll-behavior:smooth; }
        .editorial { font-family:'Fraunces',Georgia,serif; }
        .handwriting { font-family:'Caveat',cursive; }
        .mono { font-family:'DM Mono',monospace; }
        .grid-paper { background-image:linear-gradient(rgba(20,20,20,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(20,20,20,.035) 1px,transparent 1px);background-size:24px 24px; }
        .grain { background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.12'/%3E%3C/svg%3E"); }
        .cell { aspect-ratio:1; }
        .runaway { transition:transform .18s ease; }
        .runaway:hover { transform:translate(5px,-5px) rotate(2deg); }
        .runaway:focus-visible { outline:3px solid #E55B3C;outline-offset:4px; }
        @media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation:none!important;transition:none!important}}
      `}</style>

      {/* NAVIGATION */}
      <nav className="sticky top-0 z-40 border-b border-[#141414] bg-[#F9F6F0]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 md:px-10">
          <button onClick={() => scrollTo("home")} className="editorial text-2xl font-extrabold tracking-tight md:text-3xl">
            THE CURIOUS QA<span className="text-[#E55B3C]">.</span>
          </button>
          <div className="hidden items-center gap-7 md:flex">
            {navItems.map(([name, id]) => (
              <button key={id} onClick={() => scrollTo(id)} className="text-sm">
                {name}
              </button>
            ))}
            <button onClick={() => scrollTo("contact")} className="bg-[#F3B749] px-5 py-2.5 text-xs font-black uppercase tracking-widest hover:bg-[#E55B3C] hover:text-white md:text-sm">
              Let's talk <ArrowUpRight size={13} className="ml-1 inline" />
            </button>
          </div>
          <button className="md:hidden" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation">
            <Menu />
          </button>
        </div>
        {mobileMenu && (
          <div className="grid grid-cols-2 border-t border-black bg-[#F9F6F0] p-4 md:hidden">
            {navItems.map(([name, id]) => (
              <button key={id} onClick={() => scrollTo(id)} className="border-b border-black/10 p-3 text-left text-xs font-bold uppercase tracking-widest">{name}</button>
            ))}
          </div>
        )}
      </nav>

      <main className="mx-auto max-w-[1440px]">

        {/* 01 — MASTHEAD & HERO */}
        <section id="home" className="border-b border-[#141414]">
          <div className="border-b border-[#141414] px-5 py-3 md:px-10">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-[.14em] md:text-[13px]">
              <span>THE CURIOUS QA</span>
              <span>VOL. I · NO. 1</span>
              <span>EDITOR: AN VO</span>
              <button onClick={() => logBug(1)} className={`relative transition-colors hover:text-[#E55B3C] ${foundBugs.has(1) ? "text-red-600" : ""}`}>
                FRIDAY, 31 NOVEMBER 2026
                <BugStamp visible={foundBugs.has(1)} />
              </button>
              <span className="bg-[#F3B749] px-2 py-1">FREE COPY FOR RECRUITERS</span>
            </div>
          </div>

          <div className="grid md:grid-cols-[1.15fr_.85fr]">
            <div className="flex flex-col justify-between border-b border-[#141414] p-6 md:border-b-0 md:border-r md:p-12 lg:p-16">
              <SectionLabel number="01">THE FRONT PAGE</SectionLabel>
              <div className="py-12 md:py-16">
                <div className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] md:text-[13px]">
                  <span className="h-2 w-2 rounded-full bg-[#E55B3C]" />
                  QA/QC ENGINEER · HCMC, VIETNAM
                </div>
                <h1 className="editorial max-w-[760px] text-[clamp(3rem,7vw,6.8rem)] font-bold leading-[.99] tracking-[-.065em]">
                  I don't just test what works.
                  <span className="relative mt-2 block text-[#E55B3C]">
                    I question what should.
                    <svg className="absolute -bottom-4 left-0 w-[85%]" viewBox="0 0 500 18" fill="none">
                      <path d="M3 12 Q240 1 496 10" stroke="#F3B749" strokeWidth="7" strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>
                <p className="mt-10 max-w-[600px] text-base leading-8 text-black/80 md:text-lg">
  Hi, I'm <strong>An Vo (Anne)</strong>, a QA/QC Engineer with 4 years of experience testing web and mobile products across e-commerce, CMS, telecom, and delivery platforms, including critical flows like payments, billing, and eKYC. I look for the quiet bugs hiding in missing requirements and unchecked assumptions, then verify real behavior through API responses, SQL queries, and logs.
</p>
                <div className="mt-9 flex flex-wrap gap-3">
                  <a
  href="/An-Vo-QA-CV.pdf"
  target="_blank"
  rel="noopener noreferrer"
  className="inline-flex items-center gap-2 border border-[#141414] bg-[#F3B749] px-6 py-3.5 text-sm font-extrabold uppercase tracking-wider"
>
  <Download size={16} /> Download CV (PDF)
</a>

                  <a href="https://github.com/anvnt2312" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 border border-[#141414] px-6 py-3.5 text-sm font-bold hover:bg-[#141414] hover:text-white">
                    <Code2 size={15} /> GitHub
                  </a>
                  <a href="https://www.linkedin.com/in/thuyanvnt/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 border border-[#141414] px-6 py-3.5 text-sm font-bold hover:bg-[#141414] hover:text-white">
                    <ExternalLink size={15} /> LinkedIn
                  </a>
                  <a href="mailto:thuyanvo352@gmail.com" className="inline-flex items-center gap-2 border border-[#141414] px-6 py-3.5 text-sm font-bold hover:bg-[#141414] hover:text-white">
                    <Mail size={15} /> Email
                  </a>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-black/20 pt-5 text-xs font-bold uppercase tracking-[.15em]">
                <span>Curiosity is part of the job.</span>
                <span>Scroll to investigate ↓</span>
              </div>
            </div>
            <div className="relative flex min-h-[560px] flex-col justify-center overflow-hidden bg-[#EFECE4] px-6 py-8 md:min-h-[680px] md:px-10">
  <div className="grain pointer-events-none absolute inset-0 opacity-30" />

  <div className="relative mx-auto flex w-full max-w-[500px] flex-col items-center justify-end pt-16">
    <div className="pointer-events-none absolute inset-x-3 bottom-9 top-24 rounded-t-full border border-[#141414] bg-[#F3B749]/40" />
    <div className="pointer-events-none absolute inset-x-7 bottom-9 top-28 rounded-t-full border border-dashed border-[#141414]/40" />

    <div className="pointer-events-none absolute top-14 z-10 flex flex-col items-center text-center">
      <span className="mono border border-[#141414] bg-[#F9F6F0] px-2.5 py-0.5 text-xs font-bold tracking-widest text-[#141414]/80">
        EXPLORING EDGE CASES
      </span>
    </div>

    <svg className="pointer-events-none absolute left-2 top-28 h-8 w-8 text-[#E55B3C]" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z" />
    </svg>

    <div className="absolute right-4 top-10 z-20 flex h-32 w-32 rotate-[10deg] items-center justify-center rounded-full border-2 border-[#141414] bg-[#F3B749] shadow-[4px_4px_0_#141414]">
  <div className="flex flex-col items-center text-center">
    <Star size={15} fill="#141414" />
    <span className="mt-1 text-xs font-black leading-tight tracking-wider">
      4 YEARS<br />IN QA/QC
    </span>
    <Star size={12} fill="#141414" className="mt-0.5" />
  </div>
</div>

    <div className="pointer-events-none absolute bottom-14 left-1 z-20 -rotate-3 border border-[#141414] bg-[#F9F6F0] px-3 py-1.5 font-mono text-xs font-semibold shadow-[3px_3px_0_#141414]">
      ✓ UI + DB VERIFIED
    </div>

    <img
      src="/images/fig-16.2.png"
      alt="An Vo at a café table"
      className="relative z-10 h-auto max-h-[880px] w-[150%] object-contain object-bottom"
    />

    <div className="relative z-10 mt-2 flex w-full items-center justify-between border-t border-[#141414]/25 pt-2.5 text-xs font-bold uppercase tracking-widest text-black/75">
      <span>AN VO / 2026</span>
    </div>
  </div>
</div>

          </div>
        </section>

        {/* 02 — EDITOR'S NOTES */}
        <section id="about" className="border-b border-[#141414] p-6 md:p-12">
          <SectionLabel number="02">EDITOR'S NOTES & EVOLUTION</SectionLabel>
          <div className="mt-10 grid md:grid-cols-[.72fr_1.28fr]">
            <div className="border-b border-[#141414] pb-8 md:border-b-0 md:border-r md:pb-0 md:pr-10">
            <div className="relative flex max-w-[390px] flex-col items-center pt-6">
  <div className="pointer-events-none absolute inset-x-8 bottom-10 top-4 rotate-[-3deg] border border-[#141414] bg-[#EFECE4] shadow-[6px_6px_0_#F3B749]">
    <div className="flex justify-between border-b border-[#141414]/30 px-2.5 py-1 font-mono text-[10px] text-[#141414]/65">
      <span>LAYER: BACKEND / LOGIC</span>
      <span>[X: 04, Y: 06]</span>
    </div>
  </div>
  <svg
    className="pointer-events-none absolute -right-3 top-6 z-20 h-24 w-24 text-[#E55B3C]"
    viewBox="0 0 110 110"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="48" cy="48" r="30" strokeWidth="3.5" fill="#F9F6F0" fillOpacity="0.85" />
    <circle cx="48" cy="48" r="24" strokeWidth="1.2" strokeDasharray="3 3" />
    <path d="M70 70L94 94" strokeWidth="5.5" />
    <path d="M41 40C41 35.5 44.5 33 48.5 33C52.5 33 55.5 35.5 55.5 39C55.5 42.5 51.5 44 48.5 47V51" strokeWidth="3.2" />
    <circle cx="48.5" cy="58" r="2" fill="currentColor" stroke="none" />
  </svg>
  <div className="pointer-events-none absolute -left-2 top-20 z-20 rotate-[-2deg] border border-[#141414] bg-[#F3B749] px-2.5 py-1.5 shadow-[3px_3px_0_#141414]">
    <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#141414]/70">
      QA THOUGHT #04
    </div>
    <div className="font-['Fraunces',serif] text-sm font-bold italic text-[#141414]">
      “What if it fails silently?”
    </div>
  </div>
  <svg
    className="pointer-events-none absolute -right-2 bottom-12 z-20 h-16 w-28 text-[#141414]"
    viewBox="0 0 120 70"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
  >
    <path d="M6 52C28 62 52 24 78 32" strokeWidth="1.8" strokeDasharray="4 4" />
    <path d="M84 26L106 14L98 38L84 26Z" fill="#F3B749" strokeWidth="2" />
    <circle cx="95" cy="27" r="2" fill="#141414" />
  </svg>
  <img
    src="/images/fig-25.png"
    alt="An Vo — The Curious QA"
    className="relative z-10 h-auto w-full object-contain"
  />
  <div className="relative z-10 mt-2 flex w-full items-center justify-between border-t border-[#141414]/20 pt-2.5 text-xs font-bold uppercase tracking-widest text-black/70">
    <span>ANNE · 2026</span>
  </div>
</div>


              <div className="mt-5">
                <span className="handwriting text-5xl text-[#E55B3C]">Anne</span>
                <p className="mt-4 text-xs font-bold tracking-wider md:text-sm">EDUCATION</p>
                <p className="mt-1 text-base font-semibold">FPT Polytechnic</p>
                <p className="text-sm text-black/65">Software Applications</p>
                <div className="mt-5 flex items-start gap-2 border-t border-black/20 pt-4 text-sm leading-6">
                  <Award size={16} className="mt-1 shrink-0 text-[#E55B3C]" />
                  <span>Completing ISTQB CTFL v4.0</span>
                </div>
              </div>
            </div>

            <div className="pt-8 md:pl-10 md:pt-0">
              <p className="mono text-xs font-bold uppercase tracking-widest text-[#E55B3C]">A CHANGE IN PERSPECTIVE</p>
              <h2 className="editorial mt-5 max-w-[650px] text-4xl font-semibold leading-tight tracking-tight md:text-6xl">
                "What would you test if everything looked right?"
              </h2>
              <div className="mt-10 grid gap-0 border border-[#141414] sm:grid-cols-2">
                <div className="border-b border-[#141414] p-5 sm:border-b-0 sm:border-r">
                  <span className="text-xs font-black tracking-[.2em] text-black/70">EARLIER</span>
                  <h3 className="editorial mt-4 text-2xl font-bold">"Have I finished my assigned tests?"</h3>
                  <p className="mt-4 text-base leading-7 text-black/75">Sometimes I missed context or priority when documents were unclear.</p>
                </div>
                <div className="bg-[#F3B749]/25 p-5">
                  <span className="text-xs font-black tracking-[.2em] text-[#E55B3C]">NOW</span>
                  <h3 className="editorial mt-4 text-2xl font-bold">"What problem does this feature solve, and what hurts most if it's wrong?"</h3>
                  <p className="mt-4 text-base leading-7 text-black/80">Read first, list open questions early, and rank by risk.</p>
                </div>
              </div>
              <div className="relative mt-7 border-l-4 border-[#E55B3C] bg-[#EFECE4] p-5">
                <p className="text-base leading-7">
                  At Square Group, I studied accessibility using WAVE, axe and Lighthouse, then wrote a team guide so everyone could{" "}
                  <button onClick={() => logBug(3)} className="relative font-extrabold underline decoration-[#E55B3C] decoration-2 underline-offset-4 hover:text-[#E55B3C]">
                    check the the data underneath
                    <BugStamp visible={foundBugs.has(3)} />
                  </button>.
                </p>
                <p className="mono mt-3 text-xs uppercase tracking-widest text-black/70">A small detail can reveal a bigger quality issue.</p>
              </div>
            </div>
          </div>
        </section>


        {/* 03 — CASE STUDIES */}
        <section id="cases" className="border-b border-[#141414] p-6 md:p-12">
          <SectionLabel number="03">WORK HISTORY & CASE STUDIES</SectionLabel>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className="editorial text-5xl font-bold tracking-tight md:text-7xl">
                <button onClick={() => logBug(2)} className="relative hover:text-[#E55B3C]">
                  INVESTGATIONS
                  <BugStamp visible={foundBugs.has(2)} />
                </button>
                <span className="text-[#E55B3C]">.</span>
              </h2>
              <p className="mt-4 text-base leading-7 text-black/75">Selected cases and career timeline—kept concise and honest.</p>
            </div>
            <span className="mono text-xs tracking-widest">2021 — 2026 / 04 CHAPTERS</span>
          </div>

          <div className="mt-10 grid border-l border-t border-[#141414] md:grid-cols-2">
            {/* FIREGROUP */}
            <article className="relative border-b border-r border-[#141414] p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="mono text-xs font-bold text-[#E55B3C]">CASE FILE 01 / 2025–2026</span>
                <span className="border border-[#141414] px-2 py-1 text-xs font-bold">BILLING RISK</span>
              </div>
              <h3 className="editorial mt-6 text-3xl font-bold">FireGroup</h3>
              <p className="mt-1 text-sm text-black/70">12/2025 – 05/2026 · Shopify AI Creative Studio</p>
              <p className="mt-5 text-base leading-7">Main QA for billing, subscriptions, credits, and AI ads generation. Caught an annual-plan bug where credits did not reset correctly in the final cycle, by cross-checking requirements, UI, and PostgreSQL.</p>
                            <div className="mt-7 space-y-3">
                {INVESTIGATIONS.map((inv) => (
                  <button
                    key={inv.id}
                    onClick={(e) => openInv(inv.id, e)}
                    className="block w-full border border-[#141414] bg-[#EFECE4] p-4 text-left hover:bg-[#F3B749]/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="mono text-xs font-bold tracking-widest">{inv.tag}</span>
                      <span className={`border border-[#141414] px-2 py-0.5 text-xs font-bold ${inv.resolved ? "bg-[#F3B749]" : "bg-[#F9F6F0]"}`}>{inv.status}</span>
                    </div>
                    <p className="editorial mt-3 text-xl font-bold leading-snug">{inv.title}</p>
                    <p className="mt-2 text-base leading-6 text-black/75">{inv.summary}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold underline">
                      View full investigation <ArrowUpRight size={14} />
                    </span>
                  </button>
                ))}
              </div>
            </article>

            {/* SQUARE */}
            <article className="border-b border-r border-[#141414] p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="mono text-xs font-bold text-[#E55B3C]">CASE FILE 02 / 2023–2025</span>
                <span className="bg-[#F3B749] px-2.5 py-1 text-xs font-black">100+ SITES</span>
              </div>
              <h3 className="editorial mt-6 text-3xl font-bold">Square Group</h3>
              <p className="mt-1 text-sm text-black/70">02/2023 – 11/2025 · CMS & Web Applications</p>
              <div className="mt-8 flex h-28 items-center justify-center border border-[#141414] bg-[#EFECE4]">
                <div className="text-center">
                  <p className="editorial text-5xl font-bold">100<span className="text-[#E55B3C]">+</span></p>
                  <p className="mono mt-1 text-xs tracking-widest">WEBSITES & WEB APPS</p>
                </div>
              </div>
              <p className="mt-6 text-base leading-7">Tested CMS and web apps on real devices using Postman, JMeter, and basic SQL; built reusable pre-release checklists for the QA team.</p>
              <p className="mt-4 border-l-4 border-[#E55B3C] pl-4 text-base leading-7">
              <strong>Finding:</strong> after a bug slipped to production, I built a pre-release checklist the whole QA team could use.
              </p>
              <p className="mt-3 text-base leading-7 text-black/75">
                Also researched WCAG and Playwright and wrote guides for the team, and onboarded new teammates on how to test, report bugs, and work with developers, designers and communicators.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
  <div className="inline-flex border border-[#141414] px-3 py-2 text-xs font-black tracking-widest">REUSABLE QA CHECKLISTS</div>
  <div className="inline-flex items-center gap-1.5 border border-[#141414] bg-[#F3B749] px-3 py-2 text-xs font-black tracking-widest">
    <Award size={14} /> MVP GOLD · 2024
  </div>
</div>
            </article>

            {/* ASIM */}
            <article className="border-b border-r border-[#141414] p-6 md:p-8">
              <span className="mono text-xs font-bold text-[#E55B3C]">CASE FILE 03 / 2021–2022</span>
              <h3 className="editorial mt-6 text-3xl font-bold">Asim Telecom</h3>
              <p className="mt-1 text-sm text-black/70">12/2021 – 04/2022 · Telecom & eKYC App</p>
              <div className="mt-7 flex items-center gap-4 border-y border-black/20 py-5">
                <ShieldCheck size={40} strokeWidth={1.2} />
                <div>
                  <p className="text-sm font-black">ID & LIVENESS RISK</p>
                  <p className="mt-1 text-sm text-black/70">Identity verification and data integrity</p>
                </div>
              </div>
              <p className="mt-6 text-base leading-7">Tested chat, eKYC, SIM purchase and bill payment flows for a telecom app on real devices.</p>
              <p className="mt-4 border-l-4 border-[#E55B3C] pl-4 text-base leading-7">
                <strong>Finding:</strong> when scanning an ID card, the app detected incorrect user information. I checked the real-time logs and responses, then worked with the developer to find the cause and fix it.
              </p>
            </article>

            {/* NETCO */}
            <article className="border-b border-r border-[#141414] p-6 md:p-8">
              <span className="mono text-xs font-bold text-[#E55B3C]">CASE FILE 04 / 2021</span>
              <h3 className="editorial mt-6 text-3xl font-bold">Netco Post</h3>
              <p className="mt-1 text-sm text-black/70">01/2021 – 09/2021 · Delivery Mobile App</p>
              <div className="mt-7 flex items-center gap-4 border-y border-black/20 py-5">
                <Bug size={38} strokeWidth={1.2} />
                <div>
                  <p className="text-sm font-black">CRASH TRIAGE & LOGS</p>
                  <p className="mt-1 text-sm text-black/70">iOS / Android / Reproduction</p>
                </div>
              </div>
              <p className="mt-6 text-base leading-7">Tested iOS/Android apps, reproduced elusive crashes using logs, and suggested practical UX fixes.</p>
              <p className="mt-4 border-l-4 border-[#E55B3C] pl-4 text-base leading-7">
                <strong>Finding:</strong> took part in product development and suggested UI/UX updates to help reduce negative feedback from delivery drivers, the app’s main users.
              </p>
            </article>
          </div>

          <div className="mt-6 flex flex-col gap-2 border border-[#141414] bg-[#EFECE4] p-5 md:flex-row md:items-center">
            <span className="shrink-0 bg-[#141414] px-3 py-2 text-xs font-black tracking-widest text-white">ANOTHER CHAPTER</span>
            <p className="text-base leading-6"><strong>Private SME (04/2022 – 11/2022) — Executive Assistant:</strong> Coordinated daily operations and CEO-level communication—sharpening how I clarify requirements and align with stakeholders.</p>
          </div>
        </section>

        {/* 04 — AI REVIEW LAB */}
        <section id="lab" className="border-b border-[#141414] bg-[#EFECE4] p-6 md:p-12">
          <SectionLabel number="04">AI UNDER REVIEW</SectionLabel>
         <div className="mt-6 flex flex-col justify-between gap-6 md:flex-row md:items-end">
  <div>
    <h2 className="editorial text-5xl font-bold tracking-tight md:text-7xl">
      Human in the loop<span className="text-[#E55B3C]">.</span>
    </h2>
    <p className="mt-4 max-w-2xl text-sm leading-7 text-black/75 md:text-base">
      AI can generate test cases quickly. But can you spot when a test goes beyond what the requirement actually says?
      I use AI to support requirement analysis and test design, and Playwright to automate repetitive checks. I review every result myself, because AI can assist, but quality decisions still need human judgment.
    </p>
  </div>

<div className="relative mx-auto -mb-10 flex w-full max-w-[360px] shrink-0 flex-col items-center justify-end md:mx-0 md:-mb-12">
  
  <svg
    className="pointer-events-none absolute inset-x-0 bottom-6 top-0 z-0 h-full w-full text-[#141414]"
    viewBox="0 0 360 280"
    fill="none"
  >
    <circle cx="195" cy="145" r="105" fill="#F3B749" fillOpacity="0.45" />
    <circle cx="195" cy="145" r="122" stroke="#141414" strokeWidth="1.2" strokeDasharray="5 5" strokeOpacity="0.45" />
    <path d="M60 145H85M305 145H330M195 10V32" stroke="#E55B3C" strokeWidth="2" strokeLinecap="round" />
    <path d="M95 175 C 75 215, 95 250, 125 275" stroke="#141414" strokeWidth="1.5" strokeDasharray="4 4" />
    <circle cx="125" cy="275" r="4" fill="#E55B3C" />
  </svg>

  <div className="pointer-events-none absolute left-2 top-16 z-20 flex items-center gap-1.5 -rotate-6 border border-[#141414] bg-[#F9F6F0] px-2.5 py-1 mono text-xs font-bold shadow-[3px_3px_0_#141414]">
    <span className="h-2 w-2 rounded-full bg-[#E55B3C]" />
    HUMAN AUDIT
  </div>

  <svg
    className="pointer-events-none absolute right-6 top-12 z-20 h-11 w-11 text-[#E55B3C]"
    viewBox="0 0 48 48"
    fill="none"
    stroke="currentColor"
    strokeWidth="3.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="24" cy="24" r="20" strokeWidth="1.5" strokeDasharray="3 3" />
    <path d="M15 24.5L21 30.5L34 17.5" />
  </svg>

  <img
    src="/images/fig-20.png"
    alt="Anne reviewing AI output"
    className="relative z-10 h-64 w-auto object-contain object-bottom drop-shadow-sm md:h-72"
  />
</div>

</div>


          <div className="mt-10 grid border border-[#141414] lg:grid-cols-2">
            <div className="border-b border-[#141414] p-6 lg:border-b-0 lg:border-r md:p-8">
              <div className="flex items-center gap-3">
                <BookOpen size={19}/>
                <h3 className="text-sm font-black tracking-widest">01 / REQUIREMENT DOCUMENT</h3>
              </div>
              <div className="mt-7 border border-[#141414] bg-[#F9F6F0] p-5">
                <div className="flex items-center justify-between border-b border-black/20 pb-4">
                  <span className="editorial text-2xl font-bold">Tideboard</span>
                  <span className="mono text-xs text-black/70">REQ / 001</span>
                </div>
                {[
                  ["REQ-1", "Sign in with email and password."],
                  ["REQ-2", "2+ workspaces → open Workspace Picker."],
                  ["REQ-3", "Exactly 1 workspace → open directly."],
                  ["REQ-4", "Wrong credentials → show “Email or password is incorrect” and stay on sign-in page."]
                ].map(([id, description]) => (
                  <div key={id} className="flex gap-4 border-b border-black/10 py-5 last:border-0">
                    <span className="mono shrink-0 text-xs font-bold text-[#E55B3C]">{id}</span>
                    <p className="text-base leading-6">{description}</p>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm italic text-black/75">Your scope: only what is explicitly stated in REQ-1 through REQ-4.</p>
            </div>

            <div className="p-6 md:p-8">
              <div className="flex items-center gap-3">
                <Terminal size={19}/>
                <h3 className="text-sm font-black tracking-widest">02 / AI-GENERATED PLAYWRIGHT</h3>
              </div>
              <p className="mt-4 text-sm leading-6 text-black/75">Select the lines that test features not requested in the requirements. Click any line to toggle your answer.</p>
              <div className="mono mt-6 overflow-hidden border border-[#141414] bg-[#141414] text-xs leading-7 text-white md:text-base">
                {[
                  "await page.goto('/sign-in');",
                  "await page.getByLabel('Email').fill(email);",
                  "await page.getByLabel('Password').fill(password);",
                  "await page.getByLabel('Remember me').check();",
                  "await page.getByRole('button', { name: 'Sign in' }).click();",
                  "await expect(page.getByText('Workspace Picker')).toBeVisible();",
                  "await expect(page.getByText('Account locked')).toBeVisible();"
                ].map((line, i) => {
                  const number = i + 1;
                  const selected = aiSelected.has(number);
                  return (
                    <button key={number} onClick={() => toggleAiLine(number)} className={`flex w-full items-start gap-3 px-3 py-1 text-left transition-colors ${selected ? "bg-[#E55B3C] text-white" : "hover:bg-white/10"}`}>
                      <span className="shrink-0 select-none text-white/35">{number.toString().padStart(2, "0")}</span>
                      <span className="break-all">{line}</span>
                      {selected && <Check size={13} className="ml-auto shrink-0"/>}
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="mono text-xs text-black/70">{aiSelected.size} LINES SELECTED</span>
                <button onClick={() => {setAiSelected(new Set());setAiChecked(false);}} className="text-sm font-bold underline">Clear selection</button>
              </div>
              <button onClick={checkAiAnswer} className="mt-5 flex w-full items-center justify-center gap-2 border border-[#141414] bg-[#F3B749] px-5 py-4 text-sm font-black uppercase tracking-widest transition hover:bg-[#E55B3C] hover:text-white">
                <Check size={15}/> Check my answer
              </button>
              {aiChecked && (
                <div className={`mt-5 border-l-4 p-5 ${aiCorrect ? "border-green-700 bg-green-100" : "border-[#E55B3C] bg-[#F9F6F0]"}`}>
                  <div className="flex items-center gap-2 text-sm font-black">
                    {aiCorrect ? <Check size={16}/> : <Lightbulb size={16}/>}
                    {aiCorrect ? "ALL CORRECT!" : "NOT QUITE — REVIEW YOUR SELECTION"}
                  </div>
                  <p className="mt-3 text-base leading-6">
                    {aiCorrect
                      ? "Exactly right. Lines 4 and 7 introduce unrequested Remember me and Account locked behavior."
                      : "Look for functionality that is not mentioned in REQ-1 through REQ-4. There are exactly two out-of-scope lines."}
                  </p>
                  <p className="mt-3 border-t border-black/15 pt-3 text-sm font-semibold leading-6">
                    An's QA note: "AI generates candidates fast, but QA must verify they are grounded in actual requirements."
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

{/* 05 — SKILLS */}
        <section id="skills" className="border-b border-[#141414] bg-[#141414] px-6 py-12 text-[#F9F6F0] md:px-12 md:py-16">
          <SectionLabel number="05" light>THE QA CLASSIFIEDS</SectionLabel>
          <div className="mb-10 mt-8 flex flex-wrap items-end justify-between gap-5">
            <h2 className="editorial text-5xl font-bold tracking-tight md:text-7xl">Tools of the trade.</h2>
            <p className="max-w-md text-sm leading-6 text-white/65">A practical toolkit, built through real products and continuous learning.</p>
          </div>

          <div className="grid border-l border-t border-white/30 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["01", "MANUAL TESTING", "CORE", "Functional, regression, smoke, exploratory, risk-based, UAT, boundary & negative testing.", "◎"],
              ["02", "API / POSTMAN", "HANDS-ON", "Collections, environment variables, status codes, payload validation & token checks.", "↗"],
              ["03", "POSTGRESQL", "WORKING LEVEL", "Querying and cross-checking backend data behind the UI.", "⌘"],
              ["04", "AUTOMATION", "BASIC", "Playwright (JavaScript, POM, Gherkin-based scenarios), Katalon Studio (Groovy), GitHub Actions CI.", "⟡"],
              ["05", "AI-ASSISTED QA", "VERIFIED USE", "Claude Code & Cursor for test cases and scripts — always human-reviewed.", "✳"],
              ["06", "TOOLS & PERFORMANCE", "PRACTICAL", "Jira, Xray, Trello, Git, JMeter (basic load checks), axe, Lighthouse, WAVE.", "⌬"]
            ].map(([number, title, level, description, symbol]) => (
              <article key={number} className="group min-h-[210px] border-b border-r border-white/30 p-6 transition-colors hover:bg-white/5 md:p-8">
                <div className="flex items-center justify-between">
                  <span className="mono text-sm text-[#F3B749]">{number} / SKILL</span>
                  <span className="text-3xl text-[#F3B749]">{symbol}</span>
                </div>
                <h3 className="mt-8 text-base font-black tracking-widest md:text-lg">{title}</h3>
                <span className="mt-2 inline-block bg-[#F3B749] px-2.5 py-1 text-xs font-black tracking-widest text-[#141414]">{level}</span>
                <p className="mt-5 max-w-sm text-base leading-7 text-white/80">{description}</p>
              </article>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-center gap-4">
            <p className="mono text-xs uppercase tracking-[.2em] text-white/55">A VERY IMPORTANT DEPLOYMENT DECISION</p>
            <button
              onMouseEnter={(e) => {
                if (e.pointerType !== "touch") handleRunaway();
              }}
              onTouchStart={(e) => {
                e.preventDefault();
                handleRunaway();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleRunaway();
                }
              }}
              className="runaway rounded-sm border-2 border-dashed border-[#F3B749] px-6 py-4 text-sm font-black tracking-widest text-[#F3B749] hover:bg-[#F3B749] hover:text-[#141414]"
            >
              {runawayText} <ArrowUpRight className="ml-2 inline" size={14} />
            </button>
            <p className="text-sm text-white/55">Try interacting twice. A good QA engineer knows what happens next.</p>
            {foundBugs.has(4) && <Stamp>BUG #04 CAUGHT</Stamp>}
          </div>
        </section>

        {/* 06 — BEYOND QA */}
        <section id="beyond" className="border-b border-[#141414] p-6 md:p-12">
          <SectionLabel number="06">BEYOND TESTING</SectionLabel>
          <div className="mt-10 grid md:grid-cols-2">
            <div className="flex min-h-[250px] flex-col justify-between border-b border-[#141414] bg-[#E55B3C] p-7 text-[#F9F6F0] md:border-b-0 md:border-r md:p-9">
              <div className="flex items-center justify-between">
                <ShieldCheck size={30}/>
                <span className="mono text-xs tracking-widest">MY WORKING RULES / 001</span>
              </div>
              <div>
                <h3 className="editorial text-4xl font-bold">QA Principles.</h3>
                <p className="mt-5 max-w-md text-base leading-8 md:text-lg">Don't hide risks. Don't claim what hasn't been verified. Clarify before assumptions become defects.</p>
              </div>
              <span className="mono mt-8 text-xs tracking-widest text-white/65">QUALITY IS A RESPONSIBILITY, NOT A CHECKBOX.</span>
            </div>
            <div className="flex min-h-[250px] flex-col justify-between bg-[#F3B749] p-7 md:p-9">
              <div className="flex items-center justify-between">
                <img
                  src="/images/anne-logo.png"
                  alt="Note by Anne Logo"
                  className="h-14 w-14 rounded-full border border-[#141414] object-cover shadow-[2px_2px_0_#141414]"
                />
                <span className="mono text-xs tracking-widest">PERSONAL JOURNAL / 002</span>
              </div>
              <div>
                <h3 className="editorial text-4xl font-bold">Notes by Anne.</h3>
                <p className="mt-5 max-w-md text-base leading-8 md:text-lg">Writing bilingual (EN/VI) reflections and reading psychology to listen better during requirement talks and explain bugs clearly.</p>
              </div>
              <span className="mono mt-8 text-xs tracking-widest">LEARNING TO UNDERSTAND PEOPLE, TOO.</span>
            </div>
          </div>

       {/* INTERACTIVE ARCHIVE FOLDERS (3-LAYER STACKED DOCS) */}
<div className="mt-14">
  <div className="mb-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#141414]/20 pb-2">
    <span className="mono text-xs font-bold uppercase tracking-[.2em] text-[#E55B3C]">
      ANNE’S ARCHIVE · 03 CASE FILES
    </span>
    <span className="mono text-xs text-black/70">
      HOVER OR TAP A FOLDER TO INSPECT
    </span>
  </div>

  <div className="grid grid-cols-1 gap-x-6 gap-y-14 pt-10 md:grid-cols-3">
    {[
      {
        num: "01",
        title: "Craft",
        subtitle: "SLOW OBSERVATION",
        note: "Sketching slows my eyes down—helping me catch subtle UI details.",
        tagText: "Detail-oriented",
        docLabel: "1:1 PIXEL",
        img: "/images/fig-3.1.png", 
        folderBg: "bg-[#E55B3C]",
        textColor: "text-[#F9F6F0]",
        subColor: "text-[#F9F6F0]/85",
        badgeBg: "bg-[#F9F6F0] text-[#141414]",
      },
      {
        num: "02",
        title: "Mindset",
        subtitle: "STUDY & REFLECTION",
        note: "Studying QA foundations, psychology, and writing to ask better questions.",
        tagText: "Notes & Books",
        docLabel: "“WHY?”",
        img: "/images/fig-27.jpeg", 
        folderBg: "bg-[#EFECE4]",
        textColor: "text-[#141414]",
        subColor: "text-[#141414]/70",
        badgeBg: "bg-[#F3B749] text-[#141414]",
      },
      {
        num: "03",
        title: "Keep Learning",
        subtitle: "HANDS-ON PRACTICE",
        note: "Playwright with page objects and GitHub Actions CI, plus a Katalon Studio suite with data-driven tests on the CURA demo site.",
        tagText: "Hands-on",
        docLabel: "GIT LOG",
        img: "/images/playwright-repo.png",
        href: "https://github.com/anvnt2312/cura-automation",
        folderBg: "bg-[#141414]",
        textColor: "text-[#F9F6F0]",
        subColor: "text-[#F9F6F0]/75",
        badgeBg: "bg-[#F3B749] text-[#141414]",
      },
    ].map((folder) => (
      <div key={folder.num} className="group relative flex h-full flex-col pt-10">
        <div
          className={`relative flex h-full flex-col rounded-b-xl rounded-tr-xl border border-[#141414] ${folder.folderBg} shadow-[5px_5px_0_#141414] transition-transform duration-300 group-hover:-translate-y-1`}
        >
          <div
            className={`mono absolute -top-[24px] left-[-1px] flex h-[24px] items-center rounded-t-lg border-l border-r border-t border-[#141414] px-3 text-xs font-bold tracking-widest ${folder.folderBg} ${folder.textColor}`}
          >
            FILE #{folder.num}
          </div>

          <div className="relative mx-3 -mt-14 h-40">
            
            <div
              className={`mono absolute -top-1 right-1 z-30 rotate-[4deg] whitespace-nowrap rounded border border-[#141414] px-2.5 py-1 text-xs font-bold shadow-sm transition-all duration-300 group-hover:-translate-y-5 group-hover:rotate-[8deg] ${folder.badgeBg}`}
            >
              {folder.tagText}
            </div>

            <div className="absolute right-4 top-10 z-10 h-28 w-[54%] rotate-[3deg] rounded-md border border-[#141414] bg-[#F9F6F0] p-2 shadow-sm transition-all duration-300 group-hover:-translate-y-6 group-hover:rotate-[5deg]">
              <div className="mono border-b border-[#141414]/20 pb-1 text-[10px] font-bold tracking-wider text-[#E55B3C]">
                {folder.docLabel}
              </div>
              <div className="mt-1.5 space-y-1.5">
                <div className="h-1 w-full rounded-full bg-[#141414]/15" />
                <div className="h-1 w-4/5 rounded-full bg-[#141414]/15" />
                <div className="h-1 w-3/5 rounded-full bg-[#141414]/15" />
              </div>
            </div>

            <div className="relative z-20 mt-2 h-32 w-[66%] -rotate-[3deg] overflow-hidden rounded-md border border-[#141414] bg-[#F9F6F0] p-1.5 shadow-md transition-all duration-300 group-hover:-translate-y-5 group-hover:-rotate-[5deg]">
              <img
                src={folder.img}
                alt={folder.title}
                className="h-full w-full rounded-sm object-cover object-center"
              />
            </div>
          </div>

          <div
            className={`relative z-30 -mt-7 flex flex-1 flex-col justify-between rounded-b-xl rounded-t-lg border-t border-[#141414] p-5 ${folder.folderBg} ${folder.textColor}`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className={`mono text-xs font-bold tracking-[.18em] uppercase ${folder.subColor}`}>
                {folder.subtitle}
              </span>
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>

            <h4 className="editorial text-3xl font-bold tracking-tight">
              {folder.title}
            </h4>

            <p className={`mt-2 text-[15px] leading-relaxed md:text-base ${folder.subColor}`}>
              {folder.note}
            </p>
          </div>
        </div>
      </div>
    ))}
  </div>
</div>

          {/* PUZZLE CORNER */}
          <div className="mt-16 border-t-2 border-[#141414] pt-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="editorial text-4xl font-bold md:text-5xl">Puzzle corner<span className="text-[#E55B3C]">.</span></h2>
              <span className="mono text-xs tracking-widest">A LITTLE TEST OF YOUR OWN</span>
            </div>

            <div className="mt-8 grid gap-10 lg:grid-cols-[.9fr_1.1fr]">
              {/* SUDOKU */}
              <div className="border border-[#141414] bg-[#EFECE4] p-5 md:p-7">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="editorial text-2xl font-bold">Mini Sudoku 6×6</h3>
                    <p className="mt-1 text-sm text-black/70">Fill each row, column & 2×3 box with 1–6.</p>
                  </div>
                  <span className="mono text-xs text-black/70">PUZZLE / 001</span>
                </div>

                <div className="mx-auto mt-6 grid max-w-[360px] grid-cols-6 border-2 border-[#141414]">
                  {sudoku.map((row, r) => row.map((value, c) => {
                    const fixed = PUZZLE[r][c] !== 0;
                    const active = activeCell[0] === r && activeCell[1] === c;
                    const wrong = !fixed && value !== 0 && value !== SOLUTION[r][c];
                    return (
                      <button
                        key={`${r}-${c}`}
                        onClick={() => setActiveCell([r,c])}
                        className={`cell flex items-center justify-center border-b border-r border-[#141414] text-sm font-bold transition-colors sm:text-lg
                          ${c === 2 ? "border-r-2" : ""}
                          ${r === 1 || r === 3 ? "border-b-2" : ""}
                          ${fixed ? "bg-[#DCD6C9]" : "bg-[#F9F6F0]"}
                          ${active ? "bg-[#F3B749] ring-2 ring-inset ring-[#E55B3C]" : ""}
                          ${wrong ? "text-red-600" : ""}`}
                        aria-label={`Row ${r + 1}, column ${c + 1}, ${value || "empty"}`}
                      >
                        {value || ""}
                      </button>
                    );
                  }))}
                </div>

                <div className="mx-auto mt-5 grid max-w-[360px] grid-cols-6 gap-2">
                  {[1,2,3,4,5,6].map(n => (
                    <button key={n} onClick={() => updateSudoku(n)} disabled={PUZZLE[activeCell[0]][activeCell[1]] !== 0} className="aspect-square border border-[#141414] bg-[#F9F6F0] text-sm font-black hover:bg-[#F3B749] disabled:opacity-30">{n}</button>
                  ))}
                </div>
                <div className="mx-auto mt-3 flex max-w-[360px] gap-2">
                  <button onClick={() => updateSudoku(0)} className="flex-1 border border-[#141414] px-3 py-2 text-xs font-bold hover:bg-[#F3B749]">Clear cell</button>
                  <button onClick={checkSudoku} className="flex-1 bg-[#141414] px-3 py-2 text-xs font-bold text-white hover:bg-[#E55B3C]">Check</button>
                  <button onClick={resetSudoku} className="flex-1 border border-[#141414] px-3 py-2 text-xs font-bold hover:bg-[#F3B749]"><RotateCcw className="mr-1 inline" size={12}/> Reset</button>
                </div>
                {sudokuStatus && <p aria-live="polite" className="mt-4 text-center text-sm font-bold">{sudokuStatus}</p>}
                <p className="mt-4 text-center text-xs text-black/65">Select an empty cell, then choose a number.</p>
              </div>

              {/* TEASERS */}
              <div>
                <h3 className="editorial text-2xl font-bold">Three quick QA teasers.</h3>
                <p className="mt-2 text-sm md:text-base text-black/70">Think before you reveal. No pressure, just practice.</p>
                <div className="mt-5 border-t border-[#141414]">
                  {TEASERS.map((teaser, i) => (
                    <div key={i} className="border-b border-[#141414] py-5">
                      <button onClick={() => toggleTeaser(i)} className="flex w-full items-start justify-between gap-5 text-left">
                        <div>
                          <span className="mono text-xs font-bold text-[#E55B3C]">QUESTION 0{i + 1}</span>
                          <p className="editorial mt-2 text-xl font-semibold leading-snug">{teaser.question}</p>
                        </div>
                        <span className="mt-5 shrink-0 text-xl">{revealed.has(i) ? "−" : "+"}</span>
                      </button>
                      {revealed.has(i) && (
                        <div className="mt-4 border-l-4 border-[#F3B749] bg-[#EFECE4] p-4">
                          <p className="text-sm font-black md:text-base">{teaser.answer}</p>
                          <p className="mt-2 text-sm leading-6 text-black/75 md:text-sm">{teaser.explanation}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 07 — CONTACT */}
        <footer id="contact" className="bg-[#F3B749] px-6 py-14 md:px-12 md:py-20">
          <SectionLabel number="07">THE LAST PAGE / CONTACT</SectionLabel>
          <div className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-[1.15fr_.85fr]">
  <div className="flex flex-col justify-between">
    <div>
      <p className="mono text-xs font-bold tracking-[.2em]">OPEN TO THE NEXT CHAPTER</p>
      <h2 className="editorial mt-5 max-w-3xl text-6xl font-bold leading-[.95] tracking-tight md:text-8xl">
        Let’s make quality matter.
      </h2>
      <p className="mt-7 max-w-2xl text-base leading-8 md:text-lg">
        Building something people rely on every day? Let's make it work for them. Open for Middle QA/QC roles.
      </p>
            <ol className="mt-8 grid max-w-2xl gap-4 sm:grid-cols-2">
        {[
          ["Start from the requirements", "Read the workflow first and look for gaps and assumptions before testing."],
          ["Investigate with evidence", "Compare the UI with API responses, SQL and logs."],
          ["Report so it can be acted on", "Clear steps, evidence, priority and severity, discussed with developers and designers."],
          ["Leave something reusable", "Checklists and short guides the team can keep using."]
        ].map(([title, text], i) => (
          <li key={title} className="border-t border-[#141414] pt-3">
            <span className="mono text-xs font-bold tracking-widest">0{i + 1}</span>
            <p className="mt-1 text-base font-black">{title}</p>
            <p className="mt-1 text-sm leading-6 text-black/80">{text}</p>
          </li>
        ))}
      </ol>
      <a
        href="mailto:thuyanvo352@gmail.com"
        className="mt-8 inline-flex items-center gap-3 border border-[#141414] bg-[#141414] px-6 py-4 text-sm font-black uppercase tracking-widest text-white transition hover:bg-[#E55B3C]"
      >
        Get in touch <ArrowUpRight size={17} />
      </a>
    </div>

    <div className="mt-8 grid grid-cols-2 gap-10 md:gap-14 border-t border-black/20 pt-6 sm:max-w-2xl">
      <div>
        <span className="mono text-xs font-bold uppercase tracking-widest text-black/70">LOCATION &amp; MODE</span>
        <p className="mt-1 text-sm font-bold">Ho Chi Minh City · Hybrid / Remote / On-site</p>
      </div>
      <div>
        <span className="mono text-xs font-bold uppercase tracking-widest text-black/70">AVAILABILITY</span>
        <p className="mt-1 text-sm font-bold">Open for Middle QA/QC Roles</p>
      </div>
    </div>
  </div>

<div className="grid grid-cols-1 gap-8 border-t border-[#141414] pt-8 sm:grid-cols-2 md:border-l md:border-t-0 md:pl-10 md:pt-0">
  
  <div className="flex flex-col justify-between">
    <div>
      <span className="handwriting text-6xl">Anne</span>
      <p className="editorial mt-2 text-3xl font-bold">An Vo</p>
      <p className="mt-2 text-xs font-bold tracking-[.18em]">QA/QC ENGINEER · MIDDLE-LEVEL</p>
      <p className="mt-4 text-sm italic leading-relaxed text-black/85">
        “One more assumption to check before we ship.”
      </p>
    </div>

    <div className="mt-8 space-y-4 border-t border-black/20 pt-6">
      <a href="https://github.com/anvnt2312" target="_blank" rel="noreferrer" className="flex items-center justify-between text-sm font-bold hover:text-[#E55B3C]">
        GitHub <ArrowUpRight size={16} />
      </a>
      <a href="https://www.linkedin.com/in/thuyanvnt/" target="_blank" rel="noreferrer" className="flex items-center justify-between text-sm font-bold hover:text-[#E55B3C]">
        LinkedIn <ArrowUpRight size={16} />
      </a>
      <a href="mailto:thuyanvo352@gmail.com" className="flex items-center justify-between text-sm font-bold hover:text-[#E55B3C]">
        Email <ArrowUpRight size={16} />
      </a>
    </div>
  </div>

  {/* NỬA PHẢI: ẢNH ÁO DÀI CAO TRỌN CHIỀU CAO CỘT + MẶT TRỜI KEM + CON DẤU TEM THƯ */}
  <div className="relative flex flex-col items-center justify-center pt-6">
    <div className="pointer-events-none absolute top-8 h-52 w-52 rounded-full border border-[#141414] bg-[#F9F6F0] shadow-[4px_4px_0_#141414]" />

    <div className="mono pointer-events-none absolute right-0 top-2 z-20 rotate-[8deg] border border-dashed border-[#141414] bg-[#E55B3C] px-2.5 py-1 text-center text-[10px] font-bold leading-tight text-[#F9F6F0] shadow-[2px_2px_0_#141414]">
      POSTAGE PAID<br />HCMC · 2026
    </div>

    <svg className="pointer-events-none absolute left-1 top-20 z-20 h-7 w-7 text-[#141414]" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z" />
    </svg>

    <img
      src="/images/fig-30.png"
      alt="Anne in Ao Dai"
      className="relative z-10 h-[360px] w-auto object-contain object-bottom drop-shadow-sm md:h-[400px]"
    />
  </div>

</div>

</div>

          <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-[#141414] pt-5 text-xs font-bold uppercase tracking-[.15em]">
            <span>© 2026 THE CURIOUS QA · AN VO</span>
            <span>MADE WITH CURIOSITY, NOT ASSUMPTIONS.</span>
            <button onClick={() => scrollTo("home")} className="hover:text-[#E55B3C]">BACK TO TOP ↑</button>
          </div>
        </footer>
      </main>
      {/* INVESTIGATION MODAL */}
      {activeInv && (() => {
        const inv = INVESTIGATIONS.find((i) => i.id === activeInv);
        return (
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-[#141414]/60 md:items-center md:p-6"
            onClick={closeInv}
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="inv-title"
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[92vh] w-full overflow-y-auto border-2 border-[#141414] bg-[#F9F6F0] p-6 shadow-[8px_8px_0_#141414] outline-none md:max-w-3xl md:p-10"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="mono text-xs font-bold tracking-widest text-[#E55B3C]">{inv.tag}</span>
                  <h3 id="inv-title" className="editorial mt-2 text-2xl font-bold leading-snug md:text-3xl">{inv.title}</h3>
                </div>
                <button onClick={closeInv} aria-label="Close" className="shrink-0 border border-[#141414] p-2 hover:bg-[#141414] hover:text-white">
                  <X size={18} />
                </button>
              </div>
              <span className={`mt-4 inline-block border border-[#141414] px-2 py-1 text-xs font-bold ${inv.resolved ? "bg-[#F3B749]" : "bg-[#EFECE4]"}`}>{inv.status}</span>

              <div className="mt-8 space-y-7">
                {inv.sections.map((s) => (
                  <section key={s.label}>
                    <h4 className="mono text-xs font-bold uppercase tracking-widest text-[#E55B3C]">{s.label}</h4>
                    <ul className="mt-2 list-disc space-y-2 pl-5 text-lg leading-8 text-black/85 marker:text-[#E55B3C]">
                      {s.items.map((t) => <li key={t}>{t}</li>)}
                    </ul>
                    {inv.id === "billing-reset" && s.label === "Evidence" && (
                      <>
                      </>
                    )}
                  </section>
                ))}
              </div>
            </div>
          </div>
        );
      })()}
      {/* FLOATING BUG TRACKER */}
      <div className="fixed bottom-4 right-4 z-50 max-w-[calc(100vw-2rem)]">
        {showHints && (
          <div className="mb-3 w-[300px] border border-[#141414] bg-[#F9F6F0] p-4 shadow-[5px_5px_0_#141414]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-widest">QA Investigation Hints</span>
              <button onClick={() => setShowHints(false)} aria-label="Close hints"><X size={15}/></button>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-6">
              <li><strong>01.</strong> Look closely at the calendar date.</li>
              <li><strong>02.</strong> Read the editor's note carefully.</li>
              <li><strong>03.</strong> One section heading is missing a letter.</li>
              <li><strong>04.</strong> Try to deploy without QA. What happens?</li>
            </ul>
          </div>
        )}
        <div className="flex items-center gap-2 rounded-full border border-[#141414] bg-[#F9F6F0] px-3 py-2 shadow-[3px_3px_0_#141414] sm:px-4">
  <button
    onClick={() => setTrackerOpen((v) => !v)}
    aria-expanded={trackerOpen}
    aria-label="Spot the Bug tracker"
    className="flex items-center gap-2 sm:pointer-events-none"
  >
    <Bug size={15} className="shrink-0 text-[#E55B3C]" />
    <span className="whitespace-nowrap text-sm font-black">
      <span className={trackerOpen ? "inline" : "hidden sm:inline"}>Spot the Bug: </span>
      <span className="text-[#E55B3C]">
        {bugCount}
        {trackerOpen ? " of 4" : <><span className="hidden sm:inline"> of 4</span><span className="sm:hidden">/4</span></>}
      </span>
    </span>
  </button>
  <span className={`${trackerOpen ? "flex" : "hidden"} items-center gap-2 sm:flex`}>
    <button onClick={() => setShowHints(!showHints)} className="whitespace-nowrap text-sm font-bold underline underline-offset-2">Need a hint?</button>
    <button onClick={resetBugs} className="whitespace-nowrap border-l border-black/20 pl-2 text-sm font-bold hover:text-[#E55B3C]">Reset</button>
  </span>
</div>
      </div>

      {/* QA TOAST */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-20 left-1/2 z-[60] flex w-[min(90vw,420px)] -translate-x-1/2 items-start gap-3 border border-[#141414] bg-[#F3B749] p-4 shadow-[5px_5px_0_#141414]">
          <ShieldCheck className="mt-0.5 shrink-0" size={20}/>
          <div className="flex-1">
            <p className="text-xs font-black uppercase tracking-widest">QA REPORT / BUG LOGGED</p>
            <p className="mt-1 text-sm leading-5">{toast}</p>
          </div>
          <button onClick={() => setToast("")} aria-label="Dismiss notification"><X size={16}/></button>
        </div>
      )}
    </div>
  );
}

export default App;

