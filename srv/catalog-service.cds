using { ai.businessanalyst as db } from '../db/schema';

service CatalogService {

    entity Dataset as projection on db.Dataset;

}