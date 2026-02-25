import { cn } from "@/lib/utils";

interface MonthTabsProps {
  months: string[];
  activeMonth: string;
  onChange: (month: string) => void;
}

function formatMonth(month: string): string {
  const parts = month.split("-");
  if (parts.length !== 2) return month;
  const [year, m] = parts;
  const y = parseInt(year);
  const mo = parseInt(m);
  if (isNaN(y) || isNaN(mo) || mo < 1 || mo > 12) return month;
  const date = new Date(y, mo - 1);
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export default function MonthTabs({ months, activeMonth, onChange }: MonthTabsProps) {
  if (months.length === 0) return null;

  const sorted = [...months].sort((a, b) => b.localeCompare(a));

  return (
    <div className="flex gap-1 overflow-x-auto pb-1" data-testid="month-tabs">
      {sorted.map((month) => (
        <button
          key={month}
          data-testid={`tab-month-${month}`}
          onClick={() => onChange(month)}
          className={cn(
            "px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap transition-colors",
            activeMonth === month
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          {formatMonth(month)}
        </button>
      ))}
    </div>
  );
}
