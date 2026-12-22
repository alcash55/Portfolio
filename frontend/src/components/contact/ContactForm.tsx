import type { ReactElement } from 'react';
import { FIELDS, submitLabel } from './contactCopy';
import { BUTTON, BUTTON_PRIMARY, CARD, FORM_IN_BAND } from './contactStyles';
import { ErrorSummary } from './ErrorSummary';
import { FieldRow } from './FieldRow';
import { LinkedInLine } from './LinkedInLine';
import { MessageSent } from './MessageSent';
import { SendStatus } from './SendStatus';
import type { SendDeps } from './sendContact';
import { useContactForm } from './useContactForm';

export function ContactForm({ deps }: { deps?: SendDeps }): ReactElement {
  const { nameRef, ...form } = useContactForm(deps);
  if (form.sent) return <MessageSent sentTo={form.sentTo} onAnother={form.sendAnother} />;

  return (
    <div className="grid gap-[16px]">
      <form
        className={`${CARD} ${FORM_IN_BAND}`}
        method="post"
        aria-label="Message Alex"
        noValidate
        onSubmit={form.onSubmit}
      >
        {form.showSummary ? <ErrorSummary key={form.summaryTries} {...form} /> : null}

        <p className="text-[0.9375rem] text-ink-2">All fields are required.</p>

        {FIELDS.map((f) => (
          <FieldRow key={f} field={f} form={form} nameRef={nameRef} />
        ))}

        {/* Honeypot. People never see or reach it. The API drops anything that fills it. */}
        <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <input
            type="text"
            name="website"
            value={form.website}
            onChange={(e) => form.setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <SendStatus {...form} />

        <button
          type="submit"
          className={`${BUTTON} ${BUTTON_PRIMARY}`}
          // Without JS a native POST reaches the page URL, not the API, and drops the message.
          disabled={!form.hydrated}
          aria-disabled={form.sending ? 'true' : undefined}
          {...form.sendButton}
        >
          {submitLabel(form.sending, form.failure)}
        </button>
      </form>
      <LinkedInLine />
    </div>
  );
}
