import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { Bot, CheckCircle2, Circle, Lock, Moon, Timer, Trash2, Wind, LifeBuoy, BookOpen } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import { KindEaseMark } from "@/components/KindEaseMark";
import { BreathingModal } from "@/components/BreathingModal";
import type { Feeling } from "@/lib/anxietyChecks";
import {
  GUEST_DATA_EVENT,
  addGuestCheckin,
  addGuestJournalEntry,
  addGuestTask,
  deleteGuestTask,
  loadGuestData,
  toggleGuestTask,
  type GuestData,
} from "@/lib/guestStore";

const FEELINGS: Feeling[] = ["calm", "neutral", "excited", "anxious", "afraid", "overwhelmed"];

function useGuestData(): GuestData {
  const [data, setData] = useState<GuestData>(() => loadGuestData());
  useEffect(() => {
    const refresh = () => setData(loadGuestData());
    window.addEventListener(GUEST_DATA_EVENT, refresh);
    return () => window.removeEventListener(GUEST_DATA_EVENT, refresh);
  }, []);
  return data;
}

function Card({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  return (
    <section className="rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-4" data-testid={testId}>
      <h3 className="text-base font-semibold text-[#E8EDE3]">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Tile({
  icon,
  title,
  desc,
  onClick,
  locked,
  testId,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
  locked?: boolean;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap-44 flex w-full items-start gap-3 rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-4 text-start"
      data-testid={testId}
    >
      <span className="mt-0.5 text-[#8FA680]">{icon}</span>
      <span className="flex-1">
        <span className="flex items-center gap-2 text-sm font-semibold text-[#E8EDE3]">
          {title}
          {locked ? <Lock className="h-3.5 w-3.5 text-[#7A8A72]" aria-hidden="true" /> : null}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-[#A3B197]">{desc}</span>
      </span>
    </button>
  );
}

const inputClass =
  "w-full rounded-xl border border-[#2D3A2E] bg-[#141814] px-3 py-2 text-sm text-[#E8EDE3] placeholder:text-[#7A8A72]";
const primaryClass =
  "tap-44 rounded-xl bg-[#4A5D3E] px-4 py-2 text-sm font-medium text-[#E8EDE3] disabled:opacity-40";

/** Home screen for guest mode: everything here works without an account, stored on this device. */
export default function GuestHomePage() {
  const { t } = useLanguage();
  const { leaveGuestMode } = useAuth();
  const [, setLocation] = useLocation();
  const data = useGuestData();
  const [breathing, setBreathing] = useState(false);
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [intensity, setIntensity] = useState(5);
  const [situation, setSituation] = useState("");
  const [thought, setThought] = useState("");
  const [reframe, setReframe] = useState("");
  const [taskTitle, setTaskTitle] = useState("");

  if (breathing) return <BreathingModal onClose={() => setBreathing(false)} />;

  return (
    <div className="safe-top min-h-screen bg-background pb-12" data-testid="guest-home">
      <div className="mx-auto max-w-2xl space-y-5 px-4 pt-6">
        <header className="flex items-start gap-3">
          <KindEaseMark size={48} variant="tile" title="KindEase" />
          <div className="flex-1">
            <h1 className="font-heading text-2xl font-bold text-[#E8EDE3]">{t("guest.home.title")}</h1>
            <p className="mt-1 text-sm leading-relaxed text-[#A3B197]">{t("guest.home.subtitle")}</p>
          </div>
        </header>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setLocation("/auth")}
            className="tap-44 rounded-xl bg-[#8FA680] px-4 py-2 text-sm font-semibold text-[#141814]"
            data-testid="guest-sign-in"
          >
            {t("guest.signin.cta")}
          </button>
          <button
            type="button"
            onClick={() => {
              leaveGuestMode();
              setLocation("/auth");
            }}
            className="tap-44 rounded-xl border border-[#3D4D35] px-4 py-2 text-sm text-[#C8D5B9]"
            data-testid="guest-leave"
          >
            {t("guest.exit")}
          </button>
        </div>

        <h2 className="pt-2 text-xs font-semibold uppercase tracking-wide text-[#8FA680]">{t("guest.section.free")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Tile
            icon={<Wind className="h-5 w-5" />}
            title={t("guest.feature.breathing")}
            desc={t("guest.feature.breathing.desc")}
            onClick={() => setBreathing(true)}
            testId="guest-breathing"
          />
          <Tile
            icon={<Timer className="h-5 w-5" />}
            title={t("guest.feature.focus")}
            desc={t("guest.feature.focus.desc")}
            onClick={() => setLocation("/focus")}
            testId="guest-focus"
          />
          <Tile
            icon={<LifeBuoy className="h-5 w-5" />}
            title={t("guest.feature.crisis")}
            desc={t("guest.feature.crisis.desc")}
            onClick={() => setLocation("/crisis")}
            testId="guest-crisis"
          />
        </div>

        <Card title={t("guest.checkin.title")} testId="guest-checkin">
          <p className="text-sm text-[#A3B197]">{t("guest.checkin.question")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FEELINGS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={feeling === value}
                onClick={() => setFeeling(value)}
                className={`tap-44 rounded-full border px-3 py-1.5 text-sm ${
                  feeling === value
                    ? "border-[#8FA680] bg-[#2D3A2E] text-[#E8EDE3]"
                    : "border-[#2D3A2E] text-[#A3B197]"
                }`}
                data-testid={`guest-feeling-${value}`}
              >
                {t(`guest.feeling.${value}`)}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-sm text-[#A3B197]">
            {t("guest.checkin.intensity", { value: intensity })}
            <input
              type="range"
              min={0}
              max={10}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="mt-1 w-full accent-[#8FA680]"
              data-testid="guest-intensity"
            />
          </label>
          <button
            type="button"
            disabled={!feeling}
            onClick={() => {
              if (!feeling) return;
              addGuestCheckin(feeling, intensity);
              setFeeling(null);
              setIntensity(5);
            }}
            className={`${primaryClass} mt-3`}
            data-testid="guest-checkin-save"
          >
            {t("guest.checkin.save")}
          </button>
          <ul className="mt-3 space-y-1 text-sm text-[#C8D5B9]" data-testid="guest-checkin-list">
            {data.checkins.length === 0 ? <li className="text-[#7A8A72]">{t("guest.checkin.empty")}</li> : null}
            {data.checkins.slice(0, 5).map((c) => (
              <li key={c.id}>
                {t(`guest.feeling.${c.feeling}`)} · {c.intensity}/10 ·{" "}
                <span className="text-[#7A8A72]">{new Date(c.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title={t("guest.journal.title")} testId="guest-journal">
          <div className="space-y-2">
            <textarea className={inputClass} rows={2} value={situation} onChange={(e) => setSituation(e.target.value)} placeholder={t("guest.journal.situation")} aria-label={t("guest.journal.situation")} data-testid="guest-journal-situation" />
            <textarea className={inputClass} rows={2} value={thought} onChange={(e) => setThought(e.target.value)} placeholder={t("guest.journal.thought")} aria-label={t("guest.journal.thought")} data-testid="guest-journal-thought" />
            <textarea className={inputClass} rows={2} value={reframe} onChange={(e) => setReframe(e.target.value)} placeholder={t("guest.journal.reframe")} aria-label={t("guest.journal.reframe")} data-testid="guest-journal-reframe" />
          </div>
          <button
            type="button"
            disabled={!situation.trim() && !thought.trim() && !reframe.trim()}
            onClick={() => {
              addGuestJournalEntry({ situation, thought, reframe });
              setSituation("");
              setThought("");
              setReframe("");
            }}
            className={`${primaryClass} mt-3`}
            data-testid="guest-journal-save"
          >
            {t("guest.journal.save")}
          </button>
          <ul className="mt-3 space-y-2 text-sm text-[#C8D5B9]" data-testid="guest-journal-list">
            {data.journal.length === 0 ? <li className="text-[#7A8A72]">{t("guest.journal.empty")}</li> : null}
            {data.journal.slice(0, 5).map((entry) => (
              <li key={entry.id} className="rounded-xl bg-[#141814] p-3">
                <p className="text-xs text-[#7A8A72]">{new Date(entry.created_at).toLocaleString()}</p>
                {entry.situation ? <p>{entry.situation}</p> : null}
                {entry.thought ? <p className="text-[#A3B197]">{entry.thought}</p> : null}
                {entry.reframe ? <p className="text-[#8FA680]">{entry.reframe}</p> : null}
              </li>
            ))}
          </ul>
        </Card>

        <Card title={t("guest.tasks.title")} testId="guest-tasks">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addGuestTask(taskTitle);
              setTaskTitle("");
            }}
          >
            <input className={inputClass} value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder={t("guest.tasks.placeholder")} aria-label={t("guest.tasks.placeholder")} data-testid="guest-task-input" />
            <button type="submit" disabled={!taskTitle.trim()} className={primaryClass} data-testid="guest-task-add">
              {t("guest.tasks.add")}
            </button>
          </form>
          <ul className="mt-3 space-y-1" data-testid="guest-task-list">
            {data.tasks.length === 0 ? <li className="text-sm text-[#7A8A72]">{t("guest.tasks.empty")}</li> : null}
            {data.tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-2 text-sm text-[#C8D5B9]">
                <button type="button" onClick={() => toggleGuestTask(task.id)} aria-label={t("guest.tasks.done")} className="tap-44 text-[#8FA680]">
                  {task.done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                </button>
                <span className={`flex-1 ${task.done ? "line-through text-[#7A8A72]" : ""}`}>{task.title}</span>
                <button type="button" onClick={() => deleteGuestTask(task.id)} aria-label={t("guest.tasks.delete")} className="tap-44 text-[#7A8A72]">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <h2 className="pt-2 text-xs font-semibold uppercase tracking-wide text-[#8FA680]">{t("guest.section.account")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Tile icon={<Bot className="h-5 w-5" />} title={t("guest.locked.ai")} desc={t("guest.locked.ai.desc")} onClick={() => setLocation("/talk")} locked testId="guest-locked-ai" />
          <Tile icon={<BookOpen className="h-5 w-5" />} title={t("guest.locked.programs")} desc={t("guest.locked.programs.desc")} onClick={() => setLocation("/programs")} locked testId="guest-locked-programs" />
          <Tile icon={<Moon className="h-5 w-5" />} title={t("guest.locked.sleep")} desc={t("guest.locked.sleep.desc")} onClick={() => setLocation("/sleep")} locked testId="guest-locked-sleep" />
        </div>
      </div>
    </div>
  );
}
