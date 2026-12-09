import { useId, useState, type ReactNode } from 'react';

export function HelpButton({ label, children }: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="help-button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(value => !value)}
      >?</button>
      <div id={id} className="help-button__content" hidden={!open}>{children}</div>
    </>
  );
}
