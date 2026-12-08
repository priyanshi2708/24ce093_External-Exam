const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 60, checkperiod: 15 });

const DOCTORS_CACHE_KEY = 'doctors:all';

module.exports = {
  cache,
  DOCTORS_CACHE_KEY,
};
