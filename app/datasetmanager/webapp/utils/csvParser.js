sap.ui.define([], function () {
    "use strict";

    return {

        parse(csvText) {

            const rows = csvText
                .trim()
                .split(/\r?\n/)
                .map(row => row.split(","));

            return {
                headers: rows[0],
                rows: rows.slice(1)
            };

        }

    };

});