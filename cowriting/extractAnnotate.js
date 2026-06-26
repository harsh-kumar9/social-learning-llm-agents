const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config({ path: path.join(__dirname, ".env.local"), override: true });

function getServiceAccountFromEnv() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return {
    project_id: projectId,
    client_email: clientEmail,
    private_key: privateKey.replace(/\\n/g, "\n"),
  };
}

function getServiceAccount() {
  const explicitPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const defaultPath = path.join(__dirname, "firebase-service-account.json");

  function tryReadServiceAccount(filePath) {
    const raw = fs.readFileSync(filePath, "utf8").trim();

    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw);
    } catch (error) {
      throw new Error(
        `Invalid JSON in service account file: ${filePath}. ${error.message}`,
      );
    }
  }

  if (explicitPath && fs.existsSync(explicitPath)) {
    const account = tryReadServiceAccount(explicitPath);
    if (account) {
      return account;
    }
  }

  if (fs.existsSync(defaultPath)) {
    const account = tryReadServiceAccount(defaultPath);
    if (account) {
      return account;
    }
  }

  return getServiceAccountFromEnv();
}

function initializeFirebaseAdmin() {
  if (admin.apps.length) {
    return admin.firestore();
  }

  const serviceAccount = getServiceAccount();

  if (!serviceAccount) {
    throw new Error(
      "Firebase credentials not found. Set FIREBASE_SERVICE_ACCOUNT_PATH, add firebase-service-account.json, or set FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY.",
    );
  }

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  return admin.firestore();
}

