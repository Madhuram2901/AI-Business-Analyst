namespace ai.businessanalyst;

using { managed } from '@sap/cds/common';

entity Dataset : managed {
    key ID          : UUID;
    name            : String(100);
    description     : String(255);
    source          : String(50);
    uploadedBy      : String(100);
    status          : String(30);
}