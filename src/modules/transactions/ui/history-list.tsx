import type { ReactNode } from "react";
import { ArrowLeftRight, HandCoins, Wallet } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/shared/category-icon";
import { cn } from "@/lib/utils";
import { en } from "@/messages/en";
import { formatMoney, negate } from "@/modules/money";
import type {
  DayGroup,
  EntryItem,
  HistoryItem,
  TransferItem,
} from "../domain/history";

const rowClass = "flex min-h-16 items-center justify-between gap-3 px-4 py-3";

function previousDay(date: string): string {
  const [year = 0, month = 0, day = 0] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1))
    .toISOString()
    .slice(0, 10);
}

// A date like "Fri 9 Oct"; the day is a plain calendar date, so it is formatted without any time zone shift
function formatDay(date: string): string {
  const parts = new Intl.DateTimeFormat("en", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatToParts(new Date(`${date}T00:00:00Z`));
  const part = (type: string) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}

// "today" is already the date in the person's own time zone
function dayLabel(date: string, today: string): string {
  if (date === today) return en.transactions.today;
  if (date === previousDay(today)) return en.transactions.yesterday;
  return formatDay(date);
}

function NeutralBadge({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
    >
      {children}
    </span>
  );
}

function EntryRow({ item }: { item: EntryItem }) {
  const content = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        {item.categoryLook ? (
          <CategoryIcon
            icon={item.categoryLook.icon}
            color={item.categoryLook.color}
          />
        ) : (
          <NeutralBadge>
            <Wallet className="size-5" />
          </NeutralBadge>
        )}
        <span className="min-w-0">
          <span className="block text-base font-medium break-words">
            {item.categoryName ?? en.transactions.kinds[item.kind]}
          </span>
          <span className="block text-sm break-words text-muted-foreground">
            {item.note ? <span>{item.note}</span> : null}
            {item.note && item.accountName ? (
              <span aria-hidden="true"> · </span>
            ) : null}
            <span>{item.accountName}</span>
          </span>
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-right text-base font-medium tabular-nums",
          item.kind === "income" && "text-income",
          item.kind === "expense" && "text-expense",
        )}
      >
        {formatMoney(
          item.amount,
          item.kind === "expense" ? {} : { signDisplay: "always" },
        )}
      </span>
    </>
  );
  // Income and expense open here, and anything on a person's jar opens that person
  if (item.personId || item.kind === "income" || item.kind === "expense") {
    return (
      <li>
        <Link
          href={
            item.personId
              ? `/people/${item.personId}`
              : `/transactions/${item.id}`
          }
          className={`${rowClass} hover:bg-muted`}
        >
          {content}
        </Link>
      </li>
    );
  }
  return (
    <li>
      <div className={rowClass}>{content}</div>
    </li>
  );
}

// Money lent or borrowed reads "To Nok" / "From Nok"; other transfers read "BCEL → Cash"
function transferTitle(item: TransferItem): string {
  const from = item.from ?? en.transactions.unknownAccount;
  const to = item.to ?? en.transactions.unknownAccount;
  if (item.person?.side === "to") {
    return en.transactions.toPerson.replace("{name}", to);
  }
  if (item.person?.side === "from") {
    return en.transactions.fromPerson.replace("{name}", from);
  }
  return `${from} → ${to}`;
}

function TransferRow({ item }: { item: TransferItem }) {
  const { fromAmount, toAmount, person } = item;
  const exchange =
    fromAmount && toAmount && fromAmount.currency !== toAmount.currency;
  const single = toAmount ?? (fromAmount ? negate(fromAmount) : null);
  const content = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        <NeutralBadge>
          {person ? (
            <HandCoins className="size-5" />
          ) : (
            <ArrowLeftRight className="size-5" />
          )}
        </NeutralBadge>
        <span className="min-w-0">
          <span className="block text-base font-medium break-words">
            {transferTitle(item)}
          </span>
          <span className="block text-sm break-words text-muted-foreground">
            {item.note ??
              (person ? en.people.title : en.transactions.kinds.transfer)}
          </span>
        </span>
      </span>
      <span className="shrink-0 text-right text-base tabular-nums">
        {exchange ? (
          <>
            <span className="block">{formatMoney(fromAmount)}</span>
            <span className="block">
              {formatMoney(toAmount, { signDisplay: "always" })}
            </span>
          </>
        ) : single ? (
          formatMoney(single)
        ) : null}
      </span>
    </>
  );
  // A transfer with a missing leg can't be edited, so only whole transfers are links; lending opens the person's page
  if (fromAmount && toAmount) {
    return (
      <li>
        <Link
          href={
            person
              ? `/people/${person.id}`
              : `/transactions/transfer/${item.id}`
          }
          className={`${rowClass} hover:bg-muted`}
        >
          {content}
        </Link>
      </li>
    );
  }
  return (
    <li>
      <div className={rowClass}>{content}</div>
    </li>
  );
}

function Row({ item }: { item: HistoryItem }) {
  return item.kind === "transfer" ? (
    <TransferRow item={item} />
  ) : (
    <EntryRow item={item} />
  );
}

export function HistoryList({
  days,
  today,
  headingLevel = 2,
}: {
  days: readonly DayGroup[];
  today: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="space-y-5">
      {days.map((day) => (
        <section
          key={day.date}
          aria-labelledby={`history-${day.date}`}
          className="space-y-2"
        >
          <Heading
            id={`history-${day.date}`}
            className="px-1 text-sm font-medium text-muted-foreground"
          >
            {dayLabel(day.date, today)}
          </Heading>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {day.items.map((item) => (
              <Row key={item.id} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
