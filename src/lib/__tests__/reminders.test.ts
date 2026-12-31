import { timeToday } from '@/lib/reminders';

describe('timeToday', () => {
  afterEach(() => jest.useRealTimers());

  it('henüz gelmemiş saati bugüne kurar', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 31, 8, 0));
    const d = timeToday('08:45');
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([31, 8, 45]);
  });

  it('iki saatten kısa süre önce geçmiş saati bugünde bırakır', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 31, 9, 0));
    expect(timeToday('08:00').getDate()).toBe(31);
  });

  it('çok önce geçmiş saati yarına kaydırır', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 31, 23, 30));
    const d = timeToday('06:10');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2027, 0, 1, 6]);
  });
});
