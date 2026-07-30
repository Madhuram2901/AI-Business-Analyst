namespace ai.businessanalyst;
using { managed } from '@sap/cds/common';

entity Dataset : managed {
    key ID : UUID;
    fileName : String;
    datasetName : String;
    fileType : String;
    fileSize : Integer;
    totalRows : Integer;
    totalColumns : Integer;
    numericColumns : Integer;
    textColumns : Integer;
    missingValues : Integer;
    qualityScore : Integer;
    aiSummary : LargeString;
    status : String default 'Pending';
    rows : Composition of many DatasetRows on rows.parentDataset = $self;
}

entity DatasetRows : managed {
    key ID : UUID;
    parentDataset : Association to Dataset;
    rowIndex : Integer;
    rowData : LargeString;
}

// ==========================================
// 🚀 NEW: AI CHAT MEMORY TABLES
// ==========================================

entity ChatSession : managed {
    key ID : UUID;
    parentDataset : Association to Dataset;
    sessionTitle : String;
    messages : Composition of many ChatMessage on messages.session = $self;
}

entity ChatMessage : managed {
    key ID : UUID;
    session : Association to ChatSession;
    role : String; // 'user' or 'assistant' or 'system'
    content : LargeString;
}