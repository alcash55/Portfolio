import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type RefObject,
  type SetStateAction,
} from 'react';
import { EMPTY_VALUES } from './contactCopy';
import type { ContactFields } from './useContactFields';
import type { ContactSend } from './useContactSend';
import { validateContact, type ContactField, type ContactValues } from './validate';

function readForm(form: HTMLFormElement): ContactValues {
  // The DOM is the source of truth at submit. Autofill and early typing can fill a
  // field without a change event React saw, so state alone can read empty over a full form.
  const data = new FormData(form);
  const read = (field: ContactField) => {
    const entry = data.get(field);
    return typeof entry === 'string' ? entry : '';
  };
  return { name: read('name'), email: read('email'), message: read('message') };
}

interface SubmitInput {
  readonly fields: ContactFields;
  readonly sender: ContactSend;
}

export interface ContactSubmit {
  readonly website: string;
  readonly setWebsite: Dispatch<SetStateAction<string>>;
  readonly summaryTries: number;
  readonly sentTo: string;
  readonly nameRef: RefObject<HTMLInputElement | null>;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly sendAnother: () => void;
}

/** Submit and "send another": reads the form, validates, sends, and resets for the next message. */
export function useContactSubmit({ fields, sender }: SubmitInput): ContactSubmit {
  const { setValues, setErrors, setBlurNote } = fields;
  const [website, setWebsite] = useState('');
  const [summaryTries, setSummaryTries] = useState(0);
  const [sentTo, setSentTo] = useState('');
  const [returns, setReturns] = useState(0);
  const nameRef = useRef<HTMLInputElement>(null);

  // "Send another message" brings the form back, with focus on its first field.
  useEffect(() => {
    if (returns > 0) nameRef.current?.focus();
  }, [returns]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sender.sending) return;
    const current = readForm(event.currentTarget);
    setValues(current);
    const found = validateContact(current);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setSummaryTries((n) => n + 1);
      return;
    }
    setErrors({});
    setSentTo(current.email.trim());
    sender.send({ ...current, website });
  }

  function sendAnother() {
    sender.reset();
    setValues(EMPTY_VALUES);
    setWebsite('');
    setErrors({});
    setBlurNote('');
    setSummaryTries(0);
    setReturns((n) => n + 1);
  }

  return { website, setWebsite, summaryTries, sentTo, nameRef, onSubmit, sendAnother };
}
