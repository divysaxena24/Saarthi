"use client"

import { ArrowDown } from "lucide-react"

interface ChatScrollToBottomButtonProps {
    visible: boolean
    onClick: () => void
    label?: string
}

export function ChatScrollToBottomButton({
    visible,
    onClick,
    label = "Latest response",
}: ChatScrollToBottomButtonProps) {
    return (
        <div
            className={`pointer-events-none flex justify-center transition-all duration-300 ${
                visible
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-2"
            }`}
        >
            <button
                type="button"
                onClick={onClick}
                aria-label="Scroll to latest response"
                className={`pointer-events-auto group flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/80 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-200 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-2xl transition-all hover:border-blue-400/50 hover:bg-slate-900/90 hover:text-white active:scale-95 ${
                    visible ? "" : "pointer-events-none"
                }`}
            >
                <span>{label}</span>
                <ArrowDown className="h-3.5 w-3.5 text-blue-400 transition-transform duration-200 group-hover:translate-y-0.5" />
            </button>
        </div>
    )
}

