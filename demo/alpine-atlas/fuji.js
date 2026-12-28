export const region = {
  subtitle: '日本 · 富士五湖', data: './data/fuji/',
  credit: '<a href="https://service.gsi.go.jp/kiban/app/">出典：国土地理院（加工）</a>',
  desktop: [35.436, 138.735], portrait: [35.436, 138.735],
  width: 2250, portraitWidth: 2280, height: 1390,
};

// Simplified OpenStreetMap road geometry. Each leg begins at a selectable
// stop, and the final element contains only the destination. Not a routing API.
const response = await fetch(`${region.data}itinerary.json`);
if (!response.ok) throw new Error(`Itinerary: ${response.status}`);
const legs = await response.json();
export const route = legs.flatMap(leg => leg.path);
export const stops = legs.map(({ name, path }) => ({ point: path[0], name }));

// The small lakes use a nearby shore label when their names cannot fit
// between the route and the water. Leave the volcanic crater unobstructed.
export const names = [
  ['富士山', [35.36284, 138.73076], 'summit', 3776],
  ['本栖湖', [35.464305, 138.585513], 'lake', 0, 0],
  ['山中湖', [35.418774, 138.876773], 'lake', 0, 0],
  ['河口湖', [35.513051, 138.744823], 'lake', 0, 0],
  ['西湖', [35.49926, 138.679588], 'lake', 0, 0],
  ['精进湖', [35.488786, 138.606628], 'lake', 0, 0],
  ['富士吉田', stops[4].point, 'stop-name'], ['忍野', stops[5].point, 'stop-name'],
  ['鸣泽村', [35.48122, 138.70649], 'town'], ['西桂町', [35.52425, 138.84732], 'town'],
  ['大室山', [35.44083, 138.65362], 'peak', 1468], ['石割山', [35.4505, 138.90137], 'peak', 1413],
  ['毛无山', [35.41581, 138.54386], 'peak', 1964], ['黑岳', [35.55204, 138.74943], 'peak', 1793],
  ['甲府市', [35.66525, 138.57105], 'city'], ['富士宫市', [35.22213, 138.62148], 'city'],
  ['都留市', [35.55162, 138.90549], 'city'], ['越前岳', [35.2381, 138.794], 'peak', 1504],
  ['笛吹市', [35.64729, 138.63967], 'town'], ['御殿场市', [35.30875, 138.93491], 'city'],
  ['富士市', [35.16185, 138.67639], 'city'], ['山梨市', [35.69284, 138.68714], 'town'],
  ['大月市', [35.61288, 138.94291], 'town'], ['宝永山', [35.34294, 138.75209], 'peak', 2693],
  ['小富士', [35.37351, 138.77917], 'peak', 1906], ['杓子山', [35.4852, 138.8662], 'peak', 1598],
  ['王岳', [35.51316, 138.64456], 'peak', 1623], ['三峠山', [35.54937, 138.80917], 'peak', 1785],
  ['浅黄塚', [35.30774, 138.75874], 'peak', 1577], ['十二岳', [35.51965, 138.69138], 'peak', 1683],
  ['龙岳', [35.44663, 138.58367], 'peak', 1485], ['御正体山', [35.4869, 138.93169], 'peak', 1682],
  ['大栃山', [35.5809, 138.6999], 'peak', 1415], ['三方分山', [35.50484, 138.60253], 'peak', 1422],
  ['节刀岳', [35.52847, 138.68347], 'peak', 1736], ['二塚', [35.33473, 138.77237], 'peak', 1929],
];
