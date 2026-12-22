import { useId, type MouseEvent } from 'react';
import { useHydrated } from '~/components/shell/useHydrated';
import { FIELDS } from './contactCopy';
import type { ContactErrorKind, SendDeps } from './sendContact';
import { useContactFields, type ContactFields } from './useContactFields';
import { useContactSend } from './useContactSend';
import { useContactSubmit, type ContactSubmit } from './useContactSubmit';
import { useSendButtonPress } from './useSendButtonPress';
import { useSlowHint } from './useSlowHint';
import { MESSAGE_LIMIT, type ContactField } from './validate';

export interface ContactFormState
  extends
    ContactSubmit,
    Pick<ContactFields, 'values' | 'errors' | 'blurNote' | 'onChange' | 'onBlur'> {
  readonly ids: Record<ContactField, string>;
  readonly hydrated: boolean;
  readonly errorFields: ContactField[];
  readonly showSummary: boolean;
  readonly count: number;
  readonly over: boolean;
  readonly slow: boolean;
  readonly sending: boolean;
  readonly sent: boolean;
  readonly failure: ContactErrorKind | null;
  readonly sendButton: ReturnType<typeof useSendButtonPress>['handlers'];
  readonly focusField: (field: ContactField) => (event: MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Everything the contact form does: field state, validation timing, the send,
 * and the "slow server" hint. The component only turns this into markup.
 */
export function useContactForm(deps?: SendDeps): ContactFormState {
  const uid = useId();
  const press = useSendButtonPress();
  const fields = useContactFields(press.isPressing);
  const sender = useContactSend(deps);
  const submit = useContactSubmit({ fields, sender });
  const slow = useSlowHint(sender.sending);
  const hydrated = useHydrated();
  const ids: Record<ContactField, string> = {
    name: `${uid}-name`,
    email: `${uid}-email`,
    message: `${uid}-message`,
  };
  const count = fields.values.message.length;
  const errorFields = FIELDS.filter((f) => fields.errors[f] !== undefined);

  const focusField = (field: ContactField) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById(ids[field])?.focus();
  };

  return {
    ...fields,
    ...submit,
    ids,
    hydrated,
    errorFields,
    showSummary: submit.summaryTries > 0 && errorFields.length > 0,
    count,
    over: count > MESSAGE_LIMIT,
    slow,
    sending: sender.sending,
    sent: sender.sent,
    failure: sender.failure,
    sendButton: press.handlers,
    focusField,
  };
}
