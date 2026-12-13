'use strict';

// Avoid maintaining a separate copy of each site's adapter URL in every
// fixture. The release checks independently verify the files and Launch pins.
const {sourceSHA256} = require('../adobe/release-manifest.json');
function scriptURL(file) {
  return '/' + file + '?v=' + sourceSHA256[file].slice(0,12);
}
module.exports = {
  measurement: scriptURL('js/measurement.js'),
  webSDK: scriptURL('js/web-sdk-lab.js')
};
