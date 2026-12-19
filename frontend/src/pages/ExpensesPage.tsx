import { Clock, Edit3, Fuel, Plus, RotateCcw, Trash2, Wrench } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  EmptyState,
  Input,
  MoneyFigure,
  Select,
  StatusBadge,
  useToast,
} from "../components/ui";
import { Button } from "@/components/ui/button";
import {
  ActionCardGrid,
  FolderTileSection,
  PageHeader,
  QuickLinkSection,
  TipsCarousel,
  WorkspaceSection,
} from "@/components/ui/dashboard-blocks";
import {
  DashboardFolderPlusIcon,
  DashboardImagesIcon,
  DashboardVideoIcon,
  FigGraduationIcon,
  FigLightbulbIcon,
  FigPlayIcon,
  FigSparkleIcon,
  InspireOneIcon,
  InspireThreeIcon,
  InspireTwoIcon,
} from "@/components/ui/icons";
import { LiquidPageEntrance } from "../components/ui/liquid-glass";
import { useAuth } from "../context/AuthContext";
import type { TranslationKeys } from "../i18n/en";
import {
  createExpense,
  createSession,
  deleteExpense,
  deleteSession,
  fetchExpenses,
  fetchSessions,
  updateExpense,
  type ExpenseCategory,
  type ExpenseRecord,
  type SessionRecord,
} from "../lib/api";
import { formatDateIST, formatINR } from "../lib/format";

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function ExpensesPage({ t }: { t: TranslationKeys }) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>("fuel");
  const [expenseDate, setExpenseDate] = useState(TODAY_ISO);
  const [amountRupees, setAmountRupees] = useState("");
  const [notes, setNotes] = useState("");
  const [lastDeletedExp, setLastDeletedExp] = useState<ExpenseRecord | null>(null);

  const [sessionDate, setSessionDate] = useState(TODAY_ISO);
  const [onlineHours, setOnlineHours] = useState("8");
  const [activeHours, setActiveHours] = useState("6.5");
  const [workKm, setWorkKm] = useState("80");

  const loadAll = useCallback(async () => {
    if (accessToken) {
      try {
        const [expRes, sesRes] = await Promise.all([
          fetchExpenses(accessToken),
          fetchSessions(accessToken),
        ]);
        setExpenses(expRes.records);
        setSessions(sesRes.records);
        return;
      } catch {
        // fallback to local
      }
    }
    try {
      const eLocal = localStorage.getItem("kamaisetu_expenses");
      const sLocal = localStorage.getItem("kamaisetu_sessions");
      if (eLocal) setExpenses(JSON.parse(eLocal) as ExpenseRecord[]);
      if (sLocal) setSessions(JSON.parse(sLocal) as SessionRecord[]);
    } catch {
      // ignore
    }
  }, [accessToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const saveLocalExp = (next: ExpenseRecord[]) => {
    setExpenses(next);
    try {
      localStorage.setItem("kamaisetu_expenses", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const saveLocalSes = (next: SessionRecord[]) => {
    setSessions(next);
    try {
      localStorage.setItem("kamaisetu_sessions", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleExpenseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amountPaise = Math.round((Number(amountRupees) || 0) * 100);
    if (amountPaise <= 0) {
      showToast("Enter a positive amount.", "error");
      return;
    }

    try {
      if (editingId) {
        if (accessToken) {
          const res = await updateExpense(accessToken, editingId, {
            expense_date: expenseDate,
            category,
            amount_paise: amountPaise,
            notes,
          });
          setExpenses((prev) => prev.map((x) => (x.id === editingId ? res.record : x)));
        } else {
          saveLocalExp(
            expenses.map((x) =>
              x.id === editingId
                ? { ...x, expense_date: expenseDate, category, amount_paise: amountPaise, notes }
                : x
            )
          );
        }
        setEditingId(null);
      } else if (accessToken) {
        const res = await createExpense(accessToken, {
          expense_date: expenseDate,
          category,
          amount_paise: amountPaise,
          notes,
        });
        setExpenses((prev) => [res.record, ...prev]);
      } else {
        saveLocalExp([
          {
            id: `local-${Date.now()}`,
            expense_date: expenseDate,
            category,
            amount_paise: amountPaise,
            notes,
          },
          ...expenses,
        ]);
      }
      setAmountRupees("");
      setNotes("");
      showToast(t.earningsPage.savedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save expense", "error");
    }
  };

  const handleDeleteExp = async (exp: ExpenseRecord) => {
    setLastDeletedExp(exp);
    if (accessToken) {
      try {
        await deleteExpense(accessToken, exp.id);
      } catch {
        // ignore
      }
    }
    saveLocalExp(expenses.filter((x) => x.id !== exp.id));
    showToast(t.expensesPage.deletedExpense, "warning");
  };

  const handleUndoExp = async () => {
    if (!lastDeletedExp) return;
    const exp = lastDeletedExp;
    setLastDeletedExp(null);
    if (accessToken) {
      try {
        const res = await createExpense(accessToken, {
          expense_date: exp.expense_date,
          category: exp.category,
          amount_paise: exp.amount_paise,
          notes: exp.notes,
        });
        setExpenses((prev) => [res.record, ...prev]);
        return;
      } catch {
        // fallback
      }
    }
    saveLocalExp([exp, ...expenses]);
  };

  const handleSessionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const onlineMin = Math.round((Number(onlineHours) || 0) * 60);
    const activeMin = Math.round((Number(activeHours) || 0) * 60);
    const km = Number(workKm) || 0;
    if (activeMin > onlineMin) {
      showToast("Active hours cannot exceed online hours.", "error");
      return;
    }

    const payload: Omit<SessionRecord, "id" | "is_demo"> = {
      session_date: sessionDate,
      online_minutes: onlineMin,
      active_minutes: activeMin,
      restaurant_wait_minutes: Math.max(0, onlineMin - activeMin),
      dark_store_wait_minutes: 0,
      travel_without_order_minutes: 0,
      work_km: km,
      empty_return_km: 0,
    };

    try {
      if (accessToken) {
        const res = await createSession(accessToken, payload);
        setSessions((prev) => [res.record, ...prev]);
      } else {
        saveLocalSes([{ id: `local-${Date.now()}`, ...payload }, ...sessions]);
      }
      showToast(t.earningsPage.savedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save session", "error");
    }
  };

  const totals = useMemo(() => {
    let fuelPaise = 0;
    let maintDataPaise = 0;
    for (const exp of expenses) {
      if (exp.category === "fuel" || exp.category === "charging") fuelPaise += exp.amount_paise;
      else maintDataPaise += exp.amount_paise;
    }
    const totalKm = sessions.reduce((acc, s) => acc + s.work_km, 0);
    return { fuelPaise, maintDataPaise, totalKm };
  }, [expenses, sessions]);

  return (
    <LiquidPageEntrance
      triggerKey="expenses"
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-7 md:py-8"
    >
      <PageHeader
        title="Fuel, Expenses & Work Sessions"
        subtitle={t.expensesPage.actualFuelNote}
        badge={<StatusBadge status="profit" label={`${expenses.length} Expenses · ${sessions.length} Shifts`} />}
      />

      <ActionCardGrid
        items={[
          {
            title: "Fuel & Charging Spend",
            value: <MoneyFigure paise={totals.fuelPaise} tone="caution" size="lg" />,
            description: "Actual logged petrol & EV charging receipts",
            icon: DashboardFolderPlusIcon,
            tone: "coral",
          },
          {
            title: "Maintenance & Data",
            value: <MoneyFigure paise={totals.maintDataPaise} tone="default" size="lg" />,
            description: "Servicing, tires, phone data & other shift expenses",
            icon: DashboardVideoIcon,
            tone: "amber",
          },
          {
            title: "Logged Shift Distance",
            value: `${totals.totalKm} km`,
            description: `Across ${sessions.length} recorded daily work sessions`,
            icon: DashboardImagesIcon,
            tone: "wave",
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <WorkspaceSection title={t.expensesPage.addExpenseTitle}>
          <form onSubmit={handleExpenseSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label={t.expensesPage.category}
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            >
              <option value="fuel">{t.expensesPage.fuel}</option>
              <option value="charging">{t.expensesPage.charging}</option>
              <option value="maintenance">{t.expensesPage.maintenance}</option>
              <option value="data">{t.expensesPage.data}</option>
              <option value="other">{t.expensesPage.other}</option>
            </Select>
            <Input
              label={t.expensesPage.date}
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              required
            />
            <Input
              label={t.expensesPage.amount}
              type="number"
              min="1"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              required
            />
            <Input
              label={t.expensesPage.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex flex-wrap gap-2 pt-1 sm:col-span-2">
              <Button type="submit" variant="primary" className="rounded-full" icon={<Plus className="size-4" />}>
                {editingId ? t.expensesPage.updateExpense : t.expensesPage.saveExpense}
              </Button>
              {editingId && (
                <Button
                  type="button"
                  variant="secondary"
                  className="rounded-full"
                  onClick={() => {
                    setEditingId(null);
                    setAmountRupees("");
                  }}
                >
                  {t.common.close}
                </Button>
              )}
            </div>
          </form>
        </WorkspaceSection>

        <WorkspaceSection title={t.expensesPage.sessionTitle}>
          <form onSubmit={handleSessionSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t.expensesPage.date}
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              required
            />
            <Input
              label={t.expensesPage.workKm}
              type="number"
              step="1"
              min="0"
              value={workKm}
              onChange={(e) => setWorkKm(e.target.value)}
              required
            />
            <Input
              label={t.expensesPage.onlineHours}
              type="number"
              step="0.5"
              min="0"
              max="24"
              value={onlineHours}
              onChange={(e) => setOnlineHours(e.target.value)}
              required
            />
            <Input
              label={t.expensesPage.activeHours}
              type="number"
              step="0.5"
              min="0"
              max="24"
              value={activeHours}
              onChange={(e) => setActiveHours(e.target.value)}
              required
            />
            <div className="pt-1 sm:col-span-2">
              <Button type="submit" variant="profit" className="rounded-full" icon={<Plus className="size-4" />}>
                {t.expensesPage.saveSession}
              </Button>
            </div>
          </form>
        </WorkspaceSection>
      </div>

      {lastDeletedExp && (
        <div
          className="glass flex items-center justify-between rounded-2xl border px-4 py-3 text-sm"
          style={{ borderColor: "var(--cat-4)" }}
        >
          <span>
            {t.expensesPage.deletedExpense} ({lastDeletedExp.category} ·{" "}
            {formatINR(lastDeletedExp.amount_paise)})
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={<RotateCcw className="size-3.5" />}
            onClick={() => void handleUndoExp()}
          >
            {t.earningsPage.undoBtn}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <WorkspaceSection title={t.expensesPage.expenseHistory}>
          {expenses.length === 0 ? (
            <EmptyState title={t.common.emptyTitle} description={t.common.emptyDesc} />
          ) : (
            <div className="space-y-2.5">
              {expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="bg-secondary flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status="caution" label={exp.category.toUpperCase()} />
                      <span className="text-muted-foreground text-xs">
                        {formatDateIST(exp.expense_date)}
                      </span>
                    </div>
                    {exp.notes && (
                      <p className="text-muted-foreground mt-1 text-xs">{exp.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <MoneyFigure paise={exp.amount_paise} tone="loss" size="sm" />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingId(exp.id);
                        setCategory(exp.category);
                        setExpenseDate(exp.expense_date);
                        setAmountRupees(String(Math.round(exp.amount_paise / 100)));
                        setNotes(exp.notes);
                      }}
                    >
                      <Edit3 className="size-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => void handleDeleteExp(exp)}>
                      <Trash2 className="size-4 text-[var(--coral)]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </WorkspaceSection>

        <WorkspaceSection title={t.expensesPage.sessionHistory}>
          {sessions.length === 0 ? (
            <EmptyState title={t.common.emptyTitle} description={t.common.emptyDesc} />
          ) : (
            <div className="space-y-2.5">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="bg-secondary flex items-center justify-between rounded-2xl border p-3.5 text-sm"
                >
                  <div>
                    <span className="font-semibold">{formatDateIST(s.session_date)}</span>
                    <span className="text-muted-foreground ml-3 text-xs">
                      Online {(s.online_minutes / 60).toFixed(1)}h · Active{" "}
                      {(s.active_minutes / 60).toFixed(1)}h · {s.work_km} km
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      if (accessToken) {
                        try {
                          await deleteSession(accessToken, s.id);
                        } catch {
                          // ignore
                        }
                      }
                      saveLocalSes(sessions.filter((x) => x.id !== s.id));
                    }}
                  >
                    <Trash2 className="size-4 text-[var(--coral)]" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </WorkspaceSection>
      </div>

      <TipsCarousel
        title="Expense Tracking Tips"
        subtitle="Keep your daily operating costs sharp for accurate profit calculations"
        items={[
          {
            title: "Log every fuel refill",
            description: "Actual pump entries override default mileage estimates automatically",
            tag: "Fuel Log",
            tone: "coral",
            icon: Fuel,
          },
          {
            title: "Track maintenance reserves",
            description: "Include oil changes, brake pads & tire replacements under maintenance",
            tag: "Bike Care",
            tone: "amber",
            icon: Wrench,
          },
          {
            title: "Record active vs online hours",
            description: "Helps Leak Detector pinpoint unpaid wait time across shifts",
            tag: "Time Audit",
            tone: "wave",
            icon: Clock,
            to: "/leak-detector",
          },
        ]}
      />

      <div className="flex flex-col gap-8 lg:flex-row">
        <FolderTileSection
          title="Quick Category Summary"
          items={[
            { label: t.expensesPage.fuel, icon: FigGraduationIcon, onClick: () => setCategory("fuel") },
            { label: t.expensesPage.charging, icon: FigLightbulbIcon, onClick: () => setCategory("charging") },
            { label: t.expensesPage.maintenance, icon: FigPlayIcon, onClick: () => setCategory("maintenance") },
            { label: t.expensesPage.data, icon: FigSparkleIcon, onClick: () => setCategory("data") },
          ]}
        />

        <QuickLinkSection
          title="Analyze Your Costs"
          items={[
            {
              title: "Profit Dashboard",
              subtitle: "See gross minus actual expenses in charts",
              icon: InspireOneIcon,
              to: "/dashboard",
            },
            {
              title: "Petrol vs EV Simulator",
              subtitle: "Test if switching to EV cuts your monthly spend",
              icon: InspireTwoIcon,
              to: "/ev-simulator",
            },
            {
              title: "Time & Dead-Mile Leaks",
              subtitle: "Measure unpaid waiting and empty return fuel loss",
              icon: InspireThreeIcon,
              to: "/leak-detector",
            },
          ]}
        />
      </div>
    </LiquidPageEntrance>
  );
}
