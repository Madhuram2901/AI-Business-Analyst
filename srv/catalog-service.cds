using { ai.businessanalyst as my } from '../db/schema';

// Enforces that a user must be logged in to access this service
@requires: 'authenticated-user'
service CatalogService {
    
    // The 'where createdBy = $user' line ensures account isolation. 
    entity Dataset as projection on my.Dataset {
        *,
        rows : redirected to DatasetRows
    } where createdBy = $user;

    entity DatasetRows as projection on my.DatasetRows;
}