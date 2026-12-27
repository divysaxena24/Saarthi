"use client"

import { FileText, User, MessageSquare, Paperclip, Sparkles, FileCheck } from "lucide-react"

export type ChatSourceType =
    | "profile"
    | "resume_analysis"
    | "resume_built"
    | "chat_history"
    | "attached_file"
    | "general_ai"

export interface ChatSource {
    sourceType: ChatSourceType
    label: string
    snippet?: string
}

interface ChatMessageSourcesProps {
    sources?: ChatSource[]
}

const SOURCE_STYLES: Record<
    ChatSourceType,
    { badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
    profile: {
        badge: "border-blue-400/40 bg-blue-500/15 text-blue-200",
        icon: User,
    },
    resume_analysis: {
        badge: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
        icon: FileText,
    },
    resume_built: {
        badge: "border-teal-400/40 bg-teal-500/15 text-teal-200",
        icon: FileCheck,
    },
    chat_history: {
        badge: "border-purple-400/40 bg-purple-500/15 text-purple-200",
        icon: MessageSquare,
    },
    attached_file: {
        badge: "border-amber-400/40 bg-amber-500/15 text-amber-200",
        icon: Paperclip,
    },
    general_ai: {
        badge: "border-slate-400/30 bg-slate-500/15 text-slate-300",
        icon: Sparkles,
    },
}

export function ChatMessageSources({ sources }: ChatMessageSourcesProps) {
    if (!sources || sources.length === 0) {
        return null
    }

    return (
        <div className="mt-4 pt-3 border-t border-white/10">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">
                Evidence Sources
            </div>
            <div className="flex flex-wrap gap-2">
                {sources.map((src, idx) => {
                    const style = SOURCE_STYLES[src.sourceType] || SOURCE_STYLES.general_ai
                    const Icon = style.icon
                    return (
                        <span
                            key={`${src.sourceType}-${src.label}-${idx}`}
                            title={src.snippet || src.label}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide ${style.badge}`}
                        >
                            <Icon className="h-3 w-3 shrink-0" />
                            <span>{src.label}</span>
                        </span>
                    )
                })}
            </div>
        </div>
    )
}

