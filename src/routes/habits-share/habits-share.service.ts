import {
  HabitSummaryService,
  ShareReaderService,
  type ShareCredentials,
} from '@improvemess/lib-habits-share';
import type { ShareConfig, HabitEntriesResult, HabitListItem } from './habits-share.types.js';

function toCredentials(share: ShareConfig): ShareCredentials {
  return {
    shareId: share.shareId,
    serverBaseUrl: share.serverBaseUrl,
    readerToken: share.readerToken,
    key: Buffer.from(share.key, 'base64url'),
  };
}

function findShare(shares: ShareConfig[], shareIdOrLabel: string): ShareConfig | undefined {
  return shares.find((share) => share.shareId === shareIdOrLabel || share.label === shareIdOrLabel);
}

/**
 * Wraps `@improvemess/lib-habits-share` for this server: resolves a share's
 * current, decrypted state against its own uhabits-server and derives a
 * compact summary. Holds no state of its own — share credentials come from
 * the caller's token on every call (see `src/credentials.ts`).
 */
export class HabitsShareService {
  public static createInstance(
    reader: ShareReaderService = ShareReaderService.createInstance(),
    summarizer: HabitSummaryService = HabitSummaryService.createInstance(),
  ): HabitsShareService {
    return new HabitsShareService(reader, summarizer);
  }

  constructor(
    private readonly reader: ShareReaderService,
    private readonly summarizer: HabitSummaryService,
  ) {}

  public async listShares(shares: ShareConfig[]): Promise<HabitListItem[]> {
    return Promise.all(shares.map((share) => this.describeShare(share)));
  }

  public async getEntries(
    shares: ShareConfig[],
    shareIdOrLabel: string,
    since?: number,
  ): Promise<HabitEntriesResult | undefined> {
    const share = findShare(shares, shareIdOrLabel);
    if (share === undefined) return undefined;

    const shared = await this.reader.readShareOrFail(toCredentials(share), since);
    const summary = this.summarizer.summarize(shared.entries);

    return {
      shareId: share.shareId,
      label: share.label,
      status: shared.status,
      revision: shared.revision,
      entries: shared.entries.map((entry) => ({
        date: entry.date,
        state: entry.state,
        value: entry.value,
      })),
      currentStatus: summary.currentStatus,
      lastCheckInDate: summary.lastCheckInDate,
      currentStreakDays: summary.currentStreakDays,
      completionRateLast30Days: summary.completionRateLast30Days,
    };
  }

  private async describeShare(share: ShareConfig): Promise<HabitListItem> {
    try {
      const shared = await this.reader.readShareOrFail(toCredentials(share));
      const summary = this.summarizer.summarize(shared.entries);
      return {
        shareId: share.shareId,
        label: share.label,
        status: shared.status,
        name: shared.metadata?.name,
        type: shared.metadata?.type,
        color: shared.metadata?.color,
        unit: shared.metadata?.unit,
        historyStart: shared.metadata?.historyStart,
        currentStatus: summary.currentStatus,
        lastCheckInDate: summary.lastCheckInDate,
        currentStreakDays: summary.currentStreakDays,
        completionRateLast30Days: summary.completionRateLast30Days,
        error: undefined,
      };
    } catch (err) {
      return {
        shareId: share.shareId,
        label: share.label,
        status: 'error',
        name: undefined,
        type: undefined,
        color: undefined,
        unit: undefined,
        historyStart: undefined,
        currentStatus: 'NONE',
        lastCheckInDate: undefined,
        currentStreakDays: 0,
        completionRateLast30Days: 0,
        error: err instanceof Error ? err.message : 'Unknown error',
      };
    }
  }
}
