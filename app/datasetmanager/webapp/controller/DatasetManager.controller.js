sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/ui/core/Item",
    "sap/m/Column",
    "sap/m/ColumnListItem",
    "sap/m/Text",
    "sap/m/ObjectStatus",
    "sap/m/Label",
    "sap/m/StandardListItem",
    "ai/businessanalyst/datasetmanager/utils/csvParser",
    "ai/businessanalyst/datasetmanager/utils/datasetAnalyzer",
    "ai/businessanalyst/datasetmanager/utils/chartGenerator",
    "ai/businessanalyst/datasetmanager/utils/datasetService"
], function (
    Controller,
    JSONModel,
    MessageToast,
    Item,
    Column,
    ColumnListItem,
    Text,
    ObjectStatus,
    Label,
    StandardListItem,
    csvParser,
    datasetAnalyzer,
    chartGenerator,
    datasetService
) {
    "use strict";

    return Controller.extend("ai.businessanalyst.datasetmanager.controller.DatasetManager", {

        onInit: function () {
            this._selectedFile = null;
            this._headers = [];
            this._rows = [];

            // Initialize the Chatbot Model
            const oChatModel = new JSONModel({
                messages: [{
                    sender: "AI Analyst",
                    icon: "sap-icon://ai",
                    text: "Hello! I am ready to analyze your datasets. Upload a CSV to get started, or ask me a question below."
                }]
            });
            this.getView().setModel(oChatModel, "chatModel");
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
                this._displayPreview(e.target.result);
            };

            reader.readAsText(this._selectedFile);
        },

        _displayPreview: function (csvText) {
            const parsed = csvParser.parse(csvText);

            const headers = parsed.headers;
            const allRows = parsed.rows;
            const previewRows = allRows.slice(0, 10);

            this._headers = headers;
            this._rows = allRows;

            const analysis = datasetAnalyzer.analyze(headers, allRows);

            // ===============================
            // Save Dataset Metadata
            // ===============================

            const qualityScore = Math.max(
                0,
                100 - Math.round(
                    (analysis.missingValues /
                        (analysis.totalRows * analysis.totalColumns)) * 100
                )
            );

            const payload = {
                datasetName: this._selectedFile.name.replace(".csv", ""),
                fileName: this._selectedFile.name,
                fileType: "CSV",
                fileSize: this._selectedFile.size,
                totalRows: analysis.totalRows,
                totalColumns: analysis.totalColumns,
                numericColumns: analysis.numericColumns,
                textColumns: analysis.textColumns,
                missingValues: analysis.missingValues,
                qualityScore: qualityScore,
                status: "Uploaded",
                aiSummary: ""
            };

            datasetService.saveDataset(payload)
                .then(function () {
                    MessageToast.show("Dataset metadata saved successfully.");
                })
                .catch(function (error) {
                    console.error(error);
                    MessageToast.show("Failed to save dataset metadata.");
                });

            // ===============================
            // Statistics
            // ===============================

            this.byId("rowsText").setText(String(analysis.totalRows));
            this.byId("columnsText").setText(String(analysis.totalColumns));
            this.byId("numericText").setText(String(analysis.numericColumns));
            this.byId("textText").setText(String(analysis.textColumns));
            this.byId("missingText").setText(String(analysis.missingValues));

            // ===============================
            // Populate Axis Dropdowns
            // ===============================

            const xSelect = this.byId("xAxisSelect");
            const ySelect = this.byId("yAxisSelect");

            if(xSelect && ySelect) {
                xSelect.removeAllItems();
                ySelect.removeAllItems();

                headers.forEach(function (header) {
                    xSelect.addItem(new Item({
                        key: header,
                        text: header
                    }));

                    ySelect.addItem(new Item({
                        key: header,
                        text: header
                    }));
                });

                if (headers.length > 1) {
                    xSelect.setSelectedKey(headers[0]);
                    ySelect.setSelectedKey(headers[1]);
                }
            }

            // ===============================
            // AI Recommendations
            // ===============================

            const recommendationList = this.byId("recommendationList");

            if (recommendationList && analysis.recommendations) {
                recommendationList.removeAllItems();

                analysis.recommendations.forEach((recommendation) => {
                    recommendationList.addItem(new StandardListItem({
                        title: recommendation.title,
                        description: recommendation.description,
                        type: "Active",
                        press: () => {
                            this.byId("xAxisSelect").setSelectedKey(recommendation.x);
                            this.byId("yAxisSelect").setSelectedKey(recommendation.y);
                            this.byId("chartTypeSelect").setSelectedKey(recommendation.chart);
                            this.onGenerateChart();
                        }
                    }));
                });
            }

            // ===============================
            // Column Information
            // ===============================

            const columnTable = this.byId("columnTable");

            if (columnTable && analysis.profile) {
                columnTable.destroyItems();

                analysis.profile.forEach(function (column) {
                    columnTable.addItem(new ColumnListItem({
                        cells: [
                            new Text({ text: column.name }),
                            new ObjectStatus({
                                text: column.type,
                                state: column.type === "Number" ? "Success" : "Information"
                            }),
                            new Text({ text: String(column.missing) })
                        ]
                    }));
                });
            }

            // ===============================
            // Dataset Preview
            // ===============================

            const table = this.byId("previewTable");

            table.destroyColumns();
            table.destroyItems();

            headers.forEach(function (header) {
                table.addColumn(new Column({
                    header: new Label({ text: header })
                }));
            });

            previewRows.forEach(function (row) {
                const cells = headers.map(function (header, index) {
                    return new Text({
                        text: row[index] || ""
                    });
                });

                table.addItem(new ColumnListItem({
                    cells: cells
                }));
            });

            MessageToast.show("Dataset loaded successfully.");
        },

        onGenerateChart: function () {
            const xAxis = this.byId("xAxisSelect").getSelectedKey();
            const yAxis = this.byId("yAxisSelect").getSelectedKey();
            const chartType = this.byId("chartTypeSelect").getSelectedKey();

            if (!xAxis || !yAxis) {
                MessageToast.show("Please select X and Y axes.");
                return;
            }

            chartGenerator.createChart(
                this.byId("barChart"),
                this._headers,
                this._rows,
                xAxis,
                yAxis,
                chartType
            );

            MessageToast.show("Chart generated successfully.");
        },

        // ==========================================================
        // 💬 INTERACTIVE AI CHATBOT LOGIC
        // ==========================================================
        onSendChatMessage: function (oEvent) {
            const sText = oEvent.getParameter("value");
            if (!sText) {
                return;
            }

            const oChatModel = this.getView().getModel("chatModel");
            const aMessages = oChatModel.getProperty("/messages");

            // 1. Push the User's message to the UI
            aMessages.push({
                sender: "User",
                icon: "sap-icon://customer",
                text: sText
            });
            oChatModel.setProperty("/messages", aMessages);

            // 2. Simulate AI processing time
            sap.ui.core.BusyIndicator.show(0);

            setTimeout(() => {
                sap.ui.core.BusyIndicator.hide();
                
                // 3. Push the AI's response to the UI
                // (Once connected, this text will come from datasetService.submitAIChatQuery)
                aMessages.push({
                    sender: "AI Analyst",
                    icon: "sap-icon://ai",
                    text: "I am analyzing your request: '" + sText + "'. I will be fully functional once connected to the CAP backend tool caller!"
                });
                
                oChatModel.setProperty("/messages", aMessages);
                
            }, 1500);
        }

    });
});