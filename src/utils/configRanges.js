// src/utils/configRanges.js
// Smallest and largest values the settings accept (decision log version 31, 13 Dec 2026).
// These limit settings only, not sensor readings. The database rules, the firmware and
// the paper use the same numbers; change them everywhere together.

export const MOISTURE_RANGE    = { min: 20,  max: 90 }   // smEmergency, smNormal, smStop (%)
export const VPD_RANGE         = { min: 0.1, max: 3.0 }  // vpdGate (kPa)
export const MIST_TEMP_RANGE   = { min: 30,  max: 40 }   // config/misting.tempOn (°C)
export const MIST_HUM_RANGE    = { min: 30,  max: 75 }   // config/misting.humidityOn (%)
export const RUN_SECONDS_RANGE  = { min: 10, max: 30 }  // every pump run, automatic or manual (30 s cap); manual runs and the fertilizer schedule use it
export const FERT_SECONDS_RANGE = RUN_SECONDS_RANGE      // config/fert_schedule.durationSec
export const RESERVOIR_LOW_RANGE = { min: 5, max: 95 }   // config/reservoir_low (%)

/** True when v is a finite number inside the range. */
export const inRange = (v, r) =>
  typeof v === 'number' && Number.isFinite(v) && v >= r.min && v <= r.max