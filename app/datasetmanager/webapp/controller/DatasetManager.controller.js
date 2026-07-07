sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast"
], function (Controller, MessageToast) {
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

            // Split CSV into rows
            const rows = csvText
                .trim()
                .split(/\r?\n/)
                .map(row => row.split(","));

            if (rows.length < 2) {
                MessageToast.show("CSV contains no data.");
                return;
            }

            const headers = rows[0];

            // Complete dataset
            const allRows = rows.slice(1);

            // Only first 10 rows for preview
            const previewRows = allRows.slice(0, 10);

            // Statistics
            const totalRows = allRows.length;
            const totalColumns = headers.length;

            let numericColumns = 0;
            let textColumns = 0;
            let missingValues = 0;

            headers.forEach((header, index) => {

                let numeric = true;

                allRows.forEach(row => {

                    const value = row[index];

                    if (!value || value.trim() === "") {
                        missingValues++;
                        return;
                    }

                    if (isNaN(Number(value))) {
                        numeric = false;
                    }

                });

                if (numeric) {
                    numericColumns++;
                } else {
                    textColumns++;
                }

            });

            // Update statistics
            this.byId("rowsText").setText(totalRows.toString());
            this.byId("columnsText").setText(totalColumns.toString());
            this.byId("numericText").setText(numericColumns.toString());
            this.byId("textText").setText(textColumns.toString());
            this.byId("missingText").setText(missingValues.toString());

            // Preview Table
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

            previewRows.forEach(row => {

                const cells = headers.map((header, index) => {

                    return new sap.m.Text({
                        text: row[index] || ""
                    });

                });

                table.addItem(
                    new sap.m.ColumnListItem({
                        cells: cells
                    })
                );

            });

            MessageToast.show(
                "Dataset loaded successfully.\n" +
                totalRows + " rows • " +
                totalColumns + " columns"
            );

        }

    });

});