sap.ui.define([
    "sap/ui/model/json/JSONModel",
    "sap/viz/ui5/data/FlattenedDataset",
    "sap/viz/ui5/controls/common/feeds/FeedItem"
], function (
    JSONModel,
    FlattenedDataset,
    FeedItem
) {
    "use strict";

    return {

        createChart: function (chart, headers, rows, xColumn, yColumn, chartType) {

            const xIndex = headers.indexOf(xColumn);
            const yIndex = headers.indexOf(yColumn);

            if (xIndex === -1 || yIndex === -1) {
                return;
            }

            let data = [];

            // Aggregate values for Pie Chart
            if (chartType === "pie") {

                const aggregated = {};

                rows.forEach(function (row) {

                    const category = row[xIndex];
                    const value = Number(row[yIndex]);

                    if (isNaN(value)) {
                        return;
                    }

                    if (!aggregated[category]) {
                        aggregated[category] = 0;
                    }

                    aggregated[category] += value;

                });

                Object.keys(aggregated).forEach(function (key) {

                    data.push({
                        X: key,
                        Y: aggregated[key]
                    });

                });

            } else {

                data = rows.map(function (row) {

                    return {
                        X: row[xIndex],
                        Y: Number(row[yIndex])
                    };

                });

            }

            chart.destroyDataset();
            chart.removeAllFeeds();

            // Set Chart Type
            switch (chartType) {

                case "column":
                    chart.setVizType("column");
                    break;

                case "line":
                    chart.setVizType("line");
                    break;

                case "pie":
                    chart.setVizType("pie");
                    break;

                default:
                    chart.setVizType("column");

            }

            chart.setModel(new JSONModel(data));

            chart.setDataset(new FlattenedDataset({

                dimensions: [{
                    name: xColumn,
                    value: "{X}"
                }],

                measures: [{
                    name: yColumn,
                    value: "{Y}"
                }],

                data: {
                    path: "/"
                }

            }));

            // Feed configuration
            if (chartType === "pie") {

                chart.addFeed(new FeedItem({
                    uid: "size",
                    type: "Measure",
                    values: [yColumn]
                }));

                chart.addFeed(new FeedItem({
                    uid: "color",
                    type: "Dimension",
                    values: [xColumn]
                }));

            } else {

                chart.addFeed(new FeedItem({
                    uid: "valueAxis",
                    type: "Measure",
                    values: [yColumn]
                }));

                chart.addFeed(new FeedItem({
                    uid: "categoryAxis",
                    type: "Dimension",
                    values: [xColumn]
                }));

            }

        }

    };

});