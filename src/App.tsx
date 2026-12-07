import { useEffect, useMemo, useState } from "react";

type Screen = "overview" | "lessons" | "practice" | "tests" | "progress" | "languages";
type Stats = { bestWpm: number; sessions: number; totalCorrect: number; totalTyped: number; completedLessons: string[] };
const STORAGE_KEY = "keysprint-progress-v1";
const LAYOUT_STORAGE_KEY = "keysprint-layouts-v1";

type KeyEntry = { key: string; base: string; shift?: string; altGr?: string };
type LanguageLayout = {
  format: "keysprint-language-v1"; id: string; language: string; languageCode: string;
  layoutName: string; direction?: "ltr" | "rtl"; rows: KeyEntry[][];
  lessonPlan?: { maxNewCharactersPerLesson?: number; includeShiftAsSeparateStage?: boolean; stages?: string[] };
  samplePractice?: string[];
};

const builtInLayouts: LanguageLayout[] = [
  { format: "keysprint-language-v1", id: "english-us", language: "English", languageCode: "en", layoutName: "US QWERTY", direction: "ltr",
    rows: ["qwertyuiop", "asdfghjkl;", "zxcvbnm"].map(row => row.split("").map(key => ({key, base:key, shift:key.toUpperCase()}))),
    lessonPlan: { maxNewCharactersPerLesson: 6, includeShiftAsSeparateStage: true, stages: ["Finger placement", "Home row", "Upper row", "Lower row", "Words and sentences"] },
    samplePractice: ["a small step every day builds a useful skill.", "practice slowly, then let accuracy guide your speed."] },
  { format: "keysprint-language-v1", id: "bangla-bijoy-traditional", language: "Bangla", languageCode: "bn", layoutName: "Traditional Bijoy", direction: "ltr",
    rows: ([
      [ ["Q","ঙ","ং"],["W","য","য়"],["E","ড","ঢ"],["R","প","ফ"],["T","ট","ঠ"],["Y","চ","ছ"],["U","জ","ঝ"],["I","হ","ঞ"],["O","গ","ঘ"],["P","ড়","ঢ়"] ],
      [ ["A","ৃ","র্"],["S","ু","ূ"],["D","ি","ী"],["F","া","অ"],["G","্","।"],["H","ব","ভ"],["J","ক","খ"],["K","ত","থ"],["L","দ","ধ"] ],
      [ ["Z","্র","্য"],["X","ও","ৌ"],["C","ে","ৈ"],["V","র","ল"],["B","ন","ণ"],["N","স","ষ"],["M","ম","শ"] ]
    ] as [string,string,string][][]).map(row => row.map(([key,base,shift]) => ({key,base,shift}))),
    lessonPlan: { maxNewCharactersPerLesson: 5, includeShiftAsSeparateStage: true, stages: ["Home-row finger positions", "Home-row base characters", "Home-row Shift characters", "Upper-row base characters", "Upper-row Shift characters", "Lower-row base characters", "Lower-row Shift characters", "Vowel signs and combinations", "Words and sentences"] },
    samplePractice: ["বাংলা টাইপিং অনুশীলন ধীরে শুরু করুন।"] },
  { format: "keysprint-language-v1", id: "arabic-101", language: "Arabic", languageCode: "ar", layoutName: "Arabic (101)", direction: "rtl",
    rows: ([
      [["Q","ض","َ"],["W","ص","ً"],["E","ث","ُ"],["R","ق","ٌ"],["T","ف","لإ"],["Y","غ","إ"],["U","ع","‘"],["I","ه","÷"],["O","خ","×"],["P","ح","؛"],["[","ج","<"],["]","د",">"]],
      [["A","ش","ِ"],["S","س","ٍ"],["D","ي","ى"],["F","ب","لا"],["G","ل","أ"],["H","ا","آ"],["J","ت","ـ"],["K","ن","،"],["L","م","/"],[";","ك",":"],["'","ط",'"']],
      [["Z","ئ","ْ"],["X","ء","ؤ"],["C","ؤ","{"],["V","ر","لآ"],["B","لا","آ"],["N","ى","’"],["M","ة","؟"],[",","و","<"],[".","ز","؟"],["/","ظ","؟"]]
    ] as [string,string,string][][]).map(row => row.map(([key,base,shift]) => ({key,base,shift}))),
    lessonPlan: { maxNewCharactersPerLesson: 5, includeShiftAsSeparateStage: true, stages: ["Home-row positions", "Arabic base characters", "Shift characters and marks", "Upper and lower rows", "Connected letter practice", "Words and sentences"] },
    samplePractice: ["هذا تدريب بسيط على الكتابة باللغة العربية."] }
];

