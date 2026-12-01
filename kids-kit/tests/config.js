'use strict';
const SILK = 'Mozilla/5.0 (Linux; Android 11; KFTRWI) AppleWebKit/537.36 (KHTML, like Gecko) Silk/120.1.1 like Chrome/120.0.6099.230 Safari/537.36';
const TABLET = [[1280, 800], [800, 1280]];
const ALL = [
  [1024, 552], [1024, 600], [1280, 800], [600, 1024], [800, 1280],
  [360, 740], [740, 360], [390, 844], [844, 390], [430, 932], [932, 430]
];
const SMOKE = [[1280, 800], [800, 1280]];
const DEEP = [[1024, 552], [800, 1280], [390, 844]]; // expensive solves in full mode
module.exports = { SILK, TABLET, ALL, SMOKE, DEEP };
