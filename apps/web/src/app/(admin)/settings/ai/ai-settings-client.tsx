"use client";

import { useState, useTransition } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Zap } from "lucide-react";
import {
  toggleProvider,
  toggleModel,
  updateModelMultiplier,
  setSkillDefaultModel,
  smokeTestProvider,
} from "./actions";

interface ProviderData {
  id: string;
  key: string;
  displayName: string;
  baseUrl: string;
  enabled: boolean;
  models: ModelData[];
}

interface ModelData {
  id: string;
  modelName: string;
  displayName: string;
  contextWindow: number;
  creditMultiplier: number;
  enabled: boolean;
}

interface SkillData {
  id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  defaultModelId: string | null;
  defaultModelName: string | null;
}

interface AllModel {
  id: string;
  displayName: string;
  providerName: string;
}

interface AiSettingsClientProps {
  providers: ProviderData[];
  skills: SkillData[];
  allModels: AllModel[];
  usageStats: {
    totalRequests: number;
    totalCredits: string;
  };
}

export function AiSettingsClient({
  providers,
  skills,
  allModels,
  usageStats,
}: AiSettingsClientProps) {
  return (
    <Tabs defaultValue="providers" className="space-y-4">
      <TabsList>
        <TabsTrigger value="providers">Providers</TabsTrigger>
        <TabsTrigger value="models">Models</TabsTrigger>
        <TabsTrigger value="skills">Skills</TabsTrigger>
        <TabsTrigger value="usage">Usage</TabsTrigger>
      </TabsList>

      <TabsContent value="providers">
        <ProvidersTab providers={providers} />
      </TabsContent>

      <TabsContent value="models">
        <ModelsTab providers={providers} />
      </TabsContent>

      <TabsContent value="skills">
        <SkillsTab skills={skills} allModels={allModels} />
      </TabsContent>

      <TabsContent value="usage">
        <UsageTab stats={usageStats} />
      </TabsContent>
    </Tabs>
  );
}

function ProvidersTab({ providers }: { providers: ProviderData[] }) {
  const [isPending, startTransition] = useTransition();
  const [testResults, setTestResults] = useState<
    Record<string, { success?: boolean; latencyMs?: number; error?: string }>
  >({});

  const handleToggle = (providerId: string, enabled: boolean) => {
    startTransition(async () => {
      await toggleProvider(providerId, enabled);
    });
  };

  const handleSmokeTest = (providerKey: string) => {
    startTransition(async () => {
      const result = await smokeTestProvider(providerKey);
      if ("error" in result) {
        setTestResults((prev) => ({
          ...prev,
          [providerKey]: { error: result.error },
        }));
      } else {
        setTestResults((prev) => ({
          ...prev,
          [providerKey]: { success: true, latencyMs: result.latencyMs },
        }));
      }
    });
  };

  return (
    <div className="space-y-3">
      {providers.map((provider) => (
        <Card key={provider.id} className="p-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{provider.displayName}</span>
                <Badge variant="outline" className="text-xs">
                  {provider.key}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{provider.baseUrl}</p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSmokeTest(provider.key)}
                disabled={isPending}
              >
                {isPending ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <Zap className="mr-1 h-3 w-3" />
                )}
                Test
              </Button>
              <Switch
                checked={provider.enabled}
                onCheckedChange={(checked) => handleToggle(provider.id, checked)}
                disabled={isPending}
              />
            </div>
          </div>
          {testResults[provider.key] && (
            <div className="mt-2">
              {testResults[provider.key]!.success ? (
                <Badge variant="default" className="text-xs">
                  OK - {testResults[provider.key]!.latencyMs}ms
                </Badge>
              ) : (
                <Badge variant="destructive" className="text-xs">
                  Failed: {testResults[provider.key]!.error}
                </Badge>
              )}
            </div>
          )}
        </Card>
      ))}
      {providers.length === 0 && (
        <p className="text-sm text-muted-foreground">No providers configured.</p>
      )}
    </div>
  );
}

function ModelsTab({ providers }: { providers: ProviderData[] }) {
  const [isPending, startTransition] = useTransition();
  const [editMultiplier, setEditMultiplier] = useState<Record<string, string>>({});

  const handleToggle = (modelId: string, enabled: boolean) => {
    startTransition(async () => {
      await toggleModel(modelId, enabled);
    });
  };

  const handleMultiplier = (modelId: string) => {
    const value = parseFloat(editMultiplier[modelId] || "1");
    if (isNaN(value) || value <= 0) return;
    startTransition(async () => {
      await updateModelMultiplier(modelId, value);
    });
  };

  return (
    <div className="space-y-6">
      {providers.map((provider) => (
        <div key={provider.id} className="space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            {provider.displayName}
          </h3>
          <div className="space-y-2">
            {provider.models.map((model) => (
              <Card key={model.id} className="p-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-sm font-medium">
                      {model.displayName}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      Context: {model.contextWindow.toLocaleString()} tokens
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <Input
                        className="h-7 w-16 text-xs"
                        type="number"
                        step="0.1"
                        min="0.1"
                        defaultValue={model.creditMultiplier}
                        onChange={(e) =>
                          setEditMultiplier((prev) => ({
                            ...prev,
                            [model.id]: e.target.value,
                          }))
                        }
                        onBlur={() => {
                          if (editMultiplier[model.id]) {
                            handleMultiplier(model.id);
                          }
                        }}
                      />
                      <span className="text-xs text-muted-foreground">x</span>
                    </div>
                    <Switch
                      checked={model.enabled}
                      onCheckedChange={(checked) =>
                        handleToggle(model.id, checked)
                      }
                      disabled={isPending}
                    />
                  </div>
                </div>
              </Card>
            ))}
            {provider.models.length === 0 && (
              <p className="text-sm text-muted-foreground pl-2">
                No models configured
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function SkillsTab({
  skills,
  allModels,
}: {
  skills: SkillData[];
  allModels: AllModel[];
}) {
  const [isPending, startTransition] = useTransition();

  const handleModelChange = (skillId: string, modelId: string) => {
    startTransition(async () => {
      await setSkillDefaultModel(skillId, modelId === "none" ? null : modelId);
    });
  };

  return (
    <div className="space-y-2">
      {skills.map((skill) => (
        <Card key={skill.id} className="p-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{skill.name}</span>
                <Badge variant="outline" className="text-xs">
                  {skill.key}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {skill.description}
              </p>
            </div>
            <Select
              defaultValue={skill.defaultModelId ?? "none"}
              onValueChange={(value) => handleModelChange(skill.id, value)}
              disabled={isPending}
            >
              <SelectTrigger className="w-48 h-8 text-xs">
                <SelectValue placeholder="Default model" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Auto (workspace default)</SelectItem>
                {allModels.map((model) => (
                  <SelectItem key={model.id} value={model.id}>
                    {model.providerName} / {model.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Card>
      ))}
      {skills.length === 0 && (
        <p className="text-sm text-muted-foreground">No skills configured.</p>
      )}
    </div>
  );
}

function UsageTab({ stats }: { stats: { totalRequests: number; totalCredits: string } }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card className="p-4">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Total Requests</p>
          <p className="text-2xl font-bold">{stats.totalRequests.toLocaleString()}</p>
        </div>
      </Card>
      <Card className="p-4">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Total Credits Used</p>
          <p className="text-2xl font-bold">{Number(stats.totalCredits).toLocaleString()}</p>
        </div>
      </Card>
    </div>
  );
}
