using { ai.businessanalyst as db } from '../db/schema';

service CatalogService {

    entity Datasets as projection on db.Dataset;

    action uploadDataset() returns String;

}