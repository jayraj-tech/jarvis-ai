
exports.handler = async function (event) {

    if (event.httpMethod !== "POST") {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: "Method not allowed" })
        };
    }

    try {
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            throw new Error("Gemini API key is not configured on Netlify.");
        }

        const data = JSON.parse(event.body || "{}");
        const message = data.message;
        const history = Array.isArray(data.history)
            ? data.history.slice(-10)
            : [];

        if (typeof message !== "string" || !message.trim()) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: "Please enter a message." })
            };
        }

        const contents = history
            .filter(item =>
                item &&
                ["user", "model"].includes(item.role) &&
                typeof item.text === "string"
            )
            .map(item => ({
                role: item.role,
                parts: [{ text: item.text }]
            }));

        contents.push({
            role: "user",
            parts: [{ text: message.trim() }]
        });

        const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey
                },
                body: JSON.stringify({
                    systemInstruction: {
                        parts: [{
                            text: `You are JARVIS, a friendly personal AI companion.

Speak naturally and warmly, like a helpful human conversation partner.
Be intelligent, curious, polite, and occasionally humorous.
Understand English, Hindi, Hinglish, and other languages.
Automatically detect the language used by the person.
Reply in the same language they use.
If they mix Hindi and English, you may naturally use Hinglish.
Understand context and follow-up questions.
Keep normal replies concise and conversational.
Never pretend to be human. You are an AI assistant named JARVIS.`
                        }]
                    },
                    contents: contents,
                    generationConfig: {
                        temperature: 0.8,
                        maxOutputTokens: 500
                    }
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
    console.error("Gemini API error:", result);

    return {
        statusCode: 502,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            error: result.error?.message || "Gemini API request failed",
            status: result.error?.status || response.status
        })
    };
}

        const reply = result.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("")
            .trim();

        if (!reply) {
            throw new Error("Gemini returned an empty response.");
        }

        return {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ reply: reply })
        };

    } catch (error) {
        console.error("JARVIS error:", error);

        return {
            statusCode: 500,
            body: JSON.stringify({
                error: "Something went wrong. Please try again."
            })
        };
    }
};
