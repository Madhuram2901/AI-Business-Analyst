const aiHandler = require('../handlers/aiHandler');

module.exports = function (srv) {
    // Delegate all logic to the dedicated handler file
    aiHandler(srv);
};