sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "ai/businessanalyst/datasetmanager/utils/datasetService",
    "sap/ui/export/Spreadsheet"
], function (Controller, MessageToast, JSONModel, datasetService, Spreadsheet) {
    "use strict";

    return Controller.extend("ai.businessanalyst.datasetmanager.controller.Main", {
        
        onInit: function () {
            var oActiveSessionModel = new JSONModel({
                activeDatasetId: "",
                fileName: "",
                rawHeaders: []
            });
            this.getOwnerComponent().setModel(oActiveSessionModel, "activeSession");
            
            this._rawCachedDatasetRows = [];

            const oChatModel = new JSONModel({
                messages: [{
                    sender: "AI Analyst",
                    icon: "sap-icon://ai",
                    text: "Hello! I am ready to analyze your datasets. Upload a CSV to get started, or ask me a question below.",
                    htmlText: "<p>Hello! I am ready to analyze your datasets. Upload a CSV to get started, or ask me a question below.</p>"
                }]
            });
            this.getView().setModel(oChatModel, "chatModel");
        },

        _formatToHtml: function(sInput) {
            if (!sInput) return "";

            // 1. Temporarily protect the allowed HTML tags the AI is supposed to use
            let sSafe = sInput.replace(/<p>/gi, "[[P_START]]")
                              .replace(/<\/p>/gi, "[[P_END]]")
                              .replace(/<b>/gi, "[[B_START]]")
                              .replace(/<\/b>/gi, "[[B_END]]")
                              .replace(/<ul>/gi, "[[UL_START]]")
                              .replace(/<\/ul>/gi, "[[UL_END]]")
                              .replace(/<li>/gi, "[[LI_START]]")
                              .replace(/<\/li>/gi, "[[LI_END]]")
                              .replace(/<br\s*\/?>/gi, "[[BR]]");

            // 2. Escape ALL remaining rogue brackets so words stop disappearing!
            sSafe = sSafe.replace(/</g, "&lt;").replace(/>/g, "&gt;");

            // 3. Convert any Markdown the AI stubbornly used into protected tags
            sSafe = sSafe.replace(/\*\*(.*?)\*\*/g, '[[B_START]]$1[[B_END]]');
            sSafe = sSafe.replace(/\*(.*?)\*/g, '<i>$1</i>');

            // 4. Restore the protected HTML tags back into real HTML
            let html = sSafe.replace(/\[\[P_START\]\]/g, "<p>")
                            .replace(/\[\[P_END\]\]/g, "</p>")
                            .replace(/\[\[B_START\]\]/g, "<b>")
                            .replace(/\[\[B_END\]\]/g, "</b>")
                            .replace(/\[\[UL_START\]\]/g, "<ul>")
                            .replace(/\[\[UL_END\]\]/g, "</ul>")
                            .replace(/\[\[LI_START\]\]/g, "<li>")
                            .replace(/\[\[LI_END\]\]/g, "</li>")
                            .replace(/\[\[BR\]\]/g, "<br/>");

            // 5. Clean up line breaks for SAP UI5
            html = html.replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br/>');

            if (!html.trim().startsWith('<')) {
                html = `<p>${html}</p>`;
            }
            return html;
        },

        onSendChatMessage: async function (oEvent) {
            const sText = oEvent.getParameter("value");
            if (!sText) return;

            const oChatModel = this.getView().getModel("chatModel");
            const aMessages = oChatModel.getProperty("/messages");

            aMessages.push({
                sender: "User",
                icon: "sap-icon://customer",
                text: sText,
                htmlText: `<p>${sText}</p>`
            });
            oChatModel.setProperty("/messages", aMessages);
            oChatModel.refresh(true); 

            sap.ui.core.BusyIndicator.show(0);

            try {
                const oSession = this.getOwnerComponent().getModel("activeSession");
                const sFileName = oSession.getProperty("/fileName");
                
                let sEnrichedPrompt = sText;
                
                if (sFileName) {
                    const aHeaders = oSession.getProperty("/rawHeaders") || [];
                    const sQuality = oSession.getProperty("/qualityScore") || "";
                    const sOutliers = oSession.getProperty("/anomalyCount") || "";
                    
                    let sHistory = "";
                    const iStart = Math.max(0, aMessages.length - 5);
                    for (let i = iStart; i < aMessages.length - 1; i++) {
                        sHistory += `[${aMessages[i].sender}]: ${aMessages[i].text}\n`;
                    }
                    
                    sEnrichedPrompt = `User Message: "${sText}"\n\n` +
                                      `--- [SYSTEM CONTEXT] ---\n` +
                                      `Active File: '${sFileName}'\n` +
                                      `Columns: ${aHeaders.join(", ")}\n` +
                                      `Health: ${sQuality} | Outliers: ${sOutliers}\n\n` +
                                      `[Conversation History]\n${sHistory}\n` +
                                      `Format your reply using basic HTML tags (<b>, <p>, <ul>, <li>). Do not use markdown.`;
                }

                const aiResponse = await datasetService.submitChatQuery(sEnrichedPrompt);
                
                // Format the text for the UI
                const sFormattedResponse = this._formatToHtml(aiResponse);

                aMessages.push({
                    sender: "AI Analyst",
                    icon: "sap-icon://ai",
                    text: aiResponse, // Chart parsing completely removed here
                    htmlText: sFormattedResponse
                });

            } catch (errorMessage) {
                aMessages.push({
                    sender: "System Error",
                    icon: "sap-icon://error",
                    text: errorMessage,
                    htmlText: `<p><b>System Error:</b> ${errorMessage}</p>`
                });
            } finally {
                oChatModel.setProperty("/messages", aMessages);
                oChatModel.refresh(true); 
                sap.ui.core.BusyIndicator.hide();
            }
        },

        // _renderDedicatedChart function completely removed

        onExportData: function () {
            if (!this._rawCachedDatasetRows || this._rawCachedDatasetRows.length === 0) {
                MessageToast.show("Please upload a dataset first before exporting.");
                return;
            }

            var oSession = this.getOwnerComponent().getModel("activeSession");
            var sFileName = oSession.getProperty("/fileName") || "Dataset.csv";
            var aHeaders = oSession.getProperty("/rawHeaders") || [];

            var aCols = aHeaders.map(function(sHeader) {
                var sKey = sHeader.replace(/[^a-zA-Z0-9]/g, "");
                return {
                    label: sHeader,
                    property: sKey,
                    type: 'string'
                };
            });

            var oSettings = {
                workbook: {
                    columns: aCols,
                    context: { sheetName: "Cleaned Data" }
                },
                dataSource: this._rawCachedDatasetRows,
                fileName: sFileName.replace(/\.[^/.]+$/, "") + "_Cleaned.xlsx",
                worker: false
            };

            var oSheet = new Spreadsheet(oSettings);
            oSheet.build().then(function() {
                MessageToast.show("Complete cleaned dataset exported successfully!");
            }).finally(function() {
                oSheet.destroy();
            });
        },

        onNavigationItemSelect: function (oEvent) {
            var oItem = oEvent.getParameter("item");
            var sKey = oItem.getKey();
            var oNavContainer = this.getView().byId("pageNavContainer");

            if (oNavContainer && sKey) {
                var sTargetId = sKey + "Page";
                var oTargetPage = this.getView().byId(sTargetId);
                if (oTargetPage) {
                    oNavContainer.to(oTargetPage);
                }
            }
        },

        onUploadPress: function () {
            var oFileUploader = this.getView().byId("fileUploader");
            var oDomRef = oFileUploader.getDomRef();
            
            if (!oDomRef || !oDomRef.querySelector("input[type='file']").files.length) {
                MessageToast.show("Please select a valid CSV data sheet first.");
                return;
            }

            var oFile = oDomRef.querySelector("input[type='file']").files[0];
            var oReader = new FileReader();
            var that = this;

            oReader.onload = async function (e) {
                var sRawText = e.target.result;
                var aLines = sRawText.split(/\r?\n/).filter(function(line) { return line.trim() !== ""; });
                
                if (aLines.length < 2) {
                    MessageToast.show("Insufficient data rows found.");
                    return;
                }

                // SMART DELIMITER DETECTION INJECTED HERE
                var sFirstLine = aLines[0];
                var sDelimiter = ",";
                var iCommas = (sFirstLine.match(/,/g) || []).length;
                var iSemis = (sFirstLine.match(/;/g) || []).length;
                var iTabs = (sFirstLine.match(/\t/g) || []).length;

                if (iTabs > iCommas && iTabs > iSemis) {
                    sDelimiter = "\t";
                } else if (iSemis > iCommas) {
                    sDelimiter = ";";
                }

                var aRawHeaders = sFirstLine.split(sDelimiter).map(function(h) { return h.trim(); });
                var sDatasetUUID = crypto.randomUUID();

                var oDatasetHeaderPayload = {
                    ID: sDatasetUUID,
                    fileName: oFile.name,
                    datasetName: oFile.name.split('.').slice(0, -1).join('.'),
                    fileType: oFile.name.split('.').pop() || "csv",
                    fileSize: oFile.size,
                    totalRows: aLines.length - 1,
                    totalColumns: aRawHeaders.length
                };

                jQuery.ajax({
                    url: "/odata/v4/catalog/Dataset",
                    type: "POST",
                    contentType: "application/json",
                    data: JSON.stringify(oDatasetHeaderPayload),
                    success: function () {
                        that._batchUploadRows(sDatasetUUID, aLines, aRawHeaders, sDelimiter, oFile.name);
                    },
                    error: function (xhr, textStatus, errorThrown) {
                        console.error("Server Connection Fault Details: ", errorThrown, xhr.responseText);
                        MessageToast.show("Sync Error: Ensure 'cds watch' is actively running.");
                    }
                });
            };

            oReader.readAsText(oFile);
        },

        _batchUploadRows: async function (sParentId, aLines, aHeaders, sDelimiter, sFileName) {
            var that = this;
            var aUploadPromises = []; 
            var aRowsForAnalysis = []; 

            var iTotalRows = aLines.length - 1;
            var iTotalCols = aHeaders.length;
            var iNumericColsCount = 0;
            var iTextColsCount = 0;
            var iMissingValuesCount = 0;

            var fnIsNumeric = function(n) { return !isNaN(parseFloat(n)) && isFinite(n); };

            for (var i = 1; i < aLines.length; i++) {
                var aCells = aLines[i].split(sDelimiter);
                var oRowObj = {};
                
                aHeaders.forEach(function(header, idx) {
                    var sCellRaw = aCells[idx] ? aCells[idx].trim() : "";
                    if (sCellRaw === "" || sCellRaw.toLowerCase() === "null" || sCellRaw.toLowerCase() === "na") {
                        iMissingValuesCount++;
                    }
                    oRowObj[header.replace(/[^a-zA-Z0-9]/g, "")] = sCellRaw;
                });

                aRowsForAnalysis.push(oRowObj);

                if (i <= 50) {
                    var oRowPayload = {
                        ID: crypto.randomUUID(),
                        parentDataset_ID: sParentId,
                        rowIndex: i,
                        rowData: JSON.stringify(oRowObj)
                    };

                    aUploadPromises.push(
                        jQuery.ajax({
                            url: "/odata/v4/catalog/DatasetRows",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify(oRowPayload)
                        })
                    );
                }
            }

            if (aRowsForAnalysis.length > 0) {
                var oFirstRow = aRowsForAnalysis[0];
                Object.keys(oFirstRow).forEach(function(sKey) {
                    if (fnIsNumeric(oFirstRow[sKey])) { iNumericColsCount++; } else { iTextColsCount++; }
                });
            }

            Promise.all(aUploadPromises).then(function() {
                var sTargetNumericKey = "";
                if (aRowsForAnalysis.length > 0) {
                    var oFirstRow = aRowsForAnalysis[0];
                    sTargetNumericKey = Object.keys(oFirstRow).find(function(sKey) { return fnIsNumeric(oFirstRow[sKey]); }) || "";
                }

                var iAnomalyCount = 0;
                if (sTargetNumericKey) {
                    var aValues = aRowsForAnalysis.map(function(r) { return parseFloat(r[sTargetNumericKey]); }).filter(fnIsNumeric);
                    if (aValues.length > 0) {
                        var fSum = aValues.reduce(function(a, b) { return a + b; }, 0);
                        var fMean = fSum / aValues.length;
                        var fVariance = aValues.reduce(function(a, b) { return a + Math.pow(b - fMean, 2); }, 0) / aValues.length;
                        var fStdDev = Math.sqrt(fVariance);

                        if (fStdDev > 0) {
                            aValues.forEach(function(fVal) {
                                var fZScore = Math.abs((fVal - fMean) / fStdDev);
                                if (fZScore > 1.96) { iAnomalyCount++; }
                            });
                        }
                    }
                }

                var iQualityScore = Math.max(10, 100 - Math.floor((iMissingValuesCount / (iTotalRows * iTotalCols)) * 100) - (iAnomalyCount > 0 ? 5 : 0));
                
                var oSession = that.getOwnerComponent().getModel("activeSession");
                oSession.setProperty("/activeDatasetId", sParentId);
                oSession.setProperty("/fileName", sFileName);
                oSession.setProperty("/rawHeaders", aHeaders);
                oSession.setProperty("/qualityScore", iQualityScore + "%");
                oSession.setProperty("/qualityState", iQualityScore > 85 ? "Success" : "Warning");
                oSession.setProperty("/anomalyCount", iAnomalyCount + " Outliers Flagged");
                oSession.setProperty("/anomalyState", iAnomalyCount > 0 ? "Warning" : "Success");
                oSession.setProperty("/cachedRowsForSearching", aRowsForAnalysis);

                that.getView().byId("rowsText").setText(iTotalRows);
                that.getView().byId("columnsText").setText(iTotalCols);
                that.getView().byId("numericText").setText(iNumericColsCount);
                that.getView().byId("textText").setText(iTextColsCount);
                that.getView().byId("missingText").setText(iMissingValuesCount);

                that._renderLiveTablePreview(aRowsForAnalysis, aHeaders);
                MessageToast.show("Success! Workbook indexed. Generating AI Insights...");

                const oInsightsText = that.getView().byId("aiInsightsText");
                if (oInsightsText) {
                    oInsightsText.setHtmlText("<p>🧠 <i>AI is currently analyzing the dataset matrix and generating live insights...</i></p>");
                }

                const sInsightPrompt = `The user uploaded dataset '${sFileName}' (${iTotalRows} rows, columns: ${aHeaders.join(", ")}). Missing values: ${iMissingValuesCount}, Outliers: ${iAnomalyCount}. Write a 3-sentence professional business summary explaining what this dataset tracks and suggest a next step. Use clean HTML tags (<b>, <p>, <ul>). Do NOT use markdown.`;

                datasetService.submitChatQuery(sInsightPrompt).then(function(liveInsight) {
                    const sFormattedInsight = that._formatToHtml(liveInsight);
                    if (oInsightsText) {
                        oInsightsText.setHtmlText(sFormattedInsight);
                    }
                    oSession.setProperty("/aiSummary", sFormattedInsight);
                    
                    jQuery.ajax({
                        url: "/odata/v4/catalog/Dataset(" + sParentId + ")",
                        type: "PATCH",
                        contentType: "application/json",
                        data: JSON.stringify({
                            numericColumns: iNumericColsCount,
                            textColumns: iTextColsCount,
                            missingValues: iMissingValuesCount,
                            qualityScore: iQualityScore,
                            aiSummary: sFormattedInsight,
                            status: "Analyzed"
                        })
                    });
                }).catch(function() {
                    if (oInsightsText) oInsightsText.setHtmlText("<p>Dataset parsed successfully. AI insight generation timed out.</p>");
                });

            }).catch(function(err) {
                console.error("Batch Row Persistence Fault: ", err);
                MessageToast.show("Warning encountered during dataset stream synchronization.");
            });
        },

        _renderLiveTablePreview: function (aRows, aHeaders) {
            var oPreviewTable = this.getView().byId("previewTable");
            oPreviewTable.removeAllColumns();
            oPreviewTable.removeAllItems();

            aHeaders.forEach(function (sHeader) {
                oPreviewTable.addColumn(new sap.m.Column({
                    header: new sap.m.Label({ text: sHeader }),
                    width: "160px"
                }));
            });

            this._rawCachedDatasetRows = aRows;

            var oModel = new JSONModel({ items: aRows });
            oPreviewTable.setModel(oModel);

            oPreviewTable.bindItems("/items", new sap.m.ColumnListItem({
                cells: aHeaders.map(function (sHeader) {
                    return new sap.m.Text({ text: "{" + sHeader.replace(/[^a-zA-Z0-9]/g, "") + "}" });
                })
            }));

            var oQueryColSelect = this.getView().byId("queryColumnSelect");
            if (oQueryColSelect) {
                oQueryColSelect.removeAllItems();
                aHeaders.forEach(function(sHeader) {
                    oQueryColSelect.addItem(new sap.ui.core.Item({
                        key: sHeader.replace(/[^a-zA-Z0-9]/g, ""),
                        text: sHeader
                    }));
                });
            }
        },

        onRunCustomQuery: function () {
            if (!this._rawCachedDatasetRows || this._rawCachedDatasetRows.length === 0) {
                MessageToast.show("Please upload a dataset workspace first.");
                return;
            }

            var sTargetKey = this.getView().byId("queryColumnSelect").getSelectedKey();
            var sOperator = this.getView().byId("queryOperatorSelect").getSelectedKey();
            var sValue = this.getView().byId("queryValueInput").getValue().trim();

            if (!sValue) {
                MessageToast.show("Please input a reference filter value.");
                return;
            }

            var aFilteredRows = this._rawCachedDatasetRows.filter(function (oRow) {
                var sCellVal = (oRow[sTargetKey] || "").toString();
                var sLowerCell = sCellVal.toLowerCase();
                var sLowerQuery = sValue.toLowerCase();

                switch (sOperator) {
                    case "Contains":
                        return sLowerCell.includes(sLowerQuery);
                    case "Equals":
                        return sLowerCell === sLowerQuery;
                    case "GreaterThan":
                        return parseFloat(sCellVal) > parseFloat(sValue);
                    case "LessThan":
                        return parseFloat(sCellVal) < parseFloat(sValue);
                    default:
                        return true;
                }
            });

            var oTable = this.getView().byId("previewTable");
            oTable.getModel().setProperty("/items", aFilteredRows);
            MessageToast.show("Query complete! Found " + aFilteredRows.length + " matching records.");
        },

        onResetQueryFilter: function () {
            var oInput = this.getView().byId("queryValueInput");
            if (oInput) { oInput.setValue(""); }
            
            if (this._rawCachedDatasetRows && this._rawCachedDatasetRows.length > 0) {
                var oTable = this.getView().byId("previewTable");
                oTable.getModel().setProperty("/items", this._rawCachedDatasetRows);
                MessageToast.show("Workspace view filters reset back to default states.");
            }
        },

        onImputeMissingFields: function () {
            if (!this._rawCachedDatasetRows || this._rawCachedDatasetRows.length === 0) {
                MessageToast.show("No active records found to clean.");
                return;
            }

            var iImputedCount = 0;
            this._rawCachedDatasetRows.forEach(function (oRow) {
                Object.keys(oRow).forEach(function (sKey) {
                    var sVal = (oRow[sKey] || "").toString().trim();
                    if (sVal === "" || sVal.toLowerCase() === "null" || sVal.toLowerCase() === "na") {
                        oRow[sKey] = "N/A";
                        iImputedCount++;
                    }
                });
            });

            var oTable = this.getView().byId("previewTable");
            oTable.getModel().setProperty("/items", this._rawCachedDatasetRows);
            this.getView().byId("missingText").setText("0");
            
            MessageToast.show("Success! Cleaned and imputed " + iImputedCount + " data cells.");
        },

        onPurgeDatasetOutliers: function () {
            if (!this._rawCachedDatasetRows || this._rawCachedDatasetRows.length === 0) {
                MessageToast.show("No active dataset indexed for execution.");
                return;
            }

            var fnIsNumeric = function(n) { return !isNaN(parseFloat(n)) && isFinite(n); };
            var sTargetKey = Object.keys(this._rawCachedDatasetRows[0]).find(function(sKey) { 
                return fnIsNumeric(this._rawCachedDatasetRows[0][sKey]); 
            }.bind(this)) || "";

            if (!sTargetKey) {
                MessageToast.show("Could not find a numeric metric array to test variations.");
                return;
            }

            var aValues = this._rawCachedDatasetRows.map(function(r) { return parseFloat(r[sTargetKey]); }).filter(fnIsNumeric);
            var fSum = aValues.reduce(function(a, b) { return a + b; }, 0);
            var fMean = fSum / aValues.length;
            var fVariance = aValues.reduce(function(a, b) { return a + Math.pow(b - fMean, 2); }, 0) / aValues.length;
            var fStdDev = Math.sqrt(fVariance);

            if (fStdDev === 0) {
                MessageToast.show("Variance threshold holds steady. Zero anomalies located.");
                return;
            }

            var aCleanRows = this._rawCachedDatasetRows.filter(function (oRow) {
                var fVal = parseFloat(oRow[sTargetKey]);
                if (!fnIsNumeric(fVal)) return true;
                var fZScore = Math.abs((fVal - fMean) / fStdDev);
                return fZScore <= 1.96; 
            });

            var iDroppedCount = this._rawCachedDatasetRows.length - aCleanRows.length;
            this._rawCachedDatasetRows = aCleanRows;

            var oTable = this.getView().byId("previewTable");
            oTable.getModel().setProperty("/items", this._rawCachedDatasetRows);
            
            if (this.getView().byId("anomalyCountBadge")) {
                this.getView().byId("anomalyCountBadge").setText("0 Outliers Flagged").setState("Success");
            }
            if (this.getView().byId("rowsText")) { 
                this.getView().byId("rowsText").setText(this._rawCachedDatasetRows.length); 
            }

            MessageToast.show("Data purge complete! Dropped " + iDroppedCount + " statistical outlier rows.");
        }
    });
});