sap.ui.define([], function () {
    "use strict";

    return {

        analyze: function (headers, rows) {

            let numericColumns = 0;
            let textColumns = 0;
            let missingValues = 0;

            const profile = [];

            headers.forEach(function (header, index) {

                let numeric = true;
                let missing = 0;

                rows.forEach(function (row) {

                    const value = row[index];

                    if (!value || value.trim() === "") {
                        missing++;
                        missingValues++;
                        return;
                    }

                    if (isNaN(Number(value))) {
                        numeric = false;
                    }

                });

                profile.push({
                    name: header,
                    type: numeric ? "Number" : "Text",
                    missing: missing
                });

                if (numeric) {
                    numericColumns++;
                } else {
                    textColumns++;
                }

            });

            // ----------------------------------------
            // AI Chart Recommendations
            // ----------------------------------------

            const recommendations = [];

            const numericCols = [];
            const textCols = [];

            profile.forEach(function (column) {

                if (column.type === "Number") {
                    numericCols.push(column.name);
                } else {
                    textCols.push(column.name);
                }

            });

            // Bar Chart Recommendation
            if (textCols.length > 0 && numericCols.length > 0) {

                recommendations.push({
                    title: "📊 Bar Chart",
                    description: textCols[0] + " vs " + numericCols[0],
                    chart: "column",
                    x: textCols[0],
                    y: numericCols[0]
                });

            }

            // Pie Chart Recommendation
            if (textCols.length > 0 && numericCols.length > 0) {

                recommendations.push({
                    title: "🥧 Pie Chart",
                    description: numericCols[0] + " distribution by " + textCols[0],
                    chart: "pie",
                    x: textCols[0],
                    y: numericCols[0]
                });

            }

            // Line Chart Recommendation
            if (numericCols.length >= 2) {

                recommendations.push({
                    title: "📈 Line Chart",
                    description: numericCols[0] + " vs " + numericCols[1],
                    chart: "line",
                    x: numericCols[0],
                    y: numericCols[1]
                });

            }

            return {

                totalRows: rows.length,
                totalColumns: headers.length,

                numericColumns: numericColumns,
                textColumns: textColumns,
                missingValues: missingValues,

                profile: profile,

                recommendations: recommendations

            };

        }

    };

});