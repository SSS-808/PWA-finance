"use client";

import { ArchiveRestore } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { en } from "@/messages/en";
import { restorePerson } from "../server/actions";

// Puts an archived person back in the list
export function RestorePersonButton({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const [error, action, pending] = useActionState(
    restorePerson.bind(null, id),
    null,
  );
  const text = en.people.archivedPage;

  return (
    <form action={action} className="space-y-2">
      <Button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-full text-base"
      >
        <ArchiveRestore className="size-5" aria-hidden="true" />
        {pending ? text.restoring : text.restore}
      </Button>
      {error ? (
        <p role="alert" className="px-1 text-base text-destructive">
          {error === "name_taken"
            ? text.nameTaken.replaceAll("{name}", () => name)
            : en.people.errors[error]}
        </p>
      ) : null}
    </form>
  );
}
