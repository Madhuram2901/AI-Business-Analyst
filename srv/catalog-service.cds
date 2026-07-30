using { ai.businessanalyst as my } from '../db/schema';

service CatalogService {
    
    // Authentication restrictions removed for open access
    entity Dataset as projection on my.Dataset {
        *,
        rows : redirected to DatasetRows
    };

    entity DatasetRows as projection on my.DatasetRows;

    // Expose Chat Memory tables to the API
    entity ChatSession as projection on my.ChatSession {
        *,
        messages : redirected to ChatMessage
    };

    entity ChatMessage as projection on my.ChatMessage;
}