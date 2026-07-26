service AIService {
    
    // The action that your UI5 datasetService.js is calling
    action submitAIChatQuery(promptText: String) returns String;

}