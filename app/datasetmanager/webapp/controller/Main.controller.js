sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel"
], function (Controller, MessageToast, JSONModel) {
    "use strict";

    return Controller.extend("ai.businessanalyst.datasetmanager.controller.Main", {
        
        onInit: function () {
            var oActiveSessionModel = new JSONModel({
                activeDatasetId: "",
                fileName: "",
                rawHeaders: []
            });
            this.getOwnerComponent().setModel(oActiveSessionModel, "activeSession");
            
            // Local fallback structure array cache for filtering execution operations
            this._rawCachedDatasetRows = [];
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

            oReader.onload = function (e) {
                var sRawText = e.target.result;
                var aLines = sRawText.split(/\r?\n/).filter(function(line) { return line.trim() !== ""; });
                
                if (aLines.length < 2) {
                    MessageToast.show("Insufficient data rows found.");
                    return;
                }

                var sFirstLine = aLines[0];
                var sDelimiter = ",";
                if ((sFirstLine.match(/;/g) || []).length > (sFirstLine.match(/,/g) || []).length) {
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

                // Enhanced POST logic with explicit server response tracking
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
                        MessageToast.show("Sync Error: Ensure 'cds watch' is actively running and database schemas are deployed.");
                    }
                });
            };

            oReader.readAsText(oFile);
        },

        _batchUploadRows: function (sParentId, aLines, aHeaders, sDelimiter, sFileName) {
            var that = this;
            var aUploadPromises = []; // FIXED: Instantiated in the correct scope right here
            var aRowsForAnalysis = [];

            // Operational Metric Indicators
            var iTotalRows = aLines.length - 1;
            var iTotalCols = aHeaders.length;
            var iNumericColsCount = 0;
            var iTextColsCount = 0;
            var iMissingValuesCount = 0;

            var fnIsNumeric = function(n) { return !isNaN(parseFloat(n)) && isFinite(n); };

            // Process top records safely for the Trial environment showcase
            var iLimit = Math.min(aLines.length, 51); 
            for (var i = 1; i < iLimit; i++) {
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

            // Derive metric data types based on first row analysis parameters
            if (aRowsForAnalysis.length > 0) {
                var oFirstRow = aRowsForAnalysis[0];
                Object.keys(oFirstRow).forEach(function(sKey) {
                    if (fnIsNumeric(oFirstRow[sKey])) { iNumericColsCount++; } else { iTextColsCount++; }
                });
            }

            Promise.all(aUploadPromises).then(function() {
                // PHASE 3: INTERNAL ML ENGINE - Calculate statistical anomalies via Z-Score bounds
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

                // Compile analytical narrative metadata scores
                var iQualityScore = Math.max(10, 100 - Math.floor((iMissingValuesCount / (iTotalRows * iTotalCols)) * 100) - (iAnomalyCount > 0 ? 5 : 0));
                var sGeneratedSummary = "💡 **Automated Cognitive Data Summary:** The tracking matrix '" + sFileName + "' was successfully parsed. " +
                    "The diagnostic engine isolated " + iNumericColsCount + " quantitative metrics and " + iTextColsCount + " categorical tracking arrays. " +
                    (iAnomalyCount > 0 ? "Warning: Flagged **" + iAnomalyCount + " statistical distribution outliers** that deviate outside normal deviation spreads. " : "Normal pattern behavior observed; zero major variance spikes isolated. ") +
                    "Overall dataset health is running at **" + iQualityScore + "%** structural integrity.";

                var oSession = that.getOwnerComponent().getModel("activeSession");
                oSession.setProperty("/activeDatasetId", sParentId);
                oSession.setProperty("/fileName", sFileName);
                oSession.setProperty("/rawHeaders", aHeaders);

                // Setup global states targeting the Analytics page views
                oSession.setProperty("/aiSummary", sGeneratedSummary);
                oSession.setProperty("/qualityScore", iQualityScore + "%");
                oSession.setProperty("/qualityState", iQualityScore > 85 ? "Success" : "Warning");
                oSession.setProperty("/anomalyCount", iAnomalyCount + " Outliers Flagged");
                oSession.setProperty("/anomalyState", iAnomalyCount > 0 ? "Warning" : "Success");
                oSession.setProperty("/cachedRowsForSearching", aRowsForAnalysis);

                // Local Main Form Fields Updates
                that.getView().byId("rowsText").setText(iTotalRows);
                that.getView().byId("columnsText").setText(iTotalCols);
                that.getView().byId("numericText").setText(iNumericColsCount);
                that.getView().byId("textText").setText(iTextColsCount);
                that.getView().byId("missingText").setText(iMissingValuesCount);

                // Save automated insights back into the persistent database record header via PATCH transaction
                jQuery.ajax({
                    url: "/odata/v4/catalog/Dataset(" + sParentId + ")",
                    type: "PATCH",
                    contentType: "application/json",
                    data: JSON.stringify({
                        numericColumns: iNumericColsCount,
                        textColumns: iTextColsCount,
                        missingValues: iMissingValuesCount,
                        qualityScore: iQualityScore,
                        aiSummary: sGeneratedSummary,
                        status: "Analyzed"
                    })
                });

                that._renderLiveTablePreview(aLines.slice(1, 11), aHeaders, sDelimiter);
                MessageToast.show("Success! Workbook indexed and saved to database.");
            }).catch(function(err) {
                console.error("Batch Row Persistence Fault: ", err);
                MessageToast.show("Warning encountered during dataset stream synchronization.");
            });
        },

        _renderLiveTablePreview: function (aPreviewLines, aHeaders, sDelimiter) {
            var oPreviewTable = this.getView().byId("previewTable");
            oPreviewTable.removeAllColumns();
            oPreviewTable.removeAllItems();

            aHeaders.forEach(function (sHeader) {
                oPreviewTable.addColumn(new sap.m.Column({
                    header: new sap.m.Label({ text: sHeader }),
                    width: "160px"
                }));
            });

            var aItems = aPreviewLines.map(function(line) {
                var cells = line.split(sDelimiter);
                var obj = {};
                aHeaders.forEach(function(h, idx) {
                    obj[h.replace(/[^a-zA-Z0-9]/g, "")] = cells[idx] ? cells[idx].trim() : "";
                });
                return obj;
            });

            // PHASE 2 CACHE: Lock item list to support custom in-memory row query filtering logic
            this._rawCachedDatasetRows = aItems;

            var oModel = new JSONModel({ items: aItems });
            oPreviewTable.setModel(oModel);

            oPreviewTable.bindItems("/items", new sap.m.ColumnListItem({
                cells: aHeaders.map(function (sHeader) {
                    return new sap.m.Text({ text: "{" + sHeader.replace(/[^a-zA-Z0-9]/g, "") + "}" });
                })
            }));

            // Sync query dropdown controls dynamically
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

        /**
         * PHASE 2: Run Custom Expression Queries on the staged rows matrix
         */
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

        /**
         * PHASE 2: Reset workspace grid filters back to original dataset state
         */
        onResetQueryFilter: function () {
            var oInput = this.getView().byId("queryValueInput");
            if (oInput) { oInput.setValue(""); }
            
            if (this._rawCachedDatasetRows && this._rawCachedDatasetRows.length > 0) {
                var oTable = this.getView().byId("previewTable");
                oTable.getModel().setProperty("/items", this._rawCachedDatasetRows);
                MessageToast.show("Workspace view filters reset back to default states.");
            }
        },

        /**
         * PHASE 4: Scans active workspace rows and fills null/missing text vectors
         */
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

        /**
         * PHASE 4: Isolates and drops row anomalies using Z-score boundaries
         */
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