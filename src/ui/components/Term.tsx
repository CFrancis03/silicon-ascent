// A glossary word with a dotted underline whose tooltip is the glossary text (docs/specs/tutorial.md §7).
// The same text feeds Help → Learn, so the words match everywhere.
import type { ReactNode } from 'react';
import { fillLearn, glossaryEntry } from '../learnText';
import { Tooltip } from './Tooltip';

export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const e = glossaryEntry(id);
  if (!e) return <>{children}</>;
  return (
    <Tooltip content={fillLearn(e.text)} className="term">
      <span>{children ?? e.term}</span>
    </Tooltip>
  );
}
