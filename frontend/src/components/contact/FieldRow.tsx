import type { ReactElement, RefObject } from 'react';
import { LABELS } from './contactCopy';
import {
  CONTROL,
  CONTROL_BAD,
  CONTROL_OK,
  ERROR_LINE,
  FIELD,
  FIELD_IDLE,
  MESSAGE_BOX,
} from './contactStyles';
import { ErrorIcon } from './ErrorIcon';
import type { ContactFormState } from './useContactForm';
import { LIMITS, MESSAGE_LIMIT, type ContactField } from './validate';

export type FieldForm = Omit<ContactFormState, 'nameRef'>;

interface FieldRowProps {
  readonly field: ContactField;
  readonly form: FieldForm;
  /** Kept apart from `form` so the form object holds no ref. */
  readonly nameRef: RefObject<HTMLInputElement | null>;
}

function describedByOf(form: FieldForm, field: ContactField): string | undefined {
  const ids = [
    form.errors[field] ? `${form.ids[field]}-err` : null,
    field === 'message' ? `${form.ids[field]}-cnt` : null,
  ].filter((id): id is string => id !== null);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

function CountLine({ form }: { form: FieldForm }): ReactElement {
  const { over, count, ids } = form;
  return (
    <span
      className={`justify-self-end text-[0.8125rem] ${over ? 'flex items-center gap-[6px] font-medium text-error' : 'text-ink-3'}`}
      id={`${ids.message}-cnt`}
      aria-live={over ? 'polite' : 'off'}
    >
      {over ? <ErrorIcon /> : null}
      {count} of {MESSAGE_LIMIT}
    </span>
  );
}

function Control({ field, form, nameRef }: FieldRowProps): ReactElement {
  const error = form.errors[field];
  const tone = error ? CONTROL_BAD : CONTROL_OK;
  const shared = {
    id: form.ids[field],
    name: field,
    value: form.values[field],
    required: true,
    // Read-only until React owns the form, so nothing typed early is lost.
    readOnly: form.sending || !form.hydrated,
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': describedByOf(form, field),
    onChange: form.onChange(field),
    onBlur: form.onBlur(field),
  };
  if (field === 'message') {
    // No maxlength here: a paste past the limit shows the count over it
    // and the message below, instead of cutting the text without a word.
    return <textarea {...shared} className={`${CONTROL} ${tone} ${MESSAGE_BOX}`} />;
  }
  if (field === 'name') {
    return (
      <input
        {...shared}
        className={`${CONTROL} ${tone} min-h-12`}
        ref={nameRef}
        type="text"
        autoComplete="name"
        maxLength={LIMITS.name}
      />
    );
  }
  return (
    <input
      {...shared}
      className={`${CONTROL} ${tone} min-h-12`}
      type="email"
      autoComplete="email"
      maxLength={LIMITS.email}
    />
  );
}

export function FieldRow({ field, form, nameRef }: FieldRowProps): ReactElement {
  const error = form.errors[field];
  return (
    <div className={error ? FIELD : FIELD_IDLE}>
      <label className="text-[0.9375rem] font-medium" htmlFor={form.ids[field]}>
        {LABELS[field]} <span className="font-normal text-ink-2">(required)</span>
      </label>
      <Control field={field} form={form} nameRef={nameRef} />
      {error ? (
        <p className={`${ERROR_LINE} text-[0.9375rem]`} id={`${form.ids[field]}-err`}>
          <ErrorIcon />
          {error}
        </p>
      ) : null}
      {field === 'message' ? <CountLine form={form} /> : null}
    </div>
  );
}
