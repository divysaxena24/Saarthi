import { NextRequest, NextResponse } from "next/server";
// Use pdf-parse-fork which is more stable in Next.js environments
import pdf from "pdf-parse-fork";
import { chatWithGroq } from "@/lib/ai/groq";
import { MODELS } from "@/lib/ai/models";
import { db } from "@/lib/db/db";
import { currentUser } from "@clerk/nextjs/server";
import { resumeAnalysisTable } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { checkRateLimit, getRequestIP, AI_RATE_LIMIT } from "@/lib/rate-limit";
import { retrieveRagContext } from "@/lib/ai/rag";
import { getFullUserProfile } from "@/lib/db/profile";

export async function POST(req: NextRequest) {
    try {
        // Rate limit check
        const ip = getRequestIP(req);
        const { limited, resetIn } = checkRateLimit(`chat:${ip}`, AI_RATE_LIMIT);
        if (limited) {
            return NextResponse.json(
                { error: `Too many requests. Please try again in ${resetIn} seconds.` },
                { status: 429 }
            );
        }

        const clerkUser = await currentUser();
        const userEmail = clerkUser?.primaryEmailAddress?.emailAddress;

        const body = await req.json();
        const { userInput, fileBase64, fileType, fileName, conversationHistory } = body;

        if (!userInput && !fileBase64 && (!conversationHistory || conversationHistory.length === 0)) {
            return NextResponse.json({ error: "Input or file is required" }, { status: 400 });
        }

        // Retrieve always-on Profile + RAG Context (Profile, Input Resume, Past Chat History)
        let ragContextText = "";
        const ragSources: { sourceType: string; label: string; snippet?: string }[] = [];
        const seenSourceLabels = new Set<string>();
        const pushSource = (sourceType: string, label: string, snippet?: string) => {
            const key = `${sourceType}:${label}`;
            if (seenSourceLabels.has(key)) return;
            seenSourceLabels.add(key);
            ragSources.push({
                sourceType,
                label,
                snippet: snippet ? snippet.replace(/\s+/g, " ").slice(0, 180) : undefined,
            });
        };

        if (userEmail) {
            try {
                const rag = await retrieveRagContext(
                    userEmail,
                    userInput || "career mentorship resume profile"
                );
                ragContextText = rag.formattedContext;
                if (rag.alwaysOnProfileSummary) {
                    pushSource("profile", "Profile Details", rag.alwaysOnProfileSummary);
                }
                for (const chunk of rag.retrievedChunks) {
                    let label = "Knowledge Base";
                    if (chunk.sourceType === "resume_analysis") {
                        label = "Resume Details";
                    } else if (chunk.sourceType === "resume_built") {
                        label = "Built Resume";
                    } else if (chunk.sourceType === "chat_history") {
                        label = "Past Chat History";
                    } else if (chunk.sourceType === "profile") {
                        if (chunk.sourceId.startsWith("profile:experience")) label = "Profile Experience";
                        else if (chunk.sourceId.startsWith("profile:project")) label = "Profile Projects";
                        else if (chunk.sourceId === "profile:education") label = "Profile Education";
                        else if (chunk.sourceId === "profile:achievements") label = "Profile Achievements";
                        else label = "Profile Details";
                    }
                    pushSource(chunk.sourceType, label, chunk.content);
                }
            } catch (ragError) {
                console.warn(
                    "RAG retrieval fallback to profile & latest resume:",
                    ragError instanceof Error ? ragError.message : String(ragError)
                );
                const [fallbackProfile, latestResumeRows] = await Promise.all([
                    getFullUserProfile(userEmail).catch(() => null),
                    db.select()
                        .from(resumeAnalysisTable)
                        .where(eq(resumeAnalysisTable.userEmail, userEmail))
                        .orderBy(desc(resumeAnalysisTable.createdAt))
                        .limit(1),
                ]);
                const latestResume = latestResumeRows[0];
                const fallbackParts: string[] = [];

                if (fallbackProfile) {
                    const summary = [
                        fallbackProfile.name ? `Name: ${fallbackProfile.name}` : "",
                        fallbackProfile.currentRole ? `Role: ${fallbackProfile.currentRole}` : "",
                        fallbackProfile.university ? `University: ${fallbackProfile.university}` : "",
                        fallbackProfile.skills?.length
                            ? `Skills: ${fallbackProfile.skills.map((s) => s.skillName).join(", ")}`
                            : "",
                    ].filter(Boolean).join("\n");
                    if (summary) {
                        fallbackParts.push(`--- [PROFILE DETAILS] ---\n${summary}`);
                        pushSource("profile", "Profile Details", summary);
                    }
                }

                if (latestResume?.resumeText) {
                    fallbackParts.push(`--- [RESUME DETAILS] ---\n${latestResume.resumeText}`);
                    pushSource(
                        "resume_analysis",
                        latestResume.resumeName ? `Resume Details (${latestResume.resumeName})` : "Resume Details",
                        latestResume.resumeText
                    );
                }

                ragContextText = fallbackParts.join("\n\n");
            }
        }

        // Detect whether the user explicitly requested a mock interview / quiz session
        const combinedRecent = [
            userInput || "",
            ...(Array.isArray(conversationHistory)
                ? conversationHistory.slice(-4).map((m: { role?: string; content?: unknown }) =>
                    m?.role === "user" && typeof m.content === "string" ? m.content : ""
                )
                : []),
        ].join(" ").toLowerCase();

        const isInterviewMode = /\b(mock interview|interview me|practice interview|ask me (a |an |some )?(interview )?question|quiz me|test my knowledge|behavioral question|technical question)\b/i.test(
            userInput || ""
        ) || (
                /\b(mock interview|interview me|practice interview|quiz me)\b/i.test(combinedRecent) &&
                !/\b(stop interview|end interview|exit interview)\b/i.test(userInput || "")
            );

        const modeInstructions = isInterviewMode
            ? `ACTIVE MODE: MOCK INTERVIEW
        - Ask exactly ONE sharp technical or behavioral question at a time.
        - Base the question on real skills/projects from the retrieved context if available.
        - If the user just answered your previous question, evaluate it first using: "Strength: [X], Weakness: [Y], Advice: [Z]", then ask the next question.`
            : `ACTIVE MODE: DIRECT CAREER GUIDANCE
        - Answer the user's question DIRECTLY, accurately, and concisely first.
        - Do NOT turn a general or factual question into an interview quiz question.
        - Only mention the user's profile, resume, or past chats when directly relevant to answering their specific question. Never force-fit unrelated projects.`;

        const systemPrompt = `
        You are Saarthi, an elite Technical Recruiter and Career Strategist.

        TONE & BEHAVIOR:
        - Professional, concise, and analytical.
        - NO conversational filler (e.g., "I understand your point").
        - NO long essays. Keep answers focused (max 2-3 short paragraphs or clean bullet points).
        - Use bolding for key takeaways and action items.
        - NEVER use em dashes (—) or en dashes (–); always use a normal hyphen (-).

        GROUNDING & ANTI-HALLUCINATION RULES:
        - Only state facts about the user's background, projects, metrics, or past chats that explicitly appear in the CONTEXT below.
        - Never invent technologies, metrics, companies, or project details. If something isn't in the context, do not assume it.
        - If a general question asks about industry trends or skills, answer it directly using real-world knowledge; optionally note relevant gaps or matches against the user's profile.

        ${modeInstructions}

        ${ragContextText ? `CONTEXT:\n${ragContextText}` : "CONTEXT: No user profile/resume context available yet. Give practical, direct advice."}
        `;

        let activeModel = MODELS.FAST_REASONING;
        let finalMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
            { role: "system", content: systemPrompt }
        ];

        // Process File If Attached
        let appendedText = "";

        if (fileBase64 && fileType) {
            if (fileType === "application/pdf") {
                try {
                    const buffer = Buffer.from(fileBase64, "base64");
                    // Safety check for pdfParse
                    const pdfParse = typeof pdf === 'function' ? pdf : (pdf as unknown as { default: any }).default || pdf;
                    const data = await pdfParse(buffer);
                    appendedText = `\n\n--- [Attached PDF Document: ${fileName || "Document.pdf"}] ---\n${data.text}\n---`;
                    pushSource("attached_file", fileName || "Attached PDF", data.text);
                } catch (pdfError: unknown) {
                    console.error("PDF Parsing Error:", pdfError instanceof Error ? pdfError.message : "Unknown error");
                    return NextResponse.json({ error: "Failed to parse PDF document. Please ensure it's not password protected." }, { status: 422 });
                }
            } else if (fileType.startsWith("text/")) {
                const text = Buffer.from(fileBase64, "base64").toString("utf-8");
                appendedText = `\n\n--- [Attached Text Document: ${fileName || "Document.txt"}] ---\n${text}\n---`;
                pushSource("attached_file", fileName || "Attached TXT", text);
            } else {
                return NextResponse.json({ error: "Unsupported file format. Please upload a PDF or TXT file." }, { status: 400 });
            }
        }

        const userText = (userInput || "Please analyze the attached file.") + appendedText;

        // Append past history to the finalMessages array before adding the latest message
        // [TPM OPTIMIZATION]: Limit history to last 10 messages (approx 5 conversational rounds)
        if (conversationHistory && Array.isArray(conversationHistory)) {
            const historicalWindow = conversationHistory.slice(-10);

            // Take all but the last message (which is the current user input handled below)
            const priorMessages = historicalWindow.slice(0, -1).map((msg: { role: string; content: string | { type: string; text: string }[] }) => {
                let textContent = "";
                if (typeof msg.content === "string") {
                    textContent = msg.content;
                } else if (Array.isArray(msg.content)) {
                    // Extract text parts from multi-modal content for history stability
                    textContent = msg.content
                        .map((part) => {
                            if (typeof part === 'string') return part;
                            if (part && typeof part === 'object' && 'text' in part) return part.text;
                            return '';
                        })
                        .filter(Boolean)
                        .join("\n");
                } else {
                    textContent = String(msg.content || "");
                }

                return {
                    role: (msg.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
                    content: textContent || " " // Ensure non-empty string
                };
            });
            finalMessages.push(...priorMessages);
        }

        finalMessages.push({
            role: "user",
            content: userText
        });

        // Using robust Groq handler with built-in retries and model failover
        const data = await chatWithGroq(finalMessages, {
            model: activeModel,
            temperature: 0.7,
            max_tokens: 1024,
        });

        if (!data?.choices?.[0]?.message?.content) {
            throw new Error("Invalid response structure from AI provider");
        }

        const rawAiResponse = data.choices[0].message.content;
        // Guarantee no em dash or en dash appears in any response
        const aiResponse = rawAiResponse.replace(/[—–]/g, "-");

        return NextResponse.json({ output: aiResponse, sources: ragSources });

    } catch (error: unknown) {
        // chatWithGroq already logs errors, but we catch them for the HTTP response
        const err = error as {
            response?: {
                status?: number;
                data?: { error?: { message?: string } }
            };
            message?: string
        };
        const status = err.response?.status || 500;
        const groqError = err.response?.data?.error?.message;

        return NextResponse.json({
            error: groqError || err.message || "Internal Server Error"
        }, { status });
    }
}