function csvEscape(value) {
  const stringValue =
    value === null || value === undefined ? "" : String(value);

  if (
    stringValue.includes(",") ||
    stringValue.includes("\n") ||
    stringValue.includes('"')
  ) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

function buildCsv(rows, headers) {
  if (!rows.length) {
    return "";
  }

  const lines = [headers.map(csvEscape).join(",")];

  rows.forEach((row) => {
    const line = headers
      .map((header) => csvEscape(row[header] ?? ""))
      .join(",");
    lines.push(line);
  });

  return `${lines.join("\n")}\n`;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function getNestedValue(data, path) {
  if (!data || !path) {
    return undefined;
  }

  return path.split(".").reduce((current, key) => current?.[key], data);
}

function normalizeType(raw) {
  if (!raw) {
    return null;
  }

  const value = String(raw).toLowerCase();

  if (value.includes("creative")) {
    return "creative";
  }

  if (value.includes("argument")) {
    return "argumentative";
  }

  return null;
}

function detectEssayType(data) {
  const candidates = [
    data.questionType,
    data.essayType,
    data.genre,
    data.type,
    data.promptType,
    getNestedValue(data, "prompt.type"),
    getNestedValue(data, "prompt.genre"),
    getNestedValue(data, "task.type"),
    getNestedValue(data, "task.genre"),
  ];

  for (const candidate of candidates) {
    const normalized = normalizeType(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function detectCondition(data) {
  return (
    data.condition ||
    data.mode ||
    data.participantCondition ||
    getNestedValue(data, "flow.condition") ||
    getNestedValue(data, "metadata.condition") ||
    ""
  );
}

function detectSessionId(data) {
  return (
    data.sessionId ||
    data.session_id ||
    data.session ||
    data.flowId ||
    data.groupId ||
    data.participantId ||
    ""
  );
}

function detectEssayText(data) {
  const candidates = [
    data.essay,
    data.essayText,
    data.finalEssay,
    data.finalText,
    data.text,
    data.response,
    data.output,
    getNestedValue(data, "essay.text"),
    getNestedValue(data, "final.text"),
    getNestedValue(data, "submission.text"),
  ];

  for (const candidate of candidates) {
    if (candidate) {
      return String(candidate);
    }
  }

  return "";
}

function buildHeaders() {
  const baseHeaders = [
    "essay_id",
    "essay_type",
    "condition",
    "session_id",
    "question",
    "essay_text",
    "time_spent_seconds",
    "assigned_agent_id",
    "assigned_agent_name",
  ];

  const creativeHeaders = [
    "creative_originality",
    "creative_narrative_structure_coherence",
    "creative_elaboration_richness",
    "creative_expressiveness_emotional_impact",
    "creative_literary_quality_language_use",
    "creative_overall_score",
  ];

  const argumentativeHeaders = [
    "argumentative_argument_clarity",
    "argumentative_strength_of_evidence_reasoning",
    "argumentative_logical_structure_organization",
    "argumentative_integration_of_counterarguments",
    "argumentative_persuasiveness",
    "argumentative_language_formality",
    "argumentative_overall_score",
  ];

  return [...baseHeaders, ...creativeHeaders, ...argumentativeHeaders];
}

function buildRow(doc) {
  const data = doc.data();

  return {
    essay_id: doc.id,
    essay_type: detectEssayType(data) || "",
    condition: detectCondition(data),
    session_id: detectSessionId(data),
    question: data.question || "",
    essay_text: detectEssayText(data),
    time_spent_seconds: data.timeSpent ?? "",
    assigned_agent_id: data.assignedAgentId ?? "",
    assigned_agent_name: data.assignedAgentName ?? "",
  };
}

function buildRowsFromEssayEntries(doc, entries, condition) {
  const sessionId = detectSessionId(doc.data());

  return (entries || []).map((entry, index) => ({
    essay_id: `${doc.id}_${condition}_${index + 1}`,
    essay_type: detectEssayType(entry) || "",
    condition,
    session_id: sessionId,
    question: entry?.question || "",
    essay_text: detectEssayText(entry),
    time_spent_seconds: entry?.timeSpent ?? "",
    assigned_agent_id: entry?.assignedAgentId ?? "",
    assigned_agent_name: entry?.assignedAgentName ?? "",
  }));
}

async function exportAnnotatedSample({
  collectionName,
  outputFilePath,
  creativeCount,
  argumentativeCount,
}) {
  const db = initializeFirebaseAdmin();
  const snapshot = await db.collection(collectionName).get();

  const rows = snapshot.docs.flatMap((doc) => {
    const data = doc.data();
    const soloRows = buildRowsFromEssayEntries(doc, data.soloEssays, "solo");
    const singleRows = buildRowsFromEssayEntries(
      doc,
      data.singleEssays,
      "single",
    );
    const groupRows = buildRowsFromEssayEntries(doc, data.groupEssays, "group");

    if (!soloRows.length && !singleRows.length && !groupRows.length) {
      return [buildRow(doc)];
    }

    return [...soloRows, ...singleRows, ...groupRows];
  });
  const creativeRows = rows.filter((row) => row.essay_type === "creative");
  const argumentativeRows = rows.filter(
    (row) => row.essay_type === "argumentative",
  );

  if (
    creativeRows.length < creativeCount ||
    argumentativeRows.length < argumentativeCount
  ) {
    throw new Error(
      `Not enough essays to sample. Found ${creativeRows.length} creative and ${argumentativeRows.length} argumentative.`,
    );
  }

  const selectedCreative = shuffle(creativeRows).slice(0, creativeCount);
  const selectedArgumentative = shuffle(argumentativeRows).slice(
    0,
    argumentativeCount,
  );

  const headers = buildHeaders();
  const combined = [...selectedCreative, ...selectedArgumentative];
  const csv = buildCsv(combined, headers);

  fs.writeFileSync(outputFilePath, csv, "utf8");

  return {
    creative: selectedCreative.length,
    argumentative: selectedArgumentative.length,
    outputFilePath,
  };
}

async function main() {
  const outputArg = process.argv[2];
  const collectionArg = process.argv[3];

  const collectionName = collectionArg || "writing_data";
  const outputFilePath = outputArg
    ? path.resolve(outputArg)
    : path.join(process.cwd(), "essay-annotations.csv");

  const result = await exportAnnotatedSample({
    collectionName,
    outputFilePath,
    creativeCount: 50,
    argumentativeCount: 50,
  });

  console.log(
    `Export complete: ${result.creative} creative + ${result.argumentative} argumentative essays written to ${result.outputFilePath}`,
  );
}

main().catch((error) => {
  console.error("Annotated export failed:", error.message || error);
  process.exit(1);
});
