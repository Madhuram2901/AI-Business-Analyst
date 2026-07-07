const cds = require("@sap/cds");
const multer = require("multer");

const upload = multer({ storage: multer.memoryStorage() });

module.exports = cds.service.impl(function () {

    this.on("uploadDataset", async (req) => {
        return {
            success: true,
            message: "Upload endpoint is ready."
        };
    });

});