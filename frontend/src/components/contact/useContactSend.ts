import { useMutation } from '@tanstack/react-query';
import { analytics } from '~/lib/analytics';
import { defaultSendDeps } from './defaultSendDeps';
import { sendContact, type ContactErrorKind, type SendDeps } from './sendContact';
import type { ContactValues } from './validate';

export type Submission = ContactValues & { website: string };

export interface ContactSend {
  readonly send: (submission: Submission) => void;
  readonly reset: () => void;
  readonly sending: boolean;
  readonly sent: boolean;
  readonly failure: ContactErrorKind | null;
}

export function useContactSend(deps?: SendDeps): ContactSend {
  const mutation = useMutation({
    mutationFn: (submission: Submission) => sendContact(submission, deps ?? defaultSendDeps()),
    onSuccess: (outcome) => {
      if (outcome.ok) analytics.capture('contact_submitted');
    },
  });
  const result = mutation.data;
  return {
    send: mutation.mutate,
    reset: mutation.reset,
    sending: mutation.isPending,
    sent: result?.ok === true,
    failure: result && !result.ok ? result.kind : null,
  };
}
