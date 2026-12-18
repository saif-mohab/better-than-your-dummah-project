/* ==========================================================================
   Mini WhatsApp — Seed Data, Emojis & Smart Reply Engine
   ========================================================================== */

(function (global) {
  "use strict";

  const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

  const AVATAR_COLORS = [
    "#00a884",
    "#0088cc",
    "#6c5ce7",
    "#e17055",
    "#d63031",
    "#0984e3",
    "#2d3436",
    "#e84393",
    "#f39c12",
    "#16a085"
  ];

  const EMOJI_CATEGORIES = [
    {
      id: "smileys",
      icon: "😀",
      label: "Smileys",
      items: [
        "😀","😃","😄","😁","😆","😅","😂","🤣",
        "😊","😇","🙂","🙃","😉","😌","😍","🥰",
        "😘","😗","😋","😛","😜","🤪","😎","🤩",
        "🥳","😏","😒","😞","😔","😟","😕","🙁",
        "😮","😲","😳","🥺","😢","😭","😤","😠",
        "🤔","🤗","🤭","🤫","😴","🤤","🤒","🤯"
      ]
    },
    {
      id: "gestures",
      icon: "👍",
      label: "Gestures",
      items: [
        "👍","👎","👏","🙌","👐","🤲","🤝","🙏",
        "✌️","🤞","🤟","🤘","👌","🤏","👈","👉",
        "👆","👇","☝️","✋","🤚","👋","💪","✍️",
        "🎉","🎊","✨","🔥","💯","⭐","🌟","⚡",
        "🚀","💡","📌","📍","✅","❌","⏰","📅"
      ]
    },
    {
      id: "hearts",
      icon: "❤️",
      label: "Hearts & Fun",
      items: [
        "❤️","🧡","💛","💚","💙","💜","🖤","🤍",
        "💔","❣️","💕","💞","💓","💗","💖","💘",
        "☀️","🌙","🌈","☕","🍕","🍔","🍟","🍣",
        "🍰","🍩","🍦","🍿","🎧","🎵","🎸","🎮",
        "🏀","⚽","✈️","🏖️","🏔️","🌿","🌸","🐱"
      ]
    },
    {
      id: "objects",
      icon: "📎",
      label: "Objects",
      items: [
        "💬","📞","📱","💻","⌨️","🖥️","📷","🎥",
        "🎙️","📝","📚","📂","📊","📈","🔔","🔒",
        "🔑","🛠️","⚙️","💎","🎁","🏆","🥇","🎯",
        "🚗","🚲","🏠","🏢","🗺️","🧭","⏳","🔋"
      ]
    }
  ];

  // Sample inline SVG photo thumbnail for realistic rich media seed
  function createSamplePhoto(title, subtitle, c1, c2) {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
        <defs>
          <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="${c2}"/>
          </linearGradient>
        </defs>
        <rect width="640" height="420" fill="url(#g)"/>
        <circle cx="510" cy="110" r="68" fill="rgba(255,255,255,0.22)"/>
        <circle cx="110" cy="340" r="95" fill="rgba(255,255,255,0.12)"/>
        <path d="M0 320 L140 210 L260 300 L410 175 L540 285 L640 220 L640 420 L0 420 Z" fill="rgba(0,0,0,0.18)"/>
        <text x="42" y="348" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="700" fill="#ffffff">${title}</text>
        <text x="42" y="382" font-family="Segoe UI, Arial, sans-serif" font-size="18" fill="rgba(255,255,255,0.88)">${subtitle}</text>
      </svg>
    `.trim();
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function minsAgo(m) {
    return Date.now() - m * 60 * 1000;
  }

  function hoursAgo(h) {
    return Date.now() - h * 60 * 60 * 1000;
  }

  function createSeedState() {
    const sunsetPhoto = createSamplePhoto(
      "Rooftop Golden Hour",
      "Captured just before the design review",
      "#f97316",
      "#7c3aed"
    );
    const cafePhoto = createSamplePhoto(
      "Morning Pour-Over",
      "New roastery down on 5th Street",
      "#0f766e",
      "#1e293b"
    );

    return {
      theme: "light",
      activeChatId: "chat-maya",
      profile: {
        name: "You",
        about: "Available — building cool things ✨",
        color: "#00a884"
      },
      drafts: {},
      stories: [
        {
          id: "story-maya",
          chatId: "chat-maya",
          name: "Maya Chen",
          initials: "MC",
          color: "#6c5ce7",
          timestamp: minsAgo(24),
          gradient: "linear-gradient(145deg, #6c5ce7 0%, #e84393 100%)",
          text: "Sketching micro-interactions for our new chat app ✨",
          seen: false
        },
        {
          id: "story-elena",
          chatId: "chat-elena",
          name: "Elena Rostova",
          initials: "ER",
          color: "#e17055",
          timestamp: hoursAgo(2),
          gradient: "linear-gradient(145deg, #f97316 0%, #b91c1c 100%)",
          text: "Found the coziest oat-latte spot in town ☕🥐",
          seen: false
        },
        {
          id: "story-omar",
          chatId: "chat-omar",
          name: "Omar Farooq",
          initials: "OF",
          color: "#0984e3",
          timestamp: hoursAgo(5),
          gradient: "linear-gradient(145deg, #0ea5e9 0%, #0f766e 100%)",
          text: "Zero layout shifts and 60fps scrolling achieved 🚀",
          seen: true
        }
      ],
      chats: [
        {
          id: "chat-maya",
          name: "Maya Chen",
          initials: "MC",
          color: "#6c5ce7",
          isGroup: false,
          online: true,
          lastSeen: "online",
          about: "Product Designer · Coffee enthusiast ☕",
          pinned: true,
          muted: false,
          unread: 0,
          persona: "maya",
          messages: [
            {
              id: "m-maya-1",
              sender: "them",
              senderName: "Maya Chen",
              type: "text",
              text: "Hey! How is the mini WhatsApp prototype coming along?",
              timestamp: hoursAgo(26),
              status: "read",
              starred: false,
              reactions: []
            },
            {
              id: "m-maya-2",
              sender: "me",
              senderName: "You",
              type: "text",
              text: "Going great! Added dark mode, emoji reactions, polls, and voice notes.",
              timestamp: hoursAgo(25.8),
              status: "read",
              starred: false,
              reactions: [{ emoji: "🔥", by: "them" }]
            },
            {
              id: "m-maya-3",
              sender: "them",
              senderName: "Maya Chen",
              type: "image",
              imageUrl: sunsetPhoto,
              text: "Also snapped this from the rooftop earlier — thought it might inspire a warm theme someday 🌅",
              timestamp: minsAgo(48),
              status: "read",
              starred: true,
              reactions: [{ emoji: "❤️", by: "me" }]
            },
            {
              id: "m-maya-4",
              sender: "them",
              senderName: "Maya Chen",
              type: "voice",
              duration: 14,
              waveform: [22, 40, 62, 48, 84, 72, 35, 58, 92, 68, 44, 78, 52, 34, 65, 88, 46, 28, 60, 42, 74, 38, 25, 45],
              timestamp: minsAgo(16),
              status: "read",
              starred: false,
              reactions: []
            },
            {
              id: "m-maya-5",
              sender: "them",
              senderName: "Maya Chen",
              type: "text",
              text: "Try replying, reacting, or sending a poll! I'll respond in real time 😊",
              timestamp: minsAgo(12),
              status: "read",
              starred: false,
              reactions: []
            }
          ]
        },
        {
          id: "chat-design",
          name: "Design Team 🎨",
          initials: "DT",
          color: "#00a884",
          isGroup: true,
          online: false,
          lastSeen: "Maya, Omar, Elena, You",
          about: "Weekly critiques, UI polish, and shipping faster together.",
          members: [
            { name: "You", initials: "YO", color: "#00a884", role: "Admin" },
            { name: "Maya Chen", initials: "MC", color: "#6c5ce7", role: "Admin" },
            { name: "Omar Farooq", initials: "OF", color: "#0984e3", role: "Engineer" },
            { name: "Elena Rostova", initials: "ER", color: "#e17055", role: "Research" }
          ],
          pinned: true,
          muted: false,
          unread: 1,
          persona: "design",
          messages: [
            {
              id: "m-des-0",
              sender: "system",
              type: "system",
              text: "Maya Chen created group \"Design Team 🎨\"",
              timestamp: hoursAgo(48)
            },
            {
              id: "m-des-1",
              sender: "them",
              senderName: "Omar Farooq",
              senderColor: "#0984e3",
              type: "text",
              text: "Message grouping with tails looks super crisp now! Check out the spacing on mobile too.",
              timestamp: hoursAgo(3),
              status: "read",
              starred: false,
              reactions: [{ emoji: "👍", by: "me" }]
            },
            {
              id: "m-des-2",
              sender: "them",
              senderName: "Elena Rostova",
              senderColor: "#e17055",
              type: "poll",
              question: "When should we run the usability walkthrough?",
              options: [
                { id: "o1", text: "Tomorrow at 10:00 AM", votes: ["Maya", "Omar"] },
                { id: "o2", text: "Tomorrow at 2:30 PM", votes: ["Elena"] },
                { id: "o3", text: "Friday morning", votes: [] }
              ],
              timestamp: minsAgo(35),
              status: "read",
              starred: false,
              reactions: []
            }
          ]
        },
        {
          id: "chat-elena",
          name: "Elena Rostova",
          initials: "ER",
          color: "#e17055",
          isGroup: false,
          online: true,
          lastSeen: "online",
          about: "Chasing good light and great espresso",
          pinned: false,
          muted: false,
          unread: 2,
          persona: "elena",
          messages: [
            {
              id: "m-ele-1",
              sender: "them",
              senderName: "Elena Rostova",
              type: "image",
              imageUrl: cafePhoto,
              text: "You have to try this new roastery!",
              timestamp: minsAgo(90),
              status: "read",
              starred: false,
              reactions: []
            },
            {
              id: "m-ele-2",
              sender: "them",
              senderName: "Elena Rostova",
              type: "text",
              text: "Are you free for a quick coffee walk around 4 PM?",
              timestamp: minsAgo(22),
              status: "read",
              starred: false,
              reactions: []
            }
          ]
        },
        {
          id: "chat-omar",
          name: "Omar Farooq",
          initials: "OF",
          color: "#0984e3",
          isGroup: false,
          online: false,
          lastSeen: "last seen today at 6:42 PM",
          about: "Building smooth interfaces · TypeScript & CSS",
          pinned: false,
          muted: false,
          unread: 0,
          persona: "omar",
          messages: [
            {
              id: "m-oma-1",
              sender: "me",
              senderName: "You",
              type: "text",
              text: "Did you check keyboard navigation for the chat composer?",
              timestamp: hoursAgo(6),
              status: "read",
              starred: false,
              reactions: []
            },
            {
              id: "m-oma-2",
              sender: "them",
              senderName: "Omar Farooq",
              type: "text",
              text: "Yes! Enter sends, Shift+Enter adds a newline, and Escape closes any popover or drawer.",
              timestamp: hoursAgo(5.7),
              status: "read",
              starred: true,
              reactions: [{ emoji: "🙏", by: "me" }]
            }
          ]
        },
        {
          id: "chat-family",
          name: "Family Group 🏡",
          initials: "FG",
          color: "#f39c12",
          isGroup: true,
          online: false,
          lastSeen: "Mom, Dad, Sam, You",
          about: "Weekend dinner plans & photo dumps ❤️",
          members: [
            { name: "You", initials: "YO", color: "#00a884", role: "Member" },
            { name: "Mom", initials: "MM", color: "#e84393", role: "Admin" },
            { name: "Dad", initials: "DD", color: "#16a085", role: "Admin" },
            { name: "Sam", initials: "SM", color: "#6c5ce7", role: "Member" }
          ],
          pinned: false,
          muted: true,
          unread: 0,
          persona: "family",
          messages: [
            {
              id: "m-fam-1",
              sender: "them",
              senderName: "Mom",
              senderColor: "#e84393",
              type: "text",
              text: "Sunday lunch at 1 PM! Let me know if anyone wants pasta or grilled veggies.",
              timestamp: hoursAgo(20),
              status: "read",
              starred: false,
              reactions: [{ emoji: "❤️", by: "me" }]
            },
            {
              id: "m-fam-2",
              sender: "them",
              senderName: "Sam",
              senderColor: "#6c5ce7",
              type: "text",
              text: "I'm bringing dessert this time 🍰",
              timestamp: hoursAgo(19.5),
              status: "read",
              starred: false,
              reactions: []
            }
          ]
        },
        {
          id: "chat-saved",
          name: "Saved Messages",
          initials: "SM",
          color: "#2d3436",
          isGroup: false,
          isSelf: true,
          online: true,
          lastSeen: "Message yourself",
          about: "Your private notepad for links, ideas, and quick drafts.",
          pinned: false,
          muted: false,
          unread: 0,
          persona: "self",
          messages: [
            {
              id: "m-sav-1",
              sender: "me",
              senderName: "You",
              type: "text",
              text: "💡 Quick ideas: try attaching a photo, recording a voice note, or pinning your favorite chats!",
              timestamp: hoursAgo(10),
              status: "read",
              starred: false,
              reactions: []
            }
          ]
        }
      ]
    };
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function generateReply(chat, userMsg) {
    const raw = (userMsg.text || "").toLowerCase();

    if (userMsg.type === "voice") {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: pick([
          "Just listened to your voice note — loud and clear! 🙌",
          "Haha love the energy in that voice message 😄",
          "Got it! Thanks for the quick voice update."
        ])
      };
    }

    if (userMsg.type === "image") {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: pick([
          "Whoa, awesome photo! Thanks for sharing 📸",
          "That looks super clean! Where did you take it?",
          "Love this shot 😍"
        ])
      };
    }

    if (userMsg.type === "poll") {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: "Nice poll! Let me cast my vote in a second."
      };
    }

    if (/\b(hi|hey|hello|yo|sup|good morning|good evening)\b/.test(raw)) {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: pick([
          "Hey there! Good to hear from you 😊",
          "Hi! How's your day going?",
          "Hey! What's new?"
        ])
      };
    }

    if (/\b(coffee|tea|lunch|dinner|food|eat|pizza|pasta)\b/.test(raw)) {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: pick([
          "Count me in! Just say the time and place ☕",
          "That sounds amazing right now 🤤",
          "Ooh yes, I've been craving that all week!"
        ])
      };
    }

    if (/\b(thanks|thank you|thx|appreciate)\b/.test(raw)) {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: pick([
          "Anytime! Happy to help 🙏",
          "Of course! Let me know if you need anything else.",
          "No problem at all 😊"
        ])
      };
    }

    if (/\b(dark mode|theme|design|ui|app|feature|poll|voice)\b/.test(raw)) {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: pick([
          "Honestly the dark mode & bubble polish look super authentic 👌",
          "Agreed! Small animations and crisp spacing make all the difference.",
          "Love how fast and responsive it feels!"
        ])
      };
    }

    if (raw.includes("?")) {
      return {
        senderName: chat.isGroup ? pick(chat.members.filter(m => m.name !== "You")).name : chat.name,
        text: pick([
          "Good question! I'd say yes — let's go with that plan.",
          "Hmm, probably later today works best for me. What about you?",
          "Definitely! I can double-check and get back to you in a bit."
        ])
      };
    }

    const byPersona = {
      maya: [
        "Love that idea! Should we mock up a quick version?",
        "Totally agree — crisp and minimal always wins ✨",
        "Haha fair point! Let's catch up properly later."
      ],
      elena: [
        "Sounds like a plan! Tell me more when we meet ☕",
        "Ooh I'm so excited for that!",
        "You always find the coolest ideas 😄"
      ],
      omar: [
        "Nice, super clean approach 👍",
        "Makes total sense! I'll test that on my end too.",
        "Awesome, shipping it sounds great 🚀"
      ],
      design: [
        "Adding this to our critique board!",
        "Really like this direction — feels super intuitive.",
        "Works for me! Let's iterate on it tomorrow."
      ],
      family: [
        "Sounds wonderful! Can't wait to see everyone ❤️",
        "Haha classic! See you on Sunday!",
        "Noted, I'll bring extra snacks 😊"
      ]
    };

    const pool = byPersona[chat.persona] || [
      "Sounds good! Keep me posted 😊",
      "Got it — thanks for letting me know!",
      "Haha nice one! Let's talk more soon."
    ];

    const senderObj = chat.isGroup
      ? pick(chat.members.filter(m => m.name !== "You"))
      : { name: chat.name, color: chat.color };

    return {
      senderName: senderObj.name,
      senderColor: senderObj.color,
      text: pick(pool)
    };
  }

  global.WA_DATA = {
    QUICK_REACTIONS,
    AVATAR_COLORS,
    EMOJI_CATEGORIES,
    createSeedState,
    generateReply
  };
})(window);
