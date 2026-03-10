'use client'

import { useState, useRef, useEffect, useTransition, useCallback } from 'react'
import { Send } from 'lucide-react'
import { sendMessage } from './actions'
import { useRealtimeSubscription } from '@/hooks/use-realtime'

interface Message {
  id: string
  content: string
  created_at: string
  sender_id: string
  senderName: string
}

interface MessagesClientProps {
  municipalityId: string
  municipalityName: string
  currentUserId: string
  initialMessages: Message[]
  profileMap: Record<string, string>
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

  if (diffDays === 0) return time
  if (diffDays === 1) return `Ontem ${time}`
  if (diffDays < 7) return `${date.toLocaleDateString('pt-BR', { weekday: 'short' })} ${time}`
  return `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${time}`
}

export function MessagesClient({
  municipalityId,
  municipalityName,
  currentUserId,
  initialMessages,
  profileMap,
}: MessagesClientProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [input, setInput] = useState('')
  const [isPending, startTransition] = useTransition()
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages.length, scrollToBottom])

  // Realtime subscription for new messages
  useRealtimeSubscription<{
    id: string
    content: string
    created_at: string
    sender_id: string
    municipality_id: string
  }>(
    'messages',
    `municipality_id=eq.${municipalityId}`,
    {
      onInsert: useCallback((newMsg: { id: string; content: string; created_at: string; sender_id: string }) => {
        setMessages(prev => {
          // Avoid duplicates (from optimistic update)
          if (prev.some(m => m.id === newMsg.id)) return prev
          return [...prev, {
            id: newMsg.id,
            content: newMsg.content,
            created_at: newMsg.created_at,
            sender_id: newMsg.sender_id,
            senderName: profileMap[newMsg.sender_id] || 'Usuário',
          }]
        })
      }, [profileMap]),
    }
  )

  function handleSend() {
    const content = input.trim()
    if (!content) return

    // Optimistic update
    const optimisticMsg: Message = {
      id: `optimistic-${Date.now()}`,
      content,
      created_at: new Date().toISOString(),
      sender_id: currentUserId,
      senderName: profileMap[currentUserId] || 'Você',
    }
    setMessages(prev => [...prev, optimisticMsg])
    setInput('')
    inputRef.current?.focus()

    startTransition(async () => {
      const result = await sendMessage(municipalityId, content)
      if (result?.error) {
        // Remove optimistic message on error
        setMessages(prev => prev.filter(m => m.id !== optimisticMsg.id))
      }
    })
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col flex-1 bg-card rounded-xl border border-border/50 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-white/[0.06] flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-assesi-green/10 flex items-center justify-center">
          <span className="text-sm">💬</span>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white/90">{municipalityName}</h3>
          <p className="text-[11px] text-white/40">Canal de mensagens</p>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-white/30 text-sm">Nenhuma mensagem ainda. Inicie a conversa!</p>
          </div>
        ) : (
          messages.map(msg => {
            const isOwn = msg.sender_id === currentUserId
            return (
              <div
                key={msg.id}
                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[75%] ${isOwn ? 'items-end' : 'items-start'}`}>
                  {!isOwn && (
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
                        <span className="text-[10px] font-semibold text-white/60">
                          {msg.senderName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-[11px] text-white/40 font-medium">{msg.senderName}</span>
                    </div>
                  )}
                  <div
                    className={`rounded-2xl px-4 py-2.5 ${
                      isOwn
                        ? 'bg-assesi-green/20 text-white/90 rounded-br-md'
                        : 'bg-white/[0.04] text-white/80 rounded-bl-md'
                    }`}
                  >
                    <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>
                  </div>
                  <p className={`text-[10px] text-white/25 mt-1 ${isOwn ? 'text-right' : 'text-left'}`}>
                    {formatTime(msg.created_at)}
                  </p>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-white/[0.06]">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Digite sua mensagem..."
            rows={1}
            className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-2.5 text-[13px] text-white/90 placeholder:text-white/25 resize-none focus:outline-none focus:border-assesi-green/40 transition-colors"
            style={{ maxHeight: '120px' }}
            onInput={e => {
              const target = e.target as HTMLTextAreaElement
              target.style.height = 'auto'
              target.style.height = Math.min(target.scrollHeight, 120) + 'px'
            }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isPending}
            className="w-10 h-10 rounded-xl bg-assesi-green/20 hover:bg-assesi-green/30 disabled:opacity-30 disabled:hover:bg-assesi-green/20 flex items-center justify-center transition-colors flex-shrink-0"
          >
            <Send className="w-4 h-4 text-assesi-green" />
          </button>
        </div>
      </div>
    </div>
  )
}
