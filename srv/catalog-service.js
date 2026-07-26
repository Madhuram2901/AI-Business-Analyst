const cds = require('@sap/cds');
const Groq = require('groq-sdk'); // Import the Groq SDK

module.exports = cds.service.impl(async function () {
    // 1. Ensure we pull in BOTH Dataset and DatasetRows so we can read the actual data
    const { Dataset, DatasetRows } = this.entities;

    // 2. Initialize Groq (Make sure you have GROQ_API_KEY in your .env file!)
    const groq = new Groq({
        apiKey: process.env.GROQ_API_KEY
    });

    this.on('submitAIChatQuery', async (req) => {
        const { promptText } = req.data;
        console.log(`[AI Analyst] User requested: ${promptText}`);

        try {
            // =========================================================
            // STEP 1: FETCH THE CONTEXT FROM THE DATABASE
            // =========================================================
            
            // Find the most recent dataset uploaded by the currently logged-in user
            const latestDataset = await SELECT.one.from(Dataset)
                .where({ createdBy: req.user.id })
                .orderBy('createdAt desc');

            let contextData = "No dataset context available. Ask the user to upload a dataset first.";
            
            if (latestDataset) {
                // Fetch 5 sample rows of actual data for the AI to read
                const sampleRows = await SELECT.from(DatasetRows)
                    .where({ parentDataset_ID: latestDataset.ID })
                    .limit(5);

                // Extract the stringified JSON rows
                const rawRows = sampleRows.map(row => row.rowData);

                // Construct a neat package of information for the AI
                contextData = `
                Dataset Name: ${latestDataset.fileName}
                Total Rows: ${latestDataset.totalRows}
                Total Columns: ${latestDataset.totalColumns}
                Columns Breakdown: ${latestDataset.numericColumns} Numeric, ${latestDataset.textColumns} Text
                
                Sample Data (First 5 rows):
                [
                  ${rawRows.join(',\n  ')}
                ]
                `;
            }

            // =========================================================
            // STEP 2: BUILD THE INTELLIGENT SYSTEM PROMPT
            // =========================================================
            
            const systemPrompt = `You are an expert Data Business Analyst.
            The user is asking a question about their data. Here is the metadata and a sample of their actual dataset:
            
            ${contextData}

            CRITICAL INSTRUCTION: When answering the user's query, YOU MUST use the exact column names and actual values from the sample data provided above. Provide specific, factual insights based on the columns you see. Never use placeholders.`;

            // =========================================================
            // STEP 3: CALL GROQ WITH THE ENRICHED CONTEXT
            // =========================================================
            
            const chatCompletion = await groq.chat.completions.create({
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: promptText }
                ],
                // You can change this to 'llama3-70b-8192' if you need heavier reasoning
                model: 'llama3-8b-8192', 
                temperature: 0.5
            });

            return chatCompletion.choices[0].message.content;

        } catch (error) {
            console.error('[AI Analyst] Error processing command:', error);
            req.error(500, 'I encountered an issue while trying to communicate with the AI.');
        }
    });
});