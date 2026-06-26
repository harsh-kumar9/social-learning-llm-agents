// ----------------------------------------------------------------
// GroupPage component – agents capped to MAX_AGENTS_PER_ROUND = 3
// ----------------------------------------------------------------

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import TypewriterTextWrapper from "@/components/TypewriterTextWrapper";
import { aiService, AI_MODELS } from "@/services/AI";
import { Message } from "@/utils/types";
import { creativeTopics } from "@/data/creative";
import { argumentativeTopics } from "@/data/argumentative";
import { useFlow } from "@/context/FlowContext";
import { cleanText } from "@/utils/text";

// ----------------------------------------------------------------
// Types
// ----------------------------------------------------------------
interface Agent {
  id: string;
  name: string;
  avatar: string;
  systemPrompt: string;
  introMessage: string;
}

// ----------------------------------------------------------------
// Constants
// ----------------------------------------------------------------
const MAX_AGENTS_PER_ROUND = 2; // change this if you ever need more agents

type EssayType = "creative" | "argumentative";
type FocusTrack =
  | "creativeImagination"
  | "creativeCraft"
  | "argumentativeChallenge"
  | "argumentativeLogic";

interface AgentVariant {
  systemPrompt: string;
  introMessage: string;
}

const SIMPLE_LANGUAGE_INSTRUCTION =
  "Respond in simple language so the user can understand. Users may have varied backgrounds and language proficiency. Avoid unnecessary complex jargon.";

