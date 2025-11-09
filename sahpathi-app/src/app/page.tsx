"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hasSpeechSupport, startSpeechRecognition } from "@/lib/speech";
import { useLocalStorage } from "@/hooks/useLocalStorage";

type Note = {
  id: string;
  subject: string;
  title: string;
  content: string;
  createdAt: string;
};

type TaskPriority = "High" | "Medium" | "Low";

type Task = {
  id: string;
  title: string;
  priority: TaskPriority;
  dueAt?: string;
  completed: boolean;
};

type DiaryEntry = {
  id: string;
  mood: string;
  content: string;
  createdAt: string;
};

type ChatMessage = {
  id: string;
  from: "user" | "guide";
  text: string;
};

type Place = {
  id: string;
  name: string;
  type: "Park" | "Lake" | "Museum";
  city: string;
  accessible: boolean;
  weekendFriendly: boolean;
  description: string;
  audioHighlights: string;
};

const subjects = [
  "Mathematics",
  "Science",
  "Gujarati",
  "English",
  "History",
  "Geography",
];

const holidayDefinitions = [
  { month: 1, day: 14, name: "Uttarayan (Makar Sankranti)" },
  { month: 3, day: 8, name: "Maha Shivratri" },
  { month: 3, day: 25, name: "Dhuleti" },
  { month: 4, day: 17, name: "Ram Navami" },
  { month: 8, day: 19, name: "Raksha Bandhan" },
  { month: 8, day: 26, name: "Janmashtami" },
  { month: 11, day: 1, name: "Gujarati New Year" },
  { month: 11, day: 3, name: "Bhai Bij" },
];

const academicEvents = [
  { date: "2024-10-15", title: "Unit Test 3 (All Subjects)" },
  { date: "2024-11-20", title: "Semester Revision Week" },
  { date: "2025-02-05", title: "Pre-Board Examination" },
  { date: "2025-03-15", title: "Final Board Examination" },
];

const defaultPlaces: Place[] = [
  {
    id: "kankaria",
    name: "Kankaria Lake",
    type: "Lake",
    city: "Ahmedabad",
    accessible: true,
    weekendFriendly: true,
    description:
      "Lakefront with toy trains, gardens, and gentle ramps around the promenade.",
    audioHighlights:
      "Ambient lake sounds make it perfect for calming audio walks.",
  },
  {
    id: "sayaji-baug",
    name: "Sayaji Baug",
    type: "Park",
    city: "Vadodara",
    accessible: true,
    weekendFriendly: true,
    description:
      "Heritage garden featuring a zoo, planetarium, and wide wheelchair paths.",
    audioHighlights:
      "Soft announcements and guided audio trails available at entrances.",
  },
  {
    id: "kite-museum",
    name: "Kite Museum",
    type: "Museum",
    city: "Ahmedabad",
    accessible: false,
    weekendFriendly: true,
    description:
      "Curated collection celebrating Gujarat’s kite culture with vibrant displays.",
    audioHighlights:
      "Docent narrations in Gujarati and English on request.",
  },
  {
    id: "indiagatelake",
    name: "Indroda Nature Park",
    type: "Park",
    city: "Gandhinagar",
    accessible: true,
    weekendFriendly: false,
    description:
      "Extensive dinosaur exhibits and botanical gardens with tactile displays.",
    audioHighlights:
      "Guided tours offer rich storytelling ideal for audio learning.",
  },
  {
    id: "statue-unity",
    name: "Statue of Unity",
    type: "Museum",
    city: "Kevadia",
    accessible: true,
    weekendFriendly: true,
    description:
      "Immersive galleries with elevators, tactile models, and braille signage.",
    audioHighlights: "Audio guide available in multiple languages.",
  },
];

const motivators = [
  "Great things start with a single focused minute.",
  "Celebrate small wins—your future self is grateful.",
  "Breathe in confidence, breathe out doubt.",
  "Your perseverance is stronger than any distraction.",
];

const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const formatDate = (date: Date) =>
  date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const withinNextHours = (iso: string, hours: number) => {
  const target = new Date(iso).getTime();
  const now = Date.now();
  const diff = target - now;
  return diff > 0 && diff <= hours * 60 * 60 * 1000;
};

const getCurrentMonthMatrix = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDay = new Date(year, month, 1);
  const startDay = firstDay.getDay(); // Sunday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const weeks: (number | null)[][] = [];
  let currentDay = 1 - startDay;
  while (currentDay <= daysInMonth) {
    const week: (number | null)[] = [];
    for (let i = 0; i < 7; i += 1) {
      if (currentDay < 1 || currentDay > daysInMonth) {
        week.push(null);
      } else {
        week.push(currentDay);
      }
      currentDay += 1;
    }
    weeks.push(week);
  }
  return { weeks, month, year };
};

const holidayDatesForMonth = (month: number) =>
  holidayDefinitions
    .filter((holiday) => holiday.month - 1 === month)
    .map((holiday) => holiday.day);

const GuideMessage = ({ message }: { message: string }) => (
  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-100">
    {message}
  </span>
);

