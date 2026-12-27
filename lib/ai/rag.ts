import crypto from "crypto";
import { InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { bedrockClient } from "@/lib/ai/groq";
import { db } from "@/lib/db/db";
import {
    chatHistoryTable,
    resumeAnalysisTable,
    resumesTable,
    userKnowledgeChunksTable,
} from "@/lib/db/schema";
import { getFullUserProfile } from "@/lib/db/profile";
import { and, desc, eq } from "drizzle-orm";

export type RagSourceType =
    | "profile"
    | "resume_analysis"
    | "resume_built"
    | "chat_history";

interface KnowledgeChunkInput {
    sourceType: RagSourceType;
    sourceId: string;
    chunkIndex: number;
    content: string;
}

export interface RetrievedChunk {
    sourceType: RagSourceType;
    sourceId: string;
    content: string;
    score: number;
}

export interface RagContextResult {
    alwaysOnProfileSummary: string;
    retrievedChunks: RetrievedChunk[];
    formattedContext: string;
}

const TITAN_EMBED_MODEL = "amazon.titan-embed-text-v2:0";
let titanAvailable: boolean | null = null;

function hashContent(content: string): string {
    return crypto.createHash("sha256").update(content).digest("hex");
}

/**
 * Splits long text into overlapping chunks on paragraph/sentence boundaries.
 */
export function chunkText(
    text: string,
    maxChars = 750,
    overlapChars = 120
): string[] {
    const cleaned = text.replace(/\r\n/g, "\n").trim();
    if (!cleaned) return [];
    if (cleaned.length <= maxChars) return [cleaned];

    const chunks: string[] = [];
    let start = 0;

    while (start < cleaned.length) {
        let end = Math.min(start + maxChars, cleaned.length);

        if (end < cleaned.length) {
            const slice = cleaned.slice(start, end);
            const lastBreak = Math.max(
                slice.lastIndexOf("\n\n"),
                slice.lastIndexOf("\n"),
                slice.lastIndexOf(". ")
            );
            if (lastBreak > maxChars * 0.4) {
                end = start + lastBreak + 1;
            }
        }

        const chunk = cleaned.slice(start, end).trim();
        if (chunk) chunks.push(chunk);

        if (end >= cleaned.length) break;
        start = Math.max(end - overlapChars, start + 1);
    }

    return chunks;
}

/**
 * Generates a dense vector embedding via AWS Bedrock Titan Embed v2.
 * Falls back to null if Titan is unavailable so lexical/BM25 retrieval takes over.
 */
async function generateEmbedding(text: string): Promise<number[] | null> {
    if (titanAvailable === false) return null;
    if (!process.env.MY_AWS_ACCESS_KEY_ID || !process.env.MY_AWS_SECRET_ACCESS_KEY) {
        titanAvailable = false;
        return null;
    }

    try {
        const command = new InvokeModelCommand({
            modelId: TITAN_EMBED_MODEL,
            contentType: "application/json",
            accept: "application/json",
            body: JSON.stringify({
                inputText: text.slice(0, 8000),
                dimensions: 256,
                normalize: true,
            }),
        });

        const response = await bedrockClient.send(command);
        const decoded = JSON.parse(new TextDecoder().decode(response.body));
        if (Array.isArray(decoded?.embedding)) {
            titanAvailable = true;
            return decoded.embedding as number[];
        }
        return null;
    } catch (error) {
        console.warn(
            "RAG Titan embedding unavailable, using lexical fallback:",
            error instanceof Error ? error.message : String(error)
        );
        titanAvailable = false;
        return null;
    }
}

function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length || a.length === 0) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
}

const STOP_WORDS = new Set([
    "the", "is", "at", "which", "on", "a", "an", "and", "or", "but", "in",
    "to", "for", "of", "with", "as", "by", "from", "that", "this", "it",
    "be", "are", "was", "were", "have", "has", "had", "do", "does", "did",
    "i", "me", "my", "you", "your", "we", "our", "they", "their", "what",
    "how", "why", "when", "where", "can", "could", "should", "would",
]);

function tokenize(text: string): string[] {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9+#.\s-]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function lexicalSimilarity(queryTokens: string[], docText: string): number {
    if (queryTokens.length === 0) return 0;
    const docTokens = tokenize(docText);
    if (docTokens.length === 0) return 0;

    const docFreq = new Map<string, number>();
    for (const tok of docTokens) {
        docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
    }

    let matches = 0;
    for (const q of queryTokens) {
        if (docFreq.has(q)) {
            matches += 1 + Math.min(docFreq.get(q)! - 1, 2) * 0.25;
        }
    }

    return matches / Math.sqrt(queryTokens.length * Math.max(docTokens.length, 4));
}

