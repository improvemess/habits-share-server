import type { HabitEntryState, HabitType } from '@improvemess/lib-habits-share';

/** One entry in a token's embedded `credentials.habitsShare.shares`. */
export type ShareConfig = {
  shareId: string;
  label: string;
  serverBaseUrl: string;
  readerToken: string;
  key: string;
};

type ShareListStatus = 'active' | 'inactive' | 'ended' | 'error';

export type HabitListItem = {
  shareId: string;
  label: string;
  status: ShareListStatus;
  name: string | undefined;
  type: HabitType | undefined;
  color: number | undefined;
  unit: string | undefined;
  historyStart: string | undefined;
  currentStatus: HabitEntryState | 'NONE';
  lastCheckInDate: string | undefined;
  currentStreakDays: number;
  completionRateLast30Days: number;
  error: string | undefined;
};

export type HabitEntryItem = {
  date: string;
  state: HabitEntryState;
  value: number | undefined;
};

export type HabitEntriesResult = {
  shareId: string;
  label: string;
  status: ShareListStatus;
  revision: number;
  entries: HabitEntryItem[];
  currentStatus: HabitEntryState | 'NONE';
  lastCheckInDate: string | undefined;
  currentStreakDays: number;
  completionRateLast30Days: number;
};
