import { decodeEntities, divBlocks, hiddenInput, stripTags, toAscii, trLower, trUpper } from '@/lib/html';

describe('decodeEntities', () => {
  it('adlı, onluk ve onaltılık varlıkları çözer', () => {
    expect(decodeEntities('Kadık&ouml;y &amp; &#252;sk&#xFC;dar')).toBe('Kadıköy & üsküdar');
  });

  it('bilinmeyen varlığa dokunmaz', () => {
    expect(decodeEntities('a &foo; b')).toBe('a &foo; b');
  });
});

describe('stripTags', () => {
  it('etiketleri atar, br satır sonu olur, boşlukları sadeleştirir', () => {
    expect(stripTags('<p>Sefer   <b>iptal</b><br/>  edildi </p>')).toBe('Sefer iptal\nedildi');
  });
});

describe('divBlocks', () => {
  it('iç içe div sayarak bloğun tamamını döndürür', () => {
    const html = '<div class="card a"><div>iç</div>bir</div><div class="card">iki</div><div class="other">x</div>';
    expect(divBlocks(html, 'card')).toEqual(['<div>iç</div>bir', 'iki']);
  });
});

describe('hiddenInput', () => {
  it('value ve id sırası farklı olsa da değeri bulur', () => {
    expect(hiddenInput('<input type="hidden" value="a&amp;b" id="tok">', 'tok')).toBe('a&b');
    expect(hiddenInput('<input id="tok" type="hidden" value="x">', 'tok')).toBe('x');
    expect(hiddenInput('<input id="baska" value="x">', 'tok')).toBeUndefined();
  });
});

describe('Türkçe harf yardımcıları', () => {
  it('toAscii Türkçe harfleri sadeleştirir', () => {
    expect(toAscii('Çağlayan İŞÖĞÜ ışık')).toBe('Caglayan ISOGU isik');
  });

  it('trLower ve trUpper I/ı ve İ/i farkını korur', () => {
    expect(trLower('IŞIK İSTİNYE')).toBe('ışık istinye');
    expect(trUpper('ışık istinye')).toBe('IŞIK İSTİNYE');
  });
});