/**
 * Collects all profile, resume, and past chat history chunks for a user.
 */
async function buildUserChunks(userEmail: string): Promise<KnowledgeChunkInput[]> {
    const chunks: KnowledgeChunkInput[] = [];

    const [profile, analyzedResumes, builtResumes, chatRows] = await Promise.all([
        getFullUserProfile(userEmail).catch(() => null),
        db
            .select()
            .from(resumeAnalysisTable)
            .where(eq(resumeAnalysisTable.userEmail, userEmail))
            .orderBy(desc(resumeAnalysisTable.createdAt))
            .limit(3),
        db
            .select()
            .from(resumesTable)
            .where(eq(resumesTable.userEmail, userEmail))
            .orderBy(desc(resumesTable.updatedAt))
            .limit(2),
        db
            .select()
            .from(chatHistoryTable)
            .where(eq(chatHistoryTable.userEmail, userEmail))
            .orderBy(desc(chatHistoryTable.createdAt))
            .limit(60),
    ]);

    // 1. Profile chunks
    if (profile) {
        const overviewParts = [
            `Name: ${profile.name || "Unknown"}`,
            profile.currentRole ? `Current Role: ${profile.currentRole}` : "",
            profile.university ? `University: ${profile.university}` : "",
            profile.location ? `Location: ${profile.location}` : "",
            profile.internshipsCount ? `Internships: ${profile.internshipsCount}` : "",
            profile.leetcodeCount ? `LeetCode Solved: ${profile.leetcodeCount}` : "",
            profile.goals?.targetRole ? `Target Role: ${profile.goals.targetRole}` : "",
            profile.goals?.preferredDomain ? `Preferred Domain: ${profile.goals.preferredDomain}` : "",
            profile.goals?.targetCompanies ? `Target Companies: ${profile.goals.targetCompanies}` : "",
            profile.insights?.jobReadinessScore
                ? `Job Readiness Score: ${profile.insights.jobReadinessScore}/100, ATS Score: ${profile.insights.atsScore}/100`
                : "",
        ].filter(Boolean);

        if (overviewParts.length > 0) {
            chunks.push({
                sourceType: "profile",
                sourceId: "profile:overview",
                chunkIndex: 0,
                content: `User Profile Overview:\n${overviewParts.join("\n")}`,
            });
        }

        if (profile.skills && profile.skills.length > 0) {
            const grouped = new Map<string, string[]>();
            for (const s of profile.skills) {
                const list = grouped.get(s.category) || [];
                list.push(s.skillName);
                grouped.set(s.category, list);
            }
            const skillsText = Array.from(grouped.entries())
                .map(([cat, list]) => `${cat}: ${list.join(", ")}`)
                .join("\n");
            chunks.push({
                sourceType: "profile",
                sourceId: "profile:skills",
                chunkIndex: 0,
                content: `User Skills:\n${skillsText}`,
            });
        }

        if (profile.experience && profile.experience.length > 0) {
            profile.experience.forEach((exp, idx) => {
                chunks.push({
                    sourceType: "profile",
                    sourceId: `profile:experience:${exp.id ?? idx}`,
                    chunkIndex: 0,
                    content: `Work Experience - ${exp.role} at ${exp.company} (${exp.startDate || ""} - ${exp.endDate || "Present"})${exp.location ? `, ${exp.location}` : ""}:\n${exp.description || ""}`,
                });
            });
        }

        if (profile.projects && profile.projects.length > 0) {
            profile.projects.forEach((proj, idx) => {
                chunks.push({
                    sourceType: "profile",
                    sourceId: `profile:project:${proj.id ?? idx}`,
                    chunkIndex: 0,
                    content: `Project - ${proj.title} (Tech: ${proj.techStack}):\n${proj.description}`,
                });
            });
        }

        if (profile.education && profile.education.length > 0) {
            const eduText = profile.education
                .map(
                    (e) =>
                        `${e.degree || ""} ${e.fieldOfStudy || ""} at ${e.institution} (${e.startDate || ""} - ${e.endDate || ""})${e.cgpa ? ` CGPA: ${e.cgpa}` : ""}`
                )
                .join("\n");
            chunks.push({
                sourceType: "profile",
                sourceId: "profile:education",
                chunkIndex: 0,
                content: `Education:\n${eduText}`,
            });
        }

        if (profile.achievements && profile.achievements.length > 0) {
            const achText = profile.achievements
                .map((a) => `- ${a.title}${a.description ? `: ${a.description}` : ""}`)
                .join("\n");
            chunks.push({
                sourceType: "profile",
                sourceId: "profile:achievements",
                chunkIndex: 0,
                content: `Achievements:\n${achText}`,
            });
        }
    }

    // 2. Profile Input / Analyzed Resumes
    for (const resume of analyzedResumes) {
        if (!resume.resumeText) continue;
        const header = `Analyzed Resume (${resume.resumeName || `ID ${resume.id}`})`;
        const textChunks = chunkText(resume.resumeText, 750, 120);
        textChunks.forEach((part, idx) => {
            chunks.push({
                sourceType: "resume_analysis",
                sourceId: `resume_analysis:${resume.id}`,
                chunkIndex: idx,
                content: `${header} [Part ${idx + 1}]:\n${part}`,
            });
        });
    }

    // 3. Built Resumes
    for (const built of builtResumes) {
        if (!built.resumeData) continue;
        const textChunks = chunkText(built.resumeData, 750, 100).slice(0, 4);
        textChunks.forEach((part, idx) => {
            chunks.push({
                sourceType: "resume_built",
                sourceId: `resume_built:${built.id}`,
                chunkIndex: idx,
                content: `Built Resume (${built.resumeName}) [Part ${idx + 1}]:\n${part}`,
            });
        });
    }

    // 4. Past Chat History (grouped chronologically per session into Q&A turns)
    const bySession = new Map<string, typeof chatRows>();
    for (const row of [...chatRows].reverse()) {
        const list = bySession.get(row.chatId) || [];
        list.push(row);
        bySession.set(row.chatId, list);
    }

    for (const [chatId, msgs] of bySession.entries()) {
        const title = msgs[0]?.chatTitle || "Career Conversation";
        for (let i = 0; i < msgs.length; i += 2) {
            const pair = msgs.slice(i, i + 2);
            const turnText = pair
                .map((m) => `${m.role === "assistant" ? "Saarthi" : "User"}: ${m.content.slice(0, 500)}`)
                .join("\n");
            chunks.push({
                sourceType: "chat_history",
                sourceId: `chat:${chatId}`,
                chunkIndex: Math.floor(i / 2),
                content: `Past Chat (${title}):\n${turnText}`,
            });
        }
    }

    return chunks;
}

