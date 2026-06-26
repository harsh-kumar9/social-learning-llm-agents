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
				`Invalid JSON in service account file: ${filePath}. ${error.message}`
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
			"Firebase credentials not found. Set FIREBASE_SERVICE_ACCOUNT_PATH, add firebase-service-account.json, or set FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY."
		);
	}

	admin.initializeApp({
		credential: admin.credential.cert(serviceAccount),
	});

	return admin.firestore();
}

function normalizeValue(value) {
	if (value === null || value === undefined) {
		return "";
	}

	if (value instanceof Date) {
		return value.toISOString();
	}

	if (typeof value?.toDate === "function") {
		return value.toDate().toISOString();
	}

	if (Array.isArray(value)) {
		return JSON.stringify(value);
	}

	if (typeof value === "object") {
		return value;
	}

	return String(value);
}

function flattenObject(input, parentKey = "", output = {}) {
	Object.entries(input).forEach(([key, rawValue]) => {
		const fullKey = parentKey ? `${parentKey}.${key}` : key;
		const value = normalizeValue(rawValue);

		if (
			value &&
			typeof value === "object" &&
			!Array.isArray(value) &&
			typeof value.toDate !== "function"
		) {
			flattenObject(value, fullKey, output);
			return;
		}

		output[fullKey] = value;
	});

	return output;
}

function csvEscape(value) {
	const stringValue = value === null || value === undefined ? "" : String(value);

	if (
		stringValue.includes(",") ||
		stringValue.includes("\n") ||
		stringValue.includes('"')
	) {
		return `"${stringValue.replace(/"/g, '""')}"`;
	}

	return stringValue;
}

function buildCsv(rows) {
	if (!rows.length) {
		return "";
	}

	const headers = Array.from(
		rows.reduce((headerSet, row) => {
			Object.keys(row).forEach((key) => headerSet.add(key));
			return headerSet;
		}, new Set())
	);

	const lines = [headers.map(csvEscape).join(",")];

	rows.forEach((row) => {
		const line = headers.map((header) => csvEscape(row[header] ?? "")).join(",");
		lines.push(line);
	});

	return `${lines.join("\n")}\n`;
}

async function exportCollectionToCsv(collectionName, outputFilePath) {
	const db = initializeFirebaseAdmin();
	const snapshot = await db.collection(collectionName).get();

	const rows = snapshot.docs.map((doc) => {
		const flattened = flattenObject(doc.data());
		return {
			docId: doc.id,
			...flattened,
		};
	});

	const csv = buildCsv(rows);
	fs.writeFileSync(outputFilePath, csv, "utf8");

	return rows.length;
}

async function main() {
	const outputArg = process.argv[2];
	const collectionArg = process.argv[3];

	const collectionName = collectionArg || "writing_data";
	const outputFilePath = outputArg
		? path.resolve(outputArg)
		: path.join(process.cwd(), `${collectionName}.csv`);

	const totalRows = await exportCollectionToCsv(collectionName, outputFilePath);

	console.log(
		`Export complete: ${totalRows} row(s) written from '${collectionName}' to ${outputFilePath}`
	);
}

main().catch((error) => {
	console.error("CSV export failed:", error.message || error);
	process.exit(1);
});
