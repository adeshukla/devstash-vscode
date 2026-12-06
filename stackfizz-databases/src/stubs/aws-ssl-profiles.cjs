// Replaces aws-ssl-profiles (177 KB of Amazon RDS certificates) in dist/mysql.js: we only connect to 127.0.0.1.
/* global module */
"use strict";
module.exports = { ca: [] };