/**
 * Incrementally syncs user profile, resumes, and chat history into `user_knowledge_chunks`.
 * Uses SHA-256 content hashes so unchanged chunks are skipped.
 */
export async function syncUserKnowledgeBase(userEmail: string): Promise<void> {
    if (!userEmail) return;

    const [desiredChunks, existingRows] = await Promise.all([
        buildUserChunks(userEmail),
        db
            .select()
            .from(userKnowledgeChunksTable)
            .where(eq(userKnowledgeChunksTable.userEmail, userEmail)),
    ]);

    const existingMap = new Map<string, (typeof existingRows)[number]>();
    for (const row of existingRows) {
        existingMap.set(`${row.sourceType}|${row.sourceId}|${row.chunkIndex}`, row);
    }

    const desiredKeys = new Set<string>();

    for (const item of desiredChunks) {
        const key = `${item.sourceType}|${item.sourceId}|${item.chunkIndex}`;
        desiredKeys.add(key);

        const contentHash = hashContent(item.content);
        const existing = existingMap.get(key);

        if (existing && existing.contentHash === contentHash) {
            continue;
        }

        const vector = await generateEmbedding(item.content);
        const serializedEmbedding = vector ? JSON.stringify(vector) : null;

        if (existing) {
            await db
                .update(userKnowledgeChunksTable)
                .set({
                    content: item.content,
                    embedding: serializedEmbedding,
                    contentHash,
                    updatedAt: new Date(),
                })
                .where(eq(userKnowledgeChunksTable.id, existing.id));
        } else {
            await db.insert(userKnowledgeChunksTable).values({
                userEmail,
                sourceType: item.sourceType,
                sourceId: item.sourceId,
                chunkIndex: item.chunkIndex,
                content: item.content,
                embedding: serializedEmbedding,
                contentHash,
            });
        }
    }

    // Remove stale chunks that no longer exist in profile/resumes/chat
    for (const row of existingRows) {
        const key = `${row.sourceType}|${row.sourceId}|${row.chunkIndex}`;
        if (!desiredKeys.has(key)) {
            await db
                .delete(userKnowledgeChunksTable)
                .where(
                    and(
                        eq(userKnowledgeChunksTable.id, row.id),
                        eq(userKnowledgeChunksTable.userEmail, userEmail)
                    )
                );
        }
    }
}

