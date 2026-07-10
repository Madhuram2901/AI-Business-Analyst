sap.ui.define([], function () {
    "use strict";

    return {

        saveDataset: async function (payload) {

            const response = await fetch("/odata/v4/catalog/Dataset", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error("Failed to save dataset.");
            }

            return response.json();
        }

    };

});