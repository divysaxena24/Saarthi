"use client"

import { useState } from "react"
import { Check, Copy, Share2 } from "lucide-react"
import { toast } from "sonner"

interface ChatMessageActionsProps {
    content: string
    chatId?: string | null
    onShareFallback?: () => void
}

export function ChatMessageActions({
    content,
    chatId,
    onShareFallback,
}: ChatMessageActionsProps) {
    const [copied, setCopied] = useState(false)

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(content)
            setCopied(true)
            toast.success("Response copied to clipboard")
            setTimeout(() => setCopied(false), 1800)
        } catch {
            toast.error("Failed to copy response")
        }
    }

    const handleShare = async () => {
        const shareUrl = chatId ? `${window.location.origin}/share/${chatId}` : undefined
        try {
            if (typeof navigator !== "undefined" && navigator.share) {
                await navigator.share({
                    title: "Saarthi AI Response",
                    text: content,
                    ...(shareUrl ? { url: shareUrl } : {}),
                })
                return
            }
            if (onShareFallback) {
                onShareFallback()
                return
            }
            await navigator.clipboard.writeText(shareUrl ? `${content}\n\n${shareUrl}` : content)
            toast.success("Response copied for sharing")
        } catch (error) {
            // Ignore user-cancelled share sheets
            if (error instanceof Error && error.name === "AbortError") return
            try {
                await navigator.clipboard.writeText(content)
                toast.success("Response copied for sharing")
            } catch {
                toast.error("Failed to share response")
            }
        }
    }

    return (
        <div className="flex items-center gap-2 pt-4 mt-4 border-t border-white/10">
            <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300 transition-all hover:border-blue-400/40 hover:bg-white/10 hover:text-white active:scale-95"
            >
                {copied ? (
                    <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                    </>
                ) : (
                    <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                    </>
                )}
            </button>
            <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300 transition-all hover:border-purple-400/40 hover:bg-white/10 hover:text-white active:scale-95"
            >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
            </button>
        </div>
    )
}

