namespace ai.businessanalyst;

using { cuid, managed } from '@sap/cds/common';

/**
 * Root tracking header for uploaded datasets.
 * Retains all structural audit metrics and global AI diagnostic notes.
 */
entity Dataset : cuid, managed {
    datasetName     : String(255);
    fileName        : String(255);
    fileType        : String(20);
    fileSize        : Integer;

    totalRows       : Integer;
    totalColumns    : Integer;

    numericColumns  : Integer;
    textColumns     : Integer;

    missingValues   : Integer;
    qualityScore    : Integer;

    status          : String(30) default 'Uploaded'; // e.g., 'Uploaded', 'Analyzed', 'Cleaned'
    aiSummary       : LargeString;

    // Composition relationship: Dropping a dataset automatically clears all its row details
    rows            : Composition of many DatasetRows on rows.parentDataset = $self;
}

/**
 * High-performance flexible row collection engine.
 * Serializes dynamic column configurations seamlessly inside a persistent JSON cluster.
 */
entity DatasetRows : cuid {
    parentDataset   : Association to Dataset;
    rowIndex        : Integer;
    rowData         : LargeString; // Stores the clean, stringified row objects: {"REC_ID": 0, "Species": "Arabica"...}
}