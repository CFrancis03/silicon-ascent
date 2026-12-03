// The full tech tree, assembled from the five discipline lanes.
import type { TechNode } from '../sim/types/content';
import { dataAiNodes } from './tech/dataAi';
import { designNodes } from './tech/design';
import { hardwareNodes } from './tech/hardware';
import { networkingNodes } from './tech/networking';
import { softwareNodes } from './tech/software';

export const techTree: TechNode[] = [
  ...hardwareNodes,
  ...softwareNodes,
  ...networkingNodes,
  ...dataAiNodes,
  ...designNodes,
];
