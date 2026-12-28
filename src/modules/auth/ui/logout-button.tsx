import { LogOut, MonitorSmartphone, type LucideIcon } from "lucide-react";
import { en } from "@/messages/en";
import { logOut, logOutEverywhere } from "../server/actions";

function LogoutRow({
  action,
  icon: Icon,
  label,
}: {
  action: () => Promise<void>;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <form action={action}>
      <button
        type="submit"
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-base font-medium text-destructive outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted"
        >
          <Icon className="size-5" />
        </span>
        {label}
      </button>
    </form>
  );
}

// Logs out this device only
export function LogoutButton() {
  return <LogoutRow action={logOut} icon={LogOut} label={en.auth.logout} />;
}

// For a lost phone: logs out every device, this one too
export function LogoutEverywhereButton() {
  return (
    <LogoutRow
      action={logOutEverywhere}
      icon={MonitorSmartphone}
      label={en.auth.logoutEverywhere}
    />
  );
}
