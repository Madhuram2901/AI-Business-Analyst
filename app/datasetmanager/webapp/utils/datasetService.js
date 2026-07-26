sap.ui.define([], function () {
    "use strict";

    return {
        // Existing function to save the CSV metadata
        saveDataset: function (payload) {
            // Using standard CAP OData V4 endpoint for the Dataset entity
            return fetch("/odata/v4/catalog/Dataset", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            }).then(response => {
                if (!response.ok) {
                    throw new Error("Failed to save dataset metadata");
                }
                return response.json();
            });
        },

        // NEW: Function to send user messages to your backend AI handler
        submitChatQuery: function (sPrompt) {
            return new Promise(function (resolve, reject) {
                // Assuming we route AI calls through a dedicated ai-service
                fetch("/odata/v4/ai/submitAIChatQuery", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        promptText: sPrompt
                    })
                })
                .then(response => {
                    if (!response.ok) {
                        throw new Error("Network response was not ok");
                    }
                    return response.json();
                })
                .then(data => {
                    // CAP OData V4 wraps action returns in a "value" property
                    resolve(data.value || "I processed your request, but received an empty response.");
                })
                .catch(error => {
                    console.error("AI Service Error:", error);
                    reject("Sorry, I could not connect to the backend AI service.");
                });
            });
        }
    };
});