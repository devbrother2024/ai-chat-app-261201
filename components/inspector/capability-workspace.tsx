"use client";

import { Blocks, FileText, Wrench } from "lucide-react";

import { PromptsPanel } from "@/components/inspector/prompts-panel";
import { ResourcesPanel } from "@/components/inspector/resources-panel";
import { ToolsPanel } from "@/components/inspector/tools-panel";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { McpCatalog, PromptMessageView, ResourceContent } from "@/lib/inspector/types";

type CapabilityWorkspaceProps = {
  catalog: McpCatalog;
  onCallTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  onReadResource: (uri: string) => Promise<ResourceContent[]>;
  onGetPrompt: (name: string, args: Record<string, string>) => Promise<PromptMessageView[]>;
};

export function CapabilityWorkspace({
  catalog,
  onCallTool,
  onReadResource,
  onGetPrompt,
}: CapabilityWorkspaceProps) {
  return (
    <Tabs defaultValue="tools" className="min-h-0 flex-1 gap-0 overflow-hidden">
      <div className="app-chrome flex flex-wrap items-center gap-2 border-b px-4 py-2">
        <TabsList>
          <TabsTrigger value="tools">
            <Wrench />
            Tools
            <Badge variant="secondary">{catalog.tools.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="resources">
            <FileText />
            Resources
            <Badge variant="secondary">{catalog.resources.length + catalog.templates.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="prompts">
            <Blocks />
            Prompts
            <Badge variant="secondary">{catalog.prompts.length}</Badge>
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="tools" className="flex min-h-0 flex-col overflow-hidden">
        <ToolsPanel tools={catalog.tools} onRun={onCallTool} />
      </TabsContent>
      <TabsContent value="resources" className="flex min-h-0 flex-col overflow-hidden">
        <ResourcesPanel resources={catalog.resources} templates={catalog.templates} onRead={onReadResource} />
      </TabsContent>
      <TabsContent value="prompts" className="flex min-h-0 flex-col overflow-hidden">
        <PromptsPanel prompts={catalog.prompts} onGet={onGetPrompt} />
      </TabsContent>
    </Tabs>
  );
}
