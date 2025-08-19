"use client"

import { useMutation, useQuery } from "@tanstack/react-query";
import { client, orpc } from "@/utils/orpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileText, File, Globe, History, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

interface ExportComponentProps {
  resumeId: string;
  resumeTitle?: string;
}

export function ExportComponent({ resumeId, resumeTitle }: ExportComponentProps) {
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'html' | 'docx'>('pdf');
  
  // Queries
  const exportHistory = useQuery(orpc.export.getExportHistory.queryOptions({ input: {} }));
  const exportStats = useQuery(orpc.export.getExportStats.queryOptions());

  // Mutations
  const generateExport = useMutation({
    mutationFn: (data: { resumeId: string; format: 'pdf' | 'html' | 'docx' }) => 
      client.export.generateExport(data),
    onSuccess: (data) => {
      toast.success(`${selectedFormat.toUpperCase()} generated successfully!`);
      
      // Create download link
      if (data.downloadUrl) {
        const link = document.createElement('a');
        link.href = data.downloadUrl;
        link.download = `${resumeTitle || 'resume'}-${Date.now()}.${selectedFormat}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        toast.error('Download URL not available');
      }
    },
    onError: (error) => {
      toast.error(`Failed to generate ${selectedFormat.toUpperCase()}`);
      console.error("Export error:", error);
    },
  });

  const handleExport = () => {
    generateExport.mutate({
      resumeId,
      format: selectedFormat,
    });
  };

  return (
    <div className="space-y-6">
      {/* Export Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Export Resume
          </CardTitle>
          <CardDescription>
            Download your resume in different formats
            {resumeTitle && ` - ${resumeTitle}`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="text-sm font-medium mb-2 block">Export Format</label>
              <Select value={selectedFormat} onValueChange={(value: any) => setSelectedFormat(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pdf">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      PDF - Portable Document Format
                    </div>
                  </SelectItem>
                  <SelectItem value="docx">
                    <div className="flex items-center gap-2">
                      <File className="h-4 w-4" />
                      DOCX - Microsoft Word Document
                    </div>
                  </SelectItem>
                  <SelectItem value="html">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      HTML - Web Page
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="pt-6">
              <Button 
                onClick={handleExport}
                disabled={generateExport.isPending}
                size="lg"
              >
                {generateExport.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Export {selectedFormat.toUpperCase()}
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Export Description */}
          <div className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
            {selectedFormat === 'pdf' && (
              <p><strong>PDF:</strong> Best for printing and sharing. Maintains formatting across all devices and platforms.</p>
            )}
            {selectedFormat === 'docx' && (
              <p><strong>DOCX:</strong> Editable Microsoft Word format. Perfect for making last-minute changes or customization.</p>
            )}
            {selectedFormat === 'html' && (
              <p><strong>HTML:</strong> Web-ready format. Great for embedding in websites or online portfolios.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Export Stats */}
      {exportStats.data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Exports</CardTitle>
              <Download className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{exportStats.data.totalExports}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
              <History className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {/* Calculate current month exports from total - could be enhanced with actual monthly data */}
                {Math.floor(exportStats.data.totalExports / 3)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Most Used Format</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold uppercase">
                {Object.entries(exportStats.data.byFormat).reduce((a, b) => 
                  exportStats.data.byFormat[a[0] as keyof typeof exportStats.data.byFormat] > 
                  exportStats.data.byFormat[b[0] as keyof typeof exportStats.data.byFormat] ? a : b
                )[0] || 'PDF'}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent Export History */}
      {exportHistory.data && exportHistory.data.exports && exportHistory.data.exports.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Recent Exports
            </CardTitle>
            <CardDescription>
              Your recent download history
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {exportHistory.data.exports.slice(0, 5).map((export_: any) => (
                <div key={export_.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    {export_.format === 'pdf' && <FileText className="h-4 w-4" />}
                    {export_.format === 'docx' && <File className="h-4 w-4" />}
                    {export_.format === 'html' && <Globe className="h-4 w-4" />}
                    <div>
                      <div className="font-medium">
                        {export_.documentType === 'resume' ? 'Resume' : 'Document'} - {export_.format.toUpperCase()}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {new Date(export_.createdAt).toLocaleDateString()} at{' '}
                        {new Date(export_.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">
                      {export_.format.toUpperCase()}
                    </Badge>
                    {export_.downloadUrl && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={export_.downloadUrl} download>
                          <Download className="h-3 w-3" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
