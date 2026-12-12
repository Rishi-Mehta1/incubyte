import type { SearchEventsQuery } from '../api/types';
import type { EventCategory } from '../types/domain';

export const EVENT_CATEGORIES: { value: EventCategory; label: string }[] = [
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
  { value: 'other', label: 'Other' },
];

export interface EventFiltersState {
  name: string;
  venue: string;
  category: EventCategory | '';
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
  includePast: boolean;
}

const VALID_CATEGORY_SET = new Set<string>(EVENT_CATEGORIES.map((c) => c.value));
const DATE_YYYY_MM_DD = /^\d{4}-\d{2}-\d{2}$/;

export function parseFiltersFromSearchParams(params: URLSearchParams): EventFiltersState {
  const rawCategory = (params.get('category') ?? '').trim().toLowerCase();
  const category = VALID_CATEGORY_SET.has(rawCategory) ? (rawCategory as EventCategory) : '';

  const rawFrom = params.get('from') ?? '';
  const rawTo = params.get('to') ?? '';

  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category,
    from: DATE_YYYY_MM_DD.test(rawFrom) ? rawFrom : '',
    to: DATE_YYYY_MM_DD.test(rawTo) ? rawTo : '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
    includePast: params.get('includePast') === 'true',
  };
}

export function filtersToSearchParams(filters: EventFiltersState): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.name.trim()) params.set('name', filters.name);
  if (filters.venue.trim()) params.set('venue', filters.venue);
  if (filters.category) params.set('category', filters.category);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.minPrice.trim()) params.set('minPrice', filters.minPrice.trim());
  if (filters.maxPrice.trim()) params.set('maxPrice', filters.maxPrice.trim());
  if (filters.includePast) params.set('includePast', 'true');
  return params;
}

export function hasSearchFilters(filters: EventFiltersState): boolean {
  return Boolean(
    filters.name.trim() ||
    filters.venue.trim() ||
    filters.category ||
    filters.from ||
    filters.to ||
    filters.minPrice.trim() ||
    filters.maxPrice.trim(),
  );
}

export function dollarsStringToCents(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return Number.NaN;
  return Math.round(num * 100);
}

export function localDateToUtcIso(dateStr: string, bound: 'start' | 'end'): string | undefined {
  if (!DATE_YYYY_MM_DD.test(dateStr)) return undefined;
  const parts = dateStr.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) return undefined;

  const date =
    bound === 'start'
      ? new Date(year, month - 1, day, 0, 0, 0, 0)
      : new Date(year, month - 1, day, 23, 59, 59, 999);

  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function validateFilterBounds(filters: EventFiltersState): string | null {
  const minCents = dollarsStringToCents(filters.minPrice);
  const maxCents = dollarsStringToCents(filters.maxPrice);

  if (minCents !== undefined && Number.isNaN(minCents)) {
    return 'Minimum price must be a non-negative dollar amount.';
  }
  if (maxCents !== undefined && Number.isNaN(maxCents)) {
    return 'Maximum price must be a non-negative dollar amount.';
  }
  if (minCents !== undefined && maxCents !== undefined && minCents > maxCents) {
    return 'Minimum price cannot exceed maximum price.';
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    return 'Start date cannot be after end date.';
  }
  return null;
}

export function buildSearchQuery(filters: EventFiltersState): SearchEventsQuery {
  return {
    name: filters.name.trim() || undefined,
    venue: filters.venue.trim() || undefined,
    category: filters.category || undefined,
    from: filters.from ? localDateToUtcIso(filters.from, 'start') : undefined,
    to: filters.to ? localDateToUtcIso(filters.to, 'end') : undefined,
    minPrice: dollarsStringToCents(filters.minPrice),
    maxPrice: dollarsStringToCents(filters.maxPrice),
    includePast: filters.includePast || undefined,
  };
}

export const EMPTY_FILTERS: EventFiltersState = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
  includePast: false,
};
