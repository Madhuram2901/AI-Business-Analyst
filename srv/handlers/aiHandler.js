const cds = require('@sap/cds');
// Import your new Groq provider
const groqProvider = require('../../ai/providers/groq'); 

module.exports = function(srv) {
    srv.on('submitAIChatQuery', async (req) => {
        const { promptText } = req.data;
        console.log(`[AI Handler] Routing prompt to Groq: "${promptText}"`);
        
        try {
            // 🚀 Call the real Groq API
            const aiResponseText = await groqProvider.generateChatResponse(promptText);
            
            return aiResponseText;

        } catch (error) {
            console.error('[AI Handler] System Error:', error);
            req.error(500, 'The AI module encountered a critical error.');
        }
    });
};