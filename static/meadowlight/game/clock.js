// MEADOWLIGHT — game time and the weather of the day (Tutorial Part 11.2). Season-free: every day is a fair spring-summer
// day. A game day lasts 24 real minutes by default (1 real second = 1 game minute); the owner can change it in settings.
//
//   const clock = createClock({ events, seed: 7, dayLengthMin: 24 });
//   clock.advanceReal(dtSeconds);   // from the frame loop
//   clock.hour, clock.day, clock.weather, clock.timeOfDay(), clock.isNight()
//
// Events: 'clock:tick' {minutes, day} for each stretch of game time inside one day (systems that grow things listen to
// it), 'clock:hour' {day, hour} on every whole hour, 'clock:day' {day, weather, weekday} at midnight.

import { rng, hashStr } from '../core/noise.js';

export const MIN_PER_DAY = 1440;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEATHER = {
  sunny: { id: 'sunny', name: 'Sunny', chance: 0.55, waters: false, desc: 'Clear skies and warm light.' },
  cloudy: { id: 'cloudy', name: 'Cloudy', chance: 0.28, waters: false, desc: 'Soft clouds, gentle light, calm water.' },
  rain: { id: 'rain', name: 'Light rain', chance: 0.17, waters: true, desc: 'A soft drizzle. The garden waters itself today.' },
};
// parts of the day (hours, start inclusive). Fishing windows and dialogue use these names.
export const DAY_PARTS = [
  { id: 'night', from: 0, to: 5 }, { id: 'morning', from: 5, to: 10 }, { id: 'day', from: 10, to: 17 },
  { id: 'evening', from: 17, to: 21 }, { id: 'night', from: 21, to: 24 },
];
export const partOfDay = (hour) => { for (const p of DAY_PARTS) if (hour >= p.from && hour < p.to) return p.id; return 'night'; };

// The weather of a day is a pure function of (seed, day), so it can be shown in a forecast and never changes on reload.
// Two rainy days never follow each other (a cozy rule: the sun always comes back the next day).
export function weatherOn(seed, day) {
  if (day < 1) return 'sunny';
  if (day <= 2) return 'sunny';                  // the first two days are always fair (moving-in days)
  const roll = (d) => rng(hashStr('weather:' + seed + ':' + d))();
  const pickFor = (d) => { const r = roll(d); return r < WEATHER.sunny.chance ? 'sunny' : r < WEATHER.sunny.chance + WEATHER.cloudy.chance ? 'cloudy' : 'rain'; };
  const w = pickFor(day);
  if (w === 'rain' && pickFor(day - 1) === 'rain' && day - 1 > 2) return 'cloudy';
  return w;
}

export function createClock({ events = null, seed = 1, dayLengthMin = 24, day = 1, minute = 8 * 60 } = {}) {
  const tickMsg = { minutes: 0, day: 1 };               // reused every frame: listeners must not keep it
  const c = {
    seed, dayLengthMin, day, minute, paused: false, timeScale: 1,
    get total() { return (this.day - 1) * MIN_PER_DAY + this.minute; },
    get hour() { return this.minute / 60; },
    get weather() { return weatherOn(this.seed, this.day); },
    get weekday() { return (this.day - 1) % 7; },
    get weekdayName() { return WEEKDAYS[this.weekday]; },
    timeOfDay() { return partOfDay(this.hour); },
    isNight() { const h = this.hour; return h < 5.5 || h >= 20.5; },
    forecast(days = 3) { const out = []; for (let d = this.day; d < this.day + days; d++) out.push({ day: d, weather: weatherOn(this.seed, d) }); return out; },
    // game minutes per real second
    get rate() { return MIN_PER_DAY / (Math.max(1, this.dayLengthMin) * 60); },
    setDayLength(min) { this.dayLengthMin = Math.max(4, Math.min(120, +min || 24)); },
    advanceReal(dtSec) {
      if (this.paused || !(dtSec > 0)) return 0;
      const m = Math.min(dtSec, 1) * this.rate * this.timeScale;      // a long frame (tab hidden) never skips hours
      this.advance(m); return m;
    },
    advance(gameMinutes) {
      let left = Math.max(0, +gameMinutes || 0);
      while (left > 1e-9) {
        const room = MIN_PER_DAY - this.minute, step = Math.min(left, room);
        const h0 = Math.floor(this.minute / 60);
        this.minute += step; left -= step;
        if (events && step > 0) {
          if (events.busy) events.emit('clock:tick', { minutes: step, day: this.day });     // queued: needs its own object
          else { tickMsg.minutes = step; tickMsg.day = this.day; events.emit('clock:tick', tickMsg); }
        }
        const h1 = Math.floor(Math.min(this.minute, MIN_PER_DAY - 1e-6) / 60);
        if (events) for (let h = h0 + 1; h <= h1; h++) events.emit('clock:hour', { day: this.day, hour: h });
        if (this.minute >= MIN_PER_DAY - 1e-9) {
          this.minute = 0; this.day += 1;
          if (events) events.emit('clock:day', { day: this.day, weather: this.weather, weekday: this.weekday });
        }
      }
    },
    // sleep: to `hour` (default 6:00) of the next morning (or today, if it is before that hour)
    sleepUntil(hour = 6) {
      const target = hour * 60;
      const mins = this.minute < target - 30 && this.minute < 5 * 60 ? target - this.minute : MIN_PER_DAY - this.minute + target;
      this.advance(mins); return mins;
    },
    format() {
      const h = Math.floor(this.hour), m = Math.floor(this.minute % 60);
      return `${WEEKDAYS[this.weekday].slice(0, 3)} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    },
    serialize() { return { day: this.day, minute: Math.round(this.minute * 100) / 100, seed: this.seed, dayLengthMin: this.dayLengthMin }; },
    restore(s) {
      if (!s || typeof s !== 'object') return;
      if (Number.isFinite(s.day) && s.day >= 1) this.day = Math.floor(s.day);
      if (Number.isFinite(s.minute)) this.minute = Math.max(0, Math.min(MIN_PER_DAY - 0.01, s.minute));
      if (Number.isFinite(s.seed)) this.seed = s.seed;
      if (Number.isFinite(s.dayLengthMin)) this.setDayLength(s.dayLengthMin);
    },
  };
  return c;
}
