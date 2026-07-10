namespace ai.businessanalyst;

using { cuid, managed } from '@sap/cds/common';

entity Dataset : cuid, managed {

    datasetName      : String(255);
    fileName         : String(255);
    fileType         : String(20);
    fileSize         : Integer;

    totalRows        : Integer;
    totalColumns     : Integer;

    numericColumns   : Integer;
    textColumns      : Integer;

    missingValues    : Integer;
    qualityScore     : Integer;

    status           : String(30) default 'Uploaded';

    aiSummary        : LargeString;

}