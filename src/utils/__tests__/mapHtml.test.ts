import { mapHtml } from '@/utils/mapHtml';

const HOSPITAL = { latitude: 30.05, longitude: 31.33 };

describe('mapHtml', () => {
  test('puts the hospital name in the pin popup', () => {
    expect(mapHtml(HOSPITAL, null, 'Kasr Al Ainy')).toContain('bindPopup("Kasr Al Ainy")');
  });

  test('escapes a hospital name that contains markup', () => {
    const html = mapHtml(HOSPITAL, null, '</script><img src=x onerror=alert(1)>');
    expect(html).not.toContain('<img');
    expect(html.match(/<\/script>/g)).toHaveLength(2);
  });
});
