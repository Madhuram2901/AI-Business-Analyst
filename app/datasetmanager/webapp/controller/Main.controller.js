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
            var aUploadPromises = [];

            // Process top records safely for the Trial environment showcase
            var iLimit = Math.min(aLines.length, 51); 
            for (var i = 1; i < iLimit; i++) {
                var aCells = aLines[i].split(sDelimiter);
                var oRowObj = {};
                
                aHeaders.forEach(function(header, idx) {
                    oRowObj[header.replace(/[^a-zA-Z0-9]/g, "")] = aCells[idx] ? aCells[idx].trim() : "";
                });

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

            Promise.all(aUploadPromises).then(function() {
                var oSession = that.getOwnerComponent().getModel("activeSession");
                oSession.setProperty("/activeDatasetId", sParentId);
                oSession.setProperty("/fileName", sFileName);
                oSession.setProperty("/rawHeaders", aHeaders);

                that.getView().byId("rowsText").setText(aLines.length - 1);
                that.getView().byId("columnsText").setText(aHeaders.length);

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

            var oModel = new sap.ui.model.json.JSONModel({ items: aItems });
            oPreviewTable.setModel(oModel);

            oPreviewTable.bindItems("/items", new sap.m.ColumnListItem({
                cells: aHeaders.map(function (sHeader) {
                    return new sap.m.Text({ text: "{" + sHeader.replace(/[^a-zA-Z0-9]/g, "") + "}" });
                })
            }));
        }
    });
});