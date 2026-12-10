import { useId, useState, type ReactNode } from 'react';

export function HelpButton({ label, children }: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  const id = useId();
  const [hidden, setHidden] = useState(true);

  return (
    <>
      <button
        type="button"
        className="help-button"
        aria-label={label}
        aria-expanded={!hidden}
        aria-controls={id}
        onClick={() => setHidden(wasHidden => !wasHidden)}
      >?</button>
      <div id={id} className="help-button__content" hidden={hidden}>{children}</div>
    </>
  );
}