/**
 * Retrieves always-on profile summary + top-K semantically/lexically relevant chunks
 * across profile, resumes, and past chat history.
 */
export async function retrieveRagContext(
    userEmail: string,
    query: string,
    topK = 8
): Promise<RagContextResult> {
    await syncUserKnowledgeBase(userEmail);

    const rows = await db
        .select()
        .from(userKnowledgeChunksTable)
        .where(eq(userKnowledgeChunksTable.userEmail, userEmail));

    if (rows.length === 0) {
        return {
            alwaysOnProfileSummary: "",
            retrievedChunks: [],
            formattedContext: "",
        };
    }

    const alwaysOnIds = new Set(["profile:overview", "profile:skills"]);
    const alwaysOnParts = rows
        .filter((r) => alwaysOnIds.has(r.sourceId))
        .map((r) => r.content);
    const alwaysOnProfileSummary = alwaysOnParts.join("\n\n");

    const queryEmbedding = await generateEmbedding(query || "career profile resume goals");
    const queryTokens = tokenize(query || "career profile resume goals");
    const hasQueryEmbedding = Boolean(queryEmbedding);

    const scored: (RetrievedChunk & { usedVector: boolean })[] = rows
        .filter((r) => !alwaysOnIds.has(r.sourceId))
        .map((r) => {
            let vectorScore = 0;
            const usedVector = Boolean(hasQueryEmbedding && r.embedding);
            if (usedVector && queryEmbedding && r.embedding) {
                try {
                    const docVec = JSON.parse(r.embedding) as number[];
                    vectorScore = cosineSimilarity(queryEmbedding, docVec);
                } catch {
                    vectorScore = 0;
                }
            }
            const lexScore = lexicalSimilarity(queryTokens, r.content);
            const score = usedVector
                ? vectorScore * 0.75 + lexScore * 0.25
                : lexScore;

            return {
                sourceType: r.sourceType as RagSourceType,
                sourceId: r.sourceId,
                content: r.content,
                score,
                usedVector,
            };
        });

    // Drop irrelevant chunks below minimum similarity threshold to prevent context pollution & hallucination
    const relevant = scored
        .filter((c) => c.score >= (c.usedVector ? 0.22 : 0.05))
        .sort((a, b) => b.score - a.score);

    // Ensure source diversity among relevant chunks only
    const selected: RetrievedChunk[] = [];
    const seenContent = new Set<string>();
    const quotas: Record<RagSourceType, number> = {
        resume_analysis: 3,
        profile: 2,
        chat_history: 2,
        resume_built: 1,
    };

    for (const source of Object.keys(quotas) as RagSourceType[]) {
        const candidates = relevant.filter((c) => c.sourceType === source).slice(0, quotas[source]);
        for (const c of candidates) {
            if (!seenContent.has(c.content)) {
                selected.push({ sourceType: c.sourceType, sourceId: c.sourceId, content: c.content, score: c.score });
                seenContent.add(c.content);
            }
        }
    }

    for (const c of relevant) {
        if (selected.length >= topK) break;
        if (!seenContent.has(c.content)) {
            selected.push({ sourceType: c.sourceType, sourceId: c.sourceId, content: c.content, score: c.score });
            seenContent.add(c.content);
        }
    }

    const formattedSections: string[] = [];
    if (alwaysOnProfileSummary) {
        formattedSections.push(`--- [ALWAYS-ON USER PROFILE CONTEXT] ---\n${alwaysOnProfileSummary}`);
    }
    if (selected.length > 0) {
        formattedSections.push(
            `--- [RETRIEVED RAG CONTEXT (RESUME, PROFILE & PAST CHATS)] ---\n${selected
                .map((c, idx) => `[#${idx + 1} | ${c.sourceType}] ${c.content}`)
                .join("\n\n")}`
        );
    }

    return {
        alwaysOnProfileSummary,
        retrievedChunks: selected,
        formattedContext: formattedSections.join("\n\n"),
    };
}

