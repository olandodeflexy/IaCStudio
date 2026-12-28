// API client for IaC Studio backend

const BASE = '';

export interface ApiErrorPayload {
  error?: string;
  detail?: string;
  findings?: PolicyFinding[];
  classification?: PlanClassification;
}

export class ApiError extends Error {
  status: number;
  payload?: ApiErrorPayload;

  constructor(status: number, fallback: string, payload?: ApiErrorPayload) {
    super(payload?.detail || payload?.error || fallback || `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export interface ToolInfo {
  name: string;
  binary: string;
  version: string;
  available: boolean;
}

export interface Resource {
  id: string;
  type: string;
  name: string;
  properties: Record<string, any>;
  file?: string;
  line?: number;
  // UI-only fields
  x?: number;
  y?: number;
  icon?: string;
  label?: string;
}

export interface Project {
  name: string;
  path: string;
  tool?: string;
}

export interface Suggestion {
  type: string;
  label: string;
  reason: string;
  priority: number;
}

export function normalizeSuggestions(value: unknown): Suggestion[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Suggestion => {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Partial<Suggestion>;
    return typeof candidate.type === 'string' &&
      typeof candidate.label === 'string' &&
      typeof candidate.reason === 'string' &&
      typeof candidate.priority === 'number';
  });
}

export interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  ext?: string;
  children?: number;
}

// Where a new project starts. Without these the server uses AWS in us-east-1.
export interface ProviderSettings {
  provider?: string;
  region?: string;
  project_id?: string;
}

export interface ImportResult {
  tool: string;
  provider: string;
  region?: string;
  project_id?: string;
  files: { path: string; name: string; type: string; size: number }[];
  resources: Resource[];
  edges: { from_id: string; to_id: string; field: string }[];
  summary: string;
  warnings?: string[];
}

export interface CatalogResource {
  type: string;
  label: string;
  icon: string;
  category: string;
  provider?: string;
  defaults?: Record<string, any>;
  fields?: { name: string; type: string; required?: boolean; default?: any; description?: string; options?: string[] }[];
  connects_to?: string[];
  connects_via?: Record<string, string>;
}

export type CloudProvider = 'aws' | 'azure' | 'gcp';

export type KnownCloudSecretStore =
  | 'local_encrypted'
  | 'os_keychain'
  | 'vault'
  | 'aws_secrets_manager'
  | 'aws_ssm_parameter_store'
  | 'azure_key_vault'
  | 'gcp_secret_manager';
export type CloudSecretStore = KnownCloudSecretStore | (string & Record<never, never>);

export type CloudAuthMethod =
  | 'aws_profile'
  | 'aws_sso'
  | 'aws_static'
  | 'azure_cli'
  | 'azure_service_principal'
  | 'gcp_gcloud'
  | 'gcp_service_account';

export interface CloudConnection {
  id: string;
  name: string;
  provider: CloudProvider;
  auth_method: CloudAuthMethod;
  region?: string;
  metadata?: Record<string, string>;
  secret_fields?: string[];
  secret_store?: CloudSecretStore;
  created_at?: string;
  updated_at?: string;
}

export interface CloudConnectionInput {
  id?: string;
  name: string;
  provider: CloudProvider;
  auth_method: CloudAuthMethod;
  region?: string;
  metadata?: Record<string, string>;
  secrets?: Record<string, string>;
}

export interface CloudConnectionTestResult {
  ok: boolean;
  summary: string;
  connection: CloudConnection;
  checks: { name: string; status: 'pass' | 'warn' | 'error'; message: string }[];
}

export interface MCPAirlockCheck {
  name: string;
  status: 'pass' | 'warn' | 'error';
  message: string;
}

export interface MCPAirlockServerDefinition {
  id: string;
  name: string;
  vendor: string;
  description: string;
  source_url: string;
  package_source?: string;
  docs_url?: string;
  install_hint?: string;
  transport: string;
  command?: string;
  launch_source: string;
  args?: string[];
  health_check_args?: string[];
  trusted: boolean;
  read_only_default: boolean;
  credential_mode: string;
  capabilities?: string[];
}

export interface MCPAirlockExecutableFingerprint {
  algorithm: 'sha256';
  digest: string;
}

export interface MCPAirlockExecutableAttestation {
  server_id: string;
  launch_source: string;
  fingerprint: MCPAirlockExecutableFingerprint;
  approved_at: string;
}

export interface MCPAirlockServerStatus {
  server: MCPAirlockServerDefinition;
  executable_fingerprint?: MCPAirlockExecutableFingerprint;
  executable_attestation?: 'approved' | 'approval_required' | 'executable_changed';
  ready: boolean;
  running: boolean;
  configured: boolean;
  command_available: boolean;
  state: string;
  summary: string;
  checks: MCPAirlockCheck[];
  checked_at?: string;
  started_at?: string;
  last_exit_at?: string;
  last_exit_reason?: string;
  observed_version?: string;
}

export type MCPAirlockToolRisk =
  | 'read_only'
  | 'generate_code'
  | 'modify_workspace'
  | 'cloud_mutation'
  | 'secret_sensitive'
  | 'destructive'
  | 'unknown';

export interface MCPAirlockToolDecision {
  status: 'allowed' | 'blocked' | 'approval_required';
  allowed: boolean;
  approval_required: boolean;
  risk: MCPAirlockToolRisk;
  reason: string;
  allowlisted: boolean;
  untrusted_output: boolean;
}

export interface MCPAirlockToolEntry {
  server_id: string;
  name: string;
  description?: string;
  input_schema_hash: string;
  last_seen_at: string;
  schema_state: 'new' | 'known' | 'changed' | 'unknown';
  risk: MCPAirlockToolRisk;
  decision: MCPAirlockToolDecision;
}

export interface MCPAirlockToolInventory {
  server_id: string;
  discovered_at?: string;
  tools: MCPAirlockToolEntry[];
  checks: MCPAirlockCheck[];
}

export type LocalAgentProviderState =
  | 'available'
  | 'not_installed'
  | (string & Record<never, never>);

export type LocalAgentProviderCategory =
  | 'local_agent'
  | 'local_model'
  | (string & Record<never, never>);

export type LocalAgentProviderCredentialMode =
  | 'external_login'
  | 'none'
  | (string & Record<never, never>);

export interface LocalAgentProviderStatus {
  id: string;
  name: string;
  category: LocalAgentProviderCategory;
  state: LocalAgentProviderState;
  installed: boolean;
  command?: string;
  entrypoint: string;
  candidates: string[];
  version: string;
  capabilities: string[];
  credential_mode: LocalAgentProviderCredentialMode;
  auth_hint: string;
  install_hint?: string;
}

export interface LocalAgentProvidersResponse {
  providers: LocalAgentProviderStatus[];
}

export type AgentProviderConnectionCategory =
  | 'api'
  | 'enterprise_gateway'
  | (string & Record<never, never>);

export type AgentProviderConnectionCredentialMode =
  | 'secret_store'
  | 'cloud_connection'
  | 'enterprise_sso'
  | (string & Record<never, never>);

export interface AgentProviderConnectionDefinition {
  id: string;
  name: string;
  family: string;
  category: AgentProviderConnectionCategory;
  credential_mode: AgentProviderConnectionCredentialMode;
  required_fields: string[];
  secret_fields: string[];
  capabilities: string[];
  cost_controls: string[];
  billing_hint: string;
  data_handling_hint: string;
  secret_storage_hint: string;
  setup_hint: string;
}

export interface AgentProviderConnectionsResponse {
  providers: AgentProviderConnectionDefinition[];
}

export interface AgentProviderConnectionProfile {
  id: string;
  name: string;
  provider_id: string;
  credential_mode: AgentProviderConnectionCredentialMode;
  metadata?: Record<string, string>;
  cost_controls?: Record<string, string>;
  secret_fields?: string[];
  secret_store?: CloudSecretStore;
  created_at: string;
  updated_at: string;
}

export interface AgentProviderConnectionProfileInput {
  id?: string;
  name: string;
  provider_id: string;
  credential_mode: AgentProviderConnectionCredentialMode;
  metadata?: Record<string, string>;
  cost_controls?: Record<string, string>;
  secrets?: Record<string, string>;
  secret_store?: CloudSecretStore;
  secret_refs?: Record<string, string>;
}

export interface AgentProviderConnectionProfilesResponse {
  connections: AgentProviderConnectionProfile[];
}

export type AgentRunMode = 'read_only' | 'propose_only' | 'approved_execute';
export type AgentRunStatus =
  | 'queued'
  | 'running'
  | 'waiting_approval'
  | 'completed'
  | 'failed'
  | 'canceled';

export type AgentRunApprovalKind =
  | 'file_write'
  | 'command'
  | 'iac_action'
  | 'cloud_write'
  | 'secret_read'
  | 'mcp_network';

export interface AgentRunSummary {
  id: string;
  project: string;
  provider_id?: string;
  mode: AgentRunMode;
  status: AgentRunStatus;
  prompt_preview: string;
  prompt_hash: string;
  created_at: string;
  updated_at: string;
  started_at?: string;
  completed_at?: string;
  canceled: boolean;
  error?: string;
  log_count: number;
  patch_count: number;
  approval_count: number;
  pending_approval_count: number;
  pending_gates?: AgentRunPendingGate[];
}

export interface AgentRunPendingGate {
  id: string;
  kind: AgentRunApprovalKind;
  summary: string;
  created_at: string;
}

export interface AgentRunLogEntry {
  id: string;
  at: string;
  level: 'info' | 'warn' | 'error' | 'audit';
  message: string;
}

export interface AgentRunPatch {
  id: string;
  path: string;
  summary: string;
  diff: string;
  created_at: string;
}

export interface AgentRunApproval {
  id: string;
  kind: AgentRunApprovalKind;
  status: 'pending' | 'approved' | 'rejected';
  summary: string;
  created_at: string;
  decided_at?: string;
  decided_by?: string;
}

export interface AgentRun extends AgentRunSummary {
  logs: AgentRunLogEntry[];
  patches: AgentRunPatch[];
  approvals: AgentRunApproval[];
}

export type AgentRunApprovalDecision = 'approved' | 'rejected';

export interface AgentRunCreateInput {
  prompt: string;
  provider_id?: string;
  mode?: AgentRunMode;
}

export interface AgentRunsResponse {
  runs?: AgentRunSummary[] | null;
}

export interface AgentToolRoutePreviewInput {
  connection_id: string;
  server_id: string;
  tool_name: string;
  risk: MCPAirlockToolRisk;
}

export type AgentToolRouteDecisionStatus = 'denied' | 'approval_required' | 'allowed';

export type AgentToolRouteDecisionReason =
  | 'invalid_request'
  | 'invalid_policy'
  | 'policy_unavailable'
  | 'mode_risk_mismatch'
  | 'no_matching_rule'
  | 'policy_denied'
  | 'airlock_unavailable'
  | 'airlock_server_mismatch'
  | 'airlock_tool_mismatch'
  | 'airlock_risk_mismatch'
  | 'invalid_airlock_decision'
  | 'airlock_blocked'
  | 'approval_required'
  | 'allowed';

export interface AgentToolRouteDecision {
  status: AgentToolRouteDecisionStatus;
  reason: AgentToolRouteDecisionReason;
  allowed: boolean;
  approval_required: boolean;
  untrusted_output: boolean;
}

export interface AgentToolRoutePreviewResponse {
  decision: AgentToolRouteDecision;
}

export interface AgentToolExecutionInput {
  connection_id: string;
  server_id: string;
  tool_name: string;
  arguments: Record<string, unknown>;
}

export interface AgentToolCallResult {
  output: string;
  is_error: boolean;
  untrusted_output: boolean;
  redacted: boolean;
  truncated: boolean;
}

export interface AgentToolExecutionResponse {
  route: {
    decision: AgentToolRouteDecision;
    run: AgentRun;
  };
  invoked: boolean;
  result?: AgentToolCallResult;
}

export type AgentToolPolicyEffect = 'allow' | 'deny';

export interface AgentToolPolicyScope {
  project: string;
  provider_id: string;
}

export interface AgentToolPolicyRule {
  project: string;
  provider_id: string;
  connection_id: string;
  server_id: string;
  tool_name: string;
  modes: AgentRunMode[];
  risk: MCPAirlockToolRisk;
  effect: AgentToolPolicyEffect;
  approval_required?: boolean;
}

export interface AgentToolPolicy {
  rules: AgentToolPolicyRule[];
}

export interface AgentToolPolicyResponse {
  scope: AgentToolPolicyScope;
  policy: AgentToolPolicy;
}

export type PlanRiskLevel = 'safe' | 'risky' | 'destructive' | 'unknown';

export interface PlanFieldChange {
  path: string;
  old_value?: unknown;
  new_value?: unknown;
  sensitive?: boolean;
  computed?: boolean;
}

export interface PlanClassifiedChange {
  address: string;
  type?: string;
  name?: string;
  provider?: string;
  action: string;
  risk: PlanRiskLevel;
  categories: string[];
  reason: string;
  reviewer_focus: string[];
  field_changes?: PlanFieldChange[];
}

export interface PlanClassificationSummary {
  safe: number;
  risky: number;
  destructive: number;
  unknown: number;
  total: number;
  requires_acknowledgment: boolean;
  text: string;
}

export interface PlanClassification {
  summary: PlanClassificationSummary;
  changes: PlanClassifiedChange[];
  markdown?: string;
}

export interface PlanReference {
  hash: string;
  tool: string;
  env?: string;
  connection_id?: string;
  plan_command: string;
  created_at: string;
  expires_at: string;
}

export interface DriftField {
  path: string;
  code_value?: unknown;
  live_value?: unknown;
}

export interface DriftResource {
  address: string;
  type: string;
  name: string;
  changes?: DriftField[];
  status: 'drifted' | 'missing' | 'unmanaged';
  classification?: string;
  recommended_action?: string;
  reason?: string;
}

export interface DriftFinding {
  address: string;
  type: string;
  name: string;
  status: 'drifted' | 'missing' | 'unmanaged';
  path?: string;
  expected_value?: unknown;
  current_value?: unknown;
  classification: string;
  recommended_action: string;
  reason: string;
  suppressed?: boolean;
  suppression_reason?: string;
}

export interface DriftReport {
  has_state: boolean;
  state_path: string;
  connection_id?: string;
  connection_name?: string;
  connection_provider?: string;
  drifted: DriftResource[];
  findings: DriftFinding[];
  suppressed_findings?: DriftFinding[];
  suppressed?: number;
  missing: string[];
  unmanaged: string[];
  in_sync: number;
  total: number;
  classifications?: Record<string, number>;
  summary: string;
}

export type DriftRemediationMode = 'codify' | 'revert';

export interface DriftRequestScope {
  tool?: string;
  env?: string;
  connectionId?: string | null;
}

export interface DriftRemediationFileChange {
  path?: string;
  line?: number;
  action: string;
  address: string;
  field?: string;
  summary: string;
  before?: string;
  after?: string;
}

export interface DriftRemediationProposal {
  mode: DriftRemediationMode;
  title: string;
  branch: string;
  commit_message: string;
  body: string;
  findings: DriftFinding[];
  file_changes: DriftRemediationFileChange[];
  warnings?: string[];
}

export interface DriftRemediationArtifactFile {
  path: string;
  kind: string;
  summary: string;
  size: number;
}

export interface DriftRemediationArtifactSet {
  id: string;
  root: string;
  created_at: string;
  proposal: DriftRemediationProposal;
  files: DriftRemediationArtifactFile[];
}

export interface ReviewCommand {
  label: string;
  args: string[];
  display: string;
}

export interface PullRequestHandoff {
  title: string;
  branch: string;
  base_branch: string;
  commit: string;
  commit_message: string;
  body_path: string;
  files: string[];
  commands: ReviewCommand[];
  warnings?: string[];
}

export interface DriftRemediationPullRequestResponse {
  artifacts: DriftRemediationArtifactSet;
  pull_request: PullRequestHandoff;
}

export interface StateSnapshot {
  id: string;
  project: string;
  tool: string;
  env?: string;
  command: string;
  work_dir: string;
  state_path?: string;
  state_sha256?: string;
  state_size?: number;
  plan_path?: string;
  plan_sha256?: string;
  plan_size?: number;
  created_at: string;
  status: string;
  notes?: string[];
}

export interface RollbackProposal {
  id: string;
  title: string;
  branch: string;
  commit_message: string;
  body: string;
  tool: string;
  env?: string;
  work_dir: string;
  target_snapshot: StateSnapshot;
  current_snapshot?: StateSnapshot;
  classification: PlanClassification;
  warnings?: string[];
}

export interface RollbackArtifactFile {
  path: string;
  kind: string;
  summary: string;
  size: number;
}

export interface RollbackArtifactSet {
  id: string;
  root: string;
  created_at: string;
  proposal: RollbackProposal;
  files: RollbackArtifactFile[];
}

export interface RollbackPullRequestResponse {
  artifacts: RollbackArtifactSet;
  pull_request: PullRequestHandoff;
}

// Checks res.ok and throws with the backend's error message instead of
// letting callers hit an opaque JSON parse failure on text/plain errors.
async function check(res: Response): Promise<Response> {
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    let payload: ApiErrorPayload | undefined;
    if (text.trim().startsWith('{')) {
      try {
        payload = JSON.parse(text) as ApiErrorPayload;
      } catch {
        payload = undefined;
      }
    }
    throw new ApiError(res.status, text || res.statusText, payload);
  }
  return res;
}

const maxAgentToolRouteIdempotencyKeyLength = 128;

function hasValidAgentToolRouteIdempotencyKey(key: string): boolean {
  if (
    key.length === 0 ||
    key.length > maxAgentToolRouteIdempotencyKeyLength ||
    key.trim() !== key
  ) {
    return false;
  }
  for (let i = 0; i < key.length; i += 1) {
    const code = key.charCodeAt(i);
    if (code < 0x21 || code > 0x7e) return false;
  }
  return true;
}

export const api = {
  async listMCPAirlockServers(): Promise<MCPAirlockServerStatus[]> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers`);
    return (await check(res)).json();
  },

