"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useFlow } from "@/context/FlowContext";
import { creativeTopics } from "@/data/creative";
import { argumentativeTopics } from "@/data/argumentative";

export default function SoloPage() {
  const router = useRouter();
  const { addSoloEssay } = useFlow();

  /* ──────────────────── state ──────────────────── */
  const [finalAnswer, setFinalAnswer] = useState(""); // essay text
  const timerDuration = 420; // 7 minutes in seconds
  const [timeLeft, setTimeLeft] = useState(timerDuration); // countdown
  const [canAdvanceQuestion, setCanAdvanceQuestion] = useState(false); // at 4 mins
  const [showTimeWarning, setShowTimeWarning] = useState(false); // at 5 mins
  const roundEndedRef = useRef(false); // flag: time up
  const startTimeRef = useRef(Date.now()); // for elapsed time

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<string | null>(null);
  const [showWarning, setShowWarning] = useState(false);

  const [allQuestions, setAllQuestions] = useState<string[]>([]);
  const [allQuestionTypes, setAllQuestionTypes] = useState<
    ("creative" | "argumentative")[]
  >([]);
  const [loadedQuestions, setLoadedQuestions] = useState(false);
  const [startWithCreative, setStartWithCreative] = useState<boolean | null>(null);

  /* ──────────────────── load questions ──────────────────── */
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        // Pick one random question from each topic set
        const creativeKeys = Object.keys(creativeTopics);
        const argumentativeKeys = Object.keys(argumentativeTopics);

        const randomCreativeKey =
          creativeKeys[Math.floor(Math.random() * creativeKeys.length)];
        const randomArgumentativeKey =
          argumentativeKeys[Math.floor(Math.random() * argumentativeKeys.length)];

        // Create pairs of (question, type)
        const questionTypePairs: Array<
          [string, "creative" | "argumentative"]
        > = [
          [randomCreativeKey, "creative"],
          [randomArgumentativeKey, "argumentative"],
        ];

        // Shuffle the pairs together
        const shuffled = questionTypePairs.sort(() => 0.5 - Math.random());

        // Separate back into questions and types arrays
        const questions = shuffled.map((pair) => pair[0]);
        const types = shuffled.map((pair) => pair[1]);

        setAllQuestions(questions);
        setAllQuestionTypes(types);
      } catch (err) {
        console.error(err);
        // Fallback to hardcoded questions
        setAllQuestions([
          "Write a short story about an unexpected encounter.",
          "Argue for or against the use of social media in education.",
        ]);
        setAllQuestionTypes(["creative", "argumentative"]);
      } finally {
        setLoadedQuestions(true);
      }
    };
    fetchQuestions();
  }, []);

  /* ──────────────────── randomize essay order ──────────────────── */
  useEffect(() => {
    if (loadedQuestions && allQuestionTypes.length > 0 && startWithCreative === null) {
      // Mark that we've initialized; essay order is already randomized via shuffle
      setStartWithCreative(true);
    }
  }, [loadedQuestions, allQuestionTypes, startWithCreative]);

  /* ──────────────────── helpers ──────────────────── */
  const formatTime = (s: number) =>
    `${Math.floor(s / 60)}:${s % 60 < 10 ? "0" : ""}${s % 60}`;

  /* ──────────────────── round setup ──────────────────── */
  const startNewRound = useCallback((questionIndex: number) => {
    if (!loadedQuestions) return;

    // if all questions answered, go to completion page
    if (allQuestions.length > 0 && questionIndex >= allQuestions.length) {
      router.push("/completed");
      return;
    }

    setFinalAnswer("");
    setCurrentQuestion(allQuestions[questionIndex]);
    setTimeLeft(timerDuration);
    setCanAdvanceQuestion(false);
    setShowTimeWarning(false);
    roundEndedRef.current = false; // restart timer
    startTimeRef.current = Date.now();
  }, [
    loadedQuestions,
    allQuestions,
    router,
    timerDuration,
  ]);

  /* ──────────────────── first question ──────────────────── */
  useEffect(() => {
    if (loadedQuestions && allQuestions.length > 0 && startWithCreative !== null) {
      setCurrentQuestionIndex(0);
      startNewRound(0);
    }
  }, [loadedQuestions, allQuestions, startWithCreative, startNewRound]);

  /* ──────────────────── record + advance ──────────────────── */
  const handleNextQuestion = useCallback(
    (force: boolean = false) => {
      if (currentQuestion && (force || finalAnswer.trim())) {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        // Get question type from the types array
        const questionType = allQuestionTypes[currentQuestionIndex];
        addSoloEssay({
          questionType,
          question: currentQuestion,
          essay: finalAnswer || "[No answer provided]",
          timeSpent: elapsed,
        });

        const nextIndex = currentQuestionIndex + 1;
        setCurrentQuestionIndex(nextIndex);
        startNewRound(nextIndex);
      }
    },
    [
      currentQuestion,
      finalAnswer,
      currentQuestionIndex,
      allQuestionTypes,
      addSoloEssay,
      startNewRound,
    ],
  );

  /* ──────────────────── countdown ──────────────────── */
  useEffect(() => {
    if (timeLeft <= 0) {
      // Auto-submit at 7 mins (420 seconds)
      handleNextQuestion(true);
      return;
    }
    if (roundEndedRef.current) return; // safeguard

    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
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

  // Add warning effect for empty response at 2 mins
  useEffect(() => {
    if (timeLeft === 120 && !finalAnswer.trim()) {
      setShowWarning(true);
    }
  }, [timeLeft, finalAnswer]);

  /* ──────────────────── render ──────────────────── */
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
      <div className="w-1/2 pr-2 flex flex-col h-full overflow-hidden">
        {/* ── prompt (no timer) ── */}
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

        {/* ── essay box ── */}
        <div className="flex flex-col bg-white bg-opacity-15 rounded-md p-4 mb-4 h-full border-2 border-blue-400 shadow-lg">
          <h3 className="text-xl text-white font-semibold mb-2">Your Essay</h3>
          <textarea
            value={finalAnswer}
            onChange={(e) => setFinalAnswer(e.target.value)}
            placeholder="Write your response here…"
            className="w-full grow bg-white bg-opacity-10 text-white border border-gray-600 rounded-md px-3 py-3 text-lg"
            disabled={timeLeft <= 0}
          />

          {/* show button after 4 mins or when time expires */}
          {canAdvanceQuestion && timeLeft > 0 && (
            <div className="mt-4 flex justify-center">
              <button
                onClick={() => handleNextQuestion(false)}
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
