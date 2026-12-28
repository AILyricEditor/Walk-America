import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  clampDateRangeToEligibility,
  clampRangeToEligibility,
  classifyHistoryDay,
  isDateBeforeCreation,
  isDateCreationDay,
  normalizeCreatedAt,
} from '../src/features/health/stepEligibility.js';
import { calculateJourneyProgress, journeyStepRange } from '../src/features/active-routes/journeyProgress.js';
import { findCompletableJourney } from '../src/features/active-routes/journeyProgress.js';

function test(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    console.error(error);
    process.exitCode = 1;
  }
}

test('normalizeCreatedAt accepts ISO timestamp', () => {
  assert.equal(
    normalizeCreatedAt('2026-03-10T14:30:00.000Z'),
    '2026-03-10T14:30:00.000Z',
  );
});

test('normalizeCreatedAt rejects invalid values', () => {
  assert.equal(normalizeCreatedAt('not-a-date'), null);
  assert.equal(normalizeCreatedAt(null), null);
});

test('pre-creation date is ineligible', () => {
  const createdAt = '2026-03-10T14:30:00.000Z';
  // Local-date comparison depends on local timezone; use creation local date.
  const createdLocal = new Date(createdAt);
  const y = createdLocal.getFullYear();
  const m = String(createdLocal.getMonth() + 1).padStart(2, '0');
  const d = String(createdLocal.getDate()).padStart(2, '0');
  const creationDay = `${y}-${m}-${d}`;
  const prev = new Date(createdLocal.getFullYear(), createdLocal.getMonth(), createdLocal.getDate() - 1);
  const prevDay = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`;

  assert.equal(isDateBeforeCreation(prevDay, createdAt), true);
  assert.equal(isDateCreationDay(creationDay, createdAt), true);
  assert.deepEqual(classifyHistoryDay(prevDay, createdAt), {
    eligible: false,
    useExactRange: false,
  });
  assert.deepEqual(classifyHistoryDay(creationDay, createdAt), {
    eligible: true,
    useExactRange: true,
  });
});

test('clampRangeToEligibility clamps start to createdAt (exact timestamp)', () => {
  const createdAt = '2026-03-10T14:30:00.000Z';
  const clamped = clampRangeToEligibility(
    { startTime: '2026-03-10T00:00:00.000Z', endTime: '2026-03-10T23:59:59.000Z' },
    createdAt,
  );
  assert.deepEqual(clamped, {
    startTime: '2026-03-10T14:30:00.000Z',
    endTime: '2026-03-10T23:59:59.000Z',
  });
});

test('clampRangeToEligibility returns null for fully ineligible range', () => {
  const createdAt = '2026-03-10T14:30:00.000Z';
  const clamped = clampRangeToEligibility(
    { startTime: '2026-03-09T00:00:00.000Z', endTime: '2026-03-10T00:00:00.000Z' },
    createdAt,
  );
  assert.equal(clamped, null);
});

test('clampDateRangeToEligibility excludes pre-creation dates', () => {
  const createdAt = '2026-03-10T14:30:00.000Z';
  const createdLocal = new Date(createdAt);
  const y = createdLocal.getFullYear();
  const m = String(createdLocal.getMonth() + 1).padStart(2, '0');
  const d = String(createdLocal.getDate()).padStart(2, '0');
  const creationDay = `${y}-${m}-${d}`;
  const prev = new Date(createdLocal.getFullYear(), createdLocal.getMonth(), createdLocal.getDate() - 1);
  const prevDay = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`;

  const clamped = clampDateRangeToEligibility(prevDay, creationDay, createdAt);
  assert.deepEqual(clamped, { startDate: creationDay, endDate: creationDay });
});

test('journeyStepRange uses journey startedAt (not profile creation)', () => {
  const journey = { startedAt: '2026-03-12T10:00:00.000Z' };
  const range = journeyStepRange(journey, new Date('2026-03-12T11:00:00.000Z'));
  assert.equal(range.startTime, '2026-03-12T10:00:00.000Z');
  assert.equal(range.endTime, '2026-03-12T11:00:00.000Z');
});

test('calculateJourneyProgress keeps journeys independent', () => {
  const journeyA = { id: 'a', startedAt: '2026-03-12T10:00:00.000Z', route: { distanceMiles: 1 }, snapshot: { distance_meters: 1609.344 } };
  const journeyB = { id: 'b', startedAt: '2026-03-12T10:00:00.000Z', route: { distanceMiles: 2 }, snapshot: { distance_meters: 3218.688 } };

  const a = calculateJourneyProgress(journeyA, 1000, { strideLengthMeters: 0.75 });
  const b = calculateJourneyProgress(journeyB, 1000, { strideLengthMeters: 0.75 });

  assert.ok(a.distanceMeters > 0);
  assert.ok(b.distanceMeters > 0);
  assert.equal(a.distanceMeters, b.distanceMeters); // same steps
  assert.equal(a.progress, b.progress * 2); // route B is twice as long
});

test('calculateJourneyProgress does not turn missing data into zero distance when no steps', () => {
  const journey = { id: 'a', startedAt: '2026-03-12T10:00:00.000Z', route: { distanceMiles: 1 }, snapshot: { distance_meters: 1609.344 } };
  const result = calculateJourneyProgress(journey, null, { strideLengthMeters: 0.75 });
  assert.equal(result, null);
});

test('findCompletableJourney ignores simulated progress', () => {
  const journeys = [{ id: 'j1' }];
  const progressById = {
    j1: { state: 'ready', progress: 1, source: 'simulated', distanceMeters: 100 },
  };
  assert.equal(findCompletableJourney(journeys, progressById, new Set()), null);
});

test('findCompletableJourney ignores already attempted journey', () => {
  const journeys = [{ id: 'j1' }];
  const progressById = {
    j1: { state: 'ready', progress: 1, source: 'health-connect', distanceMeters: 100 },
  };
  assert.equal(findCompletableJourney(journeys, progressById, new Set(['j1'])), null);
});

test('migration 0015 enforces replacement-not-additive and stale-write guard', () => {
  const sql = fs.readFileSync('supabase/migrations/0015_active_route_progress_snapshots.sql', 'utf8');
  assert.match(sql, /create or replace function public\.sync_active_route_progress/);
  assert.match(sql, /progress_synced_at is null/);
  assert.match(sql, /p_synced_at > progress_synced_at/);
  assert.match(sql, /set progress_steps_total = p_steps_total/);
  assert.doesNotMatch(sql, /progress_steps_total \+|progress_distance_meters_total \+/);
});

test('migration 0015 limits updates to owner active route', () => {
  const sql = fs.readFileSync('supabase/migrations/0015_active_route_progress_snapshots.sql', 'utf8');
  assert.match(sql, /and user_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /and status = 'active'/);
});

if (process.exitCode && process.exitCode !== 0) {
  process.exit(process.exitCode);
}
