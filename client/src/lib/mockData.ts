
export interface PostStyleDef {
  name: string;
  description: string;
}

export interface BrandVoice {
  mission: string;
  audience: string;
  tone: string[];
  postStyles: PostStyleDef[]; // New field for post styles
  doRules: string[];
  dontRules: string[];
  bannedPhrases: string[];
  ctaStyle: string;
  hashtagRules: string;
  examples: string[];
}

export interface Idea {
  id: string;
  title: string;
  description: string;
  included: boolean;
  status: 'new' | 'generated';
}

export interface PostDraft {
  id: string;
  ideaId: string;
  status: 'DRAFT' | 'EDITED' | 'SENT';
  style: string; // New field for post style
  title: string;
  caption: string;
  instructions: string; // New field for editable idea instructions
  hashtags: string[];
  artworkHeading: string;
  designerNotes: string[];
  lastUpdated: string;
}

export interface Intake {
  id: string;
  date: string;
  notes: string;
  transcript: string;
  status: 'processed' | 'pending';
}

// Initial Mock Data
export const initialBrandVoice: BrandVoice = {
  mission: "To empower solo founders to build sustainable businesses without burnout.",
  audience: "Early-stage SaaS founders, indie hackers, and creative entrepreneurs.",
  tone: ["Professional", "Direct", "Empathetic"],
  postStyles: [
    { name: "Sales Post", description: "Direct and persuasive, focused on highlighting the value proposition and driving conversions. Use a clear CTA." },
    { name: "Educational Post", description: "Informative and structured, breaking down complex topics into easy-to-understand actionable steps. Usually starts with a hook." },
    { name: "Storytelling", description: "Narrative-driven, focusing on personal experiences, challenges overcome, and the lessons learned. Vulnerable but professional." },
    { name: "Contrarian Take", description: "Challenges common industry advice with a well-reasoned alternative perspective to spark engagement and debate." }
  ],
  doRules: ["Use short paragraphs", "Focus on actionable advice", "Share personal failures"],
  dontRules: ["No corporate jargon", "Don't use 'delve' or 'landscape'", "No clickbait"],
  bannedPhrases: ["Game-changer", "Revolutionary", "Synergy", "Thought leader"],
  ctaStyle: "Ask a specific question related to the reader's experience.",
  hashtagRules: "Max 3-5 hashtags, specific to the niche.",
  examples: [
    "I used to think working 80 hours a week was a badge of honor.\n\nI was wrong.\n\nHere's what happened when I cut my hours in half...",
    "The best marketing strategy isn't ads. It's building a product people actually want.\n\nStop shouting. Start listening."
  ]
};

export const mockIdeas: Idea[] = [
  {
    id: "1",
    title: "The Myth of Overnight Success",
    description: "Contrarian take on how 'overnight' successes usually take 10 years.",
    included: true,
    status: 'generated'
  },
  {
    id: "2",
    title: "Why I Fired My Best Client",
    description: "Story about setting boundaries and how it improved profitability.",
    included: true,
    status: 'generated'
  },
  {
    id: "3",
    title: "5 Tools I Can't Live Without",
    description: "List post of essential tech stack for productivity.",
    included: false,
    status: 'new'
  },
  {
    id: "4",
    title: "Behind the Scenes: My AM Routine",
    description: "Personal look at how I start the day to maximize focus.",
    included: true,
    status: 'new'
  }
];

export const mockPosts: PostDraft[] = [
  {
    id: "p1",
    ideaId: "1",
    status: "DRAFT",
    style: "Contrarian Take",
    title: "The Myth of Overnight Success",
    caption: "They say it takes 10 years to become an overnight success.\n\nI used to roll my eyes at this cliché. Then I lived it.\n\nWhen we launched our flagship product last month, the numbers looked like a rocket ship. But the chart doesn't show the 4 failed pivots, the 3 years of zero revenue, and the countless late nights debugging code.\n\nSuccess isn't a straight line. It's a messy squiggle.\n\nWhat's one 'failure' that actually set you up for a later win?",
    instructions: "Contrarian take on how 'overnight' successes usually take 10 years.",
    hashtags: ["#StartupLife", "#Entrepreneurship", "#Resilience"],
    artworkHeading: "Success is an Iceberg",
    designerNotes: ["Minimalist illustration of an iceberg", "Dark background", "White text"],
    lastUpdated: "2024-05-12T10:30:00Z"
  },
  {
    id: "p2",
    ideaId: "2",
    status: "EDITED",
    style: "Storytelling",
    title: "Why I Fired My Best Client",
    caption: "It was the hardest decision of my career.\n\nClient X represented 40% of our revenue. But they took up 80% of our mental energy.\n\nThe constant scope creep. The late night calls. The disrespect to my team.\n\nSo I fired them.\n\nIt was terrifying. But the next month, something amazing happened. We had space to breathe. Morale skyrocketed. And we closed 3 new clients who actually aligned with our values.\n\nSometimes you have to prune the tree to let it grow.",
    instructions: "Story about setting boundaries and how it improved profitability.",
    hashtags: ["#Leadership", "#MentalHealth", "#BusinessGrowth"],
    artworkHeading: "Revenue is Vanity, Sanity is Sanity",
    designerNotes: ["Photo of a peaceful workspace", "Soft lighting"],
    lastUpdated: "2024-05-12T14:15:00Z"
  }
];

export const mockIntake: Intake = {
  id: "intake-1",
  date: "May 2024",
  notes: "Focus on the pivot to B2B. Mention the new pricing model. Don't forget the team offsite story.",
  transcript: "Speaker 1: So looking back at this month, the biggest shift was definitely moving away from the B2C model. It just wasn't sustainable.\nSpeaker 2: Exactly. The support costs were eating us alive. With B2B, the sales cycle is longer, but the LTV is so much higher.\nSpeaker 1: I think we should talk about that transition. It's scary for a lot of founders.\nSpeaker 2: Also, that team offsite in Joshua Tree was a game changer. We finally aligned on the vision.",
  status: "processed"
};
