sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/m/ColumnListItem",
    "sap/m/Text"
], function (Controller, MessageToast, JSONModel, ColumnListItem, Text) {
    "use strict";

    return Controller.extend("ai.businessanalyst.datasetmanager.controller.Analytics", {
        
        onInit: function () {
            // Setup an independent model for rendering search items locally
            var oResultsModel = new JSONModel({ items: [] });
            this.getView().setModel(oResultsModel, "localResults");
        },

        /**
         * Runs a text-matching search across the stringified dataset row objects
         */
        onAnalyticsSearch: function (oEvent) {
            var sQuery = oEvent.getParameter("query") || this.getView().byId("analyticsSearchField").getValue();
            sQuery = sQuery.trim().toLowerCase();

            if (!sQuery) {
                MessageToast.show("Please enter a search phrase first.");
                return;
            }

            // Pull active records out from global model state
            var oSession = this.getOwnerComponent().getModel("activeSession");
            var aTargetRows = oSession.getProperty("/cachedRowsForSearching");

            if (!aTargetRows || aTargetRows.length === 0) {
                MessageToast.show("No active dataset loaded. Please go to the Dataset Manager tab and upload a CSV.");
                return;
            }

            // Scan the fields of each row for matches
            var aMatches = [];
            aTargetRows.forEach(function (oRow, idx) {
                var sCombinedContent = JSON.stringify(oRow).toLowerCase();
                if (sCombinedContent.includes(sQuery)) {
                    aMatches.push({
                        index: idx + 1,
                        contents: JSON.stringify(oRow)
                    });
                }
            });

            // Bind the matching results to the table layout
            var oTable = this.getView().byId("analyticsResultsTable");
            var oResultsModel = new JSONModel({ items: aMatches });
            oTable.setModel(oResultsModel);

            oTable.bindItems("/items", new ColumnListItem({
                cells: [
                    new Text({ text: "{index}", class: "sapUiBoldText" }),
                    new Text({ text: "{contents}" })
                ]
            }));

            MessageToast.show("Search complete! Isolated " + aMatches.length + " matching records.");
        },

        /**
         * Clears out active pattern searches
         */
        onClearAnalyticsSearch: function () {
            var oSearchField = this.getView().byId("analyticsSearchField");
            if (oSearchField) { oSearchField.setValue(""); }

            var oTable = this.getView().byId("analyticsResultsTable");
            if (oTable.getModel()) {
                oTable.getModel().setProperty("/items", []);
            }
            MessageToast.show("Analytics query view cleared.");
        }
    });
});