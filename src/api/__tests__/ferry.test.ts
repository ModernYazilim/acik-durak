import { locatePiers } from '@/api/ferry';
import { PIERS } from '@/api/ferry-piers';

describe('locatePiers', () => {
  it('tablodaki iskele adlarını büyük küçük harf ve Türkçe harf farkına bakmadan eşler', () => {
    const out = locatePiers(['Kadıköy', 'KARAKÖY', 'Eminönü'], PIERS);
    expect(out.map((p) => p.name)).toEqual(['Kadıköy', 'KARAKÖY', 'Eminönü']);
    out.forEach((p) => expect(p.lat).toBeGreaterThan(40));
  });

  it('bulunamayan iskeleyi atlar, art arda gelen aynı iskeleyi tekrar etmez', () => {
    const out = locatePiers(['Yok İskelesi', 'Beşiktaş', 'Beşiktaş', 'Kabataş'], PIERS);
    expect(out.map((p) => p.name)).toEqual(['Beşiktaş', 'Kabataş']);
  });
});
