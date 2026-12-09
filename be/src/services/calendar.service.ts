import { env } from '@/config/env.config';
import { getLogger } from '@/utils/logger';
import axios from 'axios';

export type CalendarDayStatus = 'WORKING_DAY' | 'WEEKEND' | 'HOLIDAY';

export interface CalendarDay {
  date: string;
  status: CalendarDayStatus;
  title: string | null;
}

interface YearCacheEntry {
  data: Record<string, string>;
  expiresAt: number;
}

const HOLIDAY_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam

class CalendarService {
  private readonly yearCache = new Map<number, YearCacheEntry>();
  private readonly inFlightYear = new Map<number, Promise<Record<string, string>>>();

  /** Bersihkan seluruh cache kalender (dipakai pada unit test / refresh manual). */
  public clearCache(): void {
    this.yearCache.clear();
    this.inFlightYear.clear();
  }

  /**
   * Memanggil Google Calendar API untuk satu rentang tanggal.
   * Dipisah agar dapat di-cache per tahun & di-deduplikasi via singleflight.
   */
  private async fetchHolidaysFromGoogle(
    timeMin: Date,
    timeMax: Date,
  ): Promise<Record<string, string>> {
    const url =
      'https://www.googleapis.com/calendar/v3/calendars/id.indonesian%23holiday%40group.v.calendar.google.com/events';
    const response = await axios.get(url, {
      params: {
        key: env.GOOGLE_CALENDER_API,
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
      },
      timeout: 8000,
    });

    const items = response.data?.items || [];
    const holidayMap: Record<string, string> = {};

    for (const item of items) {
      if (item.start?.date) {
        holidayMap[item.start.date] = item.summary || 'Holiday';
      }
    }

    return holidayMap;
  }

  /**
   * Mengambil daftar hari libur Indonesia untuk satu tahun kalender dengan:
   * 1. In-memory TTL cache 24 jam per tahun
   * 2. Singleflight deduplication — 100 request paralel di jam absensi hanya memicu 1 HTTP call
   * 3. Stale-while-error fallback bila Google API sedang lambat/error
   */
  private async getHolidaysForYear(year: number): Promise<Record<string, string>> {
    const now = Date.now();
    const cached = this.yearCache.get(year);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }

    const inFlight = this.inFlightYear.get(year);
    if (inFlight) {
      return inFlight;
    }

    const promise = (async () => {
      try {
        const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
        const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
        const data = await this.fetchHolidaysFromGoogle(start, end);
        this.yearCache.set(year, {
          data,
          expiresAt: Date.now() + HOLIDAY_CACHE_TTL_MS,
        });
        return data;
      } catch (error) {
        getLogger().warn(
          { err: error, year },
          '[CalendarService] Failed to fetch Google Calendar holidays; using stale/empty fallback',
        );
        return cached?.data ?? {};
      } finally {
        this.inFlightYear.delete(year);
      }
    })();

    this.inFlightYear.set(year, promise);
    return promise;
  }

  /**
   * Fetches Indonesian holidays from Google Calendar API (cached per year).
   * Returns a dictionary mapping from "YYYY-MM-DD" to the holiday summary.
   */
  public async getHolidays(timeMin: Date, timeMax: Date): Promise<Record<string, string>> {
    const startYear = timeMin.getUTCFullYear();
    const endYear = timeMax.getUTCFullYear();
    const years: number[] = [];
    for (let y = startYear; y <= endYear; y++) {
      years.push(y);
    }

    const yearMaps = await Promise.all(years.map((y) => this.getHolidaysForYear(y)));
    const minStr = timeMin.toISOString().slice(0, 10);
    const maxStr = timeMax.toISOString().slice(0, 10);

    const merged: Record<string, string> = {};
    for (const yearMap of yearMaps) {
      for (const [dateKey, summary] of Object.entries(yearMap)) {
        if (dateKey >= minStr && dateKey <= maxStr) {
          merged[dateKey] = summary;
        }
      }
    }

    return merged;
  }

  /**
   * Retrieves calendar days along with their status (WORKING_DAY, WEEKEND, HOLIDAY)
   * for a given date range.
   */
  public async getCalendarDays(startDate: Date, endDate: Date): Promise<CalendarDay[]> {
    const holidays = await this.getHolidays(startDate, endDate);
    const days: CalendarDay[] = [];

    // Clone and normalize dates to UTC midnight to avoid timezone shifts
    const current = new Date(startDate.getTime());
    current.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate.getTime());
    end.setUTCHours(0, 0, 0, 0);

    while (current <= end) {
      const dateStr = current.toISOString().slice(0, 10);
      const dayOfWeek = current.getUTCDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const holidayTitle = holidays[dateStr];

      let status: CalendarDayStatus = 'WORKING_DAY';
      let title: string | null = null;

      if (holidayTitle) {
        status = 'HOLIDAY';
        title = holidayTitle;
      } else if (isWeekend) {
        status = 'WEEKEND';
        title = dayOfWeek === 0 ? 'Minggu' : 'Sabtu';
      }

      days.push({
        date: dateStr,
        status,
        title,
      });

      current.setUTCDate(current.getUTCDate() + 1);
    }

    return days;
  }

  /**
   * Evaluates a single date string (YYYY-MM-DD) status.
   * Short-circuits weekends before querying cached yearly holiday data.
   */
  public async getDayStatus(dateStr: string): Promise<CalendarDay> {
    const d = new Date(`${dateStr}T00:00:00.000Z`);
    const dayOfWeek = d.getUTCDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    if (isWeekend) {
      return {
        date: dateStr,
        status: 'WEEKEND',
        title: dayOfWeek === 0 ? 'Minggu' : 'Sabtu',
      };
    }

    const holidays = await this.getHolidaysForYear(d.getUTCFullYear());
    const holidayTitle = holidays[dateStr];

    if (holidayTitle) {
      return { date: dateStr, status: 'HOLIDAY', title: holidayTitle };
    }

    return { date: dateStr, status: 'WORKING_DAY', title: null };
  }
}

export default new CalendarService();
