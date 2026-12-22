import type { ReactElement } from 'react';
import { ERROR_BOX, HEADING, SUMMARY_LINK } from './contactStyles';
import type { ContactFormState } from './useContactForm';
import { useFocusOnMount } from './useFocusOnMount';

type Props = Pick<ContactFormState, 'errorFields' | 'errors' | 'ids' | 'focusField'>;

export function ErrorSummary({ errorFields, errors, ids, focusField }: Props): ReactElement {
  const focusOnMount = useFocusOnMount();
  return (
    <div className={`grid gap-[8px] ${ERROR_BOX}`}>
      <h3 className={HEADING} tabIndex={-1} ref={focusOnMount}>
        Check these fields before sending.
      </h3>
      <ul className="pl-5">
        {errorFields.map((f) => (
          <li key={f}>
            <a className={SUMMARY_LINK} href={`#${ids[f]}`} onClick={focusField(f)}>
              {errors[f]}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