const SectionShell = ({
  title,
  description,
  simplifiedDescription,
  children,
  refEl,
  accent,
  onFocus,
}: {
  title: string;
  description: string;
  simplifiedDescription: string;
  children: React.ReactNode;
  refEl: React.RefObject<HTMLDivElement | null>;
  accent: string;
  onFocus?: () => void;
}) => (
  <section
    ref={refEl}
    tabIndex={-1}
    aria-labelledby={`${title.replace(/\s+/g, "-").toLowerCase()}-heading`}
    className={`rounded-3xl border border-zinc-200 bg-white/80 p-6 shadow-[0_12px_35px_rgba(40,120,211,0.08)] backdrop-blur transition hover:shadow-[0_18px_55px_rgba(40,120,211,0.14)] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70`}
    onFocus={onFocus}
  >
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2
          id={`${title.replace(/\s+/g, "-").toLowerCase()}-heading`}
          className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50"
        >
          {title}
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {description}
        </p>
      </div>
      <span
        aria-hidden
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full font-semibold text-white shadow ${accent}`}
      >
        {title.slice(0, 2)}
      </span>
    </header>
    <p className="sr-only">{simplifiedDescription}</p>
    {children}
  </section>
);

export default function Home() {
  const notesRef = useRef<HTMLDivElement>(null);
  const todoRef = useRef<HTMLDivElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const diaryRef = useRef<HTMLDivElement>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const explorerRef = useRef<HTMLDivElement>(null);
  const liveRegionRef = useRef<HTMLParagraphElement>(null);
  const gestureStart = useRef<{ x: number; y: number } | null>(null);

  const [notes, setNotes] = useLocalStorage<Note[]>("sahpathi.notes", []);
  const [tasks, setTasks] = useLocalStorage<Task[]>("sahpathi.tasks", []);
  const [diaryEntries, setDiaryEntries] = useLocalStorage<DiaryEntry[]>(
    "sahpathi.diary",
    []
  );
  const [chat, setChat] = useLocalStorage<ChatMessage[]>("sahpathi.chat", [
    {
      id: "welcome",
      from: "guide",
      text: "Namaste! I am your Sahpathi guide. Ask me for study tips, motivation, or emotional support anytime.",
    },
  ]);
  const [places] = useState<Place[]>(defaultPlaces);
  const [accessibility, setAccessibility] = useLocalStorage(
    "sahpathi.accessibility",
    {
      highContrast: false,
      dyslexicFont: true,
      fontScale: 1,
      simplifiedMode: false,
      voiceNavigation: true,
      audioReminders: true,
    }
  );
  const [activeSection, setActiveSection] = useState<
    "notes" | "todo" | "calendar" | "diary" | "guide" | "explorer"
  >("notes");
  const [noteForm, setNoteForm] = useState({
    subject: subjects[0],
    title: "",
    content: "",
  });
  const [noteSearch, setNoteSearch] = useState("");
  const [taskForm, setTaskForm] = useState({
    title: "",
    priority: "Medium" as TaskPriority,
    dueAt: "",
  });
  const [nudge, setNudge] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [diaryForm, setDiaryForm] = useState({
    mood: "😊",
    content: "",
  });
  const [isDiaryFlipped, setIsDiaryFlipped] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeType, setPlaceType] = useState<Place["type"] | "All">("All");
  const [onlyAccessible, setOnlyAccessible] = useState(true);
  const [weekendOnly, setWeekendOnly] = useState(false);
  const [gestureMessage, setGestureMessage] = useState(
    "Swipe right or left to move between modules."
  );

  const voiceSupported = hasSpeechSupport();

  const setLiveMessage = useCallback((message: string) => {
    setVoiceStatus(message);
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = message;
    }
  }, []);

  useEffect(() => {
    document.body.classList.toggle("high-contrast", accessibility.highContrast);
  }, [accessibility.highContrast]);

  useEffect(() => {
    document.body.classList.toggle("dyslexic-font", accessibility.dyslexicFont);
  }, [accessibility.dyslexicFont]);

  useEffect(() => {
    document.body.classList.toggle(
      "large-text",
      accessibility.fontScale > 1.15
    );
    document.body.style.setProperty(
      "--font-scale",
      accessibility.fontScale.toString()
    );
  }, [accessibility.fontScale]);

  const attention = useRef<AudioContext | null>(null);
  const playAttention = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      navigator.vibrate?.([210, 100, 210]);
    } catch {
      // vibration not supported or blocked
    }
    try {
      if (!attention.current) {
        attention.current = new AudioContext();
      }
      const ctx = attention.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.value = 880;
      gain.gain.value = 0.0001;
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        ctx.currentTime + 0.6
      );
      oscillator.stop(ctx.currentTime + 0.6);
    } catch {
      // ignore audio errors
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const urgentTask = tasks.find(
        (task) =>
          !task.completed &&
          task.priority === "High" &&
          task.dueAt &&
          withinNextHours(task.dueAt, 2)
      );
      if (urgentTask) {
        const message = `${
          motivators[Math.floor(Math.random() * motivators.length)]
        } Focus on "${urgentTask.title}" due soon.`;
        setNudge(message);
        if (accessibility.audioReminders) {
          playAttention();
        }
      }
    }, 60000);
    return () => window.clearInterval(interval);
  }, [accessibility.audioReminders, playAttention, tasks]);

  useEffect(() => {
    const targetRefMap = {
      notes: notesRef,
      todo: todoRef,
      calendar: calendarRef,
      diary: diaryRef,
      guide: guideRef,
      explorer: explorerRef,
    } as const;
    const ref = targetRefMap[activeSection].current;
    if (ref) {
      ref.scrollIntoView({ behavior: "smooth", block: "start" });
      ref.focus();
    }
  }, [activeSection]);

  const filteredNotes = useMemo(() => {
    if (!noteSearch) return notes;
    const needle = noteSearch.toLowerCase();
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(needle) ||
        note.subject.toLowerCase().includes(needle) ||
        note.content.toLowerCase().includes(needle)
    );
  }, [noteSearch, notes]);

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return academicEvents
      .map((event) => ({
        ...event,
        dateObj: new Date(event.date),
      }))
      .filter((event) => event.dateObj.getTime() >= now.getTime())
      .sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
  }, []);

  const filteredPlaces = useMemo(() => {
    const needle = placeQuery.toLowerCase();
    return places.filter((place) => {
      if (placeType !== "All" && place.type !== placeType) return false;
      if (onlyAccessible && !place.accessible) return false;
      if (weekendOnly && !place.weekendFriendly) return false;
      if (!needle) return true;
      return (
        place.name.toLowerCase().includes(needle) ||
        place.city.toLowerCase().includes(needle) ||
        place.description.toLowerCase().includes(needle)
      );
    });
  }, [onlyAccessible, placeQuery, placeType, places, weekendOnly]);

  const handleAddNote = () => {
    if (!noteForm.title.trim() || !noteForm.content.trim()) {
      setLiveMessage("Please provide a note title and content.");
      return;
    }
    setNotes((prev) => [
      {
        id: createId(),
        subject: noteForm.subject,
        title: noteForm.title.trim(),
        content: noteForm.content.trim(),
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setNoteForm({ subject: noteForm.subject, title: "", content: "" });
    setLiveMessage("Note captured successfully.");
  };

  const handleSpeechToNote = () => {
    if (!voiceSupported) {
      setLiveMessage("Speech recognition not supported in this browser.");
      return;
    }
    startSpeechRecognition({
      onResult: (transcript) => {
        setNoteForm((prev) => ({
          ...prev,
          content: `${prev.content} ${transcript}`.trim(),
        }));
        setLiveMessage("Voice note captured.");
      },
      onError: (error) => {
        setLiveMessage(`Voice capture error: ${error}`);
      },
      lang: "en-IN",
    });
    setLiveMessage("Listening for note content. Speak now.");
  };

  const toggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task
      )
    );
  };

  const deleteTask = (taskId: string) => {
    setTasks((prev) => prev.filter((task) => task.id !== taskId));
    setLiveMessage("Task removed.");
  };

  const handleAddTask = () => {
    if (!taskForm.title.trim()) {
      setLiveMessage("Task title cannot be empty.");
      return;
    }
    setTasks((prev) => [
      {
        id: createId(),
        title: taskForm.title.trim(),
        priority: taskForm.priority,
        dueAt: taskForm.dueAt || undefined,
        completed: false,
      },
      ...prev,
    ]);
    setTaskForm({ title: "", priority: taskForm.priority, dueAt: "" });
    setLiveMessage("Task ready and waiting for action.");
    if (accessibility.audioReminders) {
      playAttention();
    }
  };

  const [diaryStatus, setDiaryStatus] = useState("");

  const handleDiarySubmit = () => {
    if (!diaryForm.content.trim()) {
      setDiaryStatus("Diary entry is empty.");
      return;
    }
    setDiaryEntries((prev) => [
      {
        id: createId(),
        mood: diaryForm.mood,
        content: diaryForm.content.trim(),
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setDiaryForm({ mood: diaryForm.mood, content: "" });
    setDiaryStatus("Diary entry saved. Flip to review your reflections.");
    setIsDiaryFlipped(false);
  };

  const handleDiarySpeech = () => {
    if (!voiceSupported) {
      setDiaryStatus("Speech recognition unavailable.");
      return;
    }
    startSpeechRecognition({
      onResult: (transcript) => {
        setDiaryForm((prev) => ({
          ...prev,
          content: `${prev.content} ${transcript}`.trim(),
        }));
        setDiaryStatus("Diary voice entry captured.");
      },
      onError: (error) => setDiaryStatus(`Diary voice error: ${error}`),
      lang: "en-IN",
    });
    setDiaryStatus("Listening… share your feelings.");
  };

  const buildGuideReply = (input: string) => {
    const lower = input.toLowerCase();
    if (lower.includes("stressed") || lower.includes("anxious")) {
      return accessibility.simplifiedMode
        ? "Pause for three breaths. Focus on one gentle task."
        : "Let's take three soft breaths. Inhale calm, exhale worry. Choose one gentle task and reward yourself after completing it.";
    }
    if (lower.includes("time") || lower.includes("schedule")) {
      return accessibility.simplifiedMode
        ? "Match tough subjects with alert hours. Keep breaks short but joyful."
        : "Plan harder subjects during your most alert hours. Keep breaks short, joyful, and screen-light to refresh your focus.";
    }
    if (lower.includes("motivate") || lower.includes("motivation")) {
      return accessibility.simplifiedMode
        ? "Remember your progress. Celebrate a tiny win now."
        : "Remember how far you have travelled already. Celebrate a tiny win, like revising one concept, and share it with a friend.";
    }
    if (lower.includes("notes")) {
      const count = notes.length;
      return count
        ? `You currently maintain ${count} curated notes. Review the latest one titled "${notes[0].title}" for a quick refresh.`
        : "You do not have notes yet. Use the microphone or keyboard to capture a fresh insight.";
    }
    if (lower.includes("task") || lower.includes("todo")) {
      const pending = tasks.filter((task) => !task.completed).length;
      return pending
        ? `You have ${pending} open tasks. Prioritize one high-value item and start with a five-minute focus sprint.`
        : "All tasks are complete. Fantastic! Use this space to plan tomorrow calmly.";
    }
    return accessibility.simplifiedMode
      ? "Stay curious. I am here when you need me."
      : "I am right beside you. Ask about study habits, emotional balance, or accessible resources whenever you wish.";
  };

  const sendChat = (input?: string) => {
    const content = (input ?? chatInput).trim();
    if (!content) return;
    const newMessage: ChatMessage = {
      id: createId(),
      from: "user",
      text: content,
    };
    const reply: ChatMessage = {
      id: `${createId()}-guide`,
      from: "guide",
      text: buildGuideReply(content),
    };
    setChat((prev) => [...prev, newMessage, reply]);
    setChatInput("");
  };

  const handleVoiceNavigate = () => {
    if (!voiceSupported || !accessibility.voiceNavigation) {
      setLiveMessage("Voice navigation disabled or unsupported.");
      return;
    }
    startSpeechRecognition({
      onResult: (transcript) => {
        const normalized = transcript.toLowerCase();
        if (normalized.includes("note")) {
          setActiveSection("notes");
          setLiveMessage("Opening Notes module.");
        } else if (normalized.includes("task") || normalized.includes("to do")) {
          setActiveSection("todo");
          setLiveMessage("Opening ToDo planner.");
        } else if (normalized.includes("calendar") || normalized.includes("holiday")) {
          setActiveSection("calendar");
          setLiveMessage("Opening calendar reminders.");
        } else if (normalized.includes("diary") || normalized.includes("flip")) {
          setActiveSection("diary");
          setLiveMessage("Opening FlipDiary.");
        } else if (normalized.includes("guide") || normalized.includes("chat")) {
          setActiveSection("guide");
          setLiveMessage("Opening AI Guide.");
        } else if (normalized.includes("nearby") || normalized.includes("explore")) {
          setActiveSection("explorer");
          setLiveMessage("Opening Nearby Explorer.");
        } else {
          setLiveMessage(`Voice command not recognised: ${transcript}`);
        }
      },
      onError: (error) => setLiveMessage(`Voice navigation error: ${error}`),
      lang: "en-IN",
    });
    setLiveMessage("Listening for a module name command.");
  };

  const handleGestureStart = (event: React.PointerEvent<HTMLDivElement>) => {
    gestureStart.current = { x: event.clientX, y: event.clientY };
  };

  const handleGestureEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!gestureStart.current) return;
    const deltaX = event.clientX - gestureStart.current.x;
    const deltaY = event.clientY - gestureStart.current.y;
    gestureStart.current = null;
    if (Math.abs(deltaX) < 60 || Math.abs(deltaX) < Math.abs(deltaY)) {
      setGestureMessage("Gesture not captured. Swipe wider to switch modules.");
      return;
    }
    const order: typeof activeSection[] = [
      "notes",
      "todo",
      "calendar",
      "diary",
      "guide",
      "explorer",
    ];
    const currentIndex = order.indexOf(activeSection);
    if (deltaX > 0 && currentIndex > 0) {
      setActiveSection(order[currentIndex - 1]);
      setGestureMessage(`Moved to ${order[currentIndex - 1]} module.`);
    } else if (deltaX < 0 && currentIndex < order.length - 1) {
      setActiveSection(order[currentIndex + 1]);
      setGestureMessage(`Moved to ${order[currentIndex + 1]} module.`);
    } else {
      setGestureMessage("You are already at the edge module.");
    }
  };

  return (
    <main
      id="main-content"
      className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-emerald-50 px-4 pb-20 pt-10 text-zinc-900 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900"
      role="main"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="rounded-3xl bg-gradient-to-r from-sky-500 to-emerald-500 p-8 text-white shadow-lg">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold md:text-4xl">
                SahpathiApp — Inclusive Study Companion
              </h1>
              <p className="mt-2 max-w-3xl text-sm md:text-base">
                Craft your study journey with accessible notes, mindful planning,
                emotional reflections, and weekend explorations. Voice, gesture,
                and screen reader friendly for divyang learners.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setAccessibility((prev) => ({
                    ...prev,
                    highContrast: !prev.highContrast,
                  }))
                }
                className="rounded-full bg-white/20 px-5 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/30 focus-visible:focus-ring"
              >
                High Contrast: {accessibility.highContrast ? "On" : "Off"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setAccessibility((prev) => ({
                    ...prev,
                    dyslexicFont: !prev.dyslexicFont,
                  }))
                }
                className="rounded-full bg-white/20 px-5 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/30 focus-visible:focus-ring"
              >
                Dyslexia Font: {accessibility.dyslexicFont ? "On" : "Off"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setAccessibility((prev) => ({
                    ...prev,
                    simplifiedMode: !prev.simplifiedMode,
                  }))
                }
                className="rounded-full bg-white/20 px-5 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/30 focus-visible:focus-ring"
              >
                Simplified Mode: {accessibility.simplifiedMode ? "On" : "Off"}
              </button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm font-semibold">
              Zoom
              <input
                type="range"
                min={1}
                max={1.5}
                step={0.05}
                value={accessibility.fontScale}
                onChange={(event) =>
                  setAccessibility((prev) => ({
                    ...prev,
                    fontScale: Number(event.target.value),
                  }))
                }
                className="h-1 w-40 rounded-lg bg-white/50 accent-white"
                aria-valuemin={1}
                aria-valuemax={1.5}
                aria-valuenow={accessibility.fontScale}
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setAccessibility((prev) => ({
                  ...prev,
                  audioReminders: !prev.audioReminders,
                }))
              }
              className="rounded-full bg-white/20 px-5 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/30 focus-visible:focus-ring"
            >
              Audio + Haptic: {accessibility.audioReminders ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={() =>
                setAccessibility((prev) => ({
                  ...prev,
                  voiceNavigation: !prev.voiceNavigation,
                }))
              }
              className="rounded-full bg-white/20 px-5 py-2 text-sm font-semibold backdrop-blur transition hover:bg-white/30 focus-visible:focus-ring"
            >
              Voice Navigation: {accessibility.voiceNavigation ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={handleVoiceNavigate}
              className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-sky-700 shadow-lg shadow-sky-900/20 transition hover:bg-sky-50 focus-visible:focus-ring"
            >
              🎙️ Voice Command
            </button>
          </div>
        </div>

        <div
          className="flex flex-col gap-6 rounded-3xl border border-dashed border-sky-200 bg-white/70 p-6 shadow-inner dark:border-zinc-800 dark:bg-zinc-900/60"
          onPointerDown={handleGestureStart}
          onPointerUp={handleGestureEnd}
          role="complementary"
          aria-label="Gesture pad for navigation"
        >
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Gesture-friendly control zone for hearing-impaired learners. Swipe
            sideways to navigate modules or double tap to repeat guidance.
          </p>
          <button
            type="button"
            onClick={() => setGestureMessage("Swipe right or left to move between modules.")}
            className="w-fit rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-sky-700 focus-visible:focus-ring"
          >
            Repeat Gesture Tip
          </button>
          <p className="text-sm font-medium text-sky-700 dark:text-sky-300">
            {gestureMessage}
          </p>
        </div>

        <p
          ref={liveRegionRef}
          className="sr-only"
          role="status"
          aria-live="polite"
        >
          {voiceStatus}
        </p>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SectionShell
            title="Notes"
            description="Organise subject-wise insights with screen reader friendly controls and voice capture."
            simplifiedDescription="Create and search succinct study notes."
            refEl={notesRef}
            accent="bg-sky-600"
            onFocus={() => setActiveSection("notes")}
          >
            <div className="rounded-2xl bg-sky-50/60 p-4 dark:bg-sky-950/40">
              <div className="flex flex-col gap-3 md:flex-row">
                <label className="flex flex-col text-sm font-medium text-sky-900 dark:text-sky-100">
                  Subject
                  <select
                    value={noteForm.subject}
                    onChange={(event) =>
                      setNoteForm((prev) => ({
                        ...prev,
                        subject: event.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-sky-800 dark:bg-zinc-900"
                  >
                    {subjects.map((subject) => (
                      <option key={subject}>{subject}</option>
                    ))}
                  </select>
                </label>
                <label className="flex w-full flex-col text-sm font-medium text-sky-900 dark:text-sky-100">
                  Title
                  <input
                    value={noteForm.title}
                    onChange={(event) =>
                      setNoteForm((prev) => ({
                        ...prev,
                        title: event.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-sky-800 dark:bg-zinc-900"
                    placeholder="eg. Laws of Motion cheatsheet"
                  />
                </label>
              </div>
              <label className="mt-4 flex flex-col text-sm font-medium text-sky-900 dark:text-sky-100">
                Content
                <textarea
                  value={noteForm.content}
                  onChange={(event) =>
                    setNoteForm((prev) => ({
                      ...prev,
                      content: event.target.value,
                    }))
                  }
                  rows={4}
                  className="mt-1 w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-sky-800 dark:bg-zinc-900"
                  placeholder={
                    accessibility.simplifiedMode
                      ? "Capture a key idea or formula here."
                      : "Capture formulae, mnemonics, or voice dictated summaries."
                  }
                />
              </label>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleAddNote}
                  className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-sky-700 focus-visible:focus-ring"
                >
                  Save Note
                </button>
                <button
                  type="button"
                  onClick={handleSpeechToNote}
                  className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-sky-700 shadow-inner transition hover:bg-sky-50 focus-visible:focus-ring"
                >
                  🎤 Voice Input
                </button>
                <GuideMessage message="Tip: Say “Add note Newton” to capture physics insights quickly." />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 md:flex-row">
              <label className="flex w-full flex-col text-sm font-medium text-zinc-700 dark:text-zinc-200">
                Search notes
                <input
                  value={noteSearch}
                  onChange={(event) => setNoteSearch(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-zinc-700 dark:bg-zinc-900"
                  placeholder="Filter by subject, title, or keywords"
                />
              </label>
            </div>

            <ul className="mt-4 flex flex-col gap-3">
              {filteredNotes.map((note) => (
                <li
                  key={note.id}
                  className="rounded-2xl border border-sky-200 bg-white/80 p-4 shadow-sm transition hover:border-sky-400 focus-within:border-sky-400 dark:border-sky-900 dark:bg-zinc-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-300">
                      {note.subject}
                    </p>
                    <time className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatDate(new Date(note.createdAt))}
                    </time>
                  </div>
                  <h3 className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    {note.title}
                  </h3>
                  <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-200">
                    {note.content}
                  </p>
                </li>
              ))}
              {!filteredNotes.length && (
                <li className="rounded-2xl border border-dashed border-sky-200 p-4 text-sm text-zinc-500 dark:border-sky-900 dark:text-zinc-400">
                  No notes match your filter yet. Use the microphone or keyboard
                  to add one.
                </li>
              )}
            </ul>
          </SectionShell>

          <SectionShell
            title="ToDo"
            description="Prioritise daily actions with nudges, haptic cues, and gentle reminders."
            simplifiedDescription="Keep mission tasks short and energising."
            refEl={todoRef}
            accent="bg-emerald-600"
            onFocus={() => setActiveSection("todo")}
          >
            <div className="rounded-2xl bg-emerald-50/70 p-4 dark:bg-emerald-950/40">
              <div className="flex flex-col gap-3 md:flex-row">
                <label className="flex w-full flex-col text-sm font-medium text-emerald-900 dark:text-emerald-100">
                  Task
                  <input
                    value={taskForm.title}
                    onChange={(event) =>
                      setTaskForm((prev) => ({
                        ...prev,
                        title: event.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-emerald-800 dark:bg-zinc-900"
                    placeholder="eg. Revise Gujarati poem"
                  />
                </label>
                <label className="flex flex-col text-sm font-medium text-emerald-900 dark:text-emerald-100">
                  Priority
                  <select
                    value={taskForm.priority}
                    onChange={(event) =>
                      setTaskForm((prev) => ({
                        ...prev,
                        priority: event.target.value as TaskPriority,
                      }))
                    }
                    className="mt-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-emerald-800 dark:bg-zinc-900"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </label>
                <label className="flex flex-col text-sm font-medium text-emerald-900 dark:text-emerald-100">
                  Reminder
                  <input
                    type="datetime-local"
                    value={taskForm.dueAt}
                    onChange={(event) =>
                      setTaskForm((prev) => ({
                        ...prev,
                        dueAt: event.target.value,
                      }))
                    }
                    className="mt-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-emerald-800 dark:bg-zinc-900"
                  />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleAddTask}
                  className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-emerald-700 focus-visible:focus-ring"
                >
                  Add Task
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playAttention();
                    setNudge(
                      "You are unstoppable—finish one more task and reward yourself with a smile."
                    );
                  }}
                  className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-emerald-700 shadow-inner transition hover:bg-emerald-50 focus-visible:focus-ring"
                >
                  🔔 Send Nudge
                </button>
                <GuideMessage message="Motivation arrives with gentle vibrations and a quick audio chime." />
              </div>
            </div>

            {nudge && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-white/80 p-4 text-sm font-medium text-emerald-700 shadow-sm dark:border-emerald-900 dark:bg-zinc-900 dark:text-emerald-300">
                {nudge}
              </div>
            )}

            <ul className="mt-4 flex flex-col gap-3">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="rounded-2xl border border-emerald-200 bg-white/80 p-4 shadow-sm transition hover:border-emerald-400 focus-within:border-emerald-400 dark:border-emerald-900 dark:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <label className="flex items-center gap-3 text-sm font-medium text-zinc-800 dark:text-zinc-100">
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={() => toggleTask(task.id)}
                          className="size-4 rounded border border-emerald-300 text-emerald-600 focus-visible:focus-ring"
                        />
                        <span
                          className={
                            task.completed
                              ? "text-zinc-400 line-through"
                              : "text-zinc-900 dark:text-zinc-50"
                          }
                        >
                          {task.title}
                        </span>
                      </label>
                      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">
                        Priority: {task.priority}
                      </p>
                      {task.dueAt && (
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          Due by {formatDate(new Date(task.dueAt))}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="rounded-full bg-transparent px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 focus-visible:focus-ring dark:text-emerald-300"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
              {!tasks.length && (
                <li className="rounded-2xl border border-dashed border-emerald-200 p-4 text-sm text-zinc-500 dark:border-emerald-900 dark:text-zinc-400">
                  Nothing queued. Set a mission to stay in flow.
                </li>
              )}
            </ul>
          </SectionShell>

          <SectionShell
            title="Calendar"
            description="Gujarati holiday highlights with exam reminders in a clear, accessible layout."
            simplifiedDescription="See special days and upcoming exams."
            refEl={calendarRef}
            accent="bg-amber-500"
            onFocus={() => setActiveSection("calendar")}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/40">
                <h3 className="text-lg font-semibold text-amber-700 dark:text-amber-300">
                  {new Date().toLocaleDateString("en-IN", {
                    month: "long",
                    year: "numeric",
                  })}
                </h3>
                <table className="mt-3 w-full table-fixed border-collapse text-center text-sm">
                  <thead className="text-xs uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    <tr>
                      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                        (day) => (
                          <th key={day} className="pb-2">
                            {day}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const { weeks, month } = getCurrentMonthMatrix();
                      const holidayDays = holidayDatesForMonth(month);
                      const todayDate = new Date().getDate();
                      return weeks.map((week, index) => (
                        <tr key={index}>
                          {week.map((day, indexDay) => (
                            <td key={indexDay} className="py-1">
                              {day ? (
                                <span
                                  className={[
                                    "inline-flex size-9 items-center justify-center rounded-full text-sm font-medium",
                                    holidayDays.includes(day)
                                      ? "bg-amber-500/90 text-white shadow"
                                      : day === todayDate
                                      ? "border border-amber-400 text-amber-700"
                                      : "text-amber-800 dark:text-amber-200",
                                  ].join(" ")}
                                  aria-label={
                                    holidayDays.includes(day)
                                      ? `Holiday on ${day}`
                                      : undefined
                                  }
                                >
                                  {day}
                                </span>
                              ) : (
                                <span className="inline-block size-9" />
                              )}
                            </td>
                          ))}
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                  Orange circles mark Gujarati festivals. Today is outlined.
                </p>
              </div>

              <div className="flex flex-col gap-4">
                <div className="rounded-2xl border border-amber-200 bg-white/80 p-4 shadow-sm dark:border-amber-900 dark:bg-zinc-900">
                  <h3 className="text-lg font-semibold text-amber-700 dark:text-amber-300">
                    Upcoming Events
                  </h3>
                  <ul className="mt-2 flex flex-col gap-3 text-sm">
                    {upcomingEvents.map((event) => (
                      <li key={event.title} className="space-y-1">
                        <p className="font-semibold text-amber-800 dark:text-amber-200">
                          {event.title}
                        </p>
                        <time className="block text-xs text-zinc-600 dark:text-zinc-400">
                          {formatDate(event.dateObj)}
                        </time>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-white/80 p-4 text-sm shadow-sm dark:border-amber-900 dark:bg-zinc-900">
                  <h3 className="text-lg font-semibold text-amber-700 dark:text-amber-300">
                    Study Reminders
                  </h3>
                  <ul className="mt-2 list-disc space-y-2 pl-5 text-zinc-700 dark:text-zinc-200">
                    <li>Revisit Gujarati essays each Sunday with slow reading.</li>
                    <li>Plan revision pockets two days before every holiday.</li>
                    <li>
                      Add exam doubts into Notes module for the AI guide to clarify.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </SectionShell>

          <SectionShell
            title="FlipDiary"
            description="Flip-style emotional journaling with speech-to-text and emoji moods."
            simplifiedDescription="Record today’s feelings with a simple flip card."
            refEl={diaryRef}
            accent="bg-purple-600"
            onFocus={() => setActiveSection("diary")}
          >
            <div className="relative">
              <div
                className={`flip-card rounded-3xl bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-600 p-[1px]`}
              >
                <div
                  className={`flip-card-face rounded-[calc(1.5rem-1px)] bg-white/95 p-6 dark:bg-zinc-900 ${
                    isDiaryFlipped ? "flip-card-face-back" : ""
                  }`}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xl font-semibold text-purple-700 dark:text-purple-200">
                        New Reflection
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsDiaryFlipped((prev) => !prev)}
                        className="rounded-full bg-purple-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-purple-700 focus-visible:focus-ring"
                      >
                        {isDiaryFlipped ? "Show Form" : "See History"}
                      </button>
                    </div>
                    <label className="flex flex-col text-sm font-medium text-purple-900 dark:text-purple-100">
                      Today&apos;s mood
                      <div className="mt-2 flex flex-wrap gap-2">
                        {["😀", "😊", "😌", "😔", "😠", "🤩", "🥺", "🤗"].map(
                          (emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() =>
                                setDiaryForm((prev) => ({ ...prev, mood: emoji }))
                              }
                              className={`flex size-12 items-center justify-center rounded-2xl text-2xl shadow transition focus-visible:focus-ring ${
                                diaryForm.mood === emoji
                                  ? "bg-purple-600 text-white"
                                  : "bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/60 dark:hover:bg-purple-900"
                              }`}
                              aria-pressed={diaryForm.mood === emoji}
                            >
                              {emoji}
                            </button>
                          )
                        )}
                      </div>
                    </label>
                    <label className="flex flex-col text-sm font-medium text-purple-900 dark:text-purple-100">
                      Your story
                      <textarea
                        value={diaryForm.content}
                        onChange={(event) =>
                          setDiaryForm((prev) => ({
                            ...prev,
                            content: event.target.value,
                          }))
                        }
                        rows={4}
                        className="mt-2 rounded-2xl border border-purple-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-purple-800 dark:bg-zinc-900"
                        placeholder={
                          accessibility.simplifiedMode
                            ? "How was today?"
                            : "How did the day feel in your body and mind?"
                        }
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleDiarySubmit}
                        className="rounded-full bg-purple-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-purple-700 focus-visible:focus-ring"
                      >
                        Save Entry
                      </button>
                      <button
                        type="button"
                        onClick={handleDiarySpeech}
                        className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-purple-700 shadow-inner transition hover:bg-purple-50 focus-visible:focus-ring"
                      >
                        🗣️ Speech-to-text
                      </button>
                      <p className="text-xs text-purple-700 dark:text-purple-300">
                        {diaryStatus}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={`flip-card-face flip-card-face-back rounded-[calc(1.5rem-1px)] bg-white/95 p-6 dark:bg-zinc-900 ${
                    isDiaryFlipped ? "block" : "hidden"
                  }`}
                  aria-hidden={!isDiaryFlipped}
                >
                  <h3 className="text-xl font-semibold text-purple-700 dark:text-purple-200">
                    Diary History
                  </h3>
                  <ul className="mt-4 flex max-h-64 flex-col gap-3 overflow-y-auto pr-2 text-sm">
                    {diaryEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-2xl border border-purple-200 bg-purple-50/60 p-4 dark:border-purple-900 dark:bg-purple-950/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xl">{entry.mood}</span>
                          <time className="text-xs text-purple-600 dark:text-purple-300">
                            {formatDate(new Date(entry.createdAt))}
                          </time>
                        </div>
                        <p className="mt-2 text-purple-900 dark:text-purple-100">
                          {entry.content}
                        </p>
                      </li>
                    ))}
                    {!diaryEntries.length && (
                      <li className="rounded-2xl border border-dashed border-purple-200 p-4 text-sm text-purple-600 dark:border-purple-900 dark:text-purple-300">
                        Flip back to create your first mood story.
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          </SectionShell>

          <SectionShell
            title="AI Guide"
            description="Chat-based assistant for study tips and emotional support with simplified responses."
            simplifiedDescription="Ask questions and get quick guidance."
            refEl={guideRef}
            accent="bg-indigo-600"
            onFocus={() => setActiveSection("guide")}
          >
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900 dark:bg-indigo-950/40">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-indigo-900 dark:text-indigo-100">
                  Mode:{" "}
                  {accessibility.simplifiedMode ? "Simplified" : "Expressive"}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    sendChat(
                      "Share a short motivation mantra for my next study sprint."
                    )
                  }
                  className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-indigo-700 shadow-inner transition hover:bg-indigo-50 focus-visible:focus-ring"
                >
                  Quick Nudge
                </button>
              </div>
              <ul className="mt-4 flex max-h-64 flex-col gap-3 overflow-y-auto pr-2 text-sm">
                {chat.map((message) => (
                  <li
                    key={message.id}
                    className={`rounded-2xl p-4 shadow-sm ${
                      message.from === "guide"
                        ? "ml-auto bg-white/90 text-indigo-900 dark:bg-zinc-900 dark:text-indigo-200"
                        : "mr-auto bg-indigo-600 text-white"
                    }`}
                  >
                    {message.text}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-col gap-3 md:flex-row">
                <label className="sr-only" htmlFor="chat-input">
                  Send a message to the Sahpathi guide
                </label>
                <input
                  id="chat-input"
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  className="w-full rounded-full border border-indigo-200 bg-white px-4 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-indigo-900 dark:bg-zinc-900"
                  placeholder="Ask for study tips or emotional support..."
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendChat();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => sendChat()}
                  className="shrink-0 rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-indigo-700 focus-visible:focus-ring"
                >
                  Send
                </button>
              </div>
            </div>
          </SectionShell>

          <SectionShell
            title="Nearby Explorer"
            description="Discover parks, lakes, and museums with accessibility filters and outing ideas."
            simplifiedDescription="Find friendly weekend spots."
            refEl={explorerRef}
            accent="bg-cyan-600"
            onFocus={() => setActiveSection("explorer")}
          >
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4 dark:border-cyan-900 dark:bg-cyan-950/40">
              <div className="flex flex-col gap-3 md:flex-row">
                <label className="flex w-full flex-col text-sm font-medium text-cyan-900 dark:text-cyan-100">
                  Search places
                  <input
                    value={placeQuery}
                    onChange={(event) => setPlaceQuery(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-cyan-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-cyan-900 dark:bg-zinc-900"
                    placeholder="eg. Ahmedabad"
                  />
                </label>
                <label className="flex flex-col text-sm font-medium text-cyan-900 dark:text-cyan-100">
                  Type
                  <select
                    value={placeType}
                    onChange={(event) =>
                      setPlaceType(event.target.value as Place["type"] | "All")
                    }
                    className="mt-1 rounded-xl border border-cyan-200 bg-white px-3 py-2 text-sm shadow-sm focus-visible:focus-ring dark:border-cyan-900 dark:bg-zinc-900"
                  >
                    <option value="All">All</option>
                    <option value="Park">Park</option>
                    <option value="Lake">Lake</option>
                    <option value="Museum">Museum</option>
                  </select>
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={onlyAccessible}
                    onChange={(event) => setOnlyAccessible(event.target.checked)}
                    className="size-4 rounded border border-cyan-300 text-cyan-600 focus-visible:focus-ring"
                  />
                  Wheelchair accessible only
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={weekendOnly}
                    onChange={(event) => setWeekendOnly(event.target.checked)}
                    className="size-4 rounded border border-cyan-300 text-cyan-600 focus-visible:focus-ring"
                  />
                  Weekend friendly ideas
                </label>
                <GuideMessage message="Tap a place card to hear audio highlights." />
              </div>
            </div>
            <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredPlaces.map((place) => (
                <li
                  key={place.id}
                  className="rounded-2xl border border-cyan-200 bg-white/90 p-4 shadow-sm transition hover:border-cyan-400 focus-within:border-cyan-400 dark:border-cyan-900 dark:bg-zinc-900"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-cyan-900 dark:text-cyan-100">
                      {place.name}
                    </h3>
                    <span className="rounded-full bg-cyan-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-cyan-800 dark:bg-cyan-900 dark:text-cyan-100">
                      {place.type}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-200">
                    {place.description}
                  </p>
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    City: {place.city}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Accessibility:{" "}
                    {place.accessible ? "Wheelchair friendly" : "Limited access"}
                  </p>
                  <details className="mt-3 rounded-xl border border-cyan-100 bg-cyan-50/80 p-3 text-sm text-cyan-900 shadow-inner dark:border-cyan-900 dark:bg-cyan-950/60 dark:text-cyan-100">
                    <summary className="cursor-pointer font-semibold">
                      Audio highlight
                    </summary>
                    <p className="mt-2 text-xs">{place.audioHighlights}</p>
                  </details>
                </li>
              ))}
              {!filteredPlaces.length && (
                <li className="rounded-2xl border border-dashed border-cyan-200 p-4 text-sm text-zinc-500 dark:border-cyan-900 dark:text-zinc-400">
                  No locations match your filters yet. Relax and plan a new
                  adventure soon.
                </li>
              )}
            </ul>
          </SectionShell>
        </div>
      </div>
    </main>
  );
}
