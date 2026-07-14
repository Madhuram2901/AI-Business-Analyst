using { ai.businessanalyst as my } from '../db/schema';

service CatalogService {
    entity Dataset as projection on my.Dataset;
    entity DatasetRows as projection on my.DatasetRows;
    
    action submitAIChatQuery(promptText: String) returns String;
}