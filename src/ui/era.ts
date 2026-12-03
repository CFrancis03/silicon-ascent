export const ERA_NAMES = ['Garage', 'Personal Computer', 'Web', 'Mobile', 'Cloud', 'AI'] as const;
export const ERA_CLASSES = ['era-garage', 'era-pc', 'era-web', 'era-mobile', 'era-cloud', 'era-ai'] as const;

function idx(era: number): number {
  return Math.min(ERA_NAMES.length - 1, Math.max(0, Math.floor(era) - 1));
}
export const eraName = (era: number): string => ERA_NAMES[idx(era)] ?? 'Garage';
export const eraClass = (era: number): string => ERA_CLASSES[idx(era)] ?? 'era-garage';
