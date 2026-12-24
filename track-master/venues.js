// Sixteen places to run. Colours are flat on purpose: think screen-printed sports poster, not neon.
const VENUES = {
  sunday:  { track: '#c8402a', line: '#fff7ea', grass: ['#4c9a45', '#418a3d'], sky: ['#6fbfe3', '#d8efe6'], crowd: ['#ffffff', '#ffd02b', '#1e2a6b', '#e2513a'], dusk: [0, .25],  back: 'poplars' },
  harbour: { track: '#2466ad', line: '#ffffff', grass: ['#79ab4c', '#6b9c42'], sky: ['#f5bd4a', '#fbe8b4'], crowd: ['#ffffff', '#e2513a', '#173a6e', '#f7b733'], dusk: [0, .3],   back: 'cranes' },
  cinder:  { track: '#47424a', line: '#f1ece2', grass: ['#c0943a', '#b28731'], sky: ['#a9b9c4', '#e6e4da'], crowd: ['#8d2f2c', '#ece5d5', '#31506b', '#d99a2b'], dusk: [0, .2],   back: 'chimneys' },
  orchard: { track: '#7b4aa3', line: '#fff4f8', grass: ['#2f9279', '#28836c'], sky: ['#f39bb1', '#fde3dc'], crowd: ['#ffffff', '#ffd02b', '#5b2c86', '#2fb5a0'], dusk: [0, .3],   back: 'hills' },
  desert:  { track: '#1f7f63', line: '#fff6df', grass: ['#e3bd6d', '#d9b05e'], sky: ['#27a7bd', '#c9ecdf'], crowd: ['#fff6df', '#e65b34', '#14526b', '#f4a72c'], dusk: [0, .35],  back: 'mesas' },
  dusk:    { track: '#932f49', line: '#ffeeda', grass: ['#2f6470', '#285863'], sky: ['#e8553b', '#fbc765'], crowd: ['#ffeeda', '#f6a52f', '#4a2352', '#2f8f9d'], dusk: [.05, .6], back: 'city' },
  night:   { track: '#b93a2c', line: '#ffffff', grass: ['#23744b', '#1d6641'], sky: ['#15215c', '#3f56a8'], crowd: ['#ffffff', '#ffd02b', '#233a86', '#e2513a'], dusk: [.1, .1],  back: 'floodlights' },
  moon:    { track: '#5b4bc4', line: '#ffffff', grass: ['#b7b5c8', '#a9a7bd'], sky: ['#0c0f2e', '#2a3170'], crowd: ['#ffffff', '#ffd02b', '#2b2a63', '#ff7a4d'], dusk: [0, 0],    back: 'moon' },
  pier:    { track: '#e2582c', line: '#fff8e6', grass: ['#f0d08c', '#e8c57c'], sky: ['#45b8c0', '#fdf0cf'], crowd: ['#fff8e6', '#ffd02b', '#1b4f72', '#e2446e'], dusk: [0, .35],  back: 'pier' },
  reef:    { track: '#1c4f86', line: '#f2fbff', grass: ['#e9d7a4', '#dfcb94'], sky: ['#0f86b5', '#8fdcdc'], crowd: ['#ffffff', '#ffd02b', '#144a78', '#ff7d5c'], dusk: [0, .15],  back: 'reef' },
  volcano: { track: '#34405e', line: '#fff6e0', grass: ['#3fa35c', '#379552'], sky: ['#ff9a5a', '#ffe3ab'], crowd: ['#fff6e0', '#ffc22e', '#1f3a4d', '#f0523a'], dusk: [0, .45],  back: 'volcano' },
  alpine:  { track: '#d24b2b', line: '#ffffff', grass: ['#eef3f5', '#dfe8ed'], sky: ['#7fa6cf', '#e9f0f4'], crowd: ['#c43a31', '#f2b632', '#264a7a', '#ffffff'], dusk: [0, .45],  back: 'alps', snow: true },
  village: { track: '#a8323e', line: '#ffffff', grass: ['#f1f5f8', '#e2eaf0'], sky: ['#26406f', '#8fb3d6'], crowd: ['#c43a31', '#ffd02b', '#1f3a63', '#ffffff'], dusk: [.05, .3],  back: 'village', snow: true },
  rink:    { track: '#8a3fa8', line: '#ffffff', grass: ['#2b2456', '#322a63'], sky: ['#21184a', '#6a3a94'], crowd: ['#ffffff', '#ffd02b', '#2b1c5c', '#ff7a4d'], dusk: [0, .12],  back: 'rink' },
  parade:  { track: '#3b5fa8', line: '#fff7ea', grass: ['#8fb65a', '#82a94f'], sky: ['#79c3e0', '#f7efd8'], crowd: ['#fff7ea', '#ffd02b', '#1c3768', '#d8452f'], dusk: [0, .25],  back: 'parade' },
  camp:    { track: '#a8552d', line: '#fff3cf', grass: ['#3d7a55', '#366e4c'], sky: ['#1f2f5c', '#d98a6a'], crowd: ['#fff3cf', '#f0b93a', '#1d3b52', '#e2583a'], dusk: [.05, .4],  back: 'camp' },
};