  async checkMCPAirlockServer(id: string): Promise<MCPAirlockServerStatus> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/health`, { method: 'POST' });
    return (await check(res)).json();
  },

  async approveMCPAirlockExecutable(
    id: string,
    expectedFingerprint: MCPAirlockExecutableFingerprint,
  ): Promise<MCPAirlockExecutableAttestation> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/approve-executable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expected_fingerprint: expectedFingerprint }),
    });
    return (await check(res)).json();
  },

  async startMCPAirlockServer(id: string): Promise<MCPAirlockServerStatus> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/start`, { method: 'POST' });
    return (await check(res)).json();
  },

  async stopMCPAirlockServer(id: string): Promise<MCPAirlockServerStatus> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/stop`, { method: 'POST' });
    return (await check(res)).json();
  },

  async getMCPAirlockTools(id: string): Promise<MCPAirlockToolInventory> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/tools`);
    return (await check(res)).json();
  },

  async discoverMCPAirlockTools(id: string): Promise<MCPAirlockToolInventory> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/tools/discover`, { method: 'POST' });
    return (await check(res)).json();
  },

  async evaluateMCPAirlockTool(id: string, toolName: string, project?: string): Promise<MCPAirlockToolEntry> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/tools/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool_name: toolName, project }),
    });
    return (await check(res)).json();
  },

  async setMCPAirlockToolAllowlist(id: string, toolName: string, allowed: boolean, project?: string): Promise<MCPAirlockToolEntry> {
    const res = await fetch(`${BASE}/api/mcp-airlock/servers/${encodeURIComponent(id)}/tools/allowlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool_name: toolName, project, allowed }),
    });
    return (await check(res)).json();
  },

  async listLocalAgentProviders(): Promise<LocalAgentProviderStatus[]> {
    const res = await fetch(`${BASE}/api/agent-hub/providers/local`);
    const body = (await (await check(res)).json()) as unknown;
    if (!body || typeof body !== 'object') return [];
    const providers = (body as Partial<LocalAgentProvidersResponse>).providers;
    return Array.isArray(providers) ? providers : [];
  },

  async listAgentProviderConnections(): Promise<AgentProviderConnectionDefinition[]> {
    const res = await fetch(`${BASE}/api/agent-hub/providers/connections`);
    const body = (await (await check(res)).json()) as unknown;
    if (!body || typeof body !== 'object') return [];
    const providers = (body as Partial<AgentProviderConnectionsResponse>).providers;
    return Array.isArray(providers) ? providers : [];
  },

  async listAgentProviderConnectionProfiles(): Promise<AgentProviderConnectionProfile[]> {
    const res = await fetch(`${BASE}/api/agent-hub/provider-connections`);
    const body = (await (await check(res)).json()) as unknown;
    if (!body || typeof body !== 'object') return [];
    const connections = (body as Partial<AgentProviderConnectionProfilesResponse>).connections;
    return Array.isArray(connections) ? connections : [];
  },

  async createAgentProviderConnectionProfile(
    input: AgentProviderConnectionProfileInput,
  ): Promise<AgentProviderConnectionProfile> {
    const res = await fetch(`${BASE}/api/agent-hub/provider-connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return (await check(res)).json();
  },

  async getAgentProviderConnectionProfile(id: string): Promise<AgentProviderConnectionProfile> {
    const res = await fetch(`${BASE}/api/agent-hub/provider-connections/${encodeURIComponent(id)}`);
    return (await check(res)).json();
  },

  async updateAgentProviderConnectionProfile(
    id: string,
    input: AgentProviderConnectionProfileInput,
  ): Promise<AgentProviderConnectionProfile> {
    const res = await fetch(`${BASE}/api/agent-hub/provider-connections/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return (await check(res)).json();
  },

  async deleteAgentProviderConnectionProfile(id: string): Promise<{ status: string }> {
    const res = await fetch(`${BASE}/api/agent-hub/provider-connections/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return (await check(res)).json();
  },

  async listAgentRuns(projectName: string): Promise<AgentRunSummary[]> {
    const res = await fetch(`${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-runs`);
    const body = (await (await check(res)).json()) as unknown;
    if (!body || typeof body !== 'object') return [];
    const runs = (body as AgentRunsResponse).runs;
    return Array.isArray(runs) ? runs : [];
  },

  async createAgentRun(projectName: string, input: AgentRunCreateInput): Promise<AgentRun> {
    const res = await fetch(`${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return (await check(res)).json();
  },

  async getAgentRun(projectName: string, id: string): Promise<AgentRun> {
    const res = await fetch(`${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-runs/${encodeURIComponent(id)}`);
    return (await check(res)).json();
  },

  async cancelAgentRun(projectName: string, id: string): Promise<AgentRun> {
    const res = await fetch(`${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-runs/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    });
    return (await check(res)).json();
  },

  async decideAgentRunApproval(
    projectName: string,
    id: string,
    approvalId: string,
    decision: AgentRunApprovalDecision,
  ): Promise<AgentRun> {
    const res = await fetch(
      `${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-runs/${encodeURIComponent(id)}/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      },
    );
    return (await check(res)).json();
  },

  async previewAgentToolRoute(
    projectName: string,
    id: string,
    input: AgentToolRoutePreviewInput,
  ): Promise<AgentToolRoutePreviewResponse> {
    const body: AgentToolRoutePreviewInput = {
      connection_id: input.connection_id,
      server_id: input.server_id,
      tool_name: input.tool_name,
      risk: input.risk,
    };
    const res = await fetch(
      `${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-runs/${encodeURIComponent(id)}/tool-routes/preview`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    return (await check(res)).json();
  },

  async executeAgentToolRoute(
    projectName: string,
    id: string,
    input: AgentToolExecutionInput,
    idempotencyKey: string,
  ): Promise<AgentToolExecutionResponse> {
    if (!hasValidAgentToolRouteIdempotencyKey(idempotencyKey)) {
      throw new Error('a valid Idempotency-Key header is required');
    }
    const body: AgentToolExecutionInput = {
      connection_id: input.connection_id,
      server_id: input.server_id,
      tool_name: input.tool_name,
      arguments: input.arguments,
    };
    const res = await fetch(
      `${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-runs/${encodeURIComponent(id)}/tool-routes/execute`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(body),
      },
    );
    return (await check(res)).json();
  },

  async getAgentToolPolicy(projectName: string, providerId: string): Promise<AgentToolPolicyResponse> {
    const res = await fetch(
      `${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-routing/policies/${encodeURIComponent(providerId)}`,
    );
    return (await check(res)).json();
  },

  async saveAgentToolPolicy(
    projectName: string,
    providerId: string,
    policy: AgentToolPolicy,
  ): Promise<AgentToolPolicyResponse> {
    const res = await fetch(
      `${BASE}/api/projects/${encodeURIComponent(projectName)}/agent-routing/policies/${encodeURIComponent(providerId)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(policy),
      },
    );
    return (await check(res)).json();
  },

  async listCloudConnections(): Promise<CloudConnection[]> {
    const res = await fetch(`${BASE}/api/cloud/connections`);
    return (await check(res)).json();
  },

  async createCloudConnection(input: CloudConnectionInput): Promise<CloudConnection> {
    const res = await fetch(`${BASE}/api/cloud/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return (await check(res)).json();
  },

  async updateCloudConnection(id: string, input: CloudConnectionInput): Promise<CloudConnection> {
    const res = await fetch(`${BASE}/api/cloud/connections/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return (await check(res)).json();
  },

  async deleteCloudConnection(id: string): Promise<{ status: string }> {
    const res = await fetch(`${BASE}/api/cloud/connections/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return (await check(res)).json();
  },

  async testCloudConnection(id: string): Promise<CloudConnectionTestResult> {
    const res = await fetch(`${BASE}/api/cloud/connections/${encodeURIComponent(id)}/test`, { method: 'POST' });
    return (await check(res)).json();
  },

  // Fetch resource catalog for a tool (optionally filtered by provider)
  async getCatalog(tool: string, provider?: string): Promise<{ tool: string; resources: CatalogResource[] }> {
    const params = new URLSearchParams({ tool });
    if (provider) params.set('provider', provider);
    const res = await fetch(`${BASE}/api/catalog?${params}`);
    return (await check(res)).json();
  },

  // Browse local filesystem
  async browse(path?: string): Promise<{ path: string; parent: string; entries: FileEntry[] }> {
    const params = path ? `?path=${encodeURIComponent(path)}` : '';
    const res = await fetch(`${BASE}/api/browse${params}`);
    const listing = await (await check(res)).json();
    return { ...listing, entries: Array.isArray(listing.entries) ? listing.entries : [] };
  },

  // Import an existing project
  async importProject(path: string): Promise<ImportResult> {
    const res = await fetch(`${BASE}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path }),
    });
    const project = await (await check(res)).json();
    return {
      ...project,
      files: Array.isArray(project.files) ? project.files : [],
      resources: Array.isArray(project.resources) ? project.resources : [],
      edges: Array.isArray(project.edges) ? project.edges : [],
    };
  },

  // AI topology builder (async — result comes via WebSocket)
  async generateTopology(description: string, tool: string, provider: string): Promise<{ status: string }> {
    const res = await fetch(`${BASE}/api/ai/topology`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description, tool, provider }),
    });
    return (await check(res)).json();
  },

  // AI vision topology builder (sync multipart upload).
  async generateTopologyFromImages(req: {
    description?: string;
    tool: string;
    provider: string;
    images: File[];
  }): Promise<{ message: string; resources: Resource[] }> {
    const form = new FormData();
    form.set('tool', req.tool);
    form.set('provider', req.provider);
    if (req.description?.trim()) form.set('description', req.description.trim());
    req.images.forEach(file => form.append('image', file, file.name));

    const res = await fetch(`${BASE}/api/ai/topology/image`, {
      method: 'POST',
      body: form,
    });
    return (await check(res)).json();
  },

  // AI provider settings
  async getAISettings(): Promise<{ type: string; endpoint: string; model: string; api_key: string }> {
    const res = await fetch(`${BASE}/api/ai/settings`);
    return (await check(res)).json();
  },

  async updateAISettings(config: { type: string; endpoint: string; model: string; api_key: string }): Promise<any> {
    const res = await fetch(`${BASE}/api/ai/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    return (await check(res)).json();
  },

  // Delete a project
  async deleteProject(projectName: string): Promise<any> {
    const res = await fetch(`${BASE}/api/projects/${projectName}`, { method: 'DELETE' });
    return (await check(res)).json();
  },

  // Open project directory in OS file manager
  async revealProject(projectName: string): Promise<any> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/reveal`, { method: 'POST' });
    return (await check(res)).json();
  },

  // Load project state (canvas, edges, tool)
  async loadState(projectName: string): Promise<any> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/state`);
    return (await check(res)).json();
  },

  // Save project state
  async saveState(projectName: string, state: any): Promise<any> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return (await check(res)).json();
  },

  // List all projects with their state
  async listProjectStates(): Promise<any[]> {
    const res = await fetch(`${BASE}/api/projects/states`);
    const states = await (await check(res)).json();
    return Array.isArray(states) ? states : [];
  },

  // Health check
  async health(): Promise<{ status: string; version: string }> {
    const res = await fetch(`${BASE}/api/health`);
    return (await check(res)).json();
  },

  // Detect installed IaC tools
  async detectTools(): Promise<ToolInfo[]> {
    const res = await fetch(`${BASE}/api/tools`);
    return (await check(res)).json();
  },

  // List projects
  async listProjects(): Promise<Project[]> {
    const res = await fetch(`${BASE}/api/projects`);
    return (await check(res)).json();
  },

  // Create a new project
  async createProject(name: string, tool: string, settings: ProviderSettings = {}): Promise<Project> {
    const res = await fetch(`${BASE}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, tool, ...settings }),
    });
    return (await check(res)).json();
  },

  // Parse project files into resources
  async getResources(projectName: string, tool: string, env?: string): Promise<Resource[]> {
    const params = new URLSearchParams({ tool });
    if (env) params.set('env', env);
    const res = await fetch(`${BASE}/api/projects/${projectName}/resources?${params}`);
    return (await check(res)).json();
  },

  // Sync resources and connections from UI to disk
  async syncToDisk(projectName: string, tool: string, resources: Resource[], edges?: { from: string; to: string; field: string }[], env?: string): Promise<{ file: string; code: string }> {
    const params = new URLSearchParams({ tool });
    if (env) params.set('env', env);
    const res = await fetch(`${BASE}/api/projects/${projectName}/sync?${params}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resources, edges: edges || [] }),
    });
    return (await check(res)).json();
  },

  // Save an explicit editor buffer through the same sync endpoint. This is
  // intentionally separate from resource sync so Monaco edits only write when
  // the user saves, not on every canvas change.
  async syncCodeToDisk(projectName: string, tool: string, code: string, file?: string, env?: string): Promise<{ file: string; code: string }> {
    const params = new URLSearchParams({ tool });
    if (env) params.set('env', env);
    const res = await fetch(`${BASE}/api/projects/${projectName}/sync?${params}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, file }),
    });
    return (await check(res)).json();
  },

  // Run IaC command. For apply/destroy, pass approved:true after plan
  // review. For pulumi layered-v1 projects, pass env so the runner
  // executes inside environments/<env> and threads --stack <env> to
  // pulumi (otherwise the workspace-selected stack is targeted, which
  // can be wrong). Pass acknowledged:true only when the user has reviewed
  // blocking policy findings and still wants to override the gate.
  async runCommand(
    projectName: string,
    tool: string,
    command: string,
    opts: { approved?: boolean; env?: string; acknowledged?: boolean; riskAcknowledged?: boolean; connectionId?: string | null; planHash?: string | null } = {},
  ): Promise<{ status: string; connection?: CloudConnection }> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool,
        command,
        approved: opts.approved ?? false,
        env: opts.env,
        acknowledged: opts.acknowledged ?? false,
        risk_acknowledged: opts.riskAcknowledged ?? false,
        connection_id: opts.connectionId || undefined,
        plan_hash: opts.planHash || undefined,
      }),
    });
    return (await check(res)).json();
  },

  async classifyPlan(projectName: string, req: { tool?: string; env?: string; plan_json?: unknown; plan_text?: string } = {}): Promise<PlanClassification> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/plan/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  async runDrift(projectName: string, req: DriftRequestScope = {}): Promise<DriftReport> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/drift`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: req.tool,
        env: req.env,
        connection_id: req.connectionId || undefined,
      }),
    });
    return (await check(res)).json();
  },

  async createDriftRemediation(projectName: string, req: DriftRequestScope & { mode: DriftRemediationMode }): Promise<DriftRemediationProposal> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/drift/remediation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: req.tool,
        env: req.env,
        connection_id: req.connectionId || undefined,
        mode: req.mode,
      }),
    });
    return (await check(res)).json();
  },

  async createDriftRemediationArtifacts(projectName: string, req: DriftRequestScope & { mode: DriftRemediationMode; proposal?: DriftRemediationProposal }): Promise<DriftRemediationArtifactSet> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/drift/remediation/artifacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: req.tool,
        env: req.env,
        connection_id: req.connectionId || undefined,
        mode: req.mode,
        proposal: req.proposal,
      }),
    });
    return (await check(res)).json();
  },

  async createDriftRemediationPullRequest(projectName: string, req: DriftRequestScope & { mode: DriftRemediationMode; proposal?: DriftRemediationProposal }): Promise<DriftRemediationPullRequestResponse> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/drift/remediation/pr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: req.tool,
        env: req.env,
        connection_id: req.connectionId || undefined,
        mode: req.mode,
        proposal: req.proposal,
      }),
    });
    return (await check(res)).json();
  },

  async listStateSnapshots(projectName: string, env?: string): Promise<StateSnapshot[]> {
    const params = new URLSearchParams();
    if (env) params.set('env', env);
    const query = params.toString();
    const res = await fetch(`${BASE}/api/projects/${projectName}/snapshots${query ? `?${query}` : ''}`);
    return (await check(res)).json();
  },

  async createRollbackProposal(projectName: string, snapshotId: string, req: { env?: string } = {}): Promise<RollbackProposal> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/snapshots/${snapshotId}/rollback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  async createRollbackArtifacts(projectName: string, snapshotId: string, req: { env?: string; proposal?: RollbackProposal } = {}): Promise<RollbackArtifactSet> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/snapshots/${snapshotId}/rollback/artifacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  async createRollbackPullRequest(projectName: string, snapshotId: string, req: { env?: string; proposal?: RollbackProposal } = {}): Promise<RollbackPullRequestResponse> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/snapshots/${snapshotId}/rollback/pr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  // Kill a running command. Pass env to match the workdir the command
  // was launched in (layered-v1 / pulumi); otherwise the kill targets
  // the project root and won't find the active execution.
  async killCommand(projectName: string, env?: string): Promise<{ status: string }> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/kill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: env ? JSON.stringify({ env }) : '',
    });
    return (await check(res)).json();
  },

  // AI chat with conversation context (non-streaming).
  // Kept for callers that don't need progressive rendering.
  async chat(req: {
    message: string;
    tool: string;
    provider: string;
    history: { role: string; content: string }[];
    canvas: { type: string; name: string }[];
  }): Promise<{ message: string; resources: Resource[] | null; suggestions?: Suggestion[] }> {
    const res = await fetch(`${BASE}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  // AI chat with streaming — tokens arrive via onDelta as the model generates.
  // The promise resolves with the final parsed {message, resources, suggestions}
  // once the "complete" SSE event arrives. Throws on network error or abort.
  //
  // We don't use EventSource because EventSource only supports GET and can't
  // send a JSON body. The manual ReadableStream reader below handles the SSE
  // wire format directly.
  async chatStream(
    req: {
      message: string;
      tool: string;
      provider: string;
      history: { role: string; content: string }[];
      canvas: { type: string; name: string }[];
    },
    onDelta: (text: string) => void,
    signal?: AbortSignal,
  ): Promise<{ message: string; resources: Resource[] | null; suggestions?: Suggestion[] | null }> {
    const res = await fetch(`${BASE}/api/ai/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(req),
      signal,
    });
    if (!res.ok) {
      const errorText = (await res.text()).trim();
      throw new Error(
        errorText
          ? `chat stream failed: ${res.status} ${res.statusText} - ${errorText}`
          : `chat stream failed: ${res.status} ${res.statusText}`,
      );
    }
    if (!res.body) {
      throw new Error(`chat stream failed: ${res.status} ${res.statusText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let complete: { message: string; resources: Resource[] | null; suggestions?: Suggestion[] | null } | null = null;
    let streamError: Error | null = null;

    // SSE events are separated by "\n\n"; each event has "event: X\ndata: Y\n"
    // lines. We accumulate into buffer and split on blank lines.
    const processSseEvent = (raw: string) => {
      let eventType = 'message';
      const dataLines: string[] = [];

      for (const line of raw.split('\n')) {
        if (line.startsWith('event:')) {
          let value = line.slice(6);
          if (value.startsWith(' ')) value = value.slice(1);
          eventType = value.trim() || 'message';
        } else if (line.startsWith('data:')) {
          let value = line.slice(5);
          if (value.startsWith(' ')) value = value.slice(1);
          dataLines.push(value);
        }
      }

      if (dataLines.length === 0) return;
      const data = dataLines.join('\n');

      let payload: any;
      try {
        payload = JSON.parse(data);
      } catch (e) {
        // Malformed event — skip rather than aborting the whole stream.
        console.warn('malformed SSE event', e, data);
        return;
      }

      if (eventType === 'delta' && typeof payload.text === 'string') {
        onDelta(payload.text);
      } else if (eventType === 'complete') {
        complete = payload;
      } else if (eventType === 'error' || eventType === 'provider_error') {
        // The server may emit an informational error event and then still send
        // a final complete event with a fallback result. Record the error, but
        // keep reading so we do not discard a subsequent complete payload.
        streamError = new Error(payload.error || 'chat stream error');
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        buffer = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

      let sep = buffer.indexOf('\n\n');
      while (sep !== -1) {
        const raw = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        processSseEvent(raw);
        sep = buffer.indexOf('\n\n');
      }
    }

    if (buffer.trim()) {
      processSseEvent(buffer);
    }
    if (complete) {
      return complete;
    }
    if (streamError) {
      throw streamError;
    }
    throw new Error('chat stream ended without a complete event');
  },

  // Analyze plan/apply output and get AI fix suggestions
  async analyzePlan(req: {
    tool: string;
    provider: string;
    command: string;
    output: string;
    exit_code: number;
    canvas: { type: string; name: string }[];
  }): Promise<{
    message: string;
    fixes: { resource_type: string; resource_name: string; field: string; old_value: string; new_value: string; reason: string }[];
    new_resources: Resource[];
  }> {
    const res = await fetch(`${BASE}/api/ai/fix`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  // Smart resource suggestions
  async suggest(tool: string, provider: string, canvas: { type: string; name: string }[]): Promise<Suggestion[]> {
    const res = await fetch(`${BASE}/api/ai/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool, provider, canvas }),
    });
    return normalizeSuggestions(await (await check(res)).json());
  },

  // Policy engines — the UI uses listPolicyEngines to render engine
  // toggles, then runPolicy to fire the actual evaluation.
  async listPolicyEngines(): Promise<{ name: string; available: boolean }[]> {
    const res = await fetch(`${BASE}/api/policy/engines`);
    return (await check(res)).json();
  },
  async runPolicy(
    projectName: string,
    req: { engines?: string[]; tool?: string; plan_json?: string; env?: string } = {},
  ): Promise<PolicyRunResponse> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/policy/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  // Security scanners. Parallel shape to policy — same request/response
  // idiom so the Scan panel and the Policy Studio share a render
  // pipeline.
  async listSecurityScanners(): Promise<{ name: string; available: boolean }[]> {
    const res = await fetch(`${BASE}/api/security/scanners`);
    return (await check(res)).json();
  },
  async runScanners(
    projectName: string,
    req: { scanners?: string[]; tool?: string } = {},
  ): Promise<ScanRunResponse> {
    const res = await fetch(`${BASE}/api/projects/${projectName}/security/scanners/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return (await check(res)).json();
  },

  // Terraform module registry search. Backend proxies to the public
  // registry so the browser doesn't need any CORS exception.
  async searchModules(q: string, limit = 20): Promise<ModuleSearchResult> {
    const res = await fetch(
      `${BASE}/api/registry/modules/search?q=${encodeURIComponent(q)}&limit=${limit}`,
    );
    return (await check(res)).json();
  },
};

// ─── Policy / Scan / Registry types ───────────────────────────────

export type Severity = 'error' | 'warning' | 'info';

export interface PolicyFinding {
  engine: string;
  policy_id: string;
  policy_name: string;
  severity: Severity;
  category?: string;
  resource?: string;
  message: string;
  suggestion?: string;
  policy_file?: string;
}

export interface EngineResult {
  engine: string;
  available: boolean;
  findings?: PolicyFinding[];
  error?: string;
}

export interface PolicyRunResponse {
  results: EngineResult[];
  findings: PolicyFinding[];
  blocking: boolean;
}

// Scan findings share the policy finding shape today — the backend
// emits a superset-compatible Finding from both surfaces. If that
// drifts we can split the types; for now one alias keeps rendering
// code shared.
export type ScanFinding = PolicyFinding;
export type ScanResult = EngineResult;
export type ScanRunResponse = PolicyRunResponse;

export interface RegistryModule {
  id: string;
  namespace: string;
  name: string;
  provider: string;
  version: string;
  description: string;
  // source is optional — the public Terraform registry always includes
  // it, but self-hosted / private registries occasionally omit it, and
  // the panel already falls back to hiding the link. Keeping the type
  // honest so callers don't assume it's always present.
  source?: string;
  published_at: string;
  downloads: number;
  verified: boolean;
}

export interface ModuleSearchResult {
  modules: RegistryModule[];
}
