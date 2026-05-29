import { getAiRequestLogs, getAiLogFilters } from "./actions";
import { AiLogsFilters, AiLogsTable } from "./ai-logs-client";

export default async function AiLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    skillId?: string;
    modelId?: string;
    status?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const page = params.page ? parseInt(params.page, 10) : 1;

  const [data, filters] = await Promise.all([
    getAiRequestLogs({
      skillId: params.skillId,
      modelId: params.modelId,
      status: params.status,
      from: params.from,
      to: params.to,
      page,
    }),
    getAiLogFilters(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">AI Request Logs</h1>
        <p className="mt-1 text-muted-foreground">
          View all AI requests made by this workspace.
        </p>
      </div>

      <AiLogsFilters
        skills={filters.skills}
        models={filters.models}
        currentSkillId={params.skillId}
        currentModelId={params.modelId}
        currentStatus={params.status}
        currentFrom={params.from}
        currentTo={params.to}
      />

      <AiLogsTable
        entries={data.entries}
        page={data.page}
        totalPages={data.totalPages}
      />
    </div>
  );
}
