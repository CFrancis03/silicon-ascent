import { useRef, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDialogFocus } from './useDialogFocus';

function Harness({ escape }: { escape: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, open, escape ? () => setOpen(false) : undefined);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>opener</button>
      {open && (
        <div ref={ref} role="dialog" aria-label="d">
          <button type="button">one</button>
          <button type="button">two</button>
        </div>
      )}
    </>
  );
}

describe('useDialogFocus', () => {
  it('focuses in, wraps Tab both ways, closes on Escape and returns focus', () => {
    render(<Harness escape />);
    const opener = screen.getByText('opener');
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByText('one')).toHaveFocus();
    screen.getByText('two').focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByText('one')).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByText('two')).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('ignores Escape when the dialog needs a decision', () => {
    render(<Harness escape={false} />);
    fireEvent.click(screen.getByText('opener'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
