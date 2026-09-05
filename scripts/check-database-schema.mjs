import fs from "node:fs";
import process from "node:process";

function loadLocalEnvironment() {
  if (!fs.existsSync(".env.local")) return;

  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;

    const name = trimmed.slice(0, separator);
    if (process.env[name] === undefined) {
      process.env[name] = trimmed.slice(separator + 1);
    }
  }
}

loadLocalEnvironment();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error(
    "Database check requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
  );
  process.exit(1);
}

const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`
};

const schemaResponse = await fetch(`${url}/rest/v1/`, {
  headers: {
    ...headers,
    Accept: "application/openapi+json"
  }
});

if (!schemaResponse.ok) {
  console.error(`Could not load the database API schema (${schemaResponse.status}).`);
  process.exit(1);
}

const schema = await schemaResponse.json();
const requiredRelations = {
  evaluation_assignments: [
    "id",
    "organization_id",
    "employee_id",
    "cycle_id",
    "template_id",
    "branch_id",
    "position_id",
    "assigned_by",
    "evaluator_id",
    "evaluator_type",
    "status",
    "assigned_at",
    "due_at",
    "started_at",
    "submitted_at",
    "reviewed_at",
    "notes",
    "attempt_number"
  ],
  employee_evaluation_assignments_safe: [
    "id",
    "employee_id",
    "position_id",
    "title",
    "evaluator_type",
    "status",
    "branch_name",
    "position_name",
    "assigned_at",
    "due_at",
    "submitted_at",
    "score_percentage",
    "risk_level",
    "can_view_score"
  ],
  employee_questions_safe: [
    "assignment_id",
    "id",
    "category_id",
    "category_name",
    "question_text_ar",
    "answer_type",
    "required",
    "sort_order",
    "labels"
  ]
};
const requiredRpcs = [
  "start_employee_evaluation",
  "submit_employee_evaluation",
  "refresh_team_report"
];
const problems = [];
const employeeColumns = schema.definitions?.employees?.properties ?? {};

for (const forbiddenColumn of ["temporary_password", "invite_token"]) {
  if (forbiddenColumn in employeeColumns) {
    problems.push(
      `employees still exposes forbidden secret column: ${forbiddenColumn}`
    );
  }
}

for (const [relation, columns] of Object.entries(requiredRelations)) {
  const exposedColumns = schema.definitions?.[relation]?.properties ?? {};
  const missing = columns.filter((column) => !(column in exposedColumns));
  if (missing.length > 0) {
    problems.push(`${relation} is missing: ${missing.join(", ")}`);
  }
}

for (const rpc of requiredRpcs) {
  if (!schema.paths?.[`/rpc/${rpc}`]) {
    problems.push(`RPC ${rpc} is not exposed`);
  }
}

const accessChecks = await Promise.all(
  Object.keys(requiredRelations).map(async (relation) => {
    const response = await fetch(
      `${url}/rest/v1/${relation}?select=id&limit=1`,
      { headers }
    );
    return { relation, status: response.status };
  })
);

for (const check of accessChecks) {
  if (check.status >= 400) {
    problems.push(
      `service_role cannot read ${check.relation} (HTTP ${check.status})`
    );
  }
}

if (problems.length > 0) {
  console.error(
    `Database schema is outdated or inaccessible. Apply migrations through 012:\n- ${problems.join("\n- ")}`
  );
  process.exit(1);
}

console.log("Database schema matches the current application workflow.");
