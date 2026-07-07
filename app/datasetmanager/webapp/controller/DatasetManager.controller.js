sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel"
], function (Controller, MessageToast, JSONModel) {
    "use strict";

    return Controller.extend("ai.businessanalyst.datasetmanager.controller.DatasetManager", {

        onInit: function () {
            this._selectedFile = null;
        },

        onFileSelected: function (oEvent) {
            const files = oEvent.getParameter("files");

            if (!files || files.length === 0) {
                return;
            }

            this._selectedFile = files[0];

            MessageToast.show("Selected: " + this._selectedFile.name);
        },

        onUploadPress: function () {

            if (!this._selectedFile) {
                MessageToast.show("Please choose a CSV file.");
                return;
            }

            const reader = new FileReader();

            reader.onload = (e) => {

                const csv = e.target.result;

                this._displayPreview(csv);

            };

            reader.readAsText(this._selectedFile);

        },

        _displayPreview(csvText) {

            const rows = csvText
                .trim()
                .split("\n")
                .map(row => row.split(","));

            const headers = rows[0];

            const data = rows.slice(1, 11);

            const table = this.byId("previewTable");

            table.destroyColumns();
            table.destroyItems();

            headers.forEach(header => {

                table.addColumn(
                    new sap.m.Column({
                        header: new sap.m.Label({
                            text: header
                        })
                    })
                );

            });

            data.forEach(row => {

                const cells = row.map(value =>
                    new sap.m.Text({
                        text: value
                    })
                );

                table.addItem(
                    new sap.m.ColumnListItem({
                        cells: cells
                    })
                );

            });

            MessageToast.show("Preview Loaded");

        }

    });

});