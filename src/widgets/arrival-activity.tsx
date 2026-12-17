// Live Activity sadece iOS'ta var. Diğer platformlarda start çağrısı hiçbir şey yapmaz.
import type { ArrivalActivityProps } from './types';

type Instance = { update: (p: ArrivalActivityProps) => Promise<void>; end: (...a: unknown[]) => Promise<void> };
const ArrivalActivity = {
  start: (_p: ArrivalActivityProps, _url?: string): Instance | null => null,
  getInstances: (): Instance[] => [],
};
export default ArrivalActivity;
