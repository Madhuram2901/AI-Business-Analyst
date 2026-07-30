const cds = require('@sap/cds');
const Groq = require('groq-sdk');

module.exports = cds.service.impl(async function () {
    const { Dataset, DatasetRows } = this.entities;

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    this.on('submitAIChatQuery', async (req) => {
        const { promptText } = req.data;
        
        // EMERGENCY EXTRACTOR: Get just your pure question
        let pureQuestion = promptText;
        if (promptText.includes('User Message:')) {
            pureQuestion = promptText.split('\n')[0].replace('User Message:', '').replace(/"/g, '').trim();
        }
        
        // 🚨 CRITICAL TEST: This MUST print in your terminal! 🚨
        console.log(`\n\n🎯 PURE QUESTION RECEIVED: ${pureQuestion}\n\n`);

        try {
            const latestDataset = await SELECT.one.from(Dataset).orderBy('createdAt desc');
            if (!latestDataset) return "Upload a dataset first!";

            const sampleRows = await SELECT.from(DatasetRows).where({ parentDataset_ID: latestDataset.ID }).orderBy('rowIndex asc').limit(15);

            let sampleText = "No data.";
            if (sampleRows.length > 0) {
                const parsed = sampleRows.map(r => { try { return JSON.parse(r.rowData); } catch(e) { return {}; } });
                const keys = Object.keys(parsed[0]);
                sampleText = keys.join(" | ") + "\n" + parsed.map(r => keys.map(k => r[k] !== undefined ? r[k] : "").join(" | ")).join("\n");
            }

            const chatCompletion = await groq.chat.completions.create({
                model: 'llama-3.3-70b-versatile', 
                temperature: 0.0,
                messages: [
                    { 
                        role: 'system', 
                        content: `You are a strict text-reader. 
READ THIS EXACT TABLE. IT IS YOUR ONLY SOURCE OF TRUTH:
====================================
${sampleText}
====================================
RULES:
1. Answer the question using ONLY the exact numbers from the table above.
2. DO NOT output blanks.
3. DO NOT output action plans like "I will query...".
4. Format strictly with HTML: <p>, <b>, <ul>, <li>.` 
                    },
                    { role: 'user', content: pureQuestion }
                ]
            });

            let ans = chatCompletion.choices[0].message.content;
            return ans.replace(/<([^>]+)>/g, (m, inner) => ['p','/p','b','/b','ul','/ul','li','/li','br','br/'].includes(inner.trim().toLowerCase()) ? m : "'" + inner + "'");

        } catch (error) {
            console.error(error);
            return 'Error communicating with AI.';
        }
    });
});