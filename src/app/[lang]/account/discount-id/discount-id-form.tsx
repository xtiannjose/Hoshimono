"use client";

import { useActionState, type ReactNode } from "react";

import { formKey } from "@/components/form-key";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLang, useMessages } from "@/i18n/client";

import { saveDiscountIdAction, type DiscountIdFormState } from "./actions";

const initial: DiscountIdFormState = { errors: {} };

// The same choice chips as the delivery day at Checkout.
const CHIP =
  "rounded-field border-border-strong bg-card text-muted-foreground has-[:checked]:bg-ink has-[:checked]:border-ink has-[:checked]:text-bg has-[:focus-visible]:outline-ring text-label relative cursor-pointer border px-3.5 py-2.5 font-semibold has-[:focus-visible]:outline-2";

function Problem({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="type-small text-err">
      {message}
    </p>
  ) : null;
}

const described = (id: string, error?: string, hint?: string) =>
  error
    ? { "aria-invalid": true, "aria-describedby": `${id}-error` }
    : hint
      ? { "aria-describedby": `${id}-hint` }
      : {};

function Hint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-muted-foreground text-fine">
      {children}
    </p>
  );
}

/** The Customer's Senior Citizen or PWD ID (PRD ACC-13, ADR 0026). */
export function DiscountIdForm({
  saved,
}: {
  saved: {
    id: string;
    kind: string;
    nameOnId: string;
    idNumber: string;
    approved: boolean;
  } | null;
}) {
  const [state, action, pending] = useActionState(
    saveDiscountIdAction,
    initial
  );
  const lang = useLang();
  const t = useMessages().discountId;
  const v = state.values ?? {
    kind: saved?.kind ?? "",
    nameOnId: saved?.nameOnId ?? "",
    idNumber: saved?.idNumber ?? "",
  };
  const e = state.errors;
  return (
    <form
      key={formKey(state)}
      action={action}
      noValidate
      className="grid gap-4"
    >
      <input type="hidden" name="lang" value={lang} />
      <fieldset
        className="grid gap-2"
        {...(e.kind
          ? { "aria-invalid": true, "aria-describedby": "kind-error" }
          : {})}
      >
        <legend className="mb-1 text-sm font-semibold">{t.kind}</legend>
        <div className="flex flex-wrap gap-2">
          {(["senior", "pwd"] as const).map((kind) => (
            <label key={kind} className={CHIP}>
              <input
                type="radio"
                name="kind"
                value={kind}
                defaultChecked={v.kind === kind}
                className="sr-only"
              />
              {t.kinds[kind]}
            </label>
          ))}
        </div>
        <Problem id="kind-error" message={e.kind} />
      </fieldset>
      <div className="grid gap-1.5">
        <Label htmlFor="nameOnId">{t.nameOnId}</Label>
        <Input
          id="nameOnId"
          name="nameOnId"
          autoComplete="name"
          maxLength={80}
          defaultValue={v.nameOnId}
          {...described("nameOnId", e.nameOnId)}
        />
        <Problem id="nameOnId-error" message={e.nameOnId} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="idNumber">{t.idNumber}</Label>
        <Input
          id="idNumber"
          name="idNumber"
          autoComplete="off"
          maxLength={40}
          defaultValue={v.idNumber}
          {...described("idNumber", e.idNumber)}
        />
        <Problem id="idNumber-error" message={e.idNumber} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="photo">{t.photo}</Label>
        <input
          id="photo"
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="text-sm"
          {...described("photo", e.photo, "photo")}
        />
        <Hint id="photo-hint">
          {t.photoHint} {saved && t.photoKeep}
        </Hint>
        <Problem id="photo-error" message={e.photo} />
        {saved && (
          <a
            href={`/api/discount-ids/${saved.id}/photo`}
            target="_blank"
            rel="noreferrer"
            className="text-fine font-semibold underline"
          >
            {t.seePhoto}
          </a>
        )}
      </div>
      {saved?.approved && (
        <p className="text-muted-foreground text-fine">{t.changeNote}</p>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {t.save}
        </Button>
        {state.saved && (
          <p role="status" className="type-small">
            {t.saved}
          </p>
        )}
      </div>
    </form>
  );
}
