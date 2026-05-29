import { getAuditLogs, getAuditLogActions } from "./actions";
import { AuditLogFilters } from "./audit-log-filters";
import { AuditLogTable } from "./audit-log-table";

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{
    action?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const page = params.page ? parseInt(params.page, 10) : 1;

  const [data, actions] = await Promise.all([
    getAuditLogs({
      action: params.action,
      from: params.from,
      to: params.to,
      page,
    }),
    getAuditLogActions(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Audit Log</h1>
        <p className="mt-1 text-muted-foreground">
          View a record of all actions performed in this workspace.
        </p>
      </div>

      <AuditLogFilters
        actions={actions}
        currentAction={params.action}
        currentFrom={params.from}
        currentTo={params.to}
      />

      <AuditLogTable
        entries={data.entries}
        page={data.page}
        totalPages={data.totalPages}
      />
    </div>
  );
}