function countPlannedLessons(layout: LanguageLayout): number {
  const chunk = Math.max(1, layout.lessonPlan?.maxNewCharactersPerLesson ?? 6);
  const layers = layout.rows.reduce((sum, row) => sum + Math.ceil(new Set(row.map(k => k.base).filter(Boolean)).size / chunk) + (layout.lessonPlan?.includeShiftAsSeparateStage ? Math.ceil(new Set(row.map(k => k.shift).filter(Boolean)).size / chunk) : 0), 0);
  return layers + (layout.lessonPlan?.stages?.length ?? 0);
}


type Lesson = { id: string; title: string; level: string; detail: string; keys: string };
function buildLessons(layout: LanguageLayout): Lesson[] {
  const chunkSize = Math.max(1, layout.lessonPlan?.maxNewCharactersPerLesson ?? 6);
  const result: Lesson[] = [];
  layout.rows.forEach((row, rowIndex) => {
    ([{ label: "Base characters", field: "base" as const }, ...(layout.lessonPlan?.includeShiftAsSeparateStage ? [{ label: "Shift characters", field: "shift" as const }] : [])]).forEach(layer => {
      const entries = row.filter(entry => Boolean(entry[layer.field]));
      for (let start = 0; start < entries.length; start += chunkSize) {
        const batch = entries.slice(start, start + chunkSize);
        const rowName = rowIndex === 1 ? "Home row" : rowIndex === 0 ? "Upper row" : rowIndex === 2 ? "Lower row" : `Row ${rowIndex + 1}`;
        result.push({
          id: `${layout.id}-row-${rowIndex + 1}-${layer.field}-${start / chunkSize + 1}`,
          title: `${rowName}: ${layer.label} ${Math.floor(start / chunkSize) + 1}`,
          level: rowIndex === 1 ? "Foundation" : "Next",
          detail: `Learn ${batch.map(entry => entry[layer.field]).join(" ")} using the ${layer.label.toLowerCase()} layer.`,
          keys: batch.map(entry => entry.key).join("")
        });
      }
    });
  });
  (layout.lessonPlan?.stages ?? ["Character combinations", "Common words", "Punctuation", "Longer passages"]).forEach((stage, i) => {
    result.push({ id: `${layout.id}-stage-${i + 1}`, title: stage, level: "Practice", detail: `Build fluency with ${stage.toLowerCase()} using the selected layout.`, keys: layout.rows.flat().map(entry => entry.key).join("") });
  });
  return result;
}

const passages = [
  "asdf jkl; asdf jkl; fall ask all sad lad",
  "a sad lad asks; a flask falls; all shall fall",
  "dad asks; a lass falls; a lad adds a salad"
];

function loadStats(): Stats {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as Stats;
  } catch { /* use fresh local progress */ }
  return { bestWpm: 0, sessions: 0, totalCorrect: 0, totalTyped: 0, completedLessons: [] };
}

