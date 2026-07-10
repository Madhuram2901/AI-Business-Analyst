sap.ui.define([], function () {
    "use strict";

    return {

        generate: function (analysis) {

            let qualityScore = 100;

            if (analysis.totalRows > 0 && analysis.totalColumns > 0) {

                qualityScore -= Math.round(
                    (analysis.missingValues /
                        (analysis.totalRows * analysis.totalColumns)) * 100
                );

            }

            qualityScore = Math.max(0, qualityScore);

            // Determine ML Task
            let mlTask = "Classification";

            if (analysis.numericColumns >= 2) {
                mlTask = "Regression";
            }

            // Detect Suggested Target Column
            let targetColumn = "Not Detected";

            const numericColumns = analysis.profile.filter(function (column) {
                return column.type === "Number";
            });

            if (numericColumns.length > 0) {
                targetColumn = numericColumns[numericColumns.length - 1].name;
            }

            // Generate Insights
            const insights = [];

            insights.push(
                "Dataset contains <b>" +
                analysis.totalRows +
                "</b> records and <b>" +
                analysis.totalColumns +
                "</b> columns."
            );

            insights.push(
                "<b>" +
                analysis.numericColumns +
                "</b> numeric columns and <b>" +
                analysis.textColumns +
                "</b> text columns detected."
            );

            if (analysis.missingValues === 0) {

                insights.push(
                    "No missing values detected. Dataset quality is excellent."
                );

            } else {

                insights.push(
                    "<b>" +
                    analysis.missingValues +
                    "</b> missing values detected."
                );

            }

            insights.push(
                "Recommended Machine Learning task: <b>" +
                mlTask +
                "</b>."
            );

            insights.push(
                "Suggested target column: <b>" +
                targetColumn +
                "</b>."
            );

            if (qualityScore >= 95) {

                insights.push("Overall dataset quality is <b>Excellent</b>.");

            } else if (qualityScore >= 80) {

                insights.push("Overall dataset quality is <b>Good</b>.");

            } else if (qualityScore >= 60) {

                insights.push("Overall dataset quality is <b>Fair</b>. Consider cleaning missing values.");

            } else {

                insights.push("Overall dataset quality is <b>Poor</b>. Data cleaning is recommended.");

            }

            return `
                <h2>🤖 AI Dataset Summary</h2>

                <hr>

                <p><b>Total Rows:</b> ${analysis.totalRows}</p>

                <p><b>Total Columns:</b> ${analysis.totalColumns}</p>

                <p><b>Numeric Columns:</b> ${analysis.numericColumns}</p>

                <p><b>Text Columns:</b> ${analysis.textColumns}</p>

                <p><b>Missing Values:</b> ${analysis.missingValues}</p>

                <p><b>Quality Score:</b> ${qualityScore}%</p>

                <p><b>Recommended ML Task:</b> ${mlTask}</p>

                <p><b>Suggested Target Column:</b> ${targetColumn}</p>

                <hr>

                <h3>📋 Insights</h3>

                <ul>
                    ${insights.map(function (item) {
                        return "<li>" + item + "</li>";
                    }).join("")}
                </ul>
            `;

        }

    };

});