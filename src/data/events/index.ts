// Event catalog entry point. Order matters: anchored events are tried in data order (docs/specs/events-eras.md §3).
import type { EventDef } from '../../sim/types/content';
import { financeEvents } from './finance';
import { garageEvents } from './garage';
import { marketEvents } from './market';
import { opsEvents } from './ops';
import { peopleEvents } from './people';
import { worldEvents } from './world';

export const events: EventDef[] = [...worldEvents, ...opsEvents, ...peopleEvents, ...marketEvents, ...financeEvents, ...garageEvents];
