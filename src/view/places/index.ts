/** The look of every place, by name. */
import { HARBOUR_LOOK } from './harbour.js';
import { MUSEUM_LOOK } from './museum.js';
import { PRISON_LOOK } from './prison.js';
import { STREET_LOOK } from './street.js';

import type { LocationId } from '../../core/layout.js';
import type { PlaceLook } from '../kit.js';

export const LOOKS: Record<LocationId, PlaceLook> = { prison: PRISON_LOOK, street: STREET_LOOK, harbour: HARBOUR_LOOK, museum: MUSEUM_LOOK };
