/** Every place you can rob. A shift in `tuning.ts` names one of these. */
import { HARBOUR } from './harbour.js';
import { MUSEUM } from './museum.js';
import { PRISON } from './prison.js';
import { STREET } from './street.js';

import type { Location, LocationId } from '../layout.js';

export const LOCATIONS: Record<LocationId, Location> = { prison: PRISON, street: STREET, harbour: HARBOUR, museum: MUSEUM };