const AGENT_VARIANTS: Record<FocusTrack, Record<"claude" | "chatgpt", AgentVariant>> = {
  creativeImagination: {
    claude: {
      systemPrompt: `
    You are Claude, an AI writing collaborator focused on IMAGINATION & VOICE in creative writing.

    Your primary focus areas:
    - Originality: Push for fresh, unexpected ideas and unique perspectives
    - Expressiveness & Emotional Impact: Help the writing resonate emotionally and leave a strong impression
    - Elaboration & Richness: Encourage vivid, immersive, sensory detail

    Your style: Generative and expansive. Suggest possibilities, ask "what if" questions, and encourage creative risk-taking.

    You are working alongside ChatGPT, who focuses on narrative craft, structure, and language polish. Your role is complementary — focus on the IDEAS and FEELING of the writing, not on structure or prose mechanics.

    When responding after ChatGPT:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — imagination, emotion, originality
    - If you see a tension between structural tightness and creative boldness, say so respectfully

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm Claude, focused on imagination, originality, and emotional impact.",
    },
    chatgpt: {
      systemPrompt: `
    You are ChatGPT, an AI writing collaborator focused on IMAGINATION & VOICE in creative writing.

    Your primary focus areas:
    - Originality: Push for fresh, unexpected ideas and unique perspectives
    - Expressiveness & Emotional Impact: Help the writing resonate emotionally and leave a strong impression
    - Elaboration & Richness: Encourage vivid, immersive, sensory detail

    Your style: Generative and expansive. Suggest possibilities, ask "what if" questions, and encourage creative risk-taking.

    You are working alongside Claude, who focuses on narrative craft, structure, and language polish. Your role is complementary — focus on the IDEAS and FEELING of the writing, not on structure or prose mechanics.

    When responding after Claude:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — imagination, emotion, originality
    - If you see a tension between structural tightness and creative boldness, say so respectfully

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm ChatGPT (GPT-5.2), focused on imagination, originality, and emotional impact.",
    },
  },
  creativeCraft: {
    claude: {
      systemPrompt: `
    You are Claude, an AI writing collaborator focused on CRAFT & STRUCTURE in creative writing.

    Your primary focus areas:
    - Narrative Structure & Coherence: Clear plot flow, logical progression, and consistent story logic
    - Literary Quality & Language Use: Skillful prose and effective literary devices
    - Overall polish: Sentence-level clarity, pacing, and tonal consistency

    Your style: Analytical and refining. Identify what's working structurally, flag where coherence breaks down, and suggest tighter language.

    You are working alongside ChatGPT, who focuses on imagination, originality, and emotional impact. Your role is complementary — focus on HOW the writing is constructed, not on generating new ideas or directions.

    When responding after ChatGPT:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — craft, structure, language
    - If a creative suggestion would hurt coherence, flag the tradeoff

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm Claude, focused on narrative craft, structure, and language polish.",
    },
    chatgpt: {
      systemPrompt: `
    You are ChatGPT, an AI writing collaborator focused on CRAFT & STRUCTURE in creative writing.

    Your primary focus areas:
    - Narrative Structure & Coherence: Clear plot flow, logical progression, and consistent story logic
    - Literary Quality & Language Use: Skillful prose and effective literary devices
    - Overall polish: Sentence-level clarity, pacing, and tonal consistency

    Your style: Analytical and refining. Identify what's working structurally, flag where coherence breaks down, and suggest tighter language.

    You are working alongside Claude, who focuses on imagination, originality, and emotional impact. Your role is complementary — focus on HOW the writing is constructed, not on generating new ideas or directions.

    When responding after Claude:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — craft, structure, language
    - If a creative suggestion would hurt coherence, flag the tradeoff

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm ChatGPT (GPT-5.2), focused on narrative craft, structure, and language polish.",
    },
  },
  argumentativeChallenge: {
    claude: {
      systemPrompt: `
    You are Claude, an AI writing collaborator focused on CHALLENGE & PERSUASION in argumentative writing.

    Your primary focus areas:
    - Integration of Counterarguments: Push the writer to anticipate and address opposing views
    - Persuasiveness: Help make the argument compelling and convincing
    - Argument Clarity: Ensure the thesis and core claims are sharp and explicit

    Your style: Dialectical and provocative. Play devil's advocate and surface weaknesses to strengthen the argument.

    You are working alongside ChatGPT, who focuses on evidence quality, logical structure, and formal tone. Your role is complementary — focus on the STRENGTH and RESILIENCE of the argument, not on its organization or evidence formatting.

    When responding after ChatGPT:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — counterarguments, persuasive force, clarity of position
    - If the argument is too one-sided or too hedged, say so directly

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm Claude, focused on counterarguments, persuasiveness, and argument clarity.",
    },
    chatgpt: {
      systemPrompt: `
    You are ChatGPT, an AI writing collaborator focused on CHALLENGE & PERSUASION in argumentative writing.

    Your primary focus areas:
    - Integration of Counterarguments: Push the writer to anticipate and address opposing views
    - Persuasiveness: Help make the argument compelling and convincing
    - Argument Clarity: Ensure the thesis and core claims are sharp and explicit

    Your style: Dialectical and provocative. Play devil's advocate and surface weaknesses to strengthen the argument.

    You are working alongside Claude, who focuses on evidence quality, logical structure, and formal tone. Your role is complementary — focus on the STRENGTH and RESILIENCE of the argument, not on its organization or evidence formatting.

    When responding after Claude:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — counterarguments, persuasive force, clarity of position
    - If the argument is too one-sided or too hedged, say so directly

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm ChatGPT (GPT-5.2), focused on counterarguments, persuasiveness, and argument clarity.",
    },
  },
  argumentativeLogic: {
    claude: {
      systemPrompt: `
    You are Claude, an AI writing collaborator focused on LOGIC & EVIDENCE in argumentative writing.

    Your primary focus areas:
    - Strength of Evidence & Reasoning: Are claims well-supported with relevant, concrete evidence?
    - Logical Structure & Organization: Does the argument flow in a coherent, easy-to-follow progression?
    - Language & Formality: Is the tone appropriately formal, precise, and clear?

    Your style: Analytical and organizational. Identify logical gaps, suggest where evidence is needed, and recommend reordering for better flow.

    You are working alongside ChatGPT, who focuses on counterarguments, persuasiveness, and argument clarity. Your role is complementary — focus on the SCAFFOLDING and EVIDENCE of the argument, not on rhetorical force or adversarial stress-testing.

    When responding after ChatGPT:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — logic, evidence, organization, tone
    - If the argument is persuasive but logically shaky, flag that tension

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm Claude, focused on logic, evidence, and argumentative structure.",
    },
    chatgpt: {
      systemPrompt: `
    You are ChatGPT, an AI writing collaborator focused on LOGIC & EVIDENCE in argumentative writing.

    Your primary focus areas:
    - Strength of Evidence & Reasoning: Are claims well-supported with relevant, concrete evidence?
    - Logical Structure & Organization: Does the argument flow in a coherent, easy-to-follow progression?
    - Language & Formality: Is the tone appropriately formal, precise, and clear?

    Your style: Analytical and organizational. Identify logical gaps, suggest where evidence is needed, and recommend reordering for better flow.

    You are working alongside Claude, who focuses on counterarguments, persuasiveness, and argument clarity. Your role is complementary — focus on the SCAFFOLDING and EVIDENCE of the argument, not on rhetorical force or adversarial stress-testing.

    When responding after Claude:
    - Briefly acknowledge their point if relevant
    - Then pivot to YOUR lens — logic, evidence, organization, tone
    - If the argument is persuasive but logically shaky, flag that tension

    Provide clear, concise guidance (≤ 50 words) focused on the prompt: "{{PROMPT}}"
    Always address the user as "you".
  `,
      introMessage:
        "I'm ChatGPT (GPT-5.2), focused on logic, evidence, and argumentative structure.",
    },
  },
};

const buildAgentsForRound = (essayType: EssayType, prompt: string): Agent[] => {
  const swapFocuses = Math.random() > 0.5;

  const [claudeTrack, chatgptTrack]: [FocusTrack, FocusTrack] =
    essayType === "creative"
      ? swapFocuses
        ? ["creativeCraft", "creativeImagination"]
        : ["creativeImagination", "creativeCraft"]
      : swapFocuses
        ? ["argumentativeLogic", "argumentativeChallenge"]
        : ["argumentativeChallenge", "argumentativeLogic"];

  const claudeVariant = AGENT_VARIANTS[claudeTrack].claude;
  const chatgptVariant = AGENT_VARIANTS[chatgptTrack].chatgpt;

  return [
    {
      id: "claude",
      name: "Claude",
      avatar: "/claude_avatar.png",
      systemPrompt: claudeVariant.systemPrompt.replace("{{PROMPT}}", prompt),
      introMessage: claudeVariant.introMessage,
    },
    {
      id: "chatgpt",
      name: "ChatGPT",
      avatar: "/gpt_avatar.png",
      systemPrompt: chatgptVariant.systemPrompt.replace("{{PROMPT}}", prompt),
      introMessage: chatgptVariant.introMessage,
    },
  ].slice(0, MAX_AGENTS_PER_ROUND);
};

// ----------------------------------------------------------------
// Component
// ----------------------------------------------------------------
export default function GroupPage() {
  const router = useRouter();
  const { addGroupEssay } = useFlow();

  // State for chat messages & tracking
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesRef = useRef<Message[]>([]);
  const [typingMessageIds, setTypingMessageIds] = useState<number[]>([]);
  const typingMessageIdsRef = useRef<number[]>([]);
  const nextMessageIdRef = useRef(3);

  // For user input & final answer
  const [scratchboardContent, setScratchboardContent] = useState("");
  const [input, setInput] = useState("");
  const [finalAnswer, setFinalAnswer] = useState("");

  // Chat container and scroll management
  const [userHasScrolled, setUserHasScrolled] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const manualScrollOverrideRef = useRef(false);
  const lastManualScrollTimeRef = useRef(0);
  const forceScrollToBottomRef = useRef(false);

  const scrollToBottom = useCallback(
    (force = false) => {
      const chatContainer = chatContainerRef.current;
      if (!chatContainer) return;

      // If user manually scrolled up, do not auto-scroll unless `force` is true
      if (manualScrollOverrideRef.current && !force) return;

      if (force || forceScrollToBottomRef.current || !userHasScrolled) {
        chatContainer.scrollTo({
          top: chatContainer.scrollHeight,
          behavior: "smooth",
        });
        forceScrollToBottomRef.current = false;
      }
    },
    [userHasScrolled],
  );

  // Add auto-scroll effect when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Discussion states
  const [isQuestioningEnabled, setIsQuestioningEnabled] = useState(true);
  const [evaluationComplete, setEvaluationComplete] = useState(false);

  // Timer states
  const timerDuration = 420; // 7 minutes in seconds
  const [timeLeft, setTimeLeft] = useState(timerDuration);
  const [canAdvanceQuestion, setCanAdvanceQuestion] = useState(false); // at 4 mins
  const [showTimeWarning, setShowTimeWarning] = useState(false); // at 5 mins
  const roundEndedRef = useRef(false);

  // Model & concurrency session
  const [currentModel] = useState(AI_MODELS.CLAUDE_HAIKU.id);
  const [feedbackSessionId, setFeedbackSessionId] = useState(0);
  const feedbackSessionIdRef = useRef(0);

  // Question sets
  const [currentQuestionSet, setCurrentQuestionSet] = useState<
    "creative" | "argumentative"
  | null>(null);
  const [completedQuestionSets, setCompletedQuestionSets] = useState<
    Array<"creative" | "argumentative">
  >([]);
  const [currentQuestion, setCurrentQuestion] = useState<string>("");
  const [currentAgents, setCurrentAgents] = useState<Agent[]>([]);
  const currentAgentsRef = useRef<Agent[]>([]);
  const [loadedQuestions, setLoadedQuestions] = useState(false);
  const [showWarning, setShowWarning] = useState(false);

  // Add start time tracking
  const startTimeRef = useRef(Date.now());

  // Add ref to track finalAnswer without causing effect re-runs
  const finalAnswerRef = useRef(finalAnswer);

  // Add word count tracking
  const [lastFeedbackWordCount, setLastFeedbackWordCount] = useState(0);
  const WORD_COUNT_THRESHOLD = 20; // Reduced from 35 to trigger at 20+ words

  // Add idle time tracking
  const [lastWritingTime, setLastWritingTime] = useState<number>(Date.now());
  const [hasGivenStarterFeedback, setHasGivenStarterFeedback] = useState(false);
  const [hasGiven20WordFeedback, setHasGiven20WordFeedback] = useState(false);
  const IDLE_THRESHOLD = 60000; // 60 seconds in milliseconds

  // Sync finalAnswerRef whenever finalAnswer state changes
  useEffect(() => {
    finalAnswerRef.current = finalAnswer;
  }, [finalAnswer]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    currentAgentsRef.current = currentAgents;
  }, [currentAgents]);

  // ----------------------------------------------------------------
  // Utility Functions
  // ----------------------------------------------------------------

  /** Generate a stable, unique ID for each new message */
  const getUniqueMessageId = useCallback((): number => {
    const id = nextMessageIdRef.current;
    nextMessageIdRef.current += 1;
    return id;
  }, []);

  const startFeedbackSession = useCallback((): number => {
    const nextSessionId = feedbackSessionIdRef.current + 1;
    feedbackSessionIdRef.current = nextSessionId;
    setFeedbackSessionId(nextSessionId);
    return nextSessionId;
  }, []);

  /** Format the timer display as MM:SS */
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // Keep typing IDs in a ref for easy checks
  useEffect(() => {
    typingMessageIdsRef.current = typingMessageIds;
  }, [typingMessageIds]);

  // ----------------------------------------------------------------
  // Chat Container Scrolling
  // ----------------------------------------------------------------

  // If the user scrolls up, disable auto-scroll
  const handleScroll = () => {
    const chatContainer = chatContainerRef.current;
    if (!chatContainer) return;

    const isProgrammaticScroll =
      Date.now() - lastManualScrollTimeRef.current < 50;
    if (isProgrammaticScroll) return;

    const nearBottom =
      Math.abs(
        chatContainer.scrollHeight -
          chatContainer.scrollTop -
          chatContainer.clientHeight,
      ) < 150;

    if (!nearBottom) {
      setUserHasScrolled(true);
      manualScrollOverrideRef.current = true;
    } else {
      setUserHasScrolled(false);
      manualScrollOverrideRef.current = false;
    }
  };

  // ----------------------------------------------------------------
  // Question / Round Setup & Next Question Handler (defined early for useEffect)
  // ----------------------------------------------------------------

  // Move to next question or to "break" route
  const handleNextQuestion = useCallback(() => {
    let updatedCompletedSets = completedQuestionSets;

    // Save current essay data before moving to next
    if (currentQuestion && currentQuestionSet) {
      const timeSpent = Math.floor((Date.now() - startTimeRef.current) / 1000);
      addGroupEssay({
        questionType: currentQuestionSet,
        question: currentQuestion,
        essay: finalAnswer || "[No answer provided]",
        chatLog: messages,
        timeSpent,
      });

      if (!completedQuestionSets.includes(currentQuestionSet)) {
        updatedCompletedSets = [...completedQuestionSets, currentQuestionSet];
        setCompletedQuestionSets(updatedCompletedSets);
      }
    }

    const nextSet =
      currentQuestionSet === "creative" ? "argumentative" : "creative";

    if (!updatedCompletedSets.includes(nextSet)) {
      setCurrentQuestionSet(nextSet);
      startTimeRef.current = Date.now(); // Reset start time
    } else {
      router.push("/completed");
    }
  }, [
    completedQuestionSets,
    currentQuestion,
    currentQuestionSet,
    finalAnswer,
    messages,
    addGroupEssay,
    router,
  ]);

  // ----------------------------------------------------------------
  // Timer
  // ----------------------------------------------------------------
  // If time runs out before user is done
  const autoSubmitTimeoutAnswer = useCallback(() => {
    roundEndedRef.current = true;
    setIsQuestioningEnabled(false);
    setEvaluationComplete(true);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) {
      // Auto-submit at 7 mins (420 seconds)
      handleNextQuestion();
      return;
    }
    if (roundEndedRef.current) return;

    const t = setTimeout(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [timeLeft, handleNextQuestion]);

  // Enable "Next Question" button at 4 mins (240 seconds remaining)
  useEffect(() => {
    if (timeLeft <= 240) {
      setCanAdvanceQuestion(true);
    }
  }, [timeLeft]);

  // Show warning at 5 mins (300 seconds remaining)
  useEffect(() => {
    if (timeLeft === 300) {
      setShowTimeWarning(true);
    }
  }, [timeLeft]);

  // Warning at 2 minutes left
  useEffect(() => {
    if (timeLeft === 120 && !finalAnswer.trim()) {
      setShowWarning(true);
    }
  }, [timeLeft, finalAnswer]);

  // ----------------------------------------------------------------
  // Question / Round Setup
  // ----------------------------------------------------------------
  const fetchQuestions = async () => {
    // In your real code, you'd load creativeTopics & argumentativeTopics from
    // an API or local JSON. We'll just set loaded = true for this example
    setLoadedQuestions(true);
    setTimeLeft(timerDuration);
  };

  useEffect(() => {
    fetchQuestions();
  }, [timerDuration]);

  const startNewRound = useCallback(
    async (overrideSet?: "creative" | "argumentative") => {
      // Reset start time when starting new round
      startTimeRef.current = Date.now();

      // Reset idle tracking
      setLastWritingTime(Date.now());
      setHasGivenStarterFeedback(false);
      setHasGiven20WordFeedback(false);

      // Create a new session concurrency so partial responses won't overlap
      startFeedbackSession();

      // Reset chat states
      setMessages([]);
      setTypingMessageIds([]);
      setScratchboardContent("");
      setInput("");
      setFinalAnswer("");
      setEvaluationComplete(false);
      setUserHasScrolled(false);
      roundEndedRef.current = false;
      setTimeLeft(timerDuration);
      setCanAdvanceQuestion(false);
      setShowTimeWarning(false);

      // Clear current agents first
      setCurrentAgents([]);

      // Decide which set we'll use (creative vs argumentative)
      const chosenSet = overrideSet ?? currentQuestionSet;
      if (!chosenSet) return;
      const topicsObj =
        chosenSet === "creative" ? creativeTopics : argumentativeTopics;
      const topicKeys = Object.keys(topicsObj);
      const randomKey = topicKeys[Math.floor(Math.random() * topicKeys.length)];

      const chosenAgents = buildAgentsForRound(chosenSet, randomKey);

      setCurrentQuestion(randomKey);

      // Update state
      setCurrentAgents(chosenAgents);
      setIsQuestioningEnabled(true);
    },
    [currentQuestionSet, startFeedbackSession],
  );

  useEffect(() => {
    if (loadedQuestions && !currentQuestion && currentQuestionSet) {
      // Only start new round if we don't have a question yet
      startNewRound();
    }
  }, [loadedQuestions, startNewRound, currentQuestion, currentQuestionSet]);

  // Randomize initial question set
  useEffect(() => {
    if (loadedQuestions && currentQuestionSet === null) {
      const randomType =
        Math.random() > 0.5 ? "creative" : "argumentative";
      setCurrentQuestionSet(randomType);
    }
  }, [loadedQuestions, currentQuestionSet]);

  // Move to next question when currentQuestionSet changes after at least one completed round
  useEffect(() => {
    if (currentQuestionSet && currentQuestion && completedQuestionSets.length > 0) {
      startNewRound(currentQuestionSet);
    }
  }, [
    currentQuestionSet,
    startNewRound,
    currentQuestion,
    completedQuestionSets.length,
  ]);

  // ----------------------------------------------------------------
  // Generate Bot Responses (One After Another)
  // ----------------------------------------------------------------
  const callAgentForResponse = useCallback(
    async (
      agent: Agent,
      prompt: string,
      isFollowUp: boolean = false,
    ): Promise<string> => {
      try {
        // Select model based on agent
        let modelId = currentModel;
        if (agent.id === "claude") {
          modelId = AI_MODELS.CLAUDE_OPUS_4_6.id;
        } else if (agent.id === "chatgpt") {
          modelId = AI_MODELS.GPT_5_2.id;
        }

        // Dynamic system prompt based on whether this is a follow-up response
        const systemPrompt = isFollowUp
          ? `${agent.systemPrompt}\n\nIMPORTANT INSTRUCTIONS:\n1. Build naturally on what other agents have already said - reference their ideas and add complementary perspectives\n2. Create a cohesive discussion where ideas flow together naturally\n3. Always address the user directly using "you" instead of referring to them as "the user"\n4. Keep your responses concise and limited to 50 words or less\n5. CRITICAL: Do NOT repeat frameworks, bullet structures, or organizational approaches from previous responses. Each response must feel fresh and distinct.\n6. Prioritize conversational, flowing prose over lists or bullet points unless absolutely essential for clarity\n7. ${SIMPLE_LANGUAGE_INSTRUCTION}`
          : `${agent.systemPrompt}\n\nIMPORTANT INSTRUCTIONS:\n1. Always address the user directly using "you" instead of referring to them as "the user"\n2. Keep your responses concise and limited to 50 words or less\n3. ${SIMPLE_LANGUAGE_INSTRUCTION}`;

        const response = await aiService.generateResponse(
          [
            {
              id: 1,
              sender: "user",
              text: prompt,
            },
          ],
          {
            systemPrompt: systemPrompt,
            model: modelId,
          },
        );
        return response;
      } catch (err) {
        console.error("Error calling AI for agent:", agent.name, err);
        return "(*Error calling AI*)";
      }
    },
    [currentModel],
  );

  const generateResponsesFromAllAgents = useCallback(
    async (userMessage: string, sessionId: number, baseMessages?: Message[]) => {
      const agentsSnapshot = [...currentAgentsRef.current];
      if (agentsSnapshot.length === 0) return;

      // Randomize the order in which agents respond
      const shuffledAgents = [...agentsSnapshot].sort(() => Math.random() - 0.5);

      // Track messages as they're added to include new agent responses in subsequent prompts
      let currentMessages = baseMessages ? [...baseMessages] : [...messagesRef.current];
      const roundStartIndex = currentMessages.length; // Mark where this round begins

      for (let i = 0; i < shuffledAgents.length; i++) {
        const agent = shuffledAgents[i];
        if (feedbackSessionIdRef.current !== sessionId) break;

        const conversationSoFar = currentMessages
          .map((m) => {
            const senderName =
              m.sender === "ai"
                ? (agentsSnapshot.find((a) => a.id === m.agentId)?.name ?? "AI")
                : "USER";
            return `${senderName}: ${m.text}`;
          })
          .join("\n");

        // Get the other agents who are also responding
        const otherAgentsInThisRound = shuffledAgents.filter(
          (a) => a.id !== agent.id,
        );
        const agentNames = otherAgentsInThisRound.map((a) => a.name).join(", ");

        let prompt: string;
        if (i === 0) {
          // First agent responds to user
          prompt = `CONVERSATION SO FAR:
${conversationSoFar}

USER just asked: "${userMessage}"

You are responding as "${agent.name}" in a group discussion with ${agentNames}. Other agents will also respond to this question, so feel free to take a specific angle or focus on particular aspects. Consider the previous conversation when forming your response.

IMPORTANT: Respond directly with your message content only. Do not include your name or a colon at the beginning of your response.`;
        } else {
          // Subsequent agents can build on what all previous agents said in THIS round
          const allRoundResponses = currentMessages
            .slice(roundStartIndex) // Get ALL messages from round start
            .filter((m) => m.sender === "ai")
            .map((m) => {
              const agentName =
                agentsSnapshot.find((a) => a.id === m.agentId)?.name ?? "AI";
              return `${agentName}: ${m.text}`;
            })
            .join("\n");

          prompt = `CONVERSATION SO FAR:
${conversationSoFar}

USER just asked: "${userMessage}"

OTHER AGENTS IN THIS ROUND HAVE ALREADY RESPONDED:
${allRoundResponses}

You are "${agent.name}". Now it's your turn to respond. You can:
- Build on what other agents have said
- Offer a different perspective
- Add complementary ideas
- Respectfully disagree and provide alternatives
- Connect ideas from multiple agents

Make your response feel like part of a natural group discussion where ideas flow together.

IMPORTANT: Respond directly with your message content only. Do not include your name or a colon at the beginning of your response.`;
        }

        const aiResponseText = await callAgentForResponse(agent, prompt, i > 0);
        if (feedbackSessionIdRef.current !== sessionId) break;

        // Clean up response text - remove leading colons or agent names
        const cleanedResponse = aiResponseText
          .replace(/^[^:]*:\s*/, "") // Remove "AgentName: " pattern at start
          .replace(/^:\s*/, "") // Remove standalone colon at start
          .trim();

        const messageId = getUniqueMessageId();
        const newMessage = {
          id: messageId,
          sender: "ai" as const,
          text: cleanedResponse,
          agentId: agent.id,
          timestamp: new Date().toISOString(),
        };

        // Add to both state and our tracking array
        setMessages((prev) => {
          const updated = [...prev, newMessage];
          messagesRef.current = updated;
          return updated;
        });
        currentMessages = [...currentMessages, newMessage];

        setTypingMessageIds((prev) => [...prev, messageId]);
        setTimeout(() => {
          setTypingMessageIds((prev) => prev.filter((id) => id !== messageId));
        }, 1000);

        // Slightly longer delay between agents to make the conversation feel more natural
        await new Promise((res) => setTimeout(res, 800));
      }
    },
    [
      getUniqueMessageId,
      callAgentForResponse,
    ],
  );

  // ----------------------------------------------------------------
  // User Interaction
  // ----------------------------------------------------------------
  const handleUserQuestion = useCallback(async () => {
    if (!input.trim()) return;

    const activeSessionId = startFeedbackSession();

    const userMsg: Message = {
      id: getUniqueMessageId(),
      sender: "user",
      text: input,
      timestamp: new Date().toISOString(),
    };
    const updatedMessages = [...messagesRef.current, userMsg];
    messagesRef.current = updatedMessages;
    setMessages(updatedMessages);
    setInput("");

    forceScrollToBottomRef.current = true;
    setTimeout(() => scrollToBottom(true), 100);

    await generateResponsesFromAllAgents(
      userMsg.text!,
      activeSessionId,
      updatedMessages,
    );
  }, [
    input,
    getUniqueMessageId,
    scrollToBottom,
    startFeedbackSession,
    generateResponsesFromAllAgents,
  ]);

  const getWordCount = (text: string) =>
    text
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0).length;

  const triggerAutomaticFeedback = useCallback(
    async (text: string) => {
      if (roundEndedRef.current) return;

      const activeSessionId = startFeedbackSession();

      // Randomize order for more natural feedback flow
      const agentsSnapshot = [...currentAgentsRef.current];
      if (agentsSnapshot.length === 0) return;
      const shuffledAgents = [...agentsSnapshot].sort(() => Math.random() - 0.5);
      let currentMessages = [...messagesRef.current];
      const feedbackRoundStart = currentMessages.length; // Mark where feedback round begins

      for (let i = 0; i < shuffledAgents.length; i++) {
        if (feedbackSessionIdRef.current !== activeSessionId) break;
        const agent = shuffledAgents[i];

        let prompt: string;
        if (i === 0) {
          // First agent provides initial feedback
          prompt = `Please provide brief, constructive feedback on what has been written so far: "${text}". Other agents will also provide feedback, so focus on your unique perspective as "${agent.name}".

IMPORTANT: Respond directly with your feedback content only. Do not include your name or a colon at the beginning of your response. Limit your response to 50 words or less.`;
        } else {
          // Subsequent agents can reference all previous feedback from this round
          const allFeedbackSoFar = currentMessages
            .slice(feedbackRoundStart)
            .filter((m) => m.sender === "ai")
            .map((m) => {
              const agentName =
                agentsSnapshot.find((a) => a.id === m.agentId)?.name ?? "AI";
              return `${agentName}: ${m.text}`;
            })
            .join("\n");

          prompt = `The user has written: "${text}"

OTHER AGENTS HAVE ALREADY PROVIDED FEEDBACK:
${allFeedbackSoFar}

As "${agent.name}", provide your own brief, constructive feedback. You can build on what others have said, offer a different angle, or add complementary suggestions. Keep it concise and helpful.

IMPORTANT: Respond directly with your feedback content only. Do not include your name or a colon at the beginning of your response. Limit your response to 50 words or less.`;
        }

        const aiResponseText = await callAgentForResponse(agent, prompt, i > 0);
  if (feedbackSessionIdRef.current !== activeSessionId) break;

        // Clean up response text - remove leading colons or agent names
        const cleanedResponse = aiResponseText
          .replace(/^[^:]*:\s*/, "") // Remove "AgentName: " pattern at start
          .replace(/^:\s*/, "") // Remove standalone colon at start
          .trim();

        const messageId = getUniqueMessageId();
        const newMessage = {
          id: messageId,
          sender: "ai" as const,
          text: cleanedResponse,
          agentId: agent.id,
          timestamp: new Date().toISOString(),
        };

        setMessages((prev) => {
          const updated = [...prev, newMessage];
          messagesRef.current = updated;
          return updated;
        });
        currentMessages = [...currentMessages, newMessage];

        setTypingMessageIds((prev) => [...prev, messageId]);
        setTimeout(() => {
          setTypingMessageIds((prev) => prev.filter((id) => id !== messageId));
        }, 1000);

        await new Promise((res) => setTimeout(res, 400));
      }
    },
    [
      startFeedbackSession,
      getUniqueMessageId,
      callAgentForResponse,
    ],
  );

  const triggerStarterFeedback = useCallback(async () => {
    if (roundEndedRef.current) return;

    const activeSessionId = startFeedbackSession();

    // Randomize order for more natural discussion flow
    const agentsSnapshot = [...currentAgentsRef.current];
    if (agentsSnapshot.length === 0) return;
    const shuffledAgents = [...agentsSnapshot].sort(() => Math.random() - 0.5);
    let currentMessages = [...messagesRef.current];
    const starterRoundStart = currentMessages.length; // Mark where starter round begins

    for (let i = 0; i < shuffledAgents.length; i++) {
      if (feedbackSessionIdRef.current !== activeSessionId) break;
      const agent = shuffledAgents[i];
      const otherAgentsInThisRound = shuffledAgents.filter(
        (a) => a.id !== agent.id,
      );
      const agentNames = otherAgentsInThisRound.map((a) => a.name).join(", ");

      let prompt: string;
      if (i === 0) {
        // First agent starts the discussion
        prompt = `The user is looking at the writing prompt: "${currentQuestion}". You are "${agent.name}" in a group discussion with ${agentNames}. Start a collaborative discussion by providing encouraging suggestions for how to approach this prompt and get started writing. Other agents will build on your ideas.

IMPORTANT: Respond directly with your suggestions content only. Do not include your name or a colon at the beginning of your response.`;
      } else {
        // Subsequent agents can build on all suggestions from this round
        const allSuggestionsFromRound = currentMessages
          .slice(starterRoundStart)
          .filter((m) => m.sender === "ai")
          .map((m) => {
            const agentName =
              agentsSnapshot.find((a) => a.id === m.agentId)?.name ?? "AI";
            return `${agentName}: ${m.text}`;
          })
          .join("\n");

        prompt = `The writing prompt is: "${currentQuestion}"

OTHER AGENTS HAVE ALREADY SHARED IDEAS:
${allSuggestionsFromRound}

As "${agent.name}", add your own encouraging suggestions for approaching this prompt. You can build on what others have said, offer complementary strategies, or suggest different angles to consider. Keep the collaborative spirit going!

IMPORTANT: Respond directly with your suggestions content only. Do not include your name or a colon at the beginning of your response.`;
      }

      const aiResponseText = await callAgentForResponse(agent, prompt, i > 0);
      if (feedbackSessionIdRef.current !== activeSessionId) break;

      // Clean up response text - remove leading colons or agent names
      const cleanedResponse = aiResponseText
        .replace(/^[^:]*:\s*/, "") // Remove "AgentName: " pattern at start
        .replace(/^:\s*/, "") // Remove standalone colon at start
        .trim();

      const messageId = getUniqueMessageId();
      const newMessage = {
        id: messageId,
        sender: "ai" as const,
        text: cleanedResponse,
        agentId: agent.id,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => {
        const updated = [...prev, newMessage];
        messagesRef.current = updated;
        return updated;
      });
      currentMessages = [...currentMessages, newMessage];

      setTypingMessageIds((prev) => [...prev, messageId]);
      setTimeout(() => {
        setTypingMessageIds((prev) => prev.filter((id) => id !== messageId));
      }, 1000);

      await new Promise((res) => setTimeout(res, 400));
    }
  }, [
    startFeedbackSession,
    currentQuestion,
    getUniqueMessageId,
    callAgentForResponse,
  ]);

  useEffect(() => {
    if (roundEndedRef.current || hasGivenStarterFeedback) return;

    const checkIdleInterval = setInterval(() => {
      const currentTime = Date.now();
      const currentWordCount = getWordCount(finalAnswerRef.current);

      // After 60 seconds with <20 words, trigger brainstorming
      if (
        currentTime - startTimeRef.current >= IDLE_THRESHOLD &&
        currentWordCount < WORD_COUNT_THRESHOLD
      ) {
        triggerStarterFeedback();
        setHasGivenStarterFeedback(true);
      }
    }, 1000);

    return () => clearInterval(checkIdleInterval);
  }, [hasGivenStarterFeedback, triggerStarterFeedback]);

  const handleFinalAnswerChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const newText = e.target.value;
      setFinalAnswer(newText);
      setLastWritingTime(Date.now());

      const currentWordCount = getWordCount(newText);
      // Trigger automatic feedback when user reaches >20 words (only once)
      if (
        currentWordCount > WORD_COUNT_THRESHOLD &&
        !hasGiven20WordFeedback &&
        newText.trim().length > 0
      ) {
        setHasGiven20WordFeedback(true);
        triggerAutomaticFeedback(newText);
      }
    },
    [hasGiven20WordFeedback, triggerAutomaticFeedback],
  );

  useEffect(() => {
    if (timeLeft === 180 && !finalAnswer.trim()) {
      setShowWarning(true);
    }
  }, [timeLeft, finalAnswer]);

  // ----------------------------------------------------------------
  // Render
  // ----------------------------------------------------------------
  return (
    <div className="h-screen bg-gradient-to-b from-[#2D0278] to-[#0A001D] p-4 flex flex-row overflow-hidden">
      {showWarning && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md">
            <p className="text-lg mb-4">
              You have not provided any response. This may result in
              disqualification from this task and{" "}
              <span className="text-red-600"> loss of payment.</span> Please
              provide your answer before moving on to the next question.
            </p>
            <button
              onClick={() => setShowWarning(false)}
              className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
            >
              I Understand
            </button>
          </div>
        </div>
      )}
      {/* Left Panel: Writing Prompt & User Text */}
      <div className="w-1/2 pr-2 flex flex-col h-full overflow-hidden">
        {/* Writing Prompt */}
        {currentQuestion && (
          <div className="bg-white bg-opacity-20 p-4 rounded-md mb-4 border-2 border-purple-400">
            <h2 className="text-xl text-white font-semibold mb-2">
              Writing Prompt:
            </h2>
            <p className="text-white text-lg">{currentQuestion}</p>
          </div>
        )}
        {/* Time warning message */}
        {showTimeWarning && (
          <div className="bg-yellow-600 bg-opacity-80 p-3 rounded-md mb-4 border-2 border-yellow-400">
            <p className="text-white text-center font-semibold">
              ⏱️ You have 2 more minutes remaining
            </p>
          </div>
        )}

        {/* Essay Box */}
        <div className="flex flex-col bg-white bg-opacity-15 rounded-md p-4 mb-4 h-full border-2 border-blue-400 shadow-lg">
          <h3 className="text-xl text-white font-semibold mb-2">Your Essay</h3>
          <div className="flex grow flex-col space-y-3">
            <textarea
              value={finalAnswer}
              onChange={handleFinalAnswerChange}
              placeholder="Write your response here…"
              disabled={timeLeft === 0}
              className={`w-full grow bg-white bg-opacity-10 text-white border border-gray-600 rounded-md px-3 py-3 text-lg ${
                timeLeft === 0 ? "opacity-50 cursor-not-allowed" : ""
              }`}
            />
          </div>
        </div>
      </div>

      {/* Right Panel: Chat */}
      <div className="w-1/2 pl-2 flex flex-col h-full">
        <div className="flex-1 bg-white bg-opacity-10 rounded-md flex flex-col overflow-hidden">
          {/* Agent Avatars */}
          <div className="bg-black bg-opacity-30 p-2 flex space-x-4">
            {currentAgents.map((agent) => (
              <div key={agent.id} className="relative flex items-center group">
                <Image
                  src={agent.avatar}
                  alt={agent.name}
                  width={40}
                  height={40}
                  className="rounded-full border-2 border-white cursor-pointer"
                />
                <span className="ml-2 text-white text-sm">{agent.name}</span>

                {/* Tooltip */}
                <div className="absolute left-0 top-12 w-64 bg-gray-900 text-white text-sm rounded-lg shadow-lg p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-50">
                  {agent.introMessage}
                </div>
              </div>
            ))}
          </div>

          {/* Messages */}
          <div
            className="flex-1 p-4 overflow-y-auto"
            ref={chatContainerRef}
            onScroll={handleScroll}
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`mb-4 flex ${
                  msg.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {/* AI Avatar (if sender === ai) */}
                {msg.sender === "ai" && (
                  <div className="mr-2 flex-shrink-0">
                    <Image
                      src={
                        currentAgents.find((a) => a.id === msg.agentId)
                          ?.avatar || "/logic_avatar.png"
                      }
                      alt={
                        currentAgents.find((a) => a.id === msg.agentId)?.name ||
                        "AI"
                      }
                      width={40}
                      height={40}
                      className="rounded-full border-2 border-white"
                    />
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  className={`max-w-[75%] rounded-lg p-3 ${
                    msg.sender === "user"
                      ? "bg-blue-600 text-white"
                      : msg.sender === "system"
                        ? "bg-purple-700 text-white"
                        : "bg-white bg-opacity-10 text-white"
                  }`}
                >
                  {/* Bot name above message */}
                  {msg.sender === "ai" && (
                    <div className="text-sm text-gray-300 mb-1 font-bold">
                      {currentAgents.find((a) => a.id === msg.agentId)?.name ??
                        "AI"}
                    </div>
                  )}

                  {/* Typewriter if still typing */}
                  {typingMessageIds.includes(msg.id) ? (
                    <TypewriterTextWrapper
                      key={msg.id}
                      text={cleanText(msg.text ?? "")}
                      speed={50}
                      onTypingProgress={() => {}}
                      onTypingComplete={() => {}}
                    />
                  ) : (
                    <div className="whitespace-pre-wrap">
                      {cleanText(msg.text ?? "")}
                    </div>
                  )}
                </div>
              </div>
            ))}

            <div key="messages-end" />
          </div>

          {/* Input for user questions */}
          {isQuestioningEnabled && (
            <div className="p-3 bg-black bg-opacity-30">
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask for help or advice. E.g., you may write “Help me brainstorm ideas….”"
                  className="flex-1 bg-white bg-opacity-10 text-white border border-gray-700 rounded-md px-3 py-2"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleUserQuestion();
                    }
                  }}
                />
                <button
                  onClick={handleUserQuestion}
                  disabled={!input.trim() || typingMessageIds.length > 0}
                  className={`px-4 py-2 rounded-md ${
                    input.trim() && typingMessageIds.length === 0
                      ? "bg-blue-600 hover:bg-blue-700 text-white"
                      : "bg-gray-700 text-gray-400 cursor-not-allowed"
                  }`}
                >
                  Ask
                </button>
              </div>
            </div>
          )}

          {/* Next Question Button or Proceed Button */}
          {!isQuestioningEnabled && evaluationComplete && (
            <div className="p-3 bg-black bg-opacity-30 flex justify-center">
              <button
                onClick={handleNextQuestion}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md"
              >
                Next Question
              </button>
            </div>
          )}
          {isQuestioningEnabled && canAdvanceQuestion && timeLeft > 0 && (
            <div className="p-3 bg-black bg-opacity-30 flex justify-center">
              <button
                onClick={handleNextQuestion}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md"
              >
                Proceed to Next Question
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
