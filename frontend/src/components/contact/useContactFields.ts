import { useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { EMPTY_VALUES, LABELS } from './contactCopy';
import {
  validateContact,
  type ContactErrors,
  type ContactField,
  type ContactValues,
} from './validate';

function without(errors: ContactErrors, field: ContactField): ContactErrors {
  const next = { ...errors };
  delete next[field];
  return next;
}

export interface ContactFields {
  readonly values: ContactValues;
  readonly setValues: Dispatch<SetStateAction<ContactValues>>;
  readonly errors: ContactErrors;
  readonly setErrors: Dispatch<SetStateAction<ContactErrors>>;
  readonly blurNote: string;
  readonly setBlurNote: Dispatch<SetStateAction<string>>;
  readonly onChange: (
    field: ContactField,
  ) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  readonly onBlur: (field: ContactField) => () => void;
}

/** Field values, their errors, and the change and blur timing: errors appear on blur or submit. */
export function useContactFields(skipBlur: () => boolean): ContactFields {
  const [values, setValues] = useState<ContactValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [blurNote, setBlurNote] = useState('');

  const onChange = (field: ContactField) => {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = { ...values, [field]: event.target.value };
      setValues(next);
      // Typing only clears an error once it is fixed.
      if (errors[field] !== undefined && validateContact(next)[field] === undefined) {
        setErrors(without(errors, field));
      }
    };
  };

  const onBlur = (field: ContactField) => {
    return () => {
      // An error that appears while the pointer is down on Send moves the button, and
      // the release lands on empty space, so the click is lost. Send validates it all.
      if (skipBlur()) return;
      const message = validateContact(values)[field];
      setErrors(message === undefined ? without(errors, field) : { ...errors, [field]: message });
      setBlurNote(message === undefined ? '' : `${LABELS[field]}: ${message}`);
    };
  };

  return { values, setValues, errors, setErrors, blurNote, setBlurNote, onChange, onBlur };
}
