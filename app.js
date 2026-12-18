/* ==========================================================================
   Mini WhatsApp — Application Logic
   Zero-dependency, localStorage-persisted, accessible interactive chat app
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "mini_whatsapp_state_v1";
  const { QUICK_REACTIONS, AVATAR_COLORS, EMOJI_CATEGORIES, createSeedState, generateReply } = window.WA_DATA;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  let state = loadState();
  let currentFilter = "all";
  let chatSearchQuery = "";
  let inChatSearchQuery = "";
  let replyingTo = null; // { msgId, author, text }
  let typingByChat = {}; // chatId -> string label or null
  let pendingReactionMsgId = null;
  let activeEmojiTab = EMOJI_CATEGORIES[0].id;
  let activeDrawer = null; // 'info' | 'search' | 'starred' | null
  let playingVoiceId = null;
  let voicePlayTimer = null;
  let recordingState = null; // { startTime, timer, stream, recorder, chunks }
  let callTimer = null;
  let callRingTimeout = null;
  let callSeconds = 0;
  let activeStoryId = null;
  let storyAutoTimer = null;
  let audioCtx = null;

  // DOM Cache
  const $ = (id) => document.getElementById(id);
  const el = {
    appShell: $("appShell"),
    myAvatar: $("myAvatar"),
    profileBtn: $("profileBtn"),
    statusBtn: $("statusBtn"),
    statusUnreadDot: $("statusUnreadDot"),
    newChatBtn: $("newChatBtn"),
    emptyNewChatBtn: $("emptyNewChatBtn"),
    themeToggleBtn: $("themeToggleBtn"),
    sidebarMenuBtn: $("sidebarMenuBtn"),
    sidebarMenu: $("sidebarMenu"),
    chatSearchInput: $("chatSearchInput"),
    clearChatSearchBtn: $("clearChatSearchBtn"),
    filterPills: $("filterPills"),
    chatList: $("chatList"),

    emptyState: $("emptyState"),
    activeChat: $("activeChat"),
    mobileBackBtn: $("mobileBackBtn"),
    openInfoBtn: $("openInfoBtn"),
    activeChatAvatar: $("activeChatAvatar"),
    activeChatName: $("activeChatName"),
    activeChatStatus: $("activeChatStatus"),
    voiceCallBtn: $("voiceCallBtn"),
    videoCallBtn: $("videoCallBtn"),
    inChatSearchBtn: $("inChatSearchBtn"),
    chatMenuBtn: $("chatMenuBtn"),
    chatMenu: $("chatMenu"),
    menuPinBtn: $("menuPinBtn"),
    menuMuteBtn: $("menuMuteBtn"),

    messagesScroll: $("messagesScroll"),
    messagesContainer: $("messagesContainer"),
    scrollBottomBtn: $("scrollBottomBtn"),
    scrollUnreadBadge: $("scrollUnreadBadge"),

    replyBar: $("replyBar"),
    replyBarAuthor: $("replyBarAuthor"),
    replyBarText: $("replyBarText"),
    cancelReplyBtn: $("cancelReplyBtn"),

    composerBar: $("composerBar"),
    emojiBtn: $("emojiBtn"),
    emojiPopover: $("emojiPopover"),
    emojiTabs: $("emojiTabs"),
    emojiGrid: $("emojiGrid"),
    attachBtn: $("attachBtn"),
    attachPopover: $("attachPopover"),
    attachImageBtn: $("attachImageBtn"),
    attachPollBtn: $("attachPollBtn"),
    attachCameraBtn: $("attachCameraBtn"),
    imageFileInput: $("imageFileInput"),
    messageInput: $("messageInput"),
    sendOrMicBtn: $("sendOrMicBtn"),

    recordingBar: $("recordingBar"),
    cancelRecordingBtn: $("cancelRecordingBtn"),
    recordingTimer: $("recordingTimer"),
    sendRecordingBtn: $("sendRecordingBtn"),

    sideDrawer: $("sideDrawer"),
    closeDrawerBtn: $("closeDrawerBtn"),
    drawerTitle: $("drawerTitle"),
    drawerBody: $("drawerBody"),

    reactionPicker: $("reactionPicker"),

    modalBackdrop: $("modalBackdrop"),
    modalTitle: $("modalTitle"),
    modalBody: $("modalBody"),
    modalCloseBtn: $("modalCloseBtn"),

    storyOverlay: $("storyOverlay"),
    closeStoryBtn: $("closeStoryBtn"),
    storyList: $("storyList"),
    storyStage: $("storyStage"),

    callOverlay: $("callOverlay"),
    callTypeBadge: $("callTypeBadge"),
    callAvatar: $("callAvatar"),
    callName: $("callName"),
    callStatus: $("callStatus"),
    callMuteBtn: $("callMuteBtn"),
    callSpeakerBtn: $("callSpeakerBtn"),
    callEndBtn: $("callEndBtn"),

    lightboxOverlay: $("lightboxOverlay"),
    lightboxCloseBtn: $("lightboxCloseBtn"),
    lightboxImg: $("lightboxImg"),
    lightboxCaption: $("lightboxCaption"),

    toastStack: $("toastStack")
  };

  // ---------------------------------------------------------------------------
  // Utilities & Persistence
  // ---------------------------------------------------------------------------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.chats) && parsed.chats.length > 0) {
          return parsed;
        }
      }
    } catch (_) {
      // Fallback to fresh seed
    }
    return createSeedState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors (e.g., very large images)
    }
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function linkify(text) {
    const safe = escapeHtml(text);
    return safe.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
    );
  }

  function initialsOf(name) {
    const parts = (name || "?").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function formatDateDivider(ts) {
    const d = new Date(ts);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYesterday = startToday - 86400000;
    if (ts >= startToday) return "TODAY";
    if (ts >= startYesterday) return "YESTERDAY";
    return d.toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" }).toUpperCase();
  }

  function formatListTime(ts) {
    if (!ts) return "";
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYesterday = startToday - 86400000;
    if (ts >= startToday) return formatTime(ts);
    if (ts >= startYesterday) return "Yesterday";
    return new Date(ts).toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function getActiveChat() {
    return state.chats.find((c) => c.id === state.activeChatId) || null;
  }

  function getLastMessage(chat) {
    return chat.messages.length ? chat.messages[chat.messages.length - 1] : null;
  }

  function summarizeMessage(msg) {
    if (!msg) return "No messages yet";
    if (msg.deleted) return "This message was deleted";
    if (msg.type === "image") return msg.text ? `📷 ${msg.text}` : "📷 Photo";
    if (msg.type === "voice") return `🎤 Voice message (${formatDuration(msg.duration)})`;
    if (msg.type === "poll") return `📊 Poll: ${msg.question}`;
    return msg.text || "";
  }

  function toast(message) {
    const div = document.createElement("div");
    div.className = "toast";
    div.setAttribute("role", "status");
    div.textContent = message;
    el.toastStack.appendChild(div);
    setTimeout(() => {
      div.style.opacity = "0";
      div.style.transition = "opacity 0.2s ease";
      setTimeout(() => div.remove(), 220);
    }, 2600);
  }

  function playSubtlePop(freq = 560) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.035, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.11);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch (_) {}
  }

  // SVG Helpers
  function tickSvg(status) {
    if (status === "sent") {
      return `<span class="tick-icon" aria-label="Sent"><svg viewBox="0 0 16 11" width="14" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 6.2 5 9.5 11.5 1.8"/></svg></span>`;
    }
    const cls = status === "read" ? "tick-icon read" : "tick-icon";
    const label = status === "read" ? "Read" : "Delivered";
    return `<span class="${cls}" aria-label="${label}"><svg viewBox="0 0 18 11" width="16" height="10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1.2 6.2 4.5 9.5 10.5 1.8"/><path d="M6.4 6.2 9.7 9.5 15.8 1.8"/></svg></span>`;
  }

  function avatarMarkup(initials, color, sizeClass = "avatar-md") {
    return `<span class="avatar ${sizeClass}" style="background:${escapeHtml(color || "#00a884")}">${escapeHtml(initials || "?")}</span>`;
  }

  // ---------------------------------------------------------------------------
  // Theme & Profile
  // ---------------------------------------------------------------------------
  function applyTheme() {
    const theme = state.theme === "dark" ? "dark" : "light";
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", theme);
    const label = isDark ? "Switch to light mode" : "Switch to dark mode";
    el.themeToggleBtn.setAttribute("title", label);
    el.themeToggleBtn.setAttribute("aria-label", label);
    el.themeToggleBtn.setAttribute("aria-pressed", String(isDark));
  }

  function renderProfileHeader() {
    const initials = initialsOf(state.profile.name || "You");
    el.myAvatar.textContent = initials;
    el.myAvatar.style.background = state.profile.color || "#00a884";
    const hasUnreadStory = state.stories.some((s) => !s.seen);
    el.statusUnreadDot.hidden = !hasUnreadStory;
  }

  // ---------------------------------------------------------------------------
  // Sidebar Chat List Rendering
  // ---------------------------------------------------------------------------
  function getFilteredChats() {
    const q = chatSearchQuery.trim().toLowerCase();
    return [...state.chats]
      .filter((chat) => {
        if (currentFilter === "unread" && !(chat.unread > 0)) return false;
        if (currentFilter === "groups" && !chat.isGroup) return false;
        if (currentFilter === "starred" && !chat.messages.some((m) => m.starred && !m.deleted)) return false;
        if (!q) return true;
        if (chat.name.toLowerCase().includes(q)) return true;
        return chat.messages.some((m) => !m.deleted && (m.text || m.question || "").toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        const ta = getLastMessage(a)?.timestamp || 0;
        const tb = getLastMessage(b)?.timestamp || 0;
        return tb - ta;
      });
  }

  function renderChatList() {
    const chats = getFilteredChats();
    if (!chats.length) {
      el.chatList.innerHTML = `<div class="chat-list-empty">No conversations match your filter.</div>`;
      return;
    }

    el.chatList.innerHTML = chats
      .map((chat) => {
        const last = getLastMessage(chat);
        const isSelected = chat.id === state.activeChatId;
        const typingLabel = typingByChat[chat.id];
        const draft = state.drafts[chat.id];

        let previewHtml = "";
        let previewClass = "chat-item-preview";

        if (typingLabel) {
          previewClass += " typing";
          previewHtml = `<span class="chat-item-preview-text">${escapeHtml(typingLabel)}</span>`;
        } else if (draft && !isSelected) {
          previewHtml = `<span class="chat-item-preview-text"><span class="draft-label">Draft:</span>${escapeHtml(draft)}</span>`;
        } else if (last) {
          const tick = last.sender === "me" && !last.deleted ? tickSvg(last.status) : "";
          const prefix =
            chat.isGroup && last.sender === "them" && !last.deleted && last.senderName
              ? `${escapeHtml(last.senderName.split(" ")[0])}: `
              : "";
          previewHtml = `${tick}<span class="chat-item-preview-text">${prefix}${escapeHtml(summarizeMessage(last))}</span>`;
        } else {
          previewHtml = `<span class="chat-item-preview-text">Start a conversation</span>`;
        }

        const unreadClass = chat.unread > 0 ? " unread" : "";
        const pinIcon = chat.pinned
          ? `<span class="pin-icon" title="Pinned" aria-label="Pinned"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M16 3l5 5-2 1-3-1-4 4 1 5-2 1-3.5-3.5L3 19l-1-1 4.5-4.5L3 10l1-2 5 1 4-4-1-3 4-1z"/></svg></span>`
          : "";
        const muteIcon = chat.muted
          ? `<span class="muted-icon" title="Muted" aria-label="Muted"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg></span>`
          : "";
        const unreadBadge = chat.unread > 0 ? `<span class="unread-badge" aria-label="${chat.unread} unread">${chat.unread}</span>` : "";

        return `
          <button
            class="chat-item${isSelected ? " active" : ""}"
            type="button"
            role="option"
            aria-selected="${isSelected}"
            data-chat-id="${escapeHtml(chat.id)}"
          >
            <span class="avatar-wrap">
              ${avatarMarkup(chat.initials, chat.color, "avatar-lg")}
              ${!chat.isGroup && chat.online ? '<span class="avatar-online-dot" aria-hidden="true"></span>' : ""}
            </span>
            <span class="chat-item-body">
              <span class="chat-item-top">
                <span class="chat-item-name">${escapeHtml(chat.name)}</span>
                <span class="chat-item-time${unreadClass}">${escapeHtml(formatListTime(last?.timestamp))}</span>
              </span>
              <span class="chat-item-bottom">
                <span class="${previewClass}">${previewHtml}</span>
                <span class="chat-item-badges">${muteIcon}${pinIcon}${unreadBadge}</span>
              </span>
            </span>
          </button>
        `;
      })
      .join("");
  }

  // ---------------------------------------------------------------------------
  // Active Chat Rendering
  // ---------------------------------------------------------------------------
  function renderActiveChatHeader(chat) {
    el.activeChatAvatar.textContent = chat.initials;
    el.activeChatAvatar.style.background = chat.color;
    el.activeChatName.textContent = chat.name;
    el.openInfoBtn.setAttribute("aria-label", chat.isGroup ? "Open group info" : "Open contact info");

    const typingLabel = typingByChat[chat.id];
    if (typingLabel) {
      el.activeChatStatus.textContent = typingLabel;
      el.activeChatStatus.classList.add("typing");
    } else {
      el.activeChatStatus.textContent = chat.lastSeen || (chat.online ? "online" : "");
      el.activeChatStatus.classList.remove("typing");
    }

    el.menuPinBtn.textContent = chat.pinned ? "Unpin chat" : "Pin chat";
    el.menuMuteBtn.textContent = chat.muted ? "Unmute notifications" : "Mute notifications";
  }

  function renderMessages(chat, options = {}) {
    const prevScrollBottom =
      el.messagesScroll.scrollHeight - el.messagesScroll.scrollTop - el.messagesScroll.clientHeight;
    const wasNearBottom = prevScrollBottom < 90;

    let html = "";
    let lastDateLabel = "";
    let prevSenderKey = "";

    chat.messages.forEach((msg) => {
      const dateLabel = formatDateDivider(msg.timestamp);
      if (dateLabel !== lastDateLabel) {
        html += `<div class="date-divider">${escapeHtml(dateLabel)}</div>`;
        lastDateLabel = dateLabel;
        prevSenderKey = "";
      }

      if (msg.type === "system") {
        html += `<div class="system-pill">${escapeHtml(msg.text)}</div>`;
        prevSenderKey = "";
        return;
      }

      const isOut = msg.sender === "me";
      const senderKey = isOut ? "me" : `them:${msg.senderName || chat.name}`;
      const isNewGroup = senderKey !== prevSenderKey;
      prevSenderKey = senderKey;

      const hasReactions = Array.isArray(msg.reactions) && msg.reactions.length > 0;
      const rowClasses = [
        "msg-row",
        isOut ? "outgoing" : "incoming",
        isNewGroup ? "new-group" : "",
        hasReactions ? "has-reactions" : ""
      ]
        .filter(Boolean)
        .join(" ");

      let bodyHtml = "";
      let metaBlock = false;

      if (msg.deleted) {
        bodyHtml = `<span class="msg-text-deleted">⊘ This message was deleted</span>`;
      } else {
        if (msg.forwarded) {
          bodyHtml += `<span class="msg-forwarded">↪ Forwarded</span>`;
        }
        if (chat.isGroup && !isOut && isNewGroup && msg.senderName) {
          bodyHtml += `<span class="msg-sender-name" style="color:${escapeHtml(msg.senderColor || "#00a884")}">${escapeHtml(msg.senderName)}</span>`;
        }
        if (msg.replyTo) {
          bodyHtml += `
            <button type="button" class="msg-quote" data-jump-id="${escapeHtml(msg.replyTo.id)}">
              <span class="msg-quote-author">${escapeHtml(msg.replyTo.author)}</span>
              <span class="msg-quote-text">${escapeHtml(msg.replyTo.text)}</span>
            </button>
          `;
        }

        if (msg.type === "image") {
          metaBlock = true;
          bodyHtml += `
            <button type="button" class="msg-image-btn" data-lightbox-id="${escapeHtml(msg.id)}" aria-label="Open image">
              <img src="${msg.imageUrl}" alt="${escapeHtml(msg.text || "Shared photo")}" loading="lazy" />
            </button>
          `;
          if (msg.text) {
            bodyHtml += `<span class="msg-text">${linkify(msg.text)}</span>`;
          }
        } else if (msg.type === "voice") {
          metaBlock = true;
          const isPlaying = playingVoiceId === msg.id;
          const wave = msg.waveform || [24, 48, 70, 42, 85, 52, 36, 76, 62, 30, 88, 54, 40, 68, 46, 28, 64, 52, 34, 72];
          bodyHtml += `
            <div class="voice-note" data-voice-id="${escapeHtml(msg.id)}">
              <button type="button" class="voice-play-btn" data-play-voice="${escapeHtml(msg.id)}" aria-label="${isPlaying ? "Pause voice note" : "Play voice note"}">
                ${isPlaying ? "❚❚" : "▶"}
              </button>
              <div class="voice-wave-wrap">
                <div class="voice-bars">
                  ${wave.map((h, i) => `<span class="voice-bar" data-bar-idx="${i}" style="height:${Math.max(18, Math.min(100, h))}%"></span>`).join("")}
                </div>
                <div class="voice-info">
                  <span class="voice-time-label">${escapeHtml(formatDuration(msg.duration))}</span>
                  <span>Voice note</span>
                </div>
              </div>
            </div>
          `;
        } else if (msg.type === "poll") {
          metaBlock = true;
          const totalVotes = msg.options.reduce((sum, o) => sum + o.votes.length, 0);
          bodyHtml += `
            <div class="poll-card">
              <div class="poll-label">Poll</div>
              <div class="poll-question">${escapeHtml(msg.question)}</div>
              ${msg.options
                .map((opt) => {
                  const voted = opt.votes.includes("You");
                  const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                  return `
                    <button type="button" class="poll-option${voted ? " voted" : ""}" data-poll-msg="${escapeHtml(msg.id)}" data-poll-opt="${escapeHtml(opt.id)}">
                      <span class="poll-option-row">
                        <span class="poll-check" aria-hidden="true">${voted ? "✓" : ""}</span>
                        <span class="poll-option-text">${escapeHtml(opt.text)}</span>
                        <span class="poll-option-count">${opt.votes.length}</span>
                      </span>
                      <span class="poll-bar-track"><span class="poll-bar-fill" style="width:${pct}%"></span></span>
                    </button>
                  `;
                })
                .join("")}
              <div class="poll-footer">${totalVotes} vote${totalVotes === 1 ? "" : "s"} · Click an option to vote</div>
            </div>
          `;
        } else {
          bodyHtml += `<span class="msg-text">${linkify(msg.text)}</span>`;
        }
      }

      const starHtml = msg.starred && !msg.deleted ? `<span class="msg-star" title="Starred">★</span>` : "";
      const tickHtml = isOut && !msg.deleted ? tickSvg(msg.status) : "";
      const metaHtml = `<span class="msg-meta${metaBlock ? " msg-meta-block" : ""}">${starHtml}<span>${escapeHtml(formatTime(msg.timestamp))}</span>${tickHtml}</span>`;

      // Group reactions by emoji
      let reactionsHtml = "";
      if (hasReactions && !msg.deleted) {
        const counts = new Map();
        msg.reactions.forEach((r) => {
          const cur = counts.get(r.emoji) || { count: 0, mine: false };
          cur.count += 1;
          if (r.by === "me") cur.mine = true;
          counts.set(r.emoji, cur);
        });
        reactionsHtml = `<div class="msg-reactions">${Array.from(counts.entries())
          .map(
            ([emoji, info]) =>
              `<button type="button" class="reaction-pill${info.mine ? " mine" : ""}" data-toggle-reaction="${escapeHtml(msg.id)}" data-emoji="${escapeHtml(emoji)}" aria-label="Toggle ${escapeHtml(emoji)} reaction">${emoji}${info.count > 1 ? `<span class="reaction-count">${info.count}</span>` : ""}</button>`
          )
          .join("")}</div>`;
      }

      const actionsHtml = msg.deleted
        ? ""
        : `
          <div class="msg-hover-actions" role="toolbar" aria-label="Message actions">
            <button type="button" class="msg-action-btn" data-action="react" data-msg-id="${escapeHtml(msg.id)}" title="React" aria-label="React">😊</button>
            <button type="button" class="msg-action-btn" data-action="reply" data-msg-id="${escapeHtml(msg.id)}" title="Reply" aria-label="Reply">↩</button>
            <button type="button" class="msg-action-btn" data-action="star" data-msg-id="${escapeHtml(msg.id)}" title="${msg.starred ? "Unstar" : "Star"}" aria-label="${msg.starred ? "Unstar message" : "Star message"}">${msg.starred ? "★" : "☆"}</button>
            <button type="button" class="msg-action-btn" data-action="forward" data-msg-id="${escapeHtml(msg.id)}" title="Forward" aria-label="Forward">↪</button>
            ${msg.type === "text" ? `<button type="button" class="msg-action-btn" data-action="copy" data-msg-id="${escapeHtml(msg.id)}" title="Copy" aria-label="Copy text">⧉</button>` : ""}
            <button type="button" class="msg-action-btn danger" data-action="delete" data-msg-id="${escapeHtml(msg.id)}" title="Delete" aria-label="Delete message">✕</button>
          </div>
        `;

      html += `
        <div class="${rowClasses}" id="msg-${escapeHtml(msg.id)}" data-msg-id="${escapeHtml(msg.id)}">
          <div class="msg-bubble">
            ${bodyHtml}
            ${metaHtml}
            ${reactionsHtml}
            ${actionsHtml}
          </div>
        </div>
      `;
    });

    if (typingByChat[chat.id]) {
      html += `
        <div class="msg-row incoming new-group" aria-label="${escapeHtml(typingByChat[chat.id])}">
          <div class="msg-bubble typing-bubble">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
          </div>
        </div>
      `;
    }

    el.messagesContainer.innerHTML = html;

    if (options.scrollToBottom || wasNearBottom) {
      requestAnimationFrame(() => scrollToBottom(Boolean(options.instant)));
    }
    updateScrollBottomBtn();
  }

  function renderMainView(options = {}) {
    const chat = getActiveChat();
    if (!chat) {
      el.emptyState.hidden = false;
      el.activeChat.hidden = true;
      return;
    }
    el.emptyState.hidden = true;
    el.activeChat.hidden = false;
    renderActiveChatHeader(chat);
    renderMessages(chat, options);
  }

  function scrollToBottom(instant = false) {
    if (instant) {
      el.messagesScroll.style.scrollBehavior = "auto";
      el.messagesScroll.scrollTop = el.messagesScroll.scrollHeight;
      el.messagesScroll.style.scrollBehavior = "";
    } else {
      el.messagesScroll.scrollTop = el.messagesScroll.scrollHeight;
    }
    el.scrollUnreadBadge.hidden = true;
    el.scrollUnreadBadge.textContent = "0";
  }

  function updateScrollBottomBtn() {
    const dist =
      el.messagesScroll.scrollHeight - el.messagesScroll.scrollTop - el.messagesScroll.clientHeight;
    el.scrollBottomBtn.hidden = dist < 160;
  }

  function jumpToMessage(msgId) {
    const target = document.getElementById(`msg-${msgId}`);
    if (!target) {
      toast("Original message isn't in this view");
      return;
    }
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.remove("highlight");
    void target.offsetWidth;
    target.classList.add("highlight");
  }

  // ---------------------------------------------------------------------------
  // Select Chat & Drafts
  // ---------------------------------------------------------------------------
  function selectChat(chatId) {
    const prevId = state.activeChatId;
    if (prevId && prevId !== chatId) {
      const val = el.messageInput.value.trim();
      if (val) state.drafts[prevId] = el.messageInput.value;
      else delete state.drafts[prevId];
    }

    state.activeChatId = chatId;
    const chat = getActiveChat();
    if (chat) {
      chat.unread = 0;
      el.messageInput.value = state.drafts[chatId] || "";
      autoResizeInput();
      updateSendMicState();
      clearReply();
      el.appShell.classList.add("mobile-chat-open");
    }

    saveState();
    renderChatList();
    renderMainView({ scrollToBottom: true, instant: true });
    if (activeDrawer === "info") renderDrawer("info");
    if (activeDrawer === "search") renderDrawer("search");
    closePopovers();
    el.messageInput.focus();
  }

  function autoResizeInput() {
    el.messageInput.style.height = "auto";
    el.messageInput.style.height = Math.min(el.messageInput.scrollHeight, 112) + "px";
  }

  function updateSendMicState() {
    const hasText = el.messageInput.value.trim().length > 0;
    el.sendOrMicBtn.classList.toggle("send-mode", hasText);
    el.sendOrMicBtn.setAttribute(
      "aria-label",
      hasText ? "Send message" : "Record voice message"
    );
    el.sendOrMicBtn.setAttribute(
      "title",
      hasText ? "Send message" : "Record voice message"
    );
  }

  // ---------------------------------------------------------------------------
  // Sending Messages & Auto-Reply Engine
  // ---------------------------------------------------------------------------
  function sendMessage(payload) {
    const chat = getActiveChat();
    if (!chat) return;

    const msg = {
      id: uid("m"),
      sender: "me",
      senderName: state.profile.name || "You",
      type: payload.type || "text",
      text: payload.text || "",
      imageUrl: payload.imageUrl,
      duration: payload.duration,
      waveform: payload.waveform,
      question: payload.question,
      options: payload.options,
      replyTo: replyingTo ? { ...replyingTo } : undefined,
      forwarded: Boolean(payload.forwarded),
      timestamp: Date.now(),
      status: chat.isSelf ? "read" : "sent",
      starred: false,
      reactions: []
    };

    chat.messages.push(msg);
    delete state.drafts[chat.id];
    clearReply();
    saveState();
    playSubtlePop(540);
    renderChatList();
    renderMainView({ scrollToBottom: true });

    if (!chat.isSelf) {
      scheduleStatusAndReply(chat.id, msg);
    }
  }

  function scheduleStatusAndReply(chatId, userMsg) {
    setTimeout(() => {
      const chat = state.chats.find((c) => c.id === chatId);
      if (!chat) return;
      const m = chat.messages.find((x) => x.id === userMsg.id);
      if (m && m.status === "sent") {
        m.status = "delivered";
        saveState();
        if (state.activeChatId === chatId) renderMainView();
        renderChatList();
      }
    }, 550);

    setTimeout(() => {
      const chat = state.chats.find((c) => c.id === chatId);
      if (!chat) return;
      const m = chat.messages.find((x) => x.id === userMsg.id);
      if (m) m.status = "read";
      const typingWho = chat.isGroup ? "Someone is typing..." : "typing...";
      typingByChat[chatId] = typingWho;
      saveState();
      if (state.activeChatId === chatId) renderMainView();
      renderChatList();
    }, 1250);

    const delay = 2300 + Math.floor(Math.random() * 1400);
    setTimeout(() => {
      const chat = state.chats.find((c) => c.id === chatId);
      delete typingByChat[chatId];
      if (!chat) return;

      const replyData = generateReply(chat, userMsg);
      const replyMsg = {
        id: uid("m"),
        sender: "them",
        senderName: replyData.senderName || chat.name,
        senderColor: replyData.senderColor || chat.color,
        type: "text",
        text: replyData.text,
        timestamp: Date.now(),
        status: "read",
        starred: false,
        reactions: []
      };

      chat.messages.push(replyMsg);
      if (state.activeChatId !== chatId) {
        chat.unread = (chat.unread || 0) + 1;
      }
      saveState();
      if (!chat.muted) playSubtlePop(680);
      renderChatList();

      if (state.activeChatId === chatId) {
        const dist =
          el.messagesScroll.scrollHeight - el.messagesScroll.scrollTop - el.messagesScroll.clientHeight;
        renderMainView({ scrollToBottom: dist < 120 });
        if (dist >= 120) {
          const cur = Number(el.scrollUnreadBadge.textContent || "0") + 1;
          el.scrollUnreadBadge.textContent = String(cur);
          el.scrollUnreadBadge.hidden = false;
        }
      }
    }, delay);
  }

  function handleSendText() {
    const text = el.messageInput.value.trim();
    if (!text) {
      startVoiceRecording();
      return;
    }
    el.messageInput.value = "";
    autoResizeInput();
    updateSendMicState();
    sendMessage({ type: "text", text });
  }

  // ---------------------------------------------------------------------------
  // Reply Bar
  // ---------------------------------------------------------------------------
  function startReply(msgId) {
    const chat = getActiveChat();
    if (!chat) return;
    const msg = chat.messages.find((m) => m.id === msgId);
    if (!msg || msg.deleted) return;
    replyingTo = {
      id: msg.id,
      author: msg.sender === "me" ? "You" : msg.senderName || chat.name,
      text: summarizeMessage(msg)
    };
    el.replyBarAuthor.textContent = replyingTo.author;
    el.replyBarText.textContent = replyingTo.text;
    el.replyBar.hidden = false;
    el.messageInput.focus();
  }

  function clearReply() {
    replyingTo = null;
    el.replyBar.hidden = true;
  }

  // ---------------------------------------------------------------------------
  // Reactions
  // ---------------------------------------------------------------------------
  function openReactionPicker(anchorEl, msgId) {
    pendingReactionMsgId = msgId;
    el.reactionPicker.innerHTML = QUICK_REACTIONS.map(
      (emoji) =>
        `<button type="button" class="reaction-pick-btn" data-pick-emoji="${emoji}" aria-label="React with ${emoji}">${emoji}</button>`
    ).join("");
    el.reactionPicker.hidden = false;

    const rect = anchorEl.getBoundingClientRect();
    const pickerWidth = el.reactionPicker.offsetWidth || 240;
    const left = Math.max(12, Math.min(window.innerWidth - pickerWidth - 12, rect.left - pickerWidth / 2));
    const top = rect.top > 72 ? rect.top - 52 : rect.bottom + 8;
    el.reactionPicker.style.left = `${left}px`;
    el.reactionPicker.style.top = `${top}px`;
  }

  function toggleReaction(msgId, emoji) {
    const chat = getActiveChat();
    if (!chat) return;
    const msg = chat.messages.find((m) => m.id === msgId);
    if (!msg || msg.deleted) return;
    if (!Array.isArray(msg.reactions)) msg.reactions = [];
    const existingIdx = msg.reactions.findIndex((r) => r.by === "me" && r.emoji === emoji);
    if (existingIdx >= 0) {
      msg.reactions.splice(existingIdx, 1);
    } else {
      // One reaction per user on a message, authentic to WhatsApp
      msg.reactions = msg.reactions.filter((r) => r.by !== "me");
      msg.reactions.push({ emoji, by: "me" });
    }
    el.reactionPicker.hidden = true;
    saveState();
    renderMessages(chat);
  }

  // ---------------------------------------------------------------------------
  // Voice Note Recording & Playback
  // ---------------------------------------------------------------------------
  async function startVoiceRecording() {
    if (recordingState) return;
    const startTime = Date.now();
    recordingState = { startTime, timer: null, stream: null, recorder: null, chunks: [] };
    el.composerBar.hidden = true;
    el.recordingBar.hidden = false;
    el.recordingTimer.textContent = "0:00";

    recordingState.timer = setInterval(() => {
      if (!recordingState) return;
      el.recordingTimer.textContent = formatDuration((Date.now() - recordingState.startTime) / 1000);
    }, 300);

    // Optional real mic capture with clean fallback
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!recordingState) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        recordingState.stream = stream;
      } catch (_) {
        // Proceed with simulated voice note smoothly
      }
    }
  }

  function finishVoiceRecording(send) {
    if (!recordingState) return;
    clearInterval(recordingState.timer);
    if (recordingState.stream) {
      recordingState.stream.getTracks().forEach((t) => t.stop());
    }
    const duration = Math.max(1, Math.round((Date.now() - recordingState.startTime) / 1000));
    recordingState = null;
    el.recordingBar.hidden = true;
    el.composerBar.hidden = false;

    if (send) {
      const waveform = Array.from({ length: 24 }, () => Math.floor(20 + Math.random() * 75));
      sendMessage({ type: "voice", duration, waveform });
      toast("Voice note sent");
    }
  }

  function toggleVoicePlayback(msgId) {
    const chat = getActiveChat();
    if (!chat) return;
    const msg = chat.messages.find((m) => m.id === msgId);
    if (!msg) return;

    if (playingVoiceId === msgId) {
      stopVoicePlayback();
      return;
    }

    stopVoicePlayback();
    playingVoiceId = msgId;
    renderMessages(chat);

    const totalMs = Math.max(1800, (msg.duration || 5) * 1000);
    const start = Date.now();
    const noteEl = document.querySelector(`[data-voice-id="${msgId}"]`);
    const bars = noteEl ? Array.from(noteEl.querySelectorAll(".voice-bar")) : [];
    const timeLabel = noteEl ? noteEl.querySelector(".voice-time-label") : null;

    voicePlayTimer = setInterval(() => {
      const elapsed = Date.now() - start;
      const ratio = Math.min(1, elapsed / totalMs);
      const playedCount = Math.floor(ratio * bars.length);
      bars.forEach((b, idx) => b.classList.toggle("played", idx <= playedCount));
      if (timeLabel) timeLabel.textContent = formatDuration(elapsed / 1000);
      if (ratio >= 1) {
        stopVoicePlayback();
      }
    }, 90);
  }

  function stopVoicePlayback() {
    if (voicePlayTimer) {
      clearInterval(voicePlayTimer);
      voicePlayTimer = null;
    }
    if (playingVoiceId) {
      playingVoiceId = null;
      const chat = getActiveChat();
      if (chat) renderMessages(chat);
    }
  }

  // ---------------------------------------------------------------------------
  // Emoji Picker
  // ---------------------------------------------------------------------------
  function renderEmojiPicker() {
    el.emojiTabs.innerHTML = EMOJI_CATEGORIES.map(
      (cat) => `
        <button
          type="button"
          class="emoji-tab${cat.id === activeEmojiTab ? " active" : ""}"
          role="tab"
          aria-selected="${cat.id === activeEmojiTab}"
          aria-label="${escapeHtml(cat.label)}"
          data-emoji-tab="${escapeHtml(cat.id)}"
        >${cat.icon}</button>
      `
    ).join("");

    const activeCat = EMOJI_CATEGORIES.find((c) => c.id === activeEmojiTab) || EMOJI_CATEGORIES[0];
    el.emojiGrid.innerHTML = activeCat.items
      .map(
        (emoji) => `<button type="button" class="emoji-cell" data-insert-emoji="${emoji}" aria-label="${emoji}">${emoji}</button>`
      )
      .join("");
  }

  function insertAtCursor(input, text) {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, start) + text + input.value.slice(end);
    input.focus();
    input.setSelectionRange(start + text.length, start + text.length);
    autoResizeInput();
    updateSendMicState();
  }

  // ---------------------------------------------------------------------------
  // Drawers (Contact Info, In-Chat Search, Starred Messages)
  // ---------------------------------------------------------------------------
  function openDrawer(mode) {
    activeDrawer = mode;
    el.sideDrawer.hidden = false;
    renderDrawer(mode);
  }

  function closeDrawer() {
    activeDrawer = null;
    el.sideDrawer.hidden = true;
  }

  function renderDrawer(mode) {
    const chat = getActiveChat();

    if (mode === "starred") {
      el.drawerTitle.textContent = "Starred messages";
      const items = [];
      state.chats.forEach((c) => {
        c.messages.forEach((m) => {
          if (m.starred && !m.deleted) items.push({ chat: c, msg: m });
        });
      });
      items.sort((a, b) => b.msg.timestamp - a.msg.timestamp);
      if (!items.length) {
        el.drawerBody.innerHTML = `<div class="chat-list-empty">No starred messages yet.<br/>Hover any message and click ☆ to save it here.</div>`;
        return;
      }
      el.drawerBody.innerHTML = items
        .map(
          ({ chat: c, msg: m }) => `
            <button type="button" class="search-result-item" data-jump-chat="${escapeHtml(c.id)}" data-jump-msg="${escapeHtml(m.id)}">
              <span class="search-result-top">
                <strong>${escapeHtml(c.name)}</strong>
                <span>${escapeHtml(formatListTime(m.timestamp))}</span>
              </span>
              <span class="search-result-snippet">★ ${escapeHtml(summarizeMessage(m))}</span>
            </button>
          `
        )
        .join("");
      return;
    }

    if (!chat) return;

    if (mode === "search") {
      el.drawerTitle.textContent = "Search messages";
      el.drawerBody.innerHTML = `
        <div class="drawer-card">
          <div class="search-box">
            <input type="search" id="inChatSearchInput" class="search-input" placeholder="Search in ${escapeHtml(chat.name)}" value="${escapeHtml(inChatSearchQuery)}" aria-label="Search messages in this chat" />
          </div>
        </div>
        <div id="inChatSearchResults"></div>
      `;
      const input = $("inChatSearchInput");
      input.focus();
      input.addEventListener("input", () => {
        inChatSearchQuery = input.value;
        updateInChatSearchResults(chat);
      });
      updateInChatSearchResults(chat);
      return;
    }

    // Info Drawer
    el.drawerTitle.textContent = chat.isGroup ? "Group info" : "Contact info";
    const media = chat.messages.filter((m) => m.type === "image" && !m.deleted);
    const starredCount = chat.messages.filter((m) => m.starred && !m.deleted).length;

    el.drawerBody.innerHTML = `
      <div class="drawer-card drawer-hero">
        ${avatarMarkup(chat.initials, chat.color, "avatar-xl")}
        <h3>${escapeHtml(chat.name)}</h3>
        <p>${escapeHtml(chat.isGroup ? `Group · ${chat.members?.length || 0} members` : chat.lastSeen || "")}</p>
      </div>

      <div class="drawer-card">
        <div class="drawer-section-label">${chat.isGroup ? "Description" : "About"}</div>
        <div class="drawer-about">${escapeHtml(chat.about || "Hey there! I am using Mini WhatsApp.")}</div>
      </div>

      ${
        chat.isGroup && Array.isArray(chat.members)
          ? `
        <div class="drawer-card">
          <div class="drawer-section-label">${chat.members.length} Participants</div>
          ${chat.members
            .map(
              (m) => `
              <div class="member-row">
                ${avatarMarkup(m.initials, m.color, "avatar-sm")}
                <span class="member-meta">
                  <span class="member-name">${escapeHtml(m.name)}</span>
                  <span class="member-role">${escapeHtml(m.role || "Member")}</span>
                </span>
              </div>
            `
            )
            .join("")}
        </div>
      `
          : ""
      }

      <div class="drawer-card">
        <div class="drawer-section-label">Shared Media (${media.length})</div>
        ${
          media.length
            ? `<div class="drawer-media-grid">${media
                .map(
                  (m) =>
                    `<button type="button" class="drawer-media-thumb" data-lightbox-id="${escapeHtml(m.id)}"><img src="${m.imageUrl}" alt="${escapeHtml(m.text || "Shared media")}" /></button>`
                )
                .join("")}</div>`
            : `<p style="margin:0;color:var(--text-tertiary);font-size:13.5px;">No photos shared yet.</p>`
        }
      </div>

      <div class="drawer-card">
        <button type="button" class="drawer-action-row" id="drawerStarredBtn">
          <span>Starred messages</span>
          <span style="color:var(--text-tertiary)">${starredCount}</span>
        </button>
        <button type="button" class="drawer-action-row" id="drawerMuteToggle">
          <span>Mute notifications</span>
          <span class="toggle-switch${chat.muted ? " on" : ""}" aria-hidden="true"></span>
        </button>
        <button type="button" class="drawer-action-row" id="drawerPinToggle">
          <span>${chat.pinned ? "Unpin chat" : "Pin chat"}</span>
          <span class="toggle-switch${chat.pinned ? " on" : ""}" aria-hidden="true"></span>
        </button>
        <button type="button" class="drawer-action-row danger" id="drawerClearBtn">
          <span>Clear chat messages</span>
        </button>
      </div>
    `;

    $("drawerStarredBtn").addEventListener("click", () => openDrawer("starred"));
    $("drawerMuteToggle").addEventListener("click", () => {
      chat.muted = !chat.muted;
      saveState();
      renderChatList();
      renderActiveChatHeader(chat);
      renderDrawer("info");
    });
    $("drawerPinToggle").addEventListener("click", () => {
      chat.pinned = !chat.pinned;
      saveState();
      renderChatList();
      renderActiveChatHeader(chat);
      renderDrawer("info");
    });
    $("drawerClearBtn").addEventListener("click", () => {
      chat.messages = [];
      saveState();
      renderChatList();
      renderMainView();
      renderDrawer("info");
      toast("Chat cleared");
    });
  }

  function updateInChatSearchResults(chat) {
    const container = $("inChatSearchResults");
    if (!container) return;
    const q = inChatSearchQuery.trim().toLowerCase();
    if (!q) {
      container.innerHTML = `<div class="chat-list-empty">Type a keyword to search inside this chat.</div>`;
      return;
    }
    const matches = chat.messages.filter(
      (m) => !m.deleted && (m.text || m.question || "").toLowerCase().includes(q)
    );
    if (!matches.length) {
      container.innerHTML = `<div class="chat-list-empty">No matching messages found.</div>`;
      return;
    }
    container.innerHTML = matches
      .reverse()
      .map((m) => {
        const text = escapeHtml(m.text || m.question || "");
        const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
        const highlighted = text.replace(re, '<mark class="search-highlight">$1</mark>');
        return `
          <button type="button" class="search-result-item" data-jump-msg="${escapeHtml(m.id)}">
            <span class="search-result-top">
              <strong>${escapeHtml(m.sender === "me" ? "You" : m.senderName || chat.name)}</strong>
              <span>${escapeHtml(formatListTime(m.timestamp))}</span>
            </span>
            <span class="search-result-snippet">${highlighted}</span>
          </button>
        `;
      })
      .join("");
  }

  // ---------------------------------------------------------------------------
  // Modals (New Chat, New Group, Poll, Forward, Profile)
  // ---------------------------------------------------------------------------
  function openModal(title, htmlContent, onMount) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = htmlContent;
    el.modalBackdrop.hidden = false;
    if (onMount) onMount(el.modalBody);
  }

  function closeModal() {
    el.modalBackdrop.hidden = true;
    el.modalBody.innerHTML = "";
  }

  function openNewChatModal() {
    let selectedColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    openModal(
      "New chat",
      `
        <form id="newChatForm" class="form-field" style="gap:14px">
          <div class="form-field">
            <label for="ncName">Contact name</label>
            <input id="ncName" class="form-input" type="text" placeholder="e.g. Jordan Lee" required />
          </div>
          <div class="form-field">
            <label for="ncAbout">About (optional)</label>
            <input id="ncAbout" class="form-input" type="text" placeholder="Hey there! I am using Mini WhatsApp." />
          </div>
          <div class="form-field">
            <label>Avatar color</label>
            <div class="color-swatches" id="ncSwatches">
              ${AVATAR_COLORS.map(
                (c) => `<button type="button" class="color-swatch${c === selectedColor ? " selected" : ""}" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`
              ).join("")}
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="ncCancelBtn">Cancel</button>
            <button type="submit" class="btn btn-primary">Start chat</button>
          </div>
        </form>
      `,
      (body) => {
        $("ncName").focus();
        $("ncCancelBtn").addEventListener("click", closeModal);
        body.querySelectorAll(".color-swatch").forEach((sw) => {
          sw.addEventListener("click", () => {
            selectedColor = sw.dataset.color;
            body.querySelectorAll(".color-swatch").forEach((s) => s.classList.toggle("selected", s === sw));
          });
        });
        $("newChatForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = $("ncName").value.trim();
          if (!name) return;
          const newChat = {
            id: uid("chat"),
            name,
            initials: initialsOf(name),
            color: selectedColor,
            isGroup: false,
            online: true,
            lastSeen: "online",
            about: $("ncAbout").value.trim() || "Available",
            pinned: false,
            muted: false,
            unread: 0,
            persona: "default",
            messages: [
              {
                id: uid("m"),
                sender: "system",
                type: "system",
                text: `Say hi to ${name}! Messages stay saved locally.`,
                timestamp: Date.now()
              }
            ]
          };
          state.chats.unshift(newChat);
          closeModal();
          selectChat(newChat.id);
          toast(`Started chat with ${name}`);
        });
      }
    );
  }

  function openNewGroupModal() {
    const contacts = state.chats.filter((c) => !c.isGroup && !c.isSelf);
    openModal(
      "Create new group",
      `
        <form id="newGroupForm" style="display:flex;flex-direction:column;gap:14px">
          <div class="form-field">
            <label for="ngName">Group subject</label>
            <input id="ngName" class="form-input" type="text" placeholder="e.g. Weekend Trip 🏕️" required />
          </div>
          <div class="form-field">
            <label>Select participants</label>
            <div class="picker-list">
              ${contacts
                .map(
                  (c) => `
                  <label class="picker-row">
                    <input type="checkbox" value="${escapeHtml(c.id)}" checked />
                    ${avatarMarkup(c.initials, c.color, "avatar-sm")}
                    <span>${escapeHtml(c.name)}</span>
                  </label>
                `
                )
                .join("")}
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="ngCancelBtn">Cancel</button>
            <button type="submit" class="btn btn-primary">Create group</button>
          </div>
        </form>
      `,
      (body) => {
        $("ngName").focus();
        $("ngCancelBtn").addEventListener("click", closeModal);
        $("newGroupForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = $("ngName").value.trim();
          if (!name) return;
          const pickedIds = Array.from(body.querySelectorAll('input[type="checkbox"]:checked')).map((i) => i.value);
          const members = [
            { name: "You", initials: initialsOf(state.profile.name), color: state.profile.color, role: "Admin" },
            ...contacts
              .filter((c) => pickedIds.includes(c.id))
              .map((c) => ({ name: c.name, initials: c.initials, color: c.color, role: "Member" }))
          ];
          const groupChat = {
            id: uid("chat"),
            name,
            initials: initialsOf(name),
            color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
            isGroup: true,
            online: false,
            lastSeen: members.map((m) => m.name.split(" ")[0]).join(", "),
            about: "Group chat created by you",
            members,
            pinned: false,
            muted: false,
            unread: 0,
            persona: "default",
            messages: [
              {
                id: uid("m"),
                sender: "system",
                type: "system",
                text: `You created group "${name}"`,
                timestamp: Date.now()
              }
            ]
          };
          state.chats.unshift(groupChat);
          closeModal();
          selectChat(groupChat.id);
          toast(`Created group "${name}"`);
        });
      }
    );
  }

  function openPollModal() {
    openModal(
      "Create poll",
      `
        <form id="pollForm" style="display:flex;flex-direction:column;gap:12px">
          <div class="form-field">
            <label for="pollQuestion">Question</label>
            <input id="pollQuestion" class="form-input" type="text" placeholder="Ask a question..." required />
          </div>
          <div class="form-field">
            <label>Options</label>
            <input class="form-input poll-opt-input" type="text" placeholder="Option 1" required />
            <input class="form-input poll-opt-input" type="text" placeholder="Option 2" required />
            <input class="form-input poll-opt-input" type="text" placeholder="Option 3 (optional)" />
            <input class="form-input poll-opt-input" type="text" placeholder="Option 4 (optional)" />
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="pollCancelBtn">Cancel</button>
            <button type="submit" class="btn btn-primary">Send poll</button>
          </div>
        </form>
      `,
      (body) => {
        $("pollQuestion").focus();
        $("pollCancelBtn").addEventListener("click", closeModal);
        $("pollForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const question = $("pollQuestion").value.trim();
          const opts = Array.from(body.querySelectorAll(".poll-opt-input"))
            .map((i) => i.value.trim())
            .filter(Boolean)
            .map((text, idx) => ({ id: `opt-${idx}-${Date.now()}`, text, votes: [] }));
          if (!question || opts.length < 2) return;
          closeModal();
          sendMessage({ type: "poll", question, options: opts });
        });
      }
    );
  }

  function openForwardModal(msgId) {
    const srcChat = getActiveChat();
    if (!srcChat) return;
    const msg = srcChat.messages.find((m) => m.id === msgId);
    if (!msg || msg.deleted) return;
    openModal(
      "Forward message to...",
      `
        <div class="picker-list">
          ${state.chats
            .map(
              (c) => `
              <button type="button" class="picker-row" data-fwd-chat="${escapeHtml(c.id)}">
                ${avatarMarkup(c.initials, c.color, "avatar-sm")}
                <span>${escapeHtml(c.name)}</span>
              </button>
            `
            )
            .join("")}
        </div>
      `,
      (body) => {
        body.querySelectorAll("[data-fwd-chat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const target = state.chats.find((c) => c.id === btn.dataset.fwdChat);
            if (!target) return;
            target.messages.push({
              ...JSON.parse(JSON.stringify(msg)),
              id: uid("m"),
              sender: "me",
              senderName: state.profile.name || "You",
              forwarded: true,
              starred: false,
              reactions: [],
              replyTo: undefined,
              timestamp: Date.now(),
              status: target.isSelf ? "read" : "delivered"
            });
            saveState();
            closeModal();
            renderChatList();
            if (target.id === state.activeChatId) renderMainView({ scrollToBottom: true });
            toast(`Forwarded to ${target.name}`);
          });
        });
      }
    );
  }

  function openProfileModal() {
    let selectedColor = state.profile.color || "#00a884";
    openModal(
      "Profile & settings",
      `
        <form id="profileForm" style="display:flex;flex-direction:column;gap:14px">
          <div style="display:flex;justify-content:center">
            <span id="profilePreviewAvatar" class="avatar avatar-xl" style="background:${escapeHtml(selectedColor)}">${escapeHtml(initialsOf(state.profile.name))}</span>
          </div>
          <div class="form-field">
            <label for="pfName">Your name</label>
            <input id="pfName" class="form-input" type="text" value="${escapeHtml(state.profile.name)}" required />
          </div>
          <div class="form-field">
            <label for="pfAbout">About</label>
            <input id="pfAbout" class="form-input" type="text" value="${escapeHtml(state.profile.about)}" />
          </div>
          <div class="form-field">
            <label>Avatar color</label>
            <div class="color-swatches">
              ${AVATAR_COLORS.map(
                (c) => `<button type="button" class="color-swatch${c === selectedColor ? " selected" : ""}" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`
              ).join("")}
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" id="pfCancelBtn">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      `,
      (body) => {
        const preview = $("profilePreviewAvatar");
        const nameInput = $("pfName");
        nameInput.addEventListener("input", () => {
          preview.textContent = initialsOf(nameInput.value || "You");
        });
        body.querySelectorAll(".color-swatch").forEach((sw) => {
          sw.addEventListener("click", () => {
            selectedColor = sw.dataset.color;
            preview.style.background = selectedColor;
            body.querySelectorAll(".color-swatch").forEach((s) => s.classList.toggle("selected", s === sw));
          });
        });
        $("pfCancelBtn").addEventListener("click", closeModal);
        $("profileForm").addEventListener("submit", (e) => {
          e.preventDefault();
          state.profile.name = nameInput.value.trim() || "You";
          state.profile.about = $("pfAbout").value.trim() || "Available";
          state.profile.color = selectedColor;
          saveState();
          renderProfileHeader();
          closeModal();
          toast("Profile updated");
        });
      }
    );
  }

  // ---------------------------------------------------------------------------
  // Status / Stories Viewer
  // ---------------------------------------------------------------------------
  function openStoryViewer(storyId) {
    el.storyOverlay.hidden = false;
    const target = state.stories.find((s) => s.id === storyId) || state.stories[0];
    if (!target) return;
    showStory(target.id);
  }

  function showStory(storyId) {
    clearTimeout(storyAutoTimer);
    activeStoryId = storyId;
    const story = state.stories.find((s) => s.id === storyId);
    if (!story) return;
    story.seen = true;
    saveState();
    renderProfileHeader();

    el.storyList.innerHTML = state.stories
      .map(
        (s) => `
          <button type="button" class="story-item${s.id === storyId ? " active" : ""}" data-story-id="${escapeHtml(s.id)}">
            <span class="story-ring${s.seen ? " seen" : ""}">
              ${avatarMarkup(s.initials, s.color, "avatar-md")}
            </span>
            <span class="chat-item-body">
              <span class="chat-item-name" style="color:#e9edef">${escapeHtml(s.name)}</span>
              <span class="chat-item-time">${escapeHtml(formatListTime(s.timestamp))}</span>
            </span>
          </button>
        `
      )
      .join("");

    el.storyStage.innerHTML = `
      <div class="story-card" style="background:${escapeHtml(story.gradient)}">
        <div>
          <div class="story-progress-track"><div class="story-progress-fill"></div></div>
          <div class="story-card-header">
            ${avatarMarkup(story.initials, story.color, "avatar-sm")}
            <div class="story-card-meta">
              <span class="story-card-name">${escapeHtml(story.name)}</span>
              <span class="story-card-time">${escapeHtml(formatTime(story.timestamp))}</span>
            </div>
          </div>
        </div>
        <div class="story-card-content">${escapeHtml(story.text)}</div>
        <form class="story-reply-form" id="storyReplyForm">
          <input type="text" class="story-reply-input" id="storyReplyInput" placeholder="Reply to ${escapeHtml(story.name.split(" ")[0])}..." />
          <button type="submit" class="btn btn-primary">Send</button>
        </form>
      </div>
    `;

    $("storyReplyForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const text = $("storyReplyInput").value.trim();
      if (!text) return;
      closeStoryViewer();
      selectChat(story.chatId);
      sendMessage({ type: "text", text: `Replied to status: "${text}"` });
    });

    storyAutoTimer = setTimeout(() => {
      const idx = state.stories.findIndex((s) => s.id === storyId);
      if (idx >= 0 && idx < state.stories.length - 1) {
        showStory(state.stories[idx + 1].id);
      } else {
        closeStoryViewer();
      }
    }, 7000);
  }

  function closeStoryViewer() {
    clearTimeout(storyAutoTimer);
    activeStoryId = null;
    el.storyOverlay.hidden = true;
  }

  // ---------------------------------------------------------------------------
  // Call Overlay
  // ---------------------------------------------------------------------------
  function startCall(type) {
    const chat = getActiveChat();
    if (!chat) return;
    el.callTypeBadge.textContent = type === "video" ? "Video call" : "Voice call";
    el.callAvatar.innerHTML = avatarMarkup(chat.initials, chat.color, "avatar-xl");
    el.callName.textContent = chat.name;
    el.callStatus.textContent = "Ringing...";
    el.callMuteBtn.classList.remove("active");
    el.callSpeakerBtn.classList.remove("active");
    el.callOverlay.hidden = false;

    callSeconds = 0;
    callRingTimeout = setTimeout(() => {
      el.callStatus.textContent = "0:00";
      callTimer = setInterval(() => {
        callSeconds += 1;
        el.callStatus.textContent = formatDuration(callSeconds);
      }, 1000);
    }, 1700);
  }

  function endCall() {
    clearTimeout(callRingTimeout);
    clearInterval(callTimer);
    el.callOverlay.hidden = true;
    if (callSeconds > 0) toast(`Call ended · ${formatDuration(callSeconds)}`);
  }

  // ---------------------------------------------------------------------------
  // Lightbox & Popovers
  // ---------------------------------------------------------------------------
  function openLightbox(msgId) {
    const chat = getActiveChat();
    if (!chat) return;
    const msg = chat.messages.find((m) => m.id === msgId);
    if (!msg || !msg.imageUrl) return;
    el.lightboxImg.src = msg.imageUrl;
    el.lightboxCaption.textContent = msg.text || "";
    el.lightboxOverlay.hidden = false;
  }

  function closePopovers() {
    el.sidebarMenu.hidden = true;
    el.sidebarMenuBtn.setAttribute("aria-expanded", "false");
    el.chatMenu.hidden = true;
    el.chatMenuBtn.setAttribute("aria-expanded", "false");
    el.emojiPopover.hidden = true;
    el.emojiBtn.setAttribute("aria-expanded", "false");
    el.attachPopover.hidden = true;
    el.attachBtn.setAttribute("aria-expanded", "false");
    el.reactionPicker.hidden = true;
  }

  // ---------------------------------------------------------------------------
  // Event Wiring
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // Theme
    el.themeToggleBtn.addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
      saveState();
      toast(state.theme === "dark" ? "Dark mode enabled" : "Light mode enabled");
    });

    // Profile & Status & New Chat
    el.profileBtn.addEventListener("click", openProfileModal);
    el.statusBtn.addEventListener("click", () => openStoryViewer());
    el.newChatBtn.addEventListener("click", openNewChatModal);
    el.emptyNewChatBtn.addEventListener("click", openNewChatModal);

    // Sidebar Menu
    el.sidebarMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasHidden = el.sidebarMenu.hidden;
      closePopovers();
      el.sidebarMenu.hidden = !wasHidden;
      el.sidebarMenuBtn.setAttribute("aria-expanded", String(wasHidden));
    });

    el.sidebarMenu.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      closePopovers();
      const action = btn.dataset.action;
      if (action === "new-group") openNewGroupModal();
      if (action === "starred") openDrawer("starred");
      if (action === "profile") openProfileModal();
      if (action === "mark-all-read") {
        state.chats.forEach((c) => (c.unread = 0));
        saveState();
        renderChatList();
        toast("All chats marked as read");
      }
      if (action === "reset-demo") {
        localStorage.removeItem(STORAGE_KEY);
        state = createSeedState();
        typingByChat = {};
        applyTheme();
        renderProfileHeader();
        renderChatList();
        renderMainView({ scrollToBottom: true, instant: true });
        toast("Demo conversations restored");
      }
    });

    // Search & Filters
    el.chatSearchInput.addEventListener("input", () => {
      chatSearchQuery = el.chatSearchInput.value;
      el.clearChatSearchBtn.hidden = !chatSearchQuery;
      renderChatList();
    });
    el.clearChatSearchBtn.addEventListener("click", () => {
      chatSearchQuery = "";
      el.chatSearchInput.value = "";
      el.clearChatSearchBtn.hidden = true;
      renderChatList();
      el.chatSearchInput.focus();
    });
    el.filterPills.addEventListener("click", (e) => {
      const pill = e.target.closest("[data-filter]");
      if (!pill) return;
      currentFilter = pill.dataset.filter;
      el.filterPills.querySelectorAll(".filter-pill").forEach((p) => {
        const active = p === pill;
        p.classList.toggle("active", active);
        p.setAttribute("aria-pressed", String(active));
      });
      renderChatList();
    });

    // Select chat
    el.chatList.addEventListener("click", (e) => {
      const item = e.target.closest("[data-chat-id]");
      if (item) selectChat(item.dataset.chatId);
    });

    // Mobile back
    el.mobileBackBtn.addEventListener("click", () => {
      el.appShell.classList.remove("mobile-chat-open");
    });

    // Chat header actions
    el.openInfoBtn.addEventListener("click", () => {
      if (activeDrawer === "info") closeDrawer();
      else openDrawer("info");
    });
    el.inChatSearchBtn.addEventListener("click", () => {
      if (activeDrawer === "search") closeDrawer();
      else openDrawer("search");
    });
    el.voiceCallBtn.addEventListener("click", () => startCall("voice"));
    el.videoCallBtn.addEventListener("click", () => startCall("video"));

    el.chatMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasHidden = el.chatMenu.hidden;
      closePopovers();
      el.chatMenu.hidden = !wasHidden;
      el.chatMenuBtn.setAttribute("aria-expanded", String(wasHidden));
    });

    el.chatMenu.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      closePopovers();
      const chat = getActiveChat();
      if (!chat) return;
      const action = btn.dataset.action;
      if (action === "contact-info") openDrawer("info");
      if (action === "pin-chat") {
        chat.pinned = !chat.pinned;
        saveState();
        renderChatList();
        renderActiveChatHeader(chat);
        toast(chat.pinned ? "Chat pinned" : "Chat unpinned");
      }
      if (action === "mute-chat") {
        chat.muted = !chat.muted;
        saveState();
        renderChatList();
        renderActiveChatHeader(chat);
        toast(chat.muted ? "Notifications muted" : "Notifications unmuted");
      }
      if (action === "create-poll") openPollModal();
      if (action === "clear-chat") {
        chat.messages = [];
        saveState();
        renderChatList();
        renderMainView();
        toast("Messages cleared");
      }
      if (action === "delete-chat") {
        state.chats = state.chats.filter((c) => c.id !== chat.id);
        state.activeChatId = state.chats[0]?.id || null;
        closeDrawer();
        saveState();
        renderChatList();
        renderMainView({ scrollToBottom: true, instant: true });
        toast("Chat deleted");
      }
    });

    // Messages delegation
    el.messagesContainer.addEventListener("click", (e) => {
      const quote = e.target.closest("[data-jump-id]");
      if (quote) {
        jumpToMessage(quote.dataset.jumpId);
        return;
      }

      const lightboxBtn = e.target.closest("[data-lightbox-id]");
      if (lightboxBtn) {
        openLightbox(lightboxBtn.dataset.lightboxId);
        return;
      }

      const playBtn = e.target.closest("[data-play-voice]");
      if (playBtn) {
        toggleVoicePlayback(playBtn.dataset.playVoice);
        return;
      }

      const pollOpt = e.target.closest("[data-poll-opt]");
      if (pollOpt) {
        const chat = getActiveChat();
        const msg = chat?.messages.find((m) => m.id === pollOpt.dataset.pollMsg);
        const opt = msg?.options?.find((o) => o.id === pollOpt.dataset.pollOpt);
        if (opt) {
          const i = opt.votes.indexOf("You");
          if (i >= 0) opt.votes.splice(i, 1);
          else opt.votes.push("You");
          saveState();
          renderMessages(chat);
        }
        return;
      }

      const rxPill = e.target.closest("[data-toggle-reaction]");
      if (rxPill) {
        toggleReaction(rxPill.dataset.toggleReaction, rxPill.dataset.emoji);
        return;
      }

      const act = e.target.closest("[data-action]");
      if (act) {
        e.stopPropagation();
        const msgId = act.dataset.msgId;
        const action = act.dataset.action;
        const chat = getActiveChat();
        const msg = chat?.messages.find((m) => m.id === msgId);
        if (!msg) return;

        if (action === "react") openReactionPicker(act, msgId);
        if (action === "reply") startReply(msgId);
        if (action === "star") {
          msg.starred = !msg.starred;
          saveState();
          renderMessages(chat);
          toast(msg.starred ? "Message starred" : "Removed from starred");
        }
        if (action === "forward") openForwardModal(msgId);
        if (action === "copy") {
          navigator.clipboard?.writeText(msg.text || "").catch(() => {});
          toast("Copied to clipboard");
        }
        if (action === "delete") {
          msg.deleted = true;
          msg.starred = false;
          msg.reactions = [];
          saveState();
          renderChatList();
          renderMessages(chat);
          toast("Message deleted");
        }
      }
    });

    // Reaction picker
    el.reactionPicker.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick-emoji]");
      if (btn && pendingReactionMsgId) {
        toggleReaction(pendingReactionMsgId, btn.dataset.pickEmoji);
      }
    });

    // Scroll
    el.messagesScroll.addEventListener("scroll", updateScrollBottomBtn);
    el.scrollBottomBtn.addEventListener("click", () => scrollToBottom(false));

    // Reply cancel
    el.cancelReplyBtn.addEventListener("click", clearReply);

    // Composer input
    el.messageInput.addEventListener("input", () => {
      autoResizeInput();
      updateSendMicState();
      const chat = getActiveChat();
      if (chat) {
        const val = el.messageInput.value;
        if (val.trim()) state.drafts[chat.id] = val;
        else delete state.drafts[chat.id];
      }
    });

    el.messageInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendText();
      }
    });

    el.sendOrMicBtn.addEventListener("click", handleSendText);
    el.cancelRecordingBtn.addEventListener("click", () => finishVoiceRecording(false));
    el.sendRecordingBtn.addEventListener("click", () => finishVoiceRecording(true));

    // Emoji popover
    el.emojiBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasHidden = el.emojiPopover.hidden;
      closePopovers();
      if (wasHidden) renderEmojiPicker();
      el.emojiPopover.hidden = !wasHidden;
      el.emojiBtn.setAttribute("aria-expanded", String(wasHidden));
    });
    el.emojiTabs.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-emoji-tab]");
      if (!tab) return;
      activeEmojiTab = tab.dataset.emojiTab;
      renderEmojiPicker();
    });
    el.emojiGrid.addEventListener("click", (e) => {
      const cell = e.target.closest("[data-insert-emoji]");
      if (!cell) return;
      insertAtCursor(el.messageInput, cell.dataset.insertEmoji);
    });

    // Attach popover
    el.attachBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasHidden = el.attachPopover.hidden;
      closePopovers();
      el.attachPopover.hidden = !wasHidden;
      el.attachBtn.setAttribute("aria-expanded", String(wasHidden));
    });
    el.attachImageBtn.addEventListener("click", () => {
      closePopovers();
      el.imageFileInput.click();
    });
    el.attachPollBtn.addEventListener("click", () => {
      closePopovers();
      openPollModal();
    });
    el.attachCameraBtn.addEventListener("click", () => {
      closePopovers();
      startVoiceRecording();
    });
    el.imageFileInput.addEventListener("change", () => {
      const file = el.imageFileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        sendMessage({
          type: "image",
          imageUrl: reader.result,
          text: file.name.replace(/\.[^.]+$/, "")
        });
      };
      reader.readAsDataURL(file);
      el.imageFileInput.value = "";
    });

    // Drawer
    el.closeDrawerBtn.addEventListener("click", closeDrawer);
    el.drawerBody.addEventListener("click", (e) => {
      const lb = e.target.closest("[data-lightbox-id]");
      if (lb) openLightbox(lb.dataset.lightboxId);

      const jump = e.target.closest("[data-jump-msg]");
      if (jump) {
        const cid = jump.dataset.jumpChat;
        const mid = jump.dataset.jumpMsg;
        if (cid && cid !== state.activeChatId) {
          selectChat(cid);
          setTimeout(() => jumpToMessage(mid), 80);
        } else {
          jumpToMessage(mid);
        }
      }
    });

    // Modal close
    el.modalCloseBtn.addEventListener("click", closeModal);
    el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });

    // Story viewer
    el.closeStoryBtn.addEventListener("click", closeStoryViewer);
    el.storyList.addEventListener("click", (e) => {
      const item = e.target.closest("[data-story-id]");
      if (item) showStory(item.dataset.storyId);
    });

    // Call controls
    el.callMuteBtn.addEventListener("click", () => {
      const active = el.callMuteBtn.classList.toggle("active");
      el.callMuteBtn.setAttribute("aria-pressed", String(active));
    });
    el.callSpeakerBtn.addEventListener("click", () => {
      const active = el.callSpeakerBtn.classList.toggle("active");
      el.callSpeakerBtn.setAttribute("aria-pressed", String(active));
    });
    el.callEndBtn.addEventListener("click", endCall);

    // Lightbox close
    el.lightboxCloseBtn.addEventListener("click", () => (el.lightboxOverlay.hidden = true));
    el.lightboxOverlay.addEventListener("click", (e) => {
      if (e.target === el.lightboxOverlay) el.lightboxOverlay.hidden = true;
    });

    // Global click-outside & Escape
    document.addEventListener("click", (e) => {
      if (
        !e.target.closest(".menu-anchor") &&
        !e.target.closest(".emoji-popover") &&
        !e.target.closest("#emojiBtn") &&
        !e.target.closest(".attach-popover") &&
        !e.target.closest("#attachBtn") &&
        !e.target.closest(".reaction-picker")
      ) {
        closePopovers();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!el.lightboxOverlay.hidden) {
          el.lightboxOverlay.hidden = true;
        } else if (!el.callOverlay.hidden) {
          endCall();
        } else if (!el.storyOverlay.hidden) {
          closeStoryViewer();
        } else if (!el.modalBackdrop.hidden) {
          closeModal();
        } else if (recordingState) {
          finishVoiceRecording(false);
        } else if (
          !el.emojiPopover.hidden ||
          !el.attachPopover.hidden ||
          !el.sidebarMenu.hidden ||
          !el.chatMenu.hidden ||
          !el.reactionPicker.hidden
        ) {
          closePopovers();
        } else if (replyingTo) {
          clearReply();
        } else if (activeDrawer) {
          closeDrawer();
        }
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------
  function init() {
    applyTheme();
    renderProfileHeader();
    renderChatList();
    renderMainView({ scrollToBottom: true, instant: true });
    if (state.activeChatId && state.drafts[state.activeChatId]) {
      el.messageInput.value = state.drafts[state.activeChatId];
      autoResizeInput();
      updateSendMicState();
    }
    bindEvents();
  }

  init();
})();
