const Groq = require("groq-sdk");

// Securely read API key from environment variables, fallback to key string if env is unset
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY || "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" 
});

module.exports = {
    generateChatResponse: async function (promptText) {
        try {
            const chatCompletion = await groq.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You are an expert AI Business Analyst integrated into an SAP UI5 dashboard. Provide helpful, concise, and accurate data insights. STRICT FORMATTING RULE: Format your response using clean, simple HTML tags like <b>bold text</b>, <p>paragraphs</p>, <ul><li>bullet points</li></ul>, and <br/> line breaks for structure. NEVER use markdown syntax (do NOT use **, *, #, or markdown lists)."
                    },
                    {
                        role: "user",
                        content: promptText
                    }
                ],
                model: "llama-3.3-70b-versatile", 
                temperature: 0.5,
            });
            
            return chatCompletion.choices[0]?.message?.content || "<p>Empty response generated.</p>";
            
        } catch (error) {
            console.error("\n====== GROQ API CRASH ======");
            console.error("Error Message:", error.message);
            console.error("============================\n");
            
            return `<b>System Warning:</b> Groq API request failed (${error.message}). Please verify connection settings.`;
        }
    }
};