function App() {
  const [screen, setScreen] = useState<Screen>("overview");
  const [stats, setStats] = useState<Stats>(loadStats);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const [dark, setDark] = useState(false);
  const [testDuration, setTestDuration] = useState(60);
  const [layouts, setLayouts] = useState<LanguageLayout[]>(() => {
    try { const saved = localStorage.getItem(LAYOUT_STORAGE_KEY); return saved ? [...builtInLayouts, ...(JSON.parse(saved) as LanguageLayout[])] : builtInLayouts; }
    catch { return builtInLayouts; }
  });
  const [activeLayoutId, setActiveLayoutId] = useState("english-us");
  const [layoutJson, setLayoutJson] = useState("");
  const [layoutMessage, setLayoutMessage] = useState("");
  const activeLayout = layouts.find(item => item.id === activeLayoutId) ?? builtInLayouts[0];

  const activeLessons = useMemo(() => buildLessons(activeLayout), [activeLayout]);
  const lesson = activeLessons[lessonIndex % activeLessons.length];
  const target = useMemo(() => (activeLayout.samplePractice?.length ? activeLayout.samplePractice[lessonIndex % activeLayout.samplePractice.length] : passages[lessonIndex % passages.length]), [lessonIndex, activeLayout]);
  const correctChars = typed.split("").filter((char, i) => char === target[i]).length;
  const accuracy = typed.length ? Math.round((correctChars / typed.length) * 100) : 100;
  const minutes = Math.max(elapsed, 1) / 60;
  const wpm = Math.round((correctChars / 5) / minutes);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); }, [stats]);
  useEffect(() => { localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layouts.filter(item => !builtInLayouts.some(b => b.id === item.id)))); }, [layouts]);

  useEffect(() => {
    if (!startedAt || finished) return;
    const timer = window.setInterval(() => setElapsed((Date.now() - startedAt) / 1000), 250);
    return () => window.clearInterval(timer);
  }, [startedAt, finished]);

  function beginPractice() {
    setTyped("");
    setElapsed(0);
    setStartedAt(Date.now());
    setFinished(false);
    setScreen("practice");
  }

  function finishPractice() {
    if (finished || !typed.length) return;
    setFinished(true);
    const correct = typed.split("").filter((char, i) => char === target[i]).length;
    const seconds = Math.max((Date.now() - (startedAt ?? Date.now())) / 1000, 1);
    const score = Math.round((correct / 5) / (seconds / 60));
    setStats(prev => ({
      ...prev,
      bestWpm: Math.max(prev.bestWpm, score),
      sessions: prev.sessions + 1,
      totalCorrect: prev.totalCorrect + correct,
      totalTyped: prev.totalTyped + typed.length
    }));
  }

  function handleTyping(value: string) {
    if (!startedAt) setStartedAt(Date.now());
    if (finished) return;
    setTyped(value);
    if (value.length >= target.length) {
      window.setTimeout(() => {
        setFinished(true);
        const correct = value.split("").filter((char, i) => char === target[i]).length;
        const seconds = Math.max((Date.now() - (startedAt ?? Date.now())) / 1000, 1);
        const score = Math.round((correct / 5) / (seconds / 60));
        setStats(prev => ({
          ...prev, bestWpm: Math.max(prev.bestWpm, score), sessions: prev.sessions + 1,
          totalCorrect: prev.totalCorrect + correct, totalTyped: prev.totalTyped + value.length
        }));
      }, 0);
    }
  }

  function completeLesson() {
    setStats(prev => prev.completedLessons.includes(lesson.id) ? prev : {
      ...prev, completedLessons: [...prev.completedLessons, lesson.id]
    });
    setLessonIndex(i => (i + 1) % activeLessons.length);
    beginPractice();
  }

  const navItems: { id: Screen; label: string; icon: string }[] = [
    { id: "overview", label: "Overview", icon: "⌂" },
    { id: "lessons", label: "Lessons", icon: "▤" },
    { id: "practice", label: "Practice", icon: "⌨" },
    { id: "tests", label: "Typing tests", icon: "◷" },
    { id: "progress", label: "Progress", icon: "↗" },
    { id: "languages", label: "Languages & layouts", icon: "文" }
  ];

  return (
    <div className={dark ? "app dark" : "app"}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">⌨</div>
          <div><strong>KeySprint</strong><span>TYPE WITH CONFIDENCE</span></div>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {navItems.map(item => (
            <button key={item.id} className={screen === item.id ? "nav-item active" : "nav-item"} onClick={() => setScreen(item.id)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="offline"><span className="online-dot" /> Works offline</div>
          <button className="theme-toggle" onClick={() => setDark(v => !v)}>{dark ? "☀  Light appearance" : "☾  Dark appearance"}</button>
          <div className="version">KEYSPRINT · EARLY BUILD</div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> {navItems.find(n => n.id === screen)?.label}</div>
          <div className="top-actions"><select className="language-select" value={activeLayoutId} onChange={e => setActiveLayoutId(e.target.value)} aria-label="Active keyboard layout">{layouts.map(item => <option key={item.id} value={item.id}>{item.language} · {item.layoutName}</option>)}</select><span className="local-pill"><span className="online-dot"/> Saved on this device</span><div className="avatar">K</div></div>
        </header>

        {screen === "overview" && <section className="content">
          <div className="welcome">
            <div><div className="eyebrow">YOUR PERSONAL TYPING SPACE</div><h1>A little practice.<br/><em>A lot of progress.</em></h1><p>Build accuracy first. Speed will follow.</p></div>
            <div className="hero-art"><div className="hero-ring"/><div className="hero-key">A<span>⌁</span></div><div className="float-key k1">S</div><div className="float-key k2">J</div><div className="float-key k3">F</div></div>
          </div>
          <div className="stats-grid">
            <Stat label="Best speed" value={`${stats.bestWpm} WPM`} note="Personal record" icon="↗"/>
            <Stat label="Practice sessions" value={String(stats.sessions)} note="Sessions completed" icon="◷"/>
            <Stat label="Lessons completed" value={String(stats.completedLessons.length)} note="Keep moving forward" icon="✓"/>
            <Stat label="Overall accuracy" value={stats.totalTyped ? `${Math.round(stats.totalCorrect / stats.totalTyped * 100)}%` : "—"} note="Across saved sessions" icon="◎"/>
          </div>
          <div className="section-heading"><div><div className="eyebrow">PICK UP WHERE YOU LEFT OFF</div><h2>Your learning path</h2></div><button className="text-button" onClick={() => setScreen("lessons")}>All lessons <span>→</span></button></div>
          <div className="continue-card">
            <div className="lesson-icon">⌨</div><div className="continue-copy"><span className="tag">BEGINNER · LESSON {lessonIndex + 1}</span><h3>{lesson.title}</h3><p>{lesson.detail}</p></div>
            <button className="primary-button" onClick={beginPractice}>Continue lesson <span>→</span></button>
          </div>
          <div className="bottom-grid">
            <div className="tip-card"><div className="tip-icon">✦</div><div><strong>Today's reminder</strong><p>Keep your fingers relaxed and return them to the home row after each reach.</p></div></div>
            <div className="mini-card"><span className="eyebrow">NEXT MILESTONE</span><strong>{Math.max(0, activeLessons.length - stats.completedLessons.length)} lessons to go</strong><p>Complete the selected layout's learning path.</p></div>
          </div>
        </section>}

        {screen === "lessons" && <section className="content">
          <div className="page-heading"><div className="eyebrow">LEARN STEP BY STEP</div><h1>Lessons</h1><p>A structured path from finger placement to fluent typing.</p></div>
          <div className="lesson-list">{activeLessons.map((item, i) => <div className="lesson-row" key={item.id}><div className="lesson-number">{String(i + 1).padStart(2, "0")}</div><div className="lesson-info"><span className="tag">{item.level.toUpperCase()}</span><h3>{item.title}</h3><p>{item.detail}</p></div><span className={stats.completedLessons.includes(item.id) ? "complete-label" : "pending-label"}>{stats.completedLessons.includes(item.id) ? "✓ Completed" : "Not started"}</span><button className="small-button" onClick={() => { setLessonIndex(i); beginPractice(); }}>Start →</button></div>)}</div>
        </section>}

        {screen === "practice" && <section className="content practice-content">
          <div className="page-heading"><div className="eyebrow">FOCUS ON ACCURACY</div><h1>Typing practice</h1><p>{lesson.title} · {lesson.detail}</p></div>
          <div className="practice-panel">
            <div className="practice-metrics"><Metric label="SPEED" value={`${wpm} WPM`}/><Metric label="ACCURACY" value={`${accuracy}%`}/><Metric label="TIME" value={`${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, "0")}`}/></div>
            <div className="target-text" dir={activeLayout.direction ?? "ltr"}>{target.split("").map((char, i) => <span key={i} className={i < typed.length ? (typed[i] === char ? "char-correct" : "char-wrong") : i === typed.length ? "char-current" : ""}>{char === " " ? "\u00a0" : char}</span>)}</div>
            <label className="input-label" htmlFor="typing-input">TYPE THE TEXT ABOVE</label>
            <textarea id="typing-input" dir={activeLayout.direction ?? "ltr"} className="typing-input" value={typed} onChange={e => handleTyping(e.target.value)} disabled={finished} placeholder="Start typing here…" autoFocus spellCheck={false}/>
            <div className="practice-footer"><span>{typed.length} / {target.length} characters</span><div className="practice-actions"><button className="secondary-button" onClick={() => {setTyped("");setElapsed(0);setStartedAt(null);setFinished(false);}}>Restart</button><button className="primary-button" onClick={finishPractice} disabled={!typed.length || finished}>Finish session</button></div></div>
            {finished && <div className="result-banner"><strong>Session complete.</strong> Your result has been saved on this device. <button className="text-button" onClick={completeLesson}>Complete lesson →</button></div>}
          </div>
          <div className="keyboard-card"><div className="keyboard-heading"><strong>{activeLayout.layoutName} keyboard</strong><span>Base characters above; Shift characters shown in blue</span></div><Keyboard keys={lesson.keys} layout={activeLayout}/></div>
        </section>}

        {screen === "tests" && <section className="content">
          <div className="page-heading"><div className="eyebrow">MEASURE YOUR SKILL</div><h1>Typing tests</h1><p>Check your speed and accuracy with a timed challenge.</p></div>
          <div className="test-card"><div className="test-symbol">◷</div><div><span className="tag">QUICK TEST</span><h2>Ready for a challenge?</h2><p>Choose a duration, then type the passage as accurately as you can.</p><div className="duration-options">{[30,60,120].map(s => <button key={s} onClick={() => setTestDuration(s)} className={testDuration === s ? "duration selected" : "duration"}>{s < 60 ? `${s} sec` : `${s/60} min`}</button>)}</div><button className="primary-button" onClick={beginPractice}>Start test →</button></div></div>
          <p className="muted-note">The timed examination mode will be expanded in the next development milestone.</p>
        </section>}

        {screen === "progress" && <section className="content">
          <div className="page-heading"><div className="eyebrow">YOUR IMPROVEMENT, OVER TIME</div><h1>Progress</h1><p>Your practice history stays private and stored locally.</p></div>
          <div className="stats-grid"><Stat label="Personal best" value={`${stats.bestWpm} WPM`} note="Best recorded speed" icon="↗"/><Stat label="Sessions" value={String(stats.sessions)} note="Completed practices" icon="◷"/><Stat label="Characters typed" value={stats.totalTyped.toLocaleString()} note="Across saved sessions" icon="⌨"/><Stat label="Accuracy" value={stats.totalTyped ? `${Math.round(stats.totalCorrect / stats.totalTyped * 100)}%` : "—"} note="Combined accuracy" icon="◎"/></div>
          <div className="empty-chart"><div className="chart-icon">⌁</div><h3>Your progress chart will grow here</h3><p>Complete a few practice sessions to start building your personal record.</p></div>
          <button className="secondary-button" onClick={() => {if(confirm("Clear all locally saved KeySprint progress?")) {const fresh = {bestWpm:0,sessions:0,totalCorrect:0,totalTyped:0,completedLessons:[]};setStats(fresh);localStorage.removeItem(STORAGE_KEY);}}}>Reset saved progress</button>
        </section>}

        {screen === "languages" && <section className="content">
          <div className="page-heading"><div className="eyebrow">PERSONALISE YOUR KEYBOARD</div><h1>Languages & layouts</h1><p>Choose a language and keyboard arrangement. Imported layouts are saved locally on this device.</p></div>
          <div className="layout-grid">{layouts.map(item => <div className={`layout-choice ${activeLayoutId === item.id ? "chosen" : ""}`} key={item.id}><div className="layout-choice-top"><span className="tag">{item.languageCode.toUpperCase()}</span>{activeLayoutId === item.id && <span className="complete-label">✓ Active</span>}</div><h3>{item.language}</h3><p>{item.layoutName}</p><small>{item.rows.reduce((n,r)=>n+r.length,0)} mapped keys · about {countPlannedLessons(item)} planned lesson units</small><button className="small-button" onClick={() => setActiveLayoutId(item.id)}>{activeLayoutId === item.id ? "Selected" : "Use this layout"}</button></div>)}</div>
          <div className="import-panel"><div className="eyebrow">ADD A FUTURE LANGUAGE</div><h2>Import a KeySprint layout file</h2><p>Use a JSON file in the <strong>keysprint-language-v1</strong> format. You can also paste its contents below.</p>
            <div className="import-actions"><label className="secondary-button file-button">Choose JSON file<input type="file" accept=".json,application/json" onChange={async e => {const file=e.target.files?.[0]; if(file) setLayoutJson(await file.text());}} /></label><button className="secondary-button" onClick={() => {const blob = new Blob([JSON.stringify({format:"keysprint-language-v1",id:"my-language-layout",language:"New language",languageCode:"xx",layoutName:"My keyboard layout",direction:"ltr",rows:[[{key:"A",base:"a",shift:"A"}]],lessonPlan:{maxNewCharactersPerLesson:5,includeShiftAsSeparateStage:true,stages:["Finger positions","Base characters","Shift characters","Words and sentences"]},samplePractice:["Add a short practice sentence here."]},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="keysprint-language-template.json";a.click();URL.revokeObjectURL(url);}}>Download template</button></div>
            <textarea className="json-input" value={layoutJson} onChange={e=>setLayoutJson(e.target.value)} placeholder="Paste the complete JSON layout file here…" spellCheck={false}/>
            <div className="import-actions"><button className="primary-button" onClick={() => {try {const data=JSON.parse(layoutJson) as LanguageLayout;if(data.format!=="keysprint-language-v1"||!data.id||!data.language||!data.languageCode||!data.layoutName||!Array.isArray(data.rows)||!data.rows.length||data.rows.some(row=>!Array.isArray(row)||row.some(k=>!k.key||typeof k.base!=="string"))) throw new Error("The file is missing required fields or has an invalid row/key entry.");if(layouts.some(x=>x.id===data.id)) throw new Error("That layout ID already exists. Use a unique ID.");setLayouts(prev=>[...prev,data]);setActiveLayoutId(data.id);setLayoutMessage(`Imported ${data.language} · ${data.layoutName} successfully.`);setLayoutJson("");}catch(err){setLayoutMessage(err instanceof Error?err.message:"Could not read this layout file.");}}}>Import layout</button><button className="secondary-button" onClick={async()=>{const promptText = `Create a KeySprint language/keyboard layout file. Return ONLY valid JSON, no Markdown, using the keysprint-language-v1 format. Required top-level fields: format (exactly keysprint-language-v1), id (unique lowercase-hyphen ID), language, languageCode, layoutName, direction (ltr or rtl), rows (array of physical keyboard rows; each key object has key, base, optional shift and altGr), lessonPlan (maxNewCharactersPerLesson, includeShiftAsSeparateStage, stages), and samplePractice (short native-language practice strings). Map the real, specified keyboard standard accurately; do not guess any key mappings. Include every required character and modifier layer. Design a progressive course whose number of lessons scales with the character set: split each row/layer into chunks no larger than maxNewCharactersPerLesson, teach base and Shift layers separately when applicable, then add combinations, common words, punctuation, and progressively longer sentences. Include practice content appropriate to the language and its writing direction. Explain any unmapped/dead keys in a JSON notes field if needed.`;try{await navigator.clipboard.writeText(promptText);setLayoutMessage("The reusable import prompt was copied. Paste it into a future ChatGPT conversation.");}catch{setLayoutMessage("Clipboard access is unavailable here. See IMPORT_GUIDE.md in the project for the full reusable prompt.");}}}>Copy future-layout prompt</button></div>
            {layoutMessage && <p className="import-message">{layoutMessage}</p>}
          </div>
          <div className="import-panel prompt-reference"><div className="eyebrow">HOW LESSONS SCALE</div><h2>More characters = more lessons</h2><p>KeySprint counts unique characters in each keyboard row and modifier layer, then divides them into small learning groups. Shift characters are taught separately. Later stages cover combinations, common words, punctuation and longer passages. Imported layouts can specify a smaller group size for complex scripts.</p><p className="muted-note">The import format and lesson-generation rules are documented in IMPORT_GUIDE.md and the included JSON template.</p></div>
        </section>}
      </main>
    </div>
  );
}

function Stat({label,value,note,icon}:{label:string;value:string;note:string;icon:string}) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong>{value}</strong><small>{note}</small></div>;
}
function Metric({label,value}:{label:string;value:string}) { return <div className="metric"><span>{label}</span><strong>{value}</strong></div>; }
function Keyboard({keys,layout}:{keys:string;layout:LanguageLayout}) {
  return <div className="keyboard">{layout.rows.map((row,i)=><div className="key-row" key={i}>{row.map((entry,j)=><div key={`${entry.key}-${j}`} className={`keycap ${keys.toLowerCase().includes(entry.key.toLowerCase()) ? "key-highlight" : ""} ${i===1 ? "home-key" : ""}`}><span className="key-shift">{entry.shift ?? ""}</span><strong>{entry.base}</strong><small>{entry.key}</small></div>)}</div>)}</div>;
}

export default App;
