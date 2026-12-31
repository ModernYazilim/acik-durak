
import { exportBackup, importBackup } from '@/lib/store';

describe('yedekleme', () => {
  it('Açık Durak yedeği olmayan metni reddeder', () => {
    expect(importBackup('merhaba').ok).toBe(false);
    expect(importBackup('{"app":"baska","favorites":[]}').ok).toBe(false);
  });

  it('yedeği içe alır, favorileri tekrar etmeden birleştirir ve geri dışa verir', () => {
    const fav = { kind: 'stop', code: '123', name: 'Kadıköy', city: 'istanbul' };
    const text = `Yedeğim: ${JSON.stringify({ app: 'acik-durak', v: 2, city: 'izmir', favorites: [fav, { kind: 'stop' }] })} son`;
    expect(importBackup(text)).toEqual({ ok: true, favorites: 1 });
    expect(importBackup(text)).toEqual({ ok: true, favorites: 1 });
    const back = JSON.parse(exportBackup());
    expect(back.app).toBe('acik-durak');
    expect(back.city).toBe('izmir');
    expect(back.favorites.filter((f: { code: string }) => f.code === '123')).toHaveLength(1);
  });
});
