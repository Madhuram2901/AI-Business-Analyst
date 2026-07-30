sap.ui.define([], function () {
    "use strict";

    return {
        saveDataset: async function (payload) {
            try {
                const response = await fetch("/odata/v4/catalog/Dataset", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    throw new Error("Failed to save dataset metadata");
                }
                return await response.json();

            } catch (error) {
                console.error("Save Dataset Error:", error);
                throw error;
            }
        },

        submitChatQuery: async function (sPrompt) {
            try {
                const response = await fetch("/odata/v4/ai/submitAIChatQuery", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        promptText: sPrompt
                    })
                });

                if (!response.ok) {
                    throw new Error("Network response was not ok");
                }

                const data = await response.json();
                return data.value || "I processed your request, but received an empty response.";

            } catch (error) {
                console.error("AI Service Error:", error);
                throw "Sorry, I could not connect to the backend AI service.";
            }
        }
    };
